#!/usr/bin/env python3
# Kiki Belajar v2.6: pelayan setempat versi Python (Python 3.6 ke atas, tiada pakej luar).
# Fungsinya sama dengan server-node/server.js. Boleh dibungkus menjadi .exe dengan PyInstaller.
import hashlib, hmac, json, os, secrets, shutil, socket, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

VERSION = '2.6'
FROZEN = getattr(sys, 'frozen', False)
EXE_DIR = os.path.dirname(sys.executable) if FROZEN else os.path.dirname(os.path.abspath(__file__))
RES_DIR = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
CORS_PATHS = ('/api/db', '/api/rev', '/api/login', '/api/info')

def arg(name, default=None):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default

DIR = os.environ.get('DATA_DIR', os.path.join(EXE_DIR, 'data'))
DB_FILE, BAK, CFG_FILE = (os.path.join(DIR, n) for n in ('kiki-data.json', 'kiki-data.bak.json', 'config.json'))
PAGES = [os.path.join(RES_DIR, 'index.html'), os.path.join(EXE_DIR, 'index.html'), os.path.join(EXE_DIR, '..', 'app', 'index.html')]
os.makedirs(DIR, exist_ok=True)

LOCK = threading.Lock()
cfg = {'host': 'all', 'port': 3456, 'pw': None}
try:
    with open(CFG_FILE, encoding='utf-8') as f:
        cfg.update(json.load(f))
except Exception:
    pass
if '--local' in sys.argv:
    cfg['host'] = 'local'
elif arg('--host'):
    cfg['host'] = arg('--host')
if arg('--port') or os.environ.get('PORT'):
    cfg['port'] = int(arg('--port', os.environ.get('PORT')))

state = {'rev': 0, 'db': {'users': {}}}
try:
    with open(DB_FILE, encoding='utf-8') as f:
        state = json.load(f)
    state.setdefault('db', {'users': {}})
except Exception:
    pass
state['db'].setdefault('users', {})
tokens = set()
cur = {'server': None, 'port': None}

def save_cfg():
    try:
        with open(CFG_FILE, 'w', encoding='utf-8') as f:
            json.dump(cfg, f)
    except Exception as e:
        print('Gagal menyimpan tetapan:', e)

def persist():
    tmp = DB_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(state, f, ensure_ascii=False)
    if os.path.exists(DB_FILE):
        shutil.copyfile(DB_FILE, BAK)
    os.replace(tmp, DB_FILE)

def merge(inc):
    db, d = state['db'], inc.get('db') or {}
    dele = d.get('del') if isinstance(d.get('del'), list) else []
    for k in dele:
        db['users'].pop(k, None)
    u = inc.get('user')
    if u and (d.get('users') or {}).get(u) and u not in dele:
        db['users'][u] = d['users'][u]
    for k, v in d.items():
        if k not in ('users', 'del'):
            db[k] = v
    state['rev'] += 1
    persist()

def lan_addrs():
    r = []
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not ip.startswith('127.') and ip not in r:
                r.append(ip)
    except Exception:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))
        ip = s.getsockname()[0]
        s.close()
        if not ip.startswith('127.') and ip not in r:
            r.append(ip)
    except Exception:
        pass
    return r

def hash_pw(salt, pw):
    return hashlib.sha256((salt + pw).encode('utf-8')).hexdigest()

def pw_ok(pw):
    return bool(cfg['pw']) and hmac.compare_digest(hash_pw(cfg['pw']['salt'], str(pw or '')), cfg['pw']['hash'])

def new_token():
    t = secrets.token_hex(24)
    tokens.add(t)
    return t

def urls_for():
    p = cur['port']
    if cfg['host'] == 'all':
        return ['http://localhost:%d' % p] + ['http://%s:%d' % (ip, p) for ip in lan_addrs()]
    if cfg['host'] == 'local':
        return ['http://localhost:%d' % p]
    return ['http://%s:%d' % (cfg['host'], p)]

LOGIN = '<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kiki Belajar</title><style>body{font-family:system-ui,sans-serif;background:#f4f1ea;color:#3b3a4a;text-align:center;padding:40px 16px}form{max-width:320px;margin:auto;background:#fff;border-radius:22px;padding:20px}input{width:100%%;box-sizing:border-box;padding:12px;font-size:18px;margin:10px 0;border:2px solid #ddd8cc;border-radius:12px}button{font-size:20px;padding:12px 24px;border:0;border-radius:20px;background:#a9c8e8;cursor:pointer}.e{color:#c0504d;min-height:1.3em}</style></head><body><form method="post" action="/login"><h2>🐰 Kiki Belajar</h2><p>Masukkan kata laluan pelayan.</p><input type="password" name="password" autofocus placeholder="Kata laluan"><div class="e">%s</div><button>Masuk</button></form></body></html>'

def is_loop(a):
    return a in ('127.0.0.1', '::1', '::ffff:127.0.0.1')

class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a):
        pass
    def path0(self):
        return self.path.split('?')[0]
    def cors(self):
        return {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS', 'Access-Control-Max-Age': '600'} if self.path0() in CORS_PATHS else {}
    def send(self, code, body, ctype='application/json; charset=utf-8', extra=None):
        b = body if isinstance(body, bytes) else body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(b)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)
    def J(self, code, obj, extra=None):
        e = dict(self.cors())
        e.update(extra or {})
        self.send(code, json.dumps(obj, ensure_ascii=False), extra=e)
    def authed(self):
        if not cfg['pw']:
            return True
        c = self.headers.get('Cookie', '')
        for part in c.split(';'):
            k, _, v = part.strip().partition('=')
            if k == 'kt' and v in tokens:
                return True
        a = self.headers.get('Authorization', '')
        return a.startswith('Bearer ') and a[7:].strip() in tokens
    def body(self, mx):
        n = int(self.headers.get('Content-Length', '0') or 0)
        if n > mx:
            raise ValueError('terlalu besar')
        return self.rfile.read(n).decode('utf-8')
    def do_OPTIONS(self):
        if self.path0() in CORS_PATHS:
            return self.send(204, '', 'text/plain', self.cors())
        self.send(404, 'Tidak dijumpai', 'text/plain; charset=utf-8')
    def do_GET(self):
        p = self.path0()
        if p in ('/', '/index.html'):
            if not self.authed():
                return self.send(200, LOGIN % '', 'text/html; charset=utf-8')
            html = None
            for f in PAGES:
                try:
                    with open(f, encoding='utf-8') as fh:
                        html = fh.read()
                    break
                except Exception:
                    pass
            if html is None:
                return self.send(500, 'index.html tidak dijumpai.', 'text/plain; charset=utf-8')
            with LOCK:
                inj = '<script>window.__SRVDB=' + json.dumps(state['db'], ensure_ascii=False).replace('<', '\\u003c') + ';window.__SRVREV=' + str(state['rev']) + ';</script>'
            return self.send(200, html.replace('</head>', inj + '</head>', 1), 'text/html; charset=utf-8')
        if p.startswith('/api/'):
            if not self.authed():
                return self.J(401, {'error': 'perlukan kata laluan', 'auth': True})
            if p == '/api/info':
                return self.J(200, {'version': VERSION, 'engine': 'python', 'port': cur['port'], 'host': cfg['host'], 'addrs': lan_addrs(), 'urls': urls_for(), 'auth': bool(cfg['pw']), 'admin': is_loop(self.client_address[0]), 'dataDir': DIR})
            if p == '/api/rev':
                return self.J(200, {'rev': state['rev']})
            if p == '/api/db':
                with LOCK:
                    return self.J(200, state)
        self.send(404, 'Tidak dijumpai', 'text/plain; charset=utf-8')
    def do_POST(self):
        p = self.path0()
        try:
            b = self.body(4096)
        except Exception:
            return self.send(400, 'x', 'text/plain')
        if p == '/login':
            pw = (parse_qs(b).get('password') or [''])[0]
            if pw_ok(pw):
                return self.send(302, '', 'text/plain', {'Location': '/', 'Set-Cookie': 'kt=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' % new_token()})
            time.sleep(0.6)
            return self.send(200, LOGIN % 'Kata laluan salah.', 'text/html; charset=utf-8')
        if p == '/api/login':
            try:
                pw = json.loads(b).get('password')
            except Exception:
                pw = ''
            if not cfg['pw']:
                return self.J(200, {'token': ''})
            if pw_ok(pw):
                return self.J(200, {'token': new_token()})
            time.sleep(0.6)
            return self.J(401, {'error': 'kata laluan salah'})
        self.send(404, 'Tidak dijumpai', 'text/plain; charset=utf-8')
    def do_PUT(self):
        p = self.path0()
        if p == '/api/config':
            if not is_loop(self.client_address[0]) or self.headers.get('X-Kiki-Admin') != '1':
                return self.send(403, json.dumps({'error': 'Tetapan hanya boleh diubah daripada komputer yang menjalankan pelayan.'}))
            if not self.authed():
                return self.send(401, json.dumps({'error': 'perlukan kata laluan'}))
            try:
                d = json.loads(self.body(8192))
            except Exception:
                return self.send(400, json.dumps({'error': 'data tidak sah'}))
            return apply_config(self, d)
        if p == '/api/db':
            if not self.authed():
                return self.J(401, {'error': 'perlukan kata laluan', 'auth': True})
            try:
                inc = json.loads(self.body(60_000_000))
                with LOCK:
                    merge(inc)
                    rev = state['rev']
                return self.J(200, {'rev': rev})
            except Exception:
                return self.J(400, {'error': 'data tidak sah'})
        self.send(404, 'Tidak dijumpai', 'text/plain; charset=utf-8')

class S4(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'

class S6(S4):
    address_family = socket.AF_INET6
    def server_bind(self):
        try:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        except Exception:
            pass
        super().server_bind()

def make_server(host, port):
    if host == 'all':
        try:
            return S6(('::', port), H)
        except OSError as e:
            if e.errno in (98, 48, 10048, 10013):
                raise
            return S4(('0.0.0.0', port), H)
    return S4(('127.0.0.1' if host == 'local' else host, port), H)

def run(srv):
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return t

def stop(srv):
    def _s():
        try:
            srv.shutdown()
            srv.server_close()
        except Exception:
            pass
    threading.Thread(target=_s, daemon=True).start()

def busy(e):
    return e.errno in (98, 48, 10048, 10013)

def apply_config(h, d):
    host = cfg['host'] if d.get('host') is None else str(d['host'])
    try:
        port = cur['port'] if d.get('port') is None else int(d['port'])
    except Exception:
        port = 0
    if not (host in ('all', 'local') or host in lan_addrs()):
        return h.send(400, json.dumps({'error': 'Alamat IP tidak dijumpai pada komputer ini.'}))
    if not (1024 <= port <= 65535):
        return h.send(400, json.dumps({'error': 'Port mesti antara 1024 dan 65535.'}))
    extra = {}
    pw = d.get('password')
    if isinstance(pw, str):
        if pw == '':
            cfg['pw'] = None
            tokens.clear()
        else:
            if len(pw) < 4:
                return h.send(400, json.dumps({'error': 'Kata laluan sekurang-kurangnya 4 aksara.'}))
            salt = secrets.token_hex(8)
            cfg['pw'] = {'salt': salt, 'hash': hash_pw(salt, pw)}
            tokens.clear()
            extra['Set-Cookie'] = 'kt=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' % new_token()
    def done():
        save_cfg()
        h.send(200, json.dumps({'ok': True, 'port': cur['port'], 'host': cfg['host'], 'urls': urls_for()}), extra=extra)
    if host == cfg['host'] and port == cur['port']:
        return done()
    old, old_host, old_port = cur['server'], cfg['host'], cur['port']
    if port != old_port:
        try:
            s = make_server(host, port)
        except OSError as e:
            return h.send(409, json.dumps({'error': ('Port %d sedang digunakan oleh aplikasi lain.' % port) if busy(e) else 'Gagal menukar: %s' % e}))
        run(s)
        cur['server'], cfg['host'], cur['port'] = s, host, port
        stop(old)
        return done()
    try:
        old.shutdown()
        old.server_close()
    except Exception:
        pass
    try:
        s = make_server(host, port)
    except OSError as e:
        try:
            s = make_server(old_host, old_port)
            run(s)
            cur['server'] = s
        except OSError:
            pass
        return h.send(409, json.dumps({'error': 'Gagal menukar: %s' % e}))
    run(s)
    cur['server'], cfg['host'] = s, host
    done()

def main():
    srv = None
    for port in range(cfg['port'], cfg['port'] + 21):
        try:
            srv = make_server(cfg['host'], port)
            break
        except OSError as e:
            if busy(e):
                print('Port %d sedang digunakan, mencuba %d...' % (port, port + 1))
                continue
            print('Pelayan gagal dimulakan:', e)
            sys.exit(1)
    if srv is None:
        print('Tiada port kosong dijumpai.')
        sys.exit(1)
    cur['server'], cur['port'] = srv, port
    run(srv)
    print('\nKiki Belajar %s sedang berjalan.\n' % VERSION)
    for i, u in enumerate(urls_for()):
        print('  %s%s' % ('Komputer ini : ' if i == 0 else 'Peranti lain : ', u))
    print('\nData disimpan di: %s\nTetapan perkongsian: buka aplikasi, kemudian Tetapan perkongsian.\nTekan Ctrl+C untuk berhenti.\n' % DIR)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass

if __name__ == '__main__':
    main()
