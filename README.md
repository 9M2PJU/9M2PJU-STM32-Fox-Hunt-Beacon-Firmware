<p align="center">
  <img src="images/fox-beacon-logo.png" alt="9M2PJU STM32 Fox Hunt Beacon" width="700">
</p>

# 9M2PJU STM32 Fox Hunt Beacon

An Arduino-framework (STM32duino) PlatformIO port of [9M2PJU-ESP32-Fox-Hunt-Beacon](https://github.com/9M2PJU/9M2PJU-ESP32-Fox-Hunt-Beacon) for STM32 microcontrollers.

Designed for Amateur Radio Direction Finding (ARDF / Fox Hunting) and continuous finish-line / test beacons.

## Features

- **IARU Region 1 ARDF 5-Fox Timing**: Default 60s transmit / 240s idle cycle (300s full cycle) with automatic fox-slot synchronization (`MOE`=1, `MOI`=2, `MOS`=3, `MOH`=4, `MO5`=5).
- **Continuous Beacon Mode**: Key PTT continuously and re-send CW ID at a configurable interval (`beacon_id`, default 60s).
- **CW / Morse Identification**: Configurable callsign, fox ID, speed (5-35 WPM), and audio tone (300-1800 Hz) via hardware timer `tone()`.
- **Optional Attention Warble**: Disabled by default for IARU standard compliance; configurable low/high frequencies and step time.
- **PTT Polarity & Lead/Tail Timing**: Supports `active_high` and `active_low` GPIO keying with configurable lead/tail delays. Tail defaults to **3000 ms**. In 5-fox ARDF mode a non-zero tail means each fox holds the carrier for that long past its 60 s window, so consecutive slots overlap by the tail duration and the full cycle becomes `tx + tail + idle`. Set `set tail 350` if you need strict 60 s slots.
- **Battery Monitor & Low-Battery Cutoff**: Optional ADC voltage monitoring with median spike rejection, hysteresis recovery, and TX sag grace window.
- **Watchdog & Boot Fault Guard**: STM32 Independent Watchdog (`IWatchdog`, 20s) and repeated WDT/brownout boot-fault lock (`clearfault` or 2s button hold to clear).
- **Persistent Flash Storage**: Settings and fault streak stored in STM32 emulated EEPROM with magic header and FNV-1a checksum.
- **USB Serial CLI & 1-Button Display Menu**: Configure all parameters over Serial (115200 baud) and toggle key modes with a single button and optional OLED (`U8g2`) or E-Ink (`GxEPD2`) display.


- **Install:** <https://stm32fox.hamradio.my> (Chrome or Edge, WebUSB + WebSerial)
- **Images:** `firmware/firmware-<board>.bin`, always the latest build
- **Versioned archives:** the [Releases](../../releases) page

## Donate

If this project is useful to you, you can support it here:

- [Donate with PayPal](https://www.paypal.me/9m2pju)
- [Buy Me a Coffee](https://www.buymeacoffee.com/9m2pju)

<p align="center">
  <img src="qr.png" alt="Donation QR code" width="220">
</p>
