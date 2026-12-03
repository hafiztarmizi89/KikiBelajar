// Menyalin index.html dan server.js ke folder binaan (dijalankan oleh CI sebelum membina .exe).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const cp = (a, b) => { fs.copyFileSync(path.join(root, a), path.join(root, b)); console.log('disalin:', a, '->', b); };
cp('app/index.html', 'server-node/index.html');
cp('app/index.html', 'server-python/index.html');
cp('app/index.html', 'desktop/index.html');
cp('server-node/server.js', 'desktop/server.js');
