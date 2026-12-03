<p align="center">
  <img src="logo.png" alt="9M2PJU STM32 Fox Hunt Beacon" width="700">
</p>

<h1 align="center">9M2PJU STM32 Fox Hunt Beacon</h1>

<p align="center">
  <b>Portable, GPS-Synchronized ARDF Fox-Hunt Transmitter &amp; Continuous Beacon Firmware for STM32</b>
</p>

<p align="center">
  <a href="https://stm32fox.hamradio.my"><img src="https://img.shields.io/badge/Web_Flasher-stm32fox.hamradio.my-2ea44f?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Web Flasher"></a>
  <a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/9M2PJU/9M2PJU-STM32-Fox-Hunt-Beacon-Firmware?style=for-the-badge&color=0969da&label=Release" alt="Latest Release"></a>
  <img src="https://img.shields.io/badge/MCU-STM32F1%20%7C%20STM32F4-03234B?style=for-the-badge&logo=stmicroelectronics&logoColor=white" alt="STM32">
  <img src="https://img.shields.io/badge/GPS-UTC_%2B_1PPS_Sync-8250df?style=for-the-badge" alt="GPS Sync">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Proprietary-6e7781?style=for-the-badge" alt="License"></a>
</p>

<p align="center">
  <a href="https://hamradio.my"><img src="https://img.shields.io/badge/Author-9M2PJU-orange?style=flat-square" alt="Author 9M2PJU"></a>
  <a href="https://www.paypal.me/9m2pju"><img src="https://img.shields.io/badge/PayPal-Donate-00457C?style=flat-square&logo=paypal&logoColor=white" alt="PayPal"></a>
  <a href="https://www.buymeacoffee.com/9m2pju"><img src="https://img.shields.io/badge/Buy_Me_a_Coffee-Support-FFDD00?style=flat-square&logo=buy-me-a-coffee&logoColor=black" alt="Buy Me a Coffee"></a>
</p>

---

## What is Amateur Radio & ARDF?

**Amateur Radio** (Ham Radio) is a worldwide technical hobby and public-service radio network where licensed operators experiment with antennas, propagation, electronics, and emergency communications.

**ARDF (Amateur Radio Direction Finding)**, also known as **Fox Hunting**, is an outdoor radio sport that combines radio direction-finding with orienteering:

- Hidden low-power transmitters called **"foxes"** are placed across a park, forest, or urban course.
- Each fox sends a short **Morse code (CW)** ID (`MOE`, `MOI`, `MOS`, `MOH`, `MO5`) followed by a steady carrier on a shared frequency during its assigned time slot.
- Competitors use a **map, compass, and directional antenna** (no GPS allowed for hunters during official events) to locate all foxes in the shortest time.

| Event Format | How It Works | Typical Cycle |
| --- | --- | --- |
| **IARU Classic** | Up to 5 foxes take turns transmitting for 60 s each in round-robin order | 60 s TX / 240 s idle (300 s cycle) |
| **IARU Sprint** | Fast-paced format with two groups of 5 foxes on separate frequencies | 12 s TX / 48 s idle (60 s cycle) |
| **Foxoring** | Continuous very low-power beacons placed near orienteering control points | Continuous carrier + ID every 60 s |
| **ROCA** | Compact-area format where all units transmit in the same 10 s window | 10 s TX / 50 s idle (60 s cycle) |

---

## About This Project

**9M2PJU STM32 Fox Hunt Beacon** turns low-cost STM32 boards and repurposed **GRAW DFM-17** weather radiosondes into reliable, competition-ready ARDF transmitters and continuous finish-line beacons.

### Key Capabilities

- **One-Command ARDF Presets**: Apply `classic`, `sprint`, `foxoring`, or `roca` timings instantly (`preset <name>`).
- **GPS UTC + 1PPS Synchronization**: Automatically locks all foxes to exact UTC second boundaries with zero drift (`gps_sync on`, fallback to `fox_sync` / `sync` indoors).
- **Direct UHF RF on GRAW DFM-17**: Drives the onboard Silicon Labs **Si4063** transmitter (25.6 MHz TCXO, configurable frequency, PA power, and `xo_tune`) with no external radio needed.
- **Audio + PTT for External Radios**: Hardware timer `tone()` CW/warble audio and configurable `active_high` / `active_low` PTT keying with lead/tail delays.
- **Field-Ready Protections**: Battery voltage guard with low-voltage cutoff and hysteresis, 20 s Independent Watchdog (`IWatchdog`), boot-fault lock, and FNV-1a checksummed flash config.
- **Browser Web Flasher & Serial Console**: Flash firmware and configure settings directly in Chrome or Edge at <https://stm32fox.hamradio.my> with no IDE required.

---

## GPS for ARDF (How It Helps in the Field)

Think of GPS on our fox-hunt beacons like giving all 5 foxes the **same atomic wristwatch** instead of relying on their own internal stopwatches:

- **Deploy foxes independently**: You do not need to power on all 5 foxes (`MOE` to `MO5`) at the same moment or carry them already running. Power each fox on at its hiding spot and it automatically locks into its exact UTC slot.
- **Zero clock drift all day**: The GPS **1PPS** (1 pulse per second) signal acts as a precision metronome so units stay aligned on the exact second boundary despite temperature changes.
- **Organizer position readout**: Typing `show` on the Serial console prints GPS lock status, UTC time, 1PPS clock offset (ppm), and latitude/longitude coordinates for your master course map. Coordinates are **only** printed locally on Serial and are never transmitted over the air.
- **Automatic fallback**: Without a GPS fix (or indoors), the beacon seamlessly falls back to `fox_sync` / `startup` timer mode (`set gps_sync on|off`, default `on`).

| Target Family | GPS UART | RX / TX Pins | 1PPS Pin | Notes |
| --- | --- | --- | --- | --- |
| **GRAW DFM-17** | `USART2` | `PA3` / `PA2` | `PB8` | Onboard u-blox GPS (reset `PC14`) |
| **BlackPill F411 / F401** | `USART2` | `PA3` / `PA2` | `PB13` | External 9600-baud NMEA GPS |
| **BluePill F103** | `USART2` | `PA3` / `PA2` | `PB13` | External 9600-baud NMEA GPS |
| **Nucleo-F411RE** | `USART1` | `PA10` / `PA9` | `PB13` | External 9600-baud NMEA GPS |

---

## Supported Boards & Firmware

Prebuilt binaries are published in [`firmware/`](firmware/) and attached to every [GitHub Release](../../releases):

| Target Environment | MCU | Display | Serial / Flash Method | Firmware Binary |
| --- | --- | --- | --- | --- |
| `dfm17` | GRAW DFM-17 (`STM32F100R8T6B`, Si4063 RF) | None | USART1 (`PA9`/`PA10`), ST-Link / UART `dfu` | [`firmware-dfm17.bin`](firmware/firmware-dfm17.bin) |
| `blackpill_f411ce` | STM32F411CEU6 | None | USB-C CDC / USB DFU | [`firmware-blackpill_f411ce.bin`](firmware/firmware-blackpill_f411ce.bin) |
| `blackpill_f411ce_oled` | STM32F411CEU6 | SSD1306 OLED (I2C) | USB-C CDC / USB DFU | [`firmware-blackpill_f411ce_oled.bin`](firmware/firmware-blackpill_f411ce_oled.bin) |
| `blackpill_f401cc` | STM32F401CCU6 | None | USB-C CDC / USB DFU | [`firmware-blackpill_f401cc.bin`](firmware/firmware-blackpill_f401cc.bin) |
| `blackpill_f401cc_oled` | STM32F401CCU6 | SSD1306 OLED (I2C) | USB-C CDC / USB DFU | [`firmware-blackpill_f401cc_oled.bin`](firmware/firmware-blackpill_f401cc_oled.bin) |
| `nucleo_f411re` | STM32F411RE | None | ST-Link VCP (`USART2`) / ST-Link | [`firmware-nucleo_f411re.bin`](firmware/firmware-nucleo_f411re.bin) |
| `nucleo_f411re_oled` | STM32F411RE | SSD1306 OLED (I2C) | ST-Link VCP (`USART2`) / ST-Link | [`firmware-nucleo_f411re_oled.bin`](firmware/firmware-nucleo_f411re_oled.bin) |
| `bluepill_f103c8_128k` | STM32F103C8 (128 KB) | None | USART1 (`PA9`/`PA10`), ST-Link / UART | [`firmware-bluepill_f103c8_128k.bin`](firmware/firmware-bluepill_f103c8_128k.bin) |

---

## Quick Start & Usage

### 1. Flash Firmware
- **Web Flasher (Recommended):** Open <https://stm32fox.hamradio.my> in Chrome or Edge, select your board, and flash via WebDFU, WebSerial UART bootloader, or WebUSB ST-Link.
- **Manual Download:** Grab the `.bin` from [`firmware/`](firmware/) or [Releases](../../releases) and flash at `0x08000000` using `dfu-util`, `stm32flash`, `st-flash`, or STM32CubeProgrammer.

### 2. Configure Over Serial (`115200 8N1`)
Connect with the web console or any serial terminal and configure your unit:

```text
show                        # Print current settings, RF state, and GPS status
preset classic              # Apply IARU Classic (60 s TX / 240 s idle, 50 ms lead/tail)
set call 9M2PJU             # Set your amateur radio callsign
set fox MOE                 # Fox ID: MOE (1), MOI (2), MOS (3), MOH (4), MO5 (5)
set wpm 12                  # Morse speed (5-35 WPM)
set gps_sync on             # Auto-sync slots to GPS UTC time + 1PPS (default: on)
save                        # Save configuration to flash immediately
```

For **GRAW DFM-17** units, also set your RF parameters:

```text
set freq 433920000          # Transmit frequency in Hz (142000000-1050000000)
set power 32                # Si4063 PA level (0-127)
set xo_tune 64              # 25.6 MHz TCXO trim (0-127)
```

### 3. Essential Commands

| Command | Purpose |
| --- | --- |
| `show` | Display all settings, battery voltage, RF state, and GPS UTC/coordinates |
| `preset classic\|sprint\|foxoring\|roca` | Apply an ARDF timing profile and save it |
| `sync` | Restart the cycle clock manually for multi-fox alignment |
| `test` / `ptt_test` | Trigger a test CW transmission or 1.2 s PTT key-up |
| `save` / `defaults` | Flush pending edits to flash or restore compile-time defaults |
| `dfu` | STM32F1 only: reboot straight into the ROM UART bootloader (no BOOT0 jumper) |

---

## Donate

If this project helps your club, ARDF training, or fox-hunt events, you can support ongoing development here:

- **PayPal:** [paypal.me/9m2pju](https://www.paypal.me/9m2pju)
- **Buy Me a Coffee:** [buymeacoffee.com/9m2pju](https://www.buymeacoffee.com/9m2pju)

<p align="center">
  <img src="qr.png" alt="Donation QR code" width="220">
</p>

<p align="center">
  Made by <a href="https://hamradio.my">9M2PJU</a>
</p>
