<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
  <img src="docs/images/logo-light.svg" width="420" alt="Upario">
</picture>

---

<p>
  <img src="docs/images/badge-platform.svg" height="20" alt="Platform: 64-bit Intel and AMD">
  <img src="docs/images/badge-base.svg" height="20" alt="Built on Debian 13">
  <img src="docs/images/badge-secure-boot.svg" height="20" alt="Secure Boot: supported">
  <img src="docs/images/badge-installs.svg" height="20" alt="Installs from Windows 10 and 11">
  <img src="docs/images/badge-status.svg" height="20" alt="Status: preview">
</p>

Upario is a desktop operating system for everyday computers. It has its own look, icons, apps and games, installs from Windows with one download, and is built on Debian Linux.

<img src="docs/images/desktop.png" alt="The Upario desktop with the Files and Settings windows open">

## Documentation

- [Install Upario](os/README.md#install-upario)
- [Build it from the code](os/README.md#build-it)
- [Publish a release](os/README.md#the-release-button)
- [How computers get a new version](os/README.md#how-computers-get-a-new-version)
- [Upario Office](office/README.md)
- [Desktop preview for the browser](preview/README.md)
- [Website and licence admin](website/README.md)

New versions are listed on the [Releases page](https://github.com/johnny4091-allstar/windows/releases).

## Terms

Upario's own code, name and artwork are not open source. All rights reserved.

It is built on Debian and includes open-source programs such as Linux and Firefox, which keep their own licenses.

Microsoft, Windows, Word, Excel and PowerPoint are trademarks of Microsoft. Upario is a separate product, not made or approved by Microsoft.

## About Upario

### A desktop of its own

Apps live on a taskbar at the bottom of the screen, between the launcher and the clock. One search finds apps, files and settings. Wallpaper, colors, icon style and the position of the taskbar can all be changed, by day or by night. Firefox, a file manager, a video player, notes, music, drawing and a calendar are included, along with three original games: Ember Drift, Tidelock and Ridge Claim.

<img src="docs/images/trio.png" alt="The Tidelock game, the Upario launcher and the Ridge Claim game">

### App Depot

One place to add almost 400 apps, games and add-ons. Whatever is added appears on the desktop and in the launcher at once, with its own logo.

- **Made for Upario:** 34 apps and games such as Tasks, Budget, Piano, Chess and Solitaire, plus desktop widgets, wallpaper packs, icon shapes, falling snow and sounds.
- **From other makers:** 340 programs and add-ons, such as LibreOffice, Google Chrome, Spotify, Discord, Steam and Blender. They come from Debian and Flathub and are downloaded when someone adds them.
- **Windows programs:** Wine opens many 64-bit Windows programs, but not all of them.

<img src="docs/images/depot.png" alt="App Depot with its categories and the logos of the programs that can be added">

### One download to install

Customers open `Upario-Setup.exe` on a Windows PC and choose. It either restarts into the Upario installer, with no USB stick, or makes a stick for another computer. The installer opens by itself and asks before it erases anything.

<img src="docs/images/routes.png" alt="Upario Setup can install on this PC, replacing Windows or keeping it, or make a USB stick for a blank, another or an older computer">

### Upario Office

Write, Tables and Present open and save Word, Excel and PowerPoint files. Mail, Calendar, Chat, Notebook, Tasks, Forms, Diagrams and Drive complete the suite. It runs in a browser today as a preview, and is not part of the installed system yet. Mail and Chat do not send anything.

<img src="docs/images/office.png" alt="Upario Office: a document, a slide show and a spreadsheet with charts">

### Faster uploads on weak connections

Upario sends data with BBR, a method built into Linux, instead of the usual one. On a simulated 20 Mbit/s upload line with a 40 ms delay:

| Connection | Usual method | Upario |
| :--- | ---: | ---: |
| Weak, losing 1% of data | 4 Mbit/s | **17.5 Mbit/s** |
| Clean | 19 Mbit/s | 18 Mbit/s |

It helps most on weak Wi-Fi and over long distances. It cannot go faster than the internet plan allows.

### Updates and license keys

When you release a new version, every Upario computer offers it and installs it with one click. Security fixes from Debian install by themselves every day. [How updates travel](os/README.md#how-computers-get-a-new-version)

License keys decide who gets new versions once the 14-day trial ends. Without a key, the computer, its files and security fixes keep working. [Make and manage keys](os/README.md#license-keys)

## Project status

Version 0.4.0 is a preview. Until this version the system was called Updraft.

- **Tested on simulated computers:** installing, starting and signing in on UEFI, Secure Boot and older BIOS computers, the USB stick, and updates.
- **Tested in App Depot:** adding, opening and removing programs from both sources, and a program made for Windows. Not every one of the 340 has been opened.
- **Not tested yet:** Upario Setup on real Windows, keeping Windows beside Upario, and real Wi-Fi, battery, sleep and graphics hardware.

## In this repository

| Folder | What it holds |
| :--- | :--- |
| [`os`](os/README.md) | The system, the installer, Upario Setup and the tools for updates and keys |
| [`office`](office/README.md) | Upario Office |
| [`preview`](preview/README.md) | The desktop, as a page that runs in a browser |
| [`website`](website/README.md) | The website for customers and the admin page for licence keys |
