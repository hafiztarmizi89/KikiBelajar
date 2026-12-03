'use strict';
// Kiki Belajar v2.6: pelayan setempat (Node.js 14 ke atas, tiada pakej luar).
// Boleh dijalankan terus (node server.js), dibungkus dengan pkg (.exe), atau digunakan oleh Electron: require('./server.js').start({...})
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const VERSION = '2.6';
const EXE_DIR = process.pkg ? path.dirname(process.execPath) : __dirname;
const isLoop = (a) => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
const CORS_PATHS = ['/api/db', '/api/rev', '/api/login', '/api/info'];

function lanAddrs() {
  const r = [];
  Object.values(os.networkInterfaces()).forEach((l) => (l || []).forEach((i) => { if (i.family === 'IPv4' && !i.internal) r.push(i.address); }));
  return r;
}
const hashPw = (salt, pw) => crypto.createHash('sha256').update(salt + pw).digest('hex');
const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function start(opts) {
  opts = opts || {};
  const log = opts.log || console.log;
  const DIR = opts.dataDir || process.env.DATA_DIR || path.join(EXE_DIR, 'data');
  const DB_FILE = path.join(DIR, 'kiki-data.json'), BAK = path.join(DIR, 'kiki-data.bak.json'), CFG_FILE = path.join(DIR, 'config.json');
  const pageCandidates = [opts.page, path.join(__dirname, 'index.html'), path.join(EXE_DIR, 'index.html'), path.join(__dirname, '..', 'app', 'index.html')].filter(Boolean);
  fs.mkdirSync(DIR, { recursive: true });

  let cfg = { host: 'all', port: 3456, pw: null };
  try { Object.assign(cfg, JSON.parse(fs.readFileSync(CFG_FILE, 'utf8'))); } catch (e) {}
  if (opts.host) cfg.host = opts.host;
  if (opts.port) cfg.port = opts.port;
  const saveCfg = () => { try { fs.writeFileSync(CFG_FILE, JSON.stringify(cfg)); } catch (e) { log('Gagal menyimpan tetapan:', e.message); } };

  let state = { rev: 0, db: { users: {} } };
  try { state = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); if (!state.db) state = { rev: 0, db: { users: {} } }; } catch (e) {}
  state.db.users = state.db.users || {};
  let saving = false, again = false;
  function persist() {
    if (saving) { again = true; return; }
    saving = true;
    const tmp = DB_FILE + '.tmp';
    fs.writeFile(tmp, JSON.stringify(state), (err) => {
      const done = () => { saving = false; if (again) { again = false; persist(); } };
      if (err) { log('Gagal menyimpan:', err.message); return done(); }
      fs.copyFile(DB_FILE, BAK, () => fs.rename(tmp, DB_FILE, (e2) => { if (e2) log('Gagal menyimpan:', e2.message); done(); }));
    });
  }
  function merge(inc) {
    const db = state.db, d = inc.db || {}, del = Array.isArray(d.del) ? d.del : [];
    del.forEach((k) => { delete db.users[k]; });
    if (inc.user && d.users && d.users[inc.user] && !del.includes(inc.user)) db.users[inc.user] = d.users[inc.user];
    Object.keys(d).forEach((k) => { if (k !== 'users' && k !== 'del') db[k] = d[k]; });
    state.rev += 1; persist();
  }

  const tokens = new Set();
  const newToken = () => { const t = crypto.randomBytes(24).toString('hex'); tokens.add(t); return t; };
  const cookieTok = (req) => { const m = /(?:^|;\s*)kt=([a-f0-9]+)/.exec(req.headers.cookie || ''); return m ? m[1] : ''; };
  const bearerTok = (req) => { const m = /^Bearer\s+([a-f0-9]+)$/i.exec(req.headers.authorization || ''); return m ? m[1] : ''; };
  const authed = (req) => !cfg.pw || tokens.has(cookieTok(req)) || tokens.has(bearerTok(req));
  const pwOk = (pw) => !!cfg.pw && safeEq(hashPw(cfg.pw.salt, String(pw || '')), cfg.pw.hash);

  let cur = { server: null, host: null, port: null };
  const bindHost = (h) => (h === 'all' ? '::' : h === 'local' ? '127.0.0.1' : h);
  const urlsFor = () => {
    const p = cur.port, r = [];
    if (cfg.host === 'all') { r.push('http://localhost:' + p); lanAddrs().forEach((ip) => r.push('http://' + ip + ':' + p)); }
    else if (cfg.host === 'local') r.push('http://localhost:' + p);
    else r.push('http://' + cfg.host + ':' + p);
    return r;
  };
  const info = (req) => ({ version: VERSION, engine: 'node', port: cur.port, host: cfg.host, addrs: lanAddrs(), urls: urlsFor(), auth: !!cfg.pw, admin: isLoop(req.socket.remoteAddress), dataDir: DIR });

  function send(res, code, body, type, extra) {
    const h = Object.assign({ 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {});
    res.writeHead(code, h); res.end(body);
  }
  const loginPage = (err) => '<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kiki Belajar</title><style>body{font-family:system-ui,sans-serif;background:#f4f1ea;color:#3b3a4a;text-align:center;padding:40px 16px}form{max-width:320px;margin:auto;background:#fff;border-radius:22px;padding:20px}input{width:100%;box-sizing:border-box;padding:12px;font-size:18px;margin:10px 0;border:2px solid #ddd8cc;border-radius:12px}button{font-size:20px;padding:12px 24px;border:0;border-radius:20px;background:#a9c8e8;cursor:pointer}.e{color:#c0504d;min-height:1.3em}</style></head><body><form method="post" action="/login"><h2>🐰 Kiki Belajar</h2><p>Masukkan kata laluan pelayan.</p><input type="password" name="password" autofocus placeholder="Kata laluan"><div class="e">' + (err ? 'Kata laluan salah.' : '') + '</div><button>Masuk</button></form></body></html>';
  const readBody = (req, max, cb) => { let n = 0; const c = []; let dead = false; req.on('data', (d) => { n += d.length; if (n > max) { dead = true; req.destroy(); } else c.push(d); }); req.on('end', () => { if (!dead) cb(Buffer.concat(c).toString('utf8')); }); };

  function handle(req, res) {
    const url = req.url.split('?')[0];
    const cors = CORS_PATHS.includes(url) ? { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS', 'Access-Control-Max-Age': '600' } : {};
    const J = (code, obj, extra) => send(res, code, JSON.stringify(obj), null, Object.assign({}, cors, extra || {}));
    if (req.method === 'OPTIONS' && CORS_PATHS.includes(url)) return send(res, 204, '', 'text/plain', cors);

    if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
      if (!authed(req)) return send(res, 200, loginPage(false), 'text/html; charset=utf-8');
      let html = null;
      for (const p of pageCandidates) { try { html = fs.readFileSync(p, 'utf8'); break; } catch (e) {} }
      if (html === null) return send(res, 500, 'index.html tidak dijumpai.', 'text/plain; charset=utf-8');
      const inj = '<script>window.__SRVDB=' + JSON.stringify(state.db).replace(/</g, '\\u003c') + ';window.__SRVREV=' + state.rev + ';</script>';
      return send(res, 200, html.replace('</head>', inj + '</head>'), 'text/html; charset=utf-8');
    }
    if (req.method === 'POST' && url === '/login') {
      return readBody(req, 4096, (b) => {
        const pw = new URLSearchParams(b).get('password');
        if (pwOk(pw)) return send(res, 302, '', 'text/plain', { Location: '/', 'Set-Cookie': 'kt=' + newToken() + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' });
        setTimeout(() => send(res, 200, loginPage(true), 'text/html; charset=utf-8'), 600);
      });
    }
    if (req.method === 'POST' && url === '/api/login') {
      return readBody(req, 4096, (b) => {
        let pw = ''; try { pw = JSON.parse(b).password; } catch (e) {}
        if (!cfg.pw) return J(200, { token: '' });
        if (pwOk(pw)) return J(200, { token: newToken() });
        setTimeout(() => J(401, { error: 'kata laluan salah' }), 600);
      });
    }
    if (url === '/api/config' && req.method === 'PUT') {
      if (!isLoop(req.socket.remoteAddress) || req.headers['x-kiki-admin'] !== '1') return send(res, 403, JSON.stringify({ error: 'Tetapan hanya boleh diubah daripada komputer yang menjalankan pelayan.' }));
      if (!authed(req)) return send(res, 401, JSON.stringify({ error: 'perlukan kata laluan' }));
      return readBody(req, 8192, (b) => {
        let d; try { d = JSON.parse(b); } catch (e) { return send(res, 400, JSON.stringify({ error: 'data tidak sah' })); }
        applyConfig(d, res);
      });
    }
    if (url.startsWith('/api/')) {
      if (!authed(req)) return J(401, { error: 'perlukan kata laluan', auth: true });
      if (req.method === 'GET' && url === '/api/info') return J(200, info(req));
      if (req.method === 'GET' && url === '/api/rev') return J(200, { rev: state.rev });
      if (req.method === 'GET' && url === '/api/db') return J(200, state);
      if (req.method === 'PUT' && url === '/api/db') {
        return readBody(req, 60e6, (b) => { try { merge(JSON.parse(b)); J(200, { rev: state.rev }); } catch (e) { J(400, { error: 'data tidak sah' }); } });
      }
    }
    send(res, 404, 'Tidak dijumpai', 'text/plain; charset=utf-8');
  }

  function listen(host, port) {
    return new Promise((resolve, reject) => {
      const s = http.createServer(handle);
      const bh = bindHost(host);
      const fail = (e) => {
        if ((e.code === 'EAFNOSUPPORT' || e.code === 'EADDRNOTAVAIL') && bh === '::') { s.removeAllListeners('error'); s.once('error', fail); return s.listen(port, '0.0.0.0', () => resolve(s)); }
        reject(e);
      };
      s.once('error', fail);
      s.listen(port, bh, () => { s.removeAllListeners('error'); s.on('error', (e) => log('Ralat pelayan:', e.message)); resolve(s); });
    });
  }
  const closeServer = (s) => { try { s.close(); } catch (e) {} setTimeout(() => { try { if (s.closeAllConnections) s.closeAllConnections(); } catch (e) {} }, 800); };

  function applyConfig(d, res) {
    const host = d.host === undefined ? cfg.host : String(d.host), port = d.port === undefined ? cur.port : parseInt(d.port, 10);
    if (!(host === 'all' || host === 'local' || lanAddrs().includes(host))) return send(res, 400, JSON.stringify({ error: 'Alamat IP tidak dijumpai pada komputer ini.' }));
    if (!(port >= 1024 && port <= 65535)) return send(res, 400, JSON.stringify({ error: 'Port mesti antara 1024 dan 65535.' }));
    const extra = {};
    if (typeof d.password === 'string') {
      if (d.password === '') { cfg.pw = null; tokens.clear(); }
      else { if (d.password.length < 4) return send(res, 400, JSON.stringify({ error: 'Kata laluan sekurang-kurangnya 4 aksara.' })); const salt = crypto.randomBytes(8).toString('hex'); cfg.pw = { salt, hash: hashPw(salt, d.password) }; tokens.clear(); extra['Set-Cookie'] = 'kt=' + newToken() + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000'; }
    }
    const done = () => { saveCfg(); send(res, 200, JSON.stringify({ ok: true, port: cur.port, host: cfg.host, urls: urlsFor() }), null, extra); };
    if (host === cfg.host && port === cur.port) return done();
    const old = cur.server, oldHost = cfg.host, oldPort = cur.port;
    const rollback = (e) => {
      listen(oldHost, oldPort).then((s) => { cur.server = s; cfg.host = oldHost; cur.port = oldPort; }).catch(() => {});
      send(res, 409, JSON.stringify({ error: e.code === 'EADDRINUSE' ? 'Port ' + port + ' sedang digunakan oleh aplikasi lain.' : 'Gagal menukar: ' + e.message }));
    };
    if (port !== oldPort) {
      listen(host, port).then((s) => { cur.server = s; cfg.host = host; cur.port = port; closeServer(old); done(); }).catch((e) => send(res, 409, JSON.stringify({ error: e.code === 'EADDRINUSE' ? 'Port ' + port + ' sedang digunakan oleh aplikasi lain.' : 'Gagal menukar: ' + e.message })));
    } else {
      try { old.close(); } catch (e) {}
      listen(host, port).then((s) => { cur.server = s; cfg.host = host; closeServer(old); done(); }).catch(rollback);
    }
  }

  return new Promise((resolve, reject) => {
    const tryPort = (p, tries) => listen(cfg.host, p).then((s) => {
      cur.server = s; cur.port = p;
      resolve({ port: p, urls: urlsFor, config: () => cfg, dataDir: DIR, close: () => { try { s.close(); cur.server.close(); } catch (e) {} try { fs.writeFileSync(DB_FILE, JSON.stringify(state)); } catch (e) {} } });
    }).catch((e) => { if (e.code === 'EADDRINUSE' && tries > 0) { log('Port ' + p + ' sedang digunakan, mencuba ' + (p + 1) + '...'); tryPort(p + 1, tries - 1); } else reject(e); });
    tryPort(cfg.port, 20);
  });
}

module.exports = { start, VERSION };

if (require.main === module) {
  const a = process.argv.slice(2), val = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  start({ port: val('--port') ? parseInt(val('--port'), 10) : (process.env.PORT ? parseInt(process.env.PORT, 10) : undefined), host: a.includes('--local') ? 'local' : (val('--host') || undefined) }).then((c) => {
    console.log('\nKiki Belajar ' + VERSION + ' sedang berjalan.\n');
    c.urls().forEach((u, i) => console.log('  ' + (i === 0 ? 'Komputer ini : ' : 'Peranti lain : ') + u));
    console.log('\nData disimpan di: ' + c.dataDir + '\nTetapan perkongsian: buka aplikasi, kemudian Tetapan perkongsian.\nTekan Ctrl+C untuk berhenti.\n');
    process.on('SIGINT', () => { c.close(); process.exit(0); });
  }).catch((e) => { console.error('Pelayan gagal dimulakan:', e.message); process.exit(1); });
}
