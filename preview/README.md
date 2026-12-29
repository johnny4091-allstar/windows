# Upario desktop preview

A clickable version of the desktop that runs in a browser. The real desktop uses the same files.

Open `index.html` in a browser to try it. Opened this way it runs in test mode: updates and license keys are kept in that browser only. The hosted copy uses a shared database, where only the owner can release updates or create keys.

| File | What it holds |
| --- | --- |
| `art.js` | Icons, logos and wallpapers |
| `core.js` | Windows, taskbar, launcher, notifications, lock screen |
| `cloud.js` | Updates, license keys, Control Desk |
| `settings.js` | Every Settings page |
| `apps.js` | Files, Lift, Notes, Music, Sketch and the other apps |
| `games.js` | Ember Drift, Tidelock and Ridge Claim |
| `extras.js`, `arcade.js` | The 23 apps and 11 games that App Depot can add |
| `depot.js` | App Depot, widgets, wallpaper packs and the other add-ons |
| `parts.js` | The page for this computer and its parts, their settings, and the pictures for special keys |
| `guard.js` | Protection: the firewall and VPN, the questions of the firewall, and the page of the licence key |
| `share.js` | Share: files and text to a phone and back |
| `move.js` | Move in: files, bookmarks and wallpaper from Windows |
| `sign.js` | The sky of the hour, the PIN and faces of the sign-in screen |
| `programs.js`, `programs.webp` | The programs by other makers and their logos, written by `os/programs/build.py` |

Its keys and updates are for trying the idea out. The real system uses `os/maker/updraft-maker` instead.
