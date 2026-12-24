# Updraft: the installable system

A Debian 13 system with the Updraft desktop, built into one ISO that starts from a USB drive.

## Put it on a USB drive

1. Get the ISO, and a USB drive of 4 GB or more. **Everything on the drive is erased.**
2. On Windows, use [Rufus](https://rufus.ie) and choose "DD image" if it asks. On any system, [balenaEtcher](https://etcher.balena.io) also works.
3. Restart with the drive plugged in and open the boot menu (often F12, F10, F9 or Esc right after switching on).
4. Choose "Try or install Updraft". Trying it changes nothing on the computer.
5. "Install Updraft" on the desktop puts it on the disk. Back up first. "Erase disk" deletes Windows and all files on that disk.

It needs a 64-bit Intel or AMD computer, 2 GB of memory (4 GB is better) and 12 GB of disk space. Secure Boot can stay on.

## Build it

On Debian 13 or Ubuntu 24.04, as root, with about 15 GB free:

    apt install mmdebstrap xorriso squashfs-tools mtools dosfstools librsvg2-bin imagemagick grub-common dpkg-dev nodejs fontconfig debian-archive-keyring
    mkdir -p ~/.fonts && cp os/fonts/*.ttf ~/.fonts/ && fc-cache
    os/build.sh

The ISO is written to `/var/tmp/updraft-build`. After a change to the desktop only, `os/build.sh deb system iso` skips the download.

Ubuntu 24.04 ships old Debian keys, so the download is refused. Install the current `debian-archive-keyring` package from Debian, or point `KEYS` at its keyring. Do not turn signature checks off.

## The release button

GitHub can build the ISO and put it on the Releases page, with nothing to install:

1. For a new version, first put a higher number in `os/VERSION` on `main`.
2. On GitHub, open Actions, choose "Release Updraft", press "Run workflow" and confirm.
3. When it finishes, the ISO is on the Releases page under that number.

It stops without changing anything if that version is already out. It only runs when someone presses it. While the repository is private, only people with access to it can download from the Releases page, and each run uses some of the account's GitHub Actions minutes.

The button makes the ISO only. Updates for computers that already run Updraft are made with `updraft-maker`, below.

## Release updates and sell keys

`os/maker/updraft-maker` does both. Run it without arguments for help. In short:

1. `updraft-maker setup https://your-address`, then build the ISO again so it knows that address.
2. Upload the folder `channel/public` to that address. Any ordinary web host will do.
3. `updraft-maker key "Order 1001"` prints a key to send to a buyer. Upload the folder again.
4. For a new version: change `os/VERSION`, run `os/build.sh deb`, then `updraft-maker release`. Upload the folder again.

Keep `channel/private` safe and private. It holds your signing key and the keys you sold.

Until step 1 is done, the system works without a key and says so in Settings.

What a key controls: new versions of Updraft. After the trial, the computer, the files on it and security fixes keep working. The programs inside, such as Linux and Firefox, are open source and stay free to use. Someone determined can get around the key check.

## Faster uploads

Updraft sends data with BBR, which is part of Linux, instead of the usual method. Measured between simulated machines on a 20 Mbit/s upload line with 40 ms delay:

| Line | Usual method | Updraft |
| --- | --- | --- |
| Weak, 1% of data lost | 4 Mbit/s | 17.5 Mbit/s |
| Clean | 19 Mbit/s, 115 ms wait for other traffic | 18 Mbit/s, 56 ms wait |

So it helps most on weak Wi-Fi and long distances. It cannot make a connection faster than what the internet provider sells. It can be turned off in Settings, Network.

## What is where

| Path | What it is |
| --- | --- |
| `shell/updraft-shell` | The desktop program: windows, rail, launcher, notifications |
| `shell/backend.py` | What the desktop can ask of the computer: Wi-Fi, sound, battery, files |
| `shell/helper`, `shell/password` | The only parts that run as administrator: updates, App Depot, changing your password |
| `shell/native*.js`, `os.css` | Connects the screens in `../preview` to the real computer |
| `files/` | Settings copied into the system: sign-in screen, shortcuts, installer |
| `assets.mjs` | Draws icons, wallpapers, window frames and the start-up screen |
| `packages.list` | Everything installed from Debian |
| `stages/` | The build steps |

"Updraft" is a working name. Check that it is free to use as a trademark before selling.
