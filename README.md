<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
  <img src="docs/images/logo-light.svg" width="456" alt="Updraft">
</picture>

---

<p>
  <img src="docs/images/badge-platform.svg" height="20" alt="Platform: 64-bit Intel and AMD">
  <img src="docs/images/badge-base.svg" height="20" alt="Built on Debian 13">
  <img src="docs/images/badge-secure-boot.svg" height="20" alt="Secure Boot: supported">
  <img src="docs/images/badge-installs.svg" height="20" alt="Installs from Windows 10 and 11">
  <img src="docs/images/badge-status.svg" height="20" alt="Status: preview">
</p>

Updraft is a desktop operating system for everyday computers. It has its own look, icons, apps and games, installs from Windows with one download, and is built on Debian Linux.

<img src="docs/images/desktop.png" alt="The Updraft desktop with the Files and Settings windows open">

## Documentation

- [Install Updraft](os/README.md#install-updraft)
- [Build it from the code](os/README.md#build-it)
- [Publish a release](os/README.md#the-release-button)
- [Send updates and sell license keys](os/README.md#send-updates-and-sell-license-keys)
- [Updraft Office](office/README.md)
- [Desktop preview for the browser](preview/README.md)

New versions are listed on the [Releases page](https://github.com/johnny4091-allstar/windows/releases).

## Terms

Updraft's own code, name and artwork are not open source. All rights reserved.

It is built on Debian and includes open-source programs such as Linux and Firefox, which keep their own licenses.

Microsoft, Windows, Word, Excel and PowerPoint are trademarks of Microsoft. Updraft is a separate product, not made or approved by Microsoft.

## About Updraft

### A desktop of its own

Apps live on a rail at the edge of the screen, and one launcher finds apps, files and settings. Wallpaper, colors, icon style and the position of the rail can all be changed, by day or by night. Firefox, a file manager, a video player, notes, music, drawing and a calendar are included, along with three original games: Ember Drift, Tidelock and Ridge Claim. App Depot adds more, such as LibreOffice, VLC and GIMP.

<img src="docs/images/trio.png" alt="The Tidelock game, the Updraft launcher and the Ridge Claim game">

### One download to install

Customers open `Updraft-Setup.exe` on a Windows PC and choose. It either restarts into the Updraft installer, with no USB stick, or makes a stick for another computer. The installer opens by itself and asks before it erases anything.

<img src="docs/images/routes.png" alt="Updraft Setup can install on this PC, replacing Windows or keeping it, or make a USB stick for a blank, another or an older computer">

### Updraft Office

Write, Tables and Present open and save Word, Excel and PowerPoint files. Mail, Calendar, Chat, Notebook, Tasks, Forms, Diagrams and Drive complete the suite. It runs in a browser today as a preview, and is not part of the installed system yet. Mail and Chat do not send anything.

<img src="docs/images/office.png" alt="Updraft Office: a document, a slide show and a spreadsheet with charts">

### Faster uploads on weak connections

Updraft sends data with BBR, a method built into Linux, instead of the usual one. On a simulated 20 Mbit/s upload line with a 40 ms delay:

| Connection | Usual method | Updraft |
| :--- | ---: | ---: |
| Weak, losing 1% of data | 4 Mbit/s | **17.5 Mbit/s** |
| Clean | 19 Mbit/s | 18 Mbit/s |

It helps most on weak Wi-Fi and over long distances. It cannot go faster than the internet plan allows.

### Updates and license keys

When you release a new version, every Updraft computer offers it and installs it with one click. Security fixes from Debian install by themselves every day. License keys decide who gets new versions once a trial ends. Without a key, the computer, its files and security fixes keep working.

Updates and keys start working once you [choose an address for them](os/README.md#send-updates-and-sell-license-keys).

## Project status

Version 0.3.1 is a preview.

- **Tested on simulated computers:** installing, starting and signing in on UEFI, Secure Boot and older BIOS computers, the USB stick, and updates.
- **Not tested yet:** Updraft Setup on real Windows, keeping Windows beside Updraft, and real Wi-Fi, battery, sleep and graphics hardware.

## In this repository

| Folder | What it holds |
| :--- | :--- |
| [`os`](os/README.md) | The system, the installer, Updraft Setup and the tools for updates and keys |
| [`office`](office/README.md) | Updraft Office |
| [`preview`](preview/README.md) | The desktop, as a page that runs in a browser |
