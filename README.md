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

### Eight questions, and it is yours

Setup asks for the language, the internet, a licence key or a free trial, a name, what the computer is for, how it should look, what should be safe and where to install. Then it does the rest by itself.

- **What is it for?** Everyday, photos, IT work, video and music, or big games. Only the programs for the answers are added.
- **Start free:** the trial lasts 14 days, needs no card and belongs to that one computer. Installing again does not start a new one.
- **Keep Windows?** Choose Next to Windows, then Install alongside, and click the Windows part of the disk. From then on the computer asks for five seconds which of the two to start.
- **No internet?** Setup works without it, and the programs come by themselves the first time the computer is online.

From then on, the sun comes up over the sea each time the computer starts, and goes down when it shuts down.

<img src="docs/images/setup.png" alt="The start-up screen with a rising sun, beside two of the setup's questions">

### Share with a phone

Photos, videos, files, text and links go from the phone to the computer and back, over the home Wi-Fi. The phone needs no app: it scans a code once, and from then on it is known.

- **Nothing goes through the internet.** There is no account and no cloud in between.
- **Nobody drops anything on you:** the computer asks before it takes the first file from a phone.
- **No Wi-Fi around?** A laptop can make its own small network for the phone.

<img src="docs/images/share.png" alt="The Share window sending photos from the computer to a phone, beside the page on the phone">

### Move in from Windows

Move in brings a person's things over: documents, pictures, music, videos, other folders, bookmarks and the wallpaper.

- **From a disk:** Windows on another part of this computer's disk, or an old disk on a USB adapter. A disk locked by BitLocker opens with its recovery key.
- **From an old computer:** over the network at home. The old computer only needs its browser. This way brings files, not bookmarks.
- **Nothing gets lost:** the old computer stays as it is, every copy is checked, and no file here is written over.
- **For the old programs,** it shows what does their job on Upario. Windows programs and saved passwords do not come over.

<img src="docs/images/move.png" alt="Move in, copying files from an old computer, beside the sign-in screen with the sky of the evening">

### A sign-in screen with the sky of the hour

It is dawn on the screen in the morning and night at night, with the time, the weather and the next appointment. A PIN, a finger or the password opens it, and each person has a picture.

### It knows your computer

Settings opens with a picture of the computer and a list of every part Upario found in it. Each part gets the settings it needs, and what a computer does not have is not shown.

- **Laptops:** touchpad, keyboard lights, camera with an off switch, fingerprint sign-in, battery care and what closing the lid does.
- **Touchscreens and folding laptops:** tablet mode with bigger buttons, and a keyboard on the screen that comes up when you press a text box.
- **Keyboard on the screen:** opens from the menu on every computer, and from the taskbar on a touchscreen.
- **At a desk:** second screens, faster refresh rates, speakers and headphones, printers, and the NVIDIA driver with one button.

The special keys for sound, brightness and the touchpad show what they did, and the power button asks before it switches off.

<img src="docs/images/parts.png" alt="Settings showing a picture of a laptop with its parts named, beside the quick panel">

### A firewall of its own

Upario's own firewall watches every connection from the moment the computer starts. Nobody can come in without being let in, and a new app has to ask before it goes online for the first time.

- **At home or in public:** printers and computers at home can find this one. On other networks nobody sees it.
- **Every app has a switch:** the internet, the home network only, or nothing.
- **VPN:** open the file from a VPN company, scan the code from a router, or type in the login from work. If the VPN drops, the internet waits until it is back.

<img src="docs/images/protection.png" alt="Protection with the firewall between the computer and the internet, beside an app that asks to go online">

### App Depot

One place to add almost 400 apps, games and add-ons. Whatever is added appears on the desktop and in the launcher at once, with its own logo.

- **Made for Upario:** 34 apps and games such as Tasks, Budget, Piano, Chess and Solitaire, plus desktop widgets, wallpaper packs, icon shapes, falling snow and sounds.
- **From other makers:** 340 programs and add-ons, such as LibreOffice, Google Chrome, Spotify, Discord, Steam and Blender. They come from Debian and Flathub and are downloaded when someone adds them.
- **Windows programs:** Wine opens many 64-bit Windows programs, but not all of them.

<img src="docs/images/depot.png" alt="App Depot with its categories and the logos of the programs that can be added">

### One download to install

Customers open `Upario-Setup.exe` on a Windows PC and choose. It either restarts into Upario's setup, with no USB stick, or makes a stick for another computer. The setup opens by itself and asks before it erases anything.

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

License keys decide who gets new versions once the 14-day trial ends. Each computer has one trial. Each key locks itself to one computer, and the buyer can move it to a new one. Without a key, the computer, its files and security fixes keep working. [Make and manage keys](os/README.md#license-keys)

## Project status

Version 0.9.1 is a preview. Until version 0.4.0 the system was called Updraft.

- **Tested on simulated computers:** installing, starting and signing in on UEFI, Secure Boot and older BIOS computers, the USB stick, and updates. Also signing in with a PIN, locking, two monitors and the keyboard on the screen.
- **Tested in App Depot:** adding, opening and removing programs from both sources, and a program made for Windows. Not every one of the 340 has been opened.
- **Tested with stand-ins:** the pages for a laptop, a folding laptop and a gaming PC, a virtual fingerprint reader and a virtual printer. The NVIDIA driver was installed and built, but never ran on a real card.
- **Tested with real packets:** the firewall, and WireGuard and OpenVPN connections, in a virtual PC with its own servers. No VPN company's service has been tried yet.
- **Tested with stand-ins for phones:** sharing, with browsers that behave like an iPhone and an Android phone. Not with a real phone yet, and sending straight from Android's own share menu (Quick Share) has never met one either.
- **Tested with stand-ins for Windows:** moving in, with a made-up Windows disk, a test disk locked by BitLocker, and a browser as the old computer.
- **Not tested yet:** moving in from a real Windows computer, Upario Setup on real Windows, keeping a real Windows beside Upario (only a stand-in for it so far), and real Wi-Fi, battery, sleep, camera, touch, fingerprint and graphics hardware.

## In this repository

| Folder | What it holds |
| :--- | :--- |
| [`os`](os/README.md) | The system, the installer, Upario Setup and the tools for updates and keys |
| [`office`](office/README.md) | Upario Office |
| [`preview`](preview/README.md) | The desktop, as a page that runs in a browser |
| [`website`](website/README.md) | The website for customers and the admin page for licence keys |
