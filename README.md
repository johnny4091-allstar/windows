# windows

Updraft, an original desktop operating system built on Debian Linux.

- `os/` builds the real system and `Updraft-Setup.exe`, the one file customers download to install it. See [os/README.md](os/README.md).
- `preview/` is a clickable version that runs in a browser. The real desktop uses the same files.
- `office/` is Updraft Office: documents, spreadsheets, slides, mail and more, running in a browser. It is not in the ISO yet.

## The preview

Open `preview/index.html` in a browser to try it. Opened this way it runs in test mode: updates and licence keys are kept in that browser only. The hosted copy uses a shared database, where only the owner can release updates or create keys.

| File | What it holds |
| --- | --- |
| `art.js` | Icons, logos and wallpapers |
| `core.js` | Windows, app rail, launcher, notifications, lock screen |
| `cloud.js` | Updates, licence keys, Control Desk |
| `settings.js` | Every Settings page |
| `apps.js` | Files, Lift, Notes, Music, Sketch and the other apps |
| `games.js` | Ember Drift, Tidelock and Ridge Claim |

Its keys and updates are for trying the idea out. The real system uses `os/maker/updraft-maker` instead.

## Updraft Office

Open `office/index.html` in a browser. Nothing to build or install. Files stay in that browser until you save them to the computer.

| File | What it holds |
| --- | --- |
| `base.js` | Saving, menus, dialogs, icons and the frame every app shares |
| `write.js`, `tables.js`, `present.js` | Documents, spreadsheets, slides |
| `formula.js`, `chart.js` | Spreadsheet formulas and charts |
| `files.js` | Reads and writes Word, Excel and PowerPoint files |
| `mail.js`, `calendar.js`, `chat.js`, `notebook.js`, `tasks.js`, `forms.js`, `diagrams.js` | The other apps |
| `home.js`, `samples.js` | The first screen, Drive, and the made-up coffee company |

Mail and Chat show how the apps work. Nothing is sent and nobody is called: that needs a server.
