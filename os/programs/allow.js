// Prints what the installer may add and remove: the ids, packages and menu entries from preview/programs.js.
const fs = require('fs'), path = require('path');
const list = new Function(fs.readFileSync(path.join(__dirname, '../../preview/programs.js'), 'utf8') + ';return PROGRAMS')();
console.log(JSON.stringify(list.map(({ id, packages, flat, app }) => ({ id, packages, flat, app }))));
