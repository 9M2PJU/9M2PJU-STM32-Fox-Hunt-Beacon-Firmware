// SPDX-License-Identifier: MIT
//
// STM32 AN3155 USART bootloader client for the Web Serial API.
//
// Framing, the sync / erase / write sequences and the "never drop a byte" buffered
// reader are adapted from meshmy/radiosondetastic `webconfig/an3155.js` (MIT), which
// in turn ports Gamadril/stm-serial-flasher (MIT). Kept as one standalone file so the
// flash flow and the RDP unlock flow share a single implementation instead of two
// subtly different inline copies.
//
// Why the reader is written the way it is:
//   A `ReadableStreamDefaultReader` serves pending read requests in FIFO order. If you
//   race `reader.read()` against a timeout and then abandon the read, that orphaned
//   request stays queued and eats the next chunk off the wire. The result is a
//   silently dropped ACK and a desynchronised bootloader - which is exactly how you
//   end up seeing "expected ACK (0x79), got 0xNN" on the very first exchange. This
//   reader keeps at most one outstanding read and re-races it on retry instead.

(function () {
  "use strict";

  const SYNC = 0x7f;
  const ACK = 0x79;
  const NACK = 0x1f;

  const CMD_GET = 0x00;
  const CMD_GO = 0x21;
  const CMD_WRITE = 0x31;
  const CMD_READ = 0x11;
  const CMD_ERASE = 0x43;
  const CMD_EXTENDED_ERASE = 0x44;
  const CMD_READOUT_UNPROTECT = 0x92;

  const BLOCK_SIZE = 256; // AN3155 maximum, must be a multiple of 4
  const FLASH_BASE = 0x08000000;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function xor(bytes) {
    let result = 0;
    for (const b of bytes) result ^= b;
    return result;
  }

  function cmdFrame(cmd) {
    return new Uint8Array([cmd, 0xff ^ cmd]);
  }

  function addressFrame(address) {
    const bytes = [
      (address >>> 24) & 0xff,
      (address >>> 16) & 0xff,
      (address >>> 8) & 0xff,
      address & 0xff,
    ];
    bytes.push(xor(bytes));
    return new Uint8Array(bytes);
  }

  class ByteReader {
    constructor(reader) {
      this.reader = reader;
      this.queue = [];
      this.pendingRead = null;
    }

    _nextRead() {
      if (!this.pendingRead) {
        const read = this.reader.read();
        this.pendingRead = read.then(
          (result) => {
            this.pendingRead = null;
            return result;
          },
          (err) => {
            this.pendingRead = null;
            throw err;
          },
        );
        // A timeout may abandon this promise; keep a rejection from going unhandled.
        this.pendingRead.catch(() => {});
      }
      return this.pendingRead;
    }

    async readBytes(n, timeoutMs) {
      const deadline = performance.now() + timeoutMs;
      while (this.queue.length < n) {
        const remaining = deadline - performance.now();
        if (remaining <= 0) throw new Error("timed out waiting for a reply");
        let timer;
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("timed out waiting for a reply")),
            remaining,
          );
        });
        let result;
        try {
          result = await Promise.race([this._nextRead(), timeout]);
        } finally {
          clearTimeout(timer);
        }
        if (result.done) throw new Error("serial port closed while waiting for a reply");
        for (const b of result.value) this.queue.push(b);
      }
      const out = this.queue.slice(0, n);
      this.queue.splice(0, n);
      return out;
    }

    async readByte(timeoutMs) {
      return (await this.readBytes(1, timeoutMs))[0];
    }
  }

  class Client {
    constructor(reader, writer) {
      this.byteReader = new ByteReader(reader);
      this.writer = writer;
      this.commands = [];
      this.blVersion = null;
    }

    async write(bytes) {
      await this.writer.write(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    }

    // Drop whatever is already in the OS/bridge receive buffer (stale boot-log bytes,
    // or framing noise from opening the port) before the first protocol byte. Without
    // this the leftover byte is consumed as if it were the reply to our first command.
    async flushInput(idleMs = 120) {
      this.byteReader.queue.length = 0;
      for (;;) {
        try {
          await this.byteReader.readBytes(1, idleMs);
        } catch (e) {
          return;
        }
      }
    }

    async expectAck(timeoutMs, label) {
      const b = await this.byteReader.readByte(timeoutMs);
      if (b === ACK) return;
      if (b === NACK) throw new Error(label + ": device NACKed (still readout-protected?)");
      throw new Error(
        label + ": expected ACK (0x79), got 0x" + b.toString(16).padStart(2, "0"),
      );
    }

    // One sync attempt. Returns { ok, byte } instead of throwing so `sync` can report
    // what the target actually said.
    async probe(timeoutMs) {
      await this.write([SYNC]);
      let b;
      try {
        b = await this.byteReader.readByte(timeoutMs);
      } catch (e) {
        return { ok: false, byte: null };
      }
      return { ok: b === ACK, byte: b };
    }

    // The ROM bootloader autobauds off the first 0x7F it sees. It may not be listening
    // yet (BOOT0/power timing), so one attempt is never enough.
    async sync(attempts, timeoutMs) {
      let last = null;
      for (let i = 0; i < attempts; i++) {
        const r = await this.probe(timeoutMs);
        if (r.ok) return;
        if (r.byte !== null) last = r.byte;
        await sleep(300);
      }
      if (last === null) {
        throw new Error(
          "no reply to the 0x7F sync byte. BOOT0 must be at 3.3V before reset/power-on, " +
            "GND must be shared, and adapter TX/RX must be crossed (TX->PA10, RX->PA9)",
        );
      }
      throw new Error(
        "unexpected sync reply 0x" +
          last.toString(16).padStart(2, "0") +
          ". The target is not in the ROM bootloader - BOOT0 has to be held high at the " +
          "moment of reset, not connected afterwards",
      );
    }

    async get() {
      await this.write(cmdFrame(CMD_GET));
      await this.expectAck(2000, "Get");
      const count = await this.byteReader.readByte(2000); // bytes that follow, minus one
      const version = await this.byteReader.readByte(2000);
      const commands = await this.byteReader.readBytes(count, 2000);
      await this.expectAck(2000, "Get end");
      this.commands = commands;
      this.blVersion = (version >> 4) + "." + (version & 0x0f);
      return { blVersion: this.blVersion, commands };
    }

    // STM32F100 medium-density (DFM-17) implements plain Erase (0x43) only; newer
    // families use Extended Erase (0x44). Prefer what the bootloader advertised.
    async eraseAll() {
      if (this.commands.includes(CMD_ERASE)) {
        await this.write(cmdFrame(CMD_ERASE));
        await this.expectAck(2000, "Erase");
        await this.write([0xff, 0x00]); // 0xFF = global mass erase
        await this.expectAck(40000, "Mass erase");
        return;
      }
      if (this.commands.includes(CMD_EXTENDED_ERASE)) {
        await this.write(cmdFrame(CMD_EXTENDED_ERASE));
        await this.expectAck(2000, "Extended erase");
        await this.write([0xff, 0xff, 0x00]); // 0xFFFF = special mass erase
        await this.expectAck(40000, "Mass erase");
        return;
      }
      throw new Error("bootloader reports no erase command");
    }

    // ACKs the command, then ACKs again when the mass erase finishes, then resets. The
    // caller must close and reopen the port afterwards.
    async readoutUnprotect() {
      await this.write(cmdFrame(CMD_READOUT_UNPROTECT));
      await this.expectAck(3000, "Readout Unprotect");
      await this.expectAck(40000, "Readout Unprotect mass erase");
    }

    async writeBlock(address, data) {
      await this.write(cmdFrame(CMD_WRITE));
      await this.expectAck(2000, "Write Memory");
      await this.write(addressFrame(address));
      await this.expectAck(2000, "Write address");
      const frame = new Uint8Array(data.length + 2);
      frame[0] = data.length - 1;
      frame.set(data, 1);
      frame[frame.length - 1] = xor(data) ^ (data.length - 1);
      await this.write(frame);
      await this.expectAck(5000, "Write data");
    }

    async writeMemory(address, bytes, options) {
      const opts = options || {};
      const blockSize = opts.blockSize || BLOCK_SIZE;
      const attempts = opts.attempts || 3;
      const total = Math.ceil(bytes.length / blockSize);
      for (let i = 0; i < total; i++) {
        const start = i * blockSize;
        let block = bytes.subarray(start, start + blockSize);
        if (block.length % 4 !== 0) {
          const padded = new Uint8Array(block.length + (4 - (block.length % 4)));
          padded.set(block);
          padded.fill(0xff, block.length);
          block = padded;
        }
        let lastErr = null;
        let ok = false;
        for (let attempt = 0; attempt < attempts && !ok; attempt++) {
          try {
            await this.writeBlock(address + start, block);
            ok = true;
          } catch (e) {
            lastErr = e;
            await sleep(200); // let the bootloader time out back to command state
          }
        }
        if (!ok) {
          throw new Error(
            "write failed at 0x" +
              (address + start).toString(16) +
              ": " +
              (lastErr ? lastErr.message : "unknown error"),
          );
        }
        if (opts.onProgress) opts.onProgress(i + 1, total);
      }
    }

    async readMemory(address, length, timeoutMs) {
      await this.write(cmdFrame(CMD_READ));
      await this.expectAck(2000, "Read Memory");
      await this.write(addressFrame(address));
      await this.expectAck(2000, "Read address");
      const n = length - 1;
      // Two bytes: N and its complement. The bootloader ACKs this pair, then sends
      // exactly N+1 data bytes and stops. There is NO trailing ACK after the data
      // (stm32flash's stm32_read_memory reads the payload and returns), so waiting for
      // one here blocks until the timeout on the very first block.
      await this.write([n, n ^ 0xff]);
      await this.expectAck(2000, "Read length");
      const data = await this.byteReader.readBytes(length, timeoutMs || 3000);
      return new Uint8Array(data);
    }

    async verifyMemory(address, bytes, options) {
      const opts = options || {};
      const blockSize = opts.blockSize || BLOCK_SIZE;
      const total = Math.ceil(bytes.length / blockSize);
      for (let i = 0; i < total; i++) {
        const start = i * blockSize;
        const expected = bytes.subarray(start, start + blockSize);
        let got;
        try {
          got = await this.readMemory(address + start, expected.length);
        } catch (e) {
          throw new Error(
            "verify read failed at 0x" +
              (address + start).toString(16) +
              ": " +
              e.message,
          );
        }
        for (let j = 0; j < expected.length; j++) {
          if (got[j] !== expected[j]) {
            throw new Error(
              "verify mismatch at 0x" +
                (address + start + j).toString(16) +
                ": expected 0x" +
                expected[j].toString(16).padStart(2, "0") +
                ", got 0x" +
                got[j].toString(16).padStart(2, "0"),
            );
          }
        }
        if (opts.onProgress) opts.onProgress(i + 1, total);
      }
    }

    async go(address) {
      await this.write(cmdFrame(CMD_GO));
      await this.expectAck(2000, "Go");
      await this.write(addressFrame(address));
      await this.expectAck(2000, "Go address");
    }
  }

  window.AN3155 = {
    Client: Client,
    sleep: sleep,
    SYNC: SYNC,
    ACK: ACK,
    NACK: NACK,
    FLASH_BASE: FLASH_BASE,
    BLOCK_SIZE: BLOCK_SIZE,
  };
})();
