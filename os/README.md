# The Upario system

A Debian 13 system with the Upario desktop, built into one ISO, and a Windows program that installs it.

## Install Upario

1. Download `Upario-Setup.exe` on a Windows 10 or 11 PC and open it.
2. Choose **Install on this computer** or **Make a USB stick**.

**Install on this computer** needs no stick. The computer restarts into Upario's setup.

**Make a USB stick** is for another computer, or a new one with nothing on it. Plug the stick in, switch the computer on while tapping F12 (on some F9, F10, F11 or Esc), and choose the stick. The setup opens by itself.

The setup asks eight questions: language, internet, licence, the person, what the computer is for, how it looks, what is safe and where to install. On a disk with Windows it can replace Windows or keep it. Nothing is written before the last question is answered.

Replacing Windows deletes everything on that disk, so customers must copy their files elsewhere first. The setup asks them to confirm that.

It needs a 64-bit Intel or AMD computer, 4 GB of memory (2 GB is enough with a stick) and a 16 GB disk. Secure Boot can stay on. Older computers without UEFI use the stick.

People on a Mac or Linux can write the ISO to a stick with [balenaEtcher](https://etcher.balena.io).

### Before you sell it

- **Warning screen.** Windows shows "Windows protected your PC" for programs without a code-signing certificate. Customers can choose More info, then Run anyway. A certificate is bought from a certificate company, and the warning fades as more people download the signed program.
- **Download place.** While this repository is private, customers cannot reach its Releases page. Put the file on your own website, or make the releases public.
- **Try it first.** Setup has not yet run on a real Windows PC. Try both choices on a spare one.

## Build it

On Debian 13 or Ubuntu 24.04, as root, with about 15 GB free:

    apt install mmdebstrap xorriso squashfs-tools mtools dosfstools librsvg2-bin imagemagick grub-common dpkg-dev nodejs fontconfig debian-archive-keyring
    mkdir -p ~/.fonts && cp os/fonts/*.ttf ~/.fonts/ && fc-cache
    os/build.sh

`os/build.sh setup` then puts that ISO inside `Upario-Setup.exe`. It also needs the .NET SDK, version 8 or newer.

Both are written to `/var/tmp/updraft-build`. After a change to the desktop only, `os/build.sh deb system iso` skips the download.

Ubuntu 24.04 ships old Debian keys, so the download is refused. Install the current `debian-archive-keyring` package from Debian, or point `KEYS` at its keyring. Do not turn signature checks off.

## The release button

GitHub can build `Upario-Setup.exe` and the ISO and put them on the Releases page, with nothing to install:

1. For a new version, first put a higher number in `os/VERSION` on `main`.
2. On GitHub, open Actions, choose "Release Upario", press "Run workflow" and confirm.
3. When it finishes, both are on the Releases page under that number.

It stops without changing anything if that version is already out. It only runs when someone presses it. While the repository is private, only people with access to it can download from the Releases page, and each run uses some of the account's GitHub Actions minutes.

After that it uploads the new version to the update site and waits until computers can install it. If only that last part fails, open the run and press "Re-run failed jobs".

## How computers get a new version

The update site is a free static site on Render, called `updraft-updates-anrc`. Its address is https://updraft-updates-anrc.onrender.com

The release button puts the new version on the branch `updates`. Render sees that, signs it and offers it. Upario computers look there shortly after signing in, every 6 hours, and when someone presses "Check for updates" in Settings.

- `updates/send.sh` uploads a version. `updates/site.mjs` runs on Render and builds the site. `updates/check.mjs` looks at the site the way a computer does.
- `files/etc/updraft/channel.json` holds the address and the public key. A computer accepts only what is signed with the matching secret.
- That secret is `SIGNING_SECRET`, which Render made up itself. **Do not delete the site or that value on Render.** Without it, existing computers can no longer be updated. Keep a copy of it in a safe place.
- A computer with a version older than 0.3.3 does not know the address. The page of the update site shows one line to paste into its Terminal, once.
- Only the small desktop package goes through Render, about 2 MB for each computer. `Upario-Setup.exe` and the ISO stay on the Releases page.

## License keys

You make and manage them on the admin page of the website: https://upario.netlify.app/admin/. See the [website's guide](../website/README.md) for how it works and what to do if you forget the password.

- **Make a key:** write who it is for, such as "Order 1001". Copy the key right away, because it is shown only once and the list only keeps its last 5 characters.
- **Turn a key off or on:** use the switch beside it.
- **See where it is used:** the list shows the computer a key is locked to, and how many others it was tried on.
- **Free a key:** for a customer whose computer broke or was sold. The next computer that uses it gets the lock.
- **Price and trial:** the price, the link to your shop and the length of the trial.

The button "License keys" under Actions was the way to do this before the website. It now only points to the admin page.

A buyer opens Settings, then Licence, and types the key in. It works once the admin page says that computers can see your latest changes, usually within a few minutes.

What a key controls: new versions of Upario, once the trial is over. The computer, the files on it and security fixes keep working without one. One key works on one computer.

### One free trial for each computer

From version 0.8.0, the trial starts in the setup or in Settings, Licence, and is written down on the website under the ID of the computer. Installing Upario again, or changing its clock, does not start a new one.

- It needs the internet once, at the start. Without it, the setup goes on and the trial can start later.
- Your admin page shows how many computers are trying Upario, and can give one of them more days.
- The website has to be deployed before 0.8.0 is released, because older versions of it do not know this question.

### How a key is locked

From version 0.7.0, a key locks itself to the first computer it is typed on. That computer is recognised by four numbers: the serial number of its main board, the number of its start-up chip, the serial number of its disk and the hardware address (MAC) of its network chip.

- **One part may change.** Three of the four have to match, so a new disk is fine. After two changes at once, free the key on the admin page.
- **The numbers stay on the computer.** Only a scrambled fingerprint is sent, a different one for each key.
- **Moving it:** the customer opens Settings, Licence, and chooses "Move to another computer". You do not have to do anything.
- **Offline is fine.** The answer of the website is signed and kept on the computer. It asks again when it is online, so a key that you turn off or free stops within about a day.
- **Keys from before** lock themselves to the first computer that updates to 0.7.0. Did one customer use a key on several computers? Give them more keys.
- **Until the first release from 0.7.0 on,** keys work the old way, on any number of computers. The website has to be deployed before that release.

`shell/computer` reads the numbers once at each start. Test all of it with `python3 os/tests/licence.py`.

Names of buyers are kept on Netlify. A few from before the website are in `keys.json` on the branch `updates` and in `website/netlify/lib/start.json`, so do not make this repository public without removing them first, history included.

## Your own host instead, with license keys

`os/maker/updraft-maker` makes updates and keys for any web host. It replaces the update site above, so choose one of the two. Run it without arguments for help. In short:

1. `updraft-maker setup https://your-address`, then build the ISO again so it knows that address.
2. Upload the folder `channel/public` to that address. Any ordinary web host will do.
3. `updraft-maker key "Order 1001"` prints a key to send to a buyer. Upload the folder again.
4. For a new version: change `os/VERSION`, run `os/build.sh deb`, then `updraft-maker release`. Upload the folder again.

Keep `channel/private` safe and private. It holds your signing key and the keys you sold.

Until step 1 is done, the system works without a key and says so in Settings.

What a key controls: new versions of Upario. After the trial, the computer, the files on it and security fixes keep working. The programs inside, such as Linux and Firefox, are open source and stay free to use. Someone determined can get around the key check.

## Choose what App Depot offers

`os/programs/list.txt` holds one line for each program: its category, where it comes from, its name and a short description. After a change, run:

    python3 os/programs/build.py /tmp/updraft-programs

It checks that every program still exists at Debian or Flathub, collects the logos and writes `preview/programs.js` and `preview/programs.webp`. The installer accepts only what is on that list.

The logos and names belong to the makers of those programs. Some makers have rules for showing them, so read those before you sell Upario.

Programs from Debian get security fixes by themselves. Programs from Flathub update once a day. The first one from Flathub also downloads shared parts of 1 GB or more.

## The parts of a computer

`shell/hardware.py` finds the parts and watches for changes, such as a headphone plug, a second screen or a closed lid. `shell/part` makes the few changes that need an administrator. The pages are in `../preview/parts.js`.

- **Test it** with `python3 os/tests/parts.py`. It uses the made-up computers in `tests/computers.py`: a laptop, a folding laptop, a gaming PC and a virtual one. Add one there when a customer's computer is not understood.
- **Fingerprint:** works with the readers Debian's `fprintd` knows. The password always works too. On the sign-in screen the reader is asked first, and the password can be typed after 10 seconds.
- **Printers:** those made since about 2012 need no driver. Older ones can use "Printers" in App Depot.
- **NVIDIA:** the button downloads about 180 MB and builds the driver, which takes a few minutes. It says so when Secure Boot is on, because that blocks it. If the driver cannot be built, everything goes back to how it was.
- **Not there:** signing in with a face, and swiping with three fingers. Debian has no ready program for either.
- **After an update**, programs that a new version needs are fetched in the background by `updraft-parts.timer`. List new ones under `Recommends` in `stages/deb.sh` and in `packages.list`, not under `Depends`. Otherwise a freshly installed computer refuses the update.

## The setup

`shell/setup.html`, `setup.js` and `setup.css` are the questions, `shell/setup` is the window around them, and `shell/installer` does the work as administrator.

- **Try it without a computer:** put the files of `shell` and `../preview` in one folder and open `setup.html` in a browser. It plays along. `?fail`, `?two`, `?locked` and `?none` show what happens with a broken disk, two disks, a disk locked by Windows and no disk.
- **A whole disk** is divided, filled and made ready by Upario itself, in about a minute on a fast computer. **Next to Windows** and **Divide it myself** open Calamares for the disk only. The other answers are put in afterwards.
- **Without internet**, or when a download breaks off, the chosen programs stay on a list in `/var/lib/updraft/later`. Upario adds them once it is online.
- **The programs for each answer** are in `KITS` in `shell/installer` and again in `shell/setup.js`, with their sizes. Change both.
- **When something goes wrong**, "Show details" shows the log, `/var/log/upario-setup.log`.
- **Upario's own screens are in English only.** Firefox and most programs speak the chosen language. Typing Chinese, Japanese or Korean is not set up yet.
- **Test it** with `node os/tests/setup.mjs` and `sudo python3 os/tests/installer.py`.

## The start-up screen

The sun rises as far as the computer has started, and ends as the wallpaper of the sign-in screen. `assets.mjs` draws the layers, and `files/usr/share/plymouth/themes/updraft/updraft.script` moves them. A locked disk asks for its password on it. The sign-in takes over the same screen (`minimum-vt` in `files/etc/lightdm`), and `shell/backdrop` puts the wallpaper there first, so the picture stays.

The start menu stays hidden, unless there is another system such as Windows. Holding Shift, or pressing Esc, while the computer starts brings it up. The logo of the computer's maker comes first and cannot be replaced by software.

## The sign-in screen

`shell/signin` draws it with the sky of the hour from `shell/sky.py`, the time, the next appointment and the weather. `shell/greeter` starts it. When it cannot run, or stops by accident, LightDM's own plain sign-in screen takes over at once, so nobody is locked out.

- **The PIN** opens the sign-in screen and nothing else. Installing software and changing settings still ask for the password. After five wrong PINs only the password works, until it was used once. `shell/pin` checks it as administrator. Only a scrambled form is stored, and only administrators can read that.
- **What the screen may show** about a person, such as their picture and next appointment, is written by that person's own desktop, in `/var/lib/updraft/people`. Each person can turn that off in Settings, Account.
- **The keyboard on the screen** (Onboard) has a button there, for touch screens and for a keyboard that is broken. With several monitors, the sign-in goes to the one with the mouse.
- **Test it** with `sudo python3 os/tests/signin.py`. With Xvfb, xdotool and Onboard installed it also types on a screen nobody sees.

## Moving in from Windows

The window is in `../preview/move.js`, and `shell/native-move.js` connects it.

- **From a disk**, in this computer or by USB: `shell/windisk` opens it as administrator, for reading only and for the person who asked. The folders it opens disks in belong to the administrator, so nobody can lead a disk to another place. `shell/mover` then copies as that person. It reads every copy back, never writes over a file, and goes on where it stopped.
- **Disks locked by BitLocker** open with their 48-digit recovery key. The key is used once and stored nowhere.
- **From an old computer over the home network:** `shell/share` serves a page, and the old computer opens it in its browser with a code. This brings files only. The connection is not encrypted beyond the Wi-Fi's own encryption.
- **Bookmarks** of Chrome, Edge, Brave, Opera, Vivaldi and Firefox go into Firefox. Firefox runs in a small network of its own meanwhile, where no other account can reach it. When that fails, they are in a page in Documents that every browser can import.
- **What cannot come over:** Windows programs, saved passwords, Wi-Fi passwords, and files that are only in OneDrive. The window says so, and offers a program from App Depot for each program it knows (`SWAPS` in `move.js`).
- **Test it** with `python3 os/tests/move.py`, with real Firefox bookmarks by adding `firefox`, `sudo python3 os/tests/windisk.py` for the disks, and `node os/tests/old.mjs` for the old computer.

## Sharing with a phone

`shell/share` is the computer's side. Phones open a page from it, `phone.html`, so they need no app. `shell/near.py` makes the laptop's own Wi-Fi and speaks Quick Share, Android's way to send to devices nearby. The window is in `../preview/share.js`.

- **Known phones only:** a phone scans a code once and gets a secret of its own. Every request is signed with it, and a code works for one phone and a short time. A phone that scans a second code keeps its place only when it can prove that it is the same one.
- **The connection is not encrypted beyond the Wi-Fi's own encryption**, because phones refuse pages with a certificate they do not know. Others on the same Wi-Fi cannot send or change anything, but someone who breaks into the Wi-Fi could watch.
- **The firewall** opens one door for it, on home networks only. In public places the laptop's own Wi-Fi is the way.
- **Test it** with `node os/tests/share.mjs` and `node os/tests/quick.mjs`. They use browsers that behave like an iPhone and an Android phone, and a made-up Quick Share phone. It has not met a real phone yet.

## Firewall and VPN

`shell/guard` is Upario's own firewall. It runs from before the first network connection and uses nftables, the filter inside Linux. Linux hands it the first packet of each new connection. It finds the app behind it and says yes or no, and everything after that stays inside Linux at full speed. A new connection waits about 2 ms for this.

- **Coming in:** everything is refused, except doors that were opened for the home network.
- **Going out:** the programs that come with Upario go through. Any other app waits until the person answers. Each app can have the internet, the home network only, or nothing. When a person's program cannot be found out, the answer is no. An app that hides in a box of its own is asked about as what it is, not as the program it pretends to be. Virtual computers follow the same rules.
- **Nobody to ask:** right after signing in, a new app waits until the desktop is there. When nobody is signed in at the screen, it goes through, and the question comes the next time.
- **Places:** each network is home or public. In a public place every door is closed. An open Wi-Fi is always public. A cable network is known by its router, so the same socket in another building is a new place.
- **VPN:** WireGuard, OpenVPN and work VPNs (IKEv2), from a file, a code to scan or typed in. While a VPN is meant to be on, nothing leaves the computer outside it. When it cannot start, the person is told, and it is tried again and again.
- **Password:** turning the firewall off or opening a door asks for an administrator's password.

`shell/protect.py` is the side of the desktop and adds the VPNs. The pages are in `../preview/guard.js`.

What it does not do: it is not a virus scanner. A harmful program that already runs as the person can try to go out through an app that is allowed, as with the firewall in Windows. Upario does not sell a VPN either. Customers bring one from a VPN company, from work or from their router.

- **Test it** with `sudo python3 os/tests/guard.py`. It sends real packets through small networks inside your computer and takes about 20 seconds.
- **Test it for real** in a virtual PC without a network card, started from the ISO: `python3 os/tests/inside.py`. This uses the real kernel, the real NetworkManager and real WireGuard and OpenVPN servers.

## The desktop page

The desktop is `../preview`, and the files named `native` in `shell` connect it to the system.

- **Test it** with `node os/tests/desk.mjs`, in a browser with a stand-in for the system behind it.

## Faster uploads

Upario sends data with BBR, which is part of Linux, instead of the usual method. Measured between simulated machines on a 20 Mbit/s upload line with 40 ms delay:

| Line | Usual method | Upario |
| --- | --- | --- |
| Weak, 1% of data lost | 4 Mbit/s | 17.5 Mbit/s |
| Clean | 19 Mbit/s, 115 ms wait for other traffic | 18 Mbit/s, 56 ms wait |

So it helps most on weak Wi-Fi and long distances. It cannot make a connection faster than what the internet provider sells. It can be turned off in Settings, Network.

## What is where

| Path | What it is |
| --- | --- |
| `shell/updraft-shell` | The desktop program: windows, taskbar, launcher, notifications |
| `shell/backend.py` | What the desktop can ask of the computer: Wi-Fi, sound, battery, files |
| `shell/hardware.py` | Finds the parts of the computer and changes their settings. See above |
| `shell/guard`, `shell/netfilter.py`, `shell/protect.py` | The firewall and VPNs. See above |
| `shell/setup*`, `shell/installer` | The questions on the install disc and the installation. See above |
| `shell/share`, `shell/send`, `shell/near.py`, `shell/phone.*` | Sharing with a phone. See above |
| `shell/signin`, `shell/greeter`, `shell/sky.py`, `shell/pin` | The sign-in screen and its PIN. See above |
| `shell/windisk`, `shell/mover`, `shell/moving.py` | Moving in from Windows. See above |
| `shell/backdrop` | Keeps the wallpaper on the screen until the desktop is there |
| `shell/computer` | Works out the ID of the computer that a licence key is locked to |
| `shell/helper`, `shell/part`, `shell/password` | The other parts that run as administrator: updates, App Depot, parts of the computer, changing your password |
| `shell/wine` | Opens a Windows program with Wine, or asks which one |
| `updates/` | The update site, the upload to it and the license keys. See above |
| `programs/` | The programs in App Depot. See above |
| `shell/native*.js`, `os.css` | Connects the screens in `../preview` to the real computer |
| `files/` | Settings copied into the system: sign-in screen, shortcuts, installer |
| `assets.mjs` | Draws icons, wallpapers, window frames and the start-up screen |
| `packages.list` | Everything installed from Debian |
| `setup/` | Upario Setup, the Windows program customers download |
| `stages/` | The build steps |
| `tests/` | Made-up computers to test `hardware.py` with, and the checks for the desktop page, keys, the firewall and VPNs, the setup, the installer, sharing, the sign-in screen and moving in |

## The old name

Until version 0.4.0 the system was called Updraft. Customers no longer see that name, but it stays inside: the package `updraft-desktop`, the folders `/usr/share/updraft` and `/etc/updraft`, the address of the update site and `ID=updraft` in `/etc/os-release`. **Do not rename those.** Computers with an older version look for them, and could not update otherwise.

Before you sell it, have someone check that Upario is free to use as a trademark. A search of the web found no other product with that name, which is not the same thing.
