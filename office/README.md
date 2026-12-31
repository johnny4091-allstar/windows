# Upario Office

Documents, spreadsheets, slides, mail and more, running in a browser. It is not in the ISO yet.

Open `index.html` in a browser. Nothing to build or install. Files stay in that browser until you save them to the computer. The same file can be open in several windows: each shows what the others saved. A copy of how a file was is kept when you start to change it and every ten minutes after that.

`node office/test.mjs` checks in a real browser that nothing somebody wrote gets lost.

| File | What it holds |
| --- | --- |
| `base.js` | Saving, menus, dialogs, icons and the frame every app shares |
| `write.js`, `tables.js`, `present.js` | Documents, spreadsheets, slides |
| `formula.js`, `chart.js` | Spreadsheet formulas and charts |
| `files.js` | Reads and writes Word, Excel and PowerPoint files |
| `mail.js`, `calendar.js`, `chat.js`, `notebook.js`, `tasks.js`, `forms.js`, `diagrams.js` | The other apps |
| `home.js`, `samples.js` | The first screen, Drive, and the made-up coffee company |

Mail and Chat show how the apps work. Nothing is sent and nobody is called: that needs a server.
