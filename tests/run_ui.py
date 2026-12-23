# Oberflaechentests in Firefox ohne Fenster: python3 tests/run_ui.py [Skalierung 1|2]
# Gebraucht: firefox, ausgepackte Spielbilder in ~/.cache/wot-picker-preview (nur fuer Bilder).
import http.server, json, os, subprocess, sys, tempfile, threading
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'tools'))
from palette import resolvePalette
ui = os.path.join(HERE, '..', 'src/res/gui/gameface/mods/ez_room')
scale = int(sys.argv[1]) if len(sys.argv) > 1 else 1
w, h = 1920 if scale == 1 else 2560, 1080 if scale == 1 else 1440
tmp = tempfile.mkdtemp(prefix='ezui')
subprocess.check_call([sys.executable, os.path.join(HERE, '../tools/preview/mock.py'), tmp + '/mock.json'])
data = json.load(open(tmp + '/mock.json'))
empty = 'data:,'
css = resolvePalette(open(ui + '/style.css', encoding='utf-8').read()).replace('img://', empty)
js = open(os.environ.get('EZ_JS') or ui + '/app.js', encoding='utf-8').read()
page = '''<!DOCTYPE html><html><head><meta charset="UTF-8"><style>html { font-size: %(s)dpx; } %(css)s
/* wie im Spiel: das Fenster ist so gross wie der Bildschirm */ html, body { width: %(w)dpx !important; height: %(h)dpx !important; }</style></head><body><div id="root"></div><script>
const sent = [], errors = []; let onData = () => {}; let area = [];
window.onerror = (m, f, l) => { errors.push(m + " Zeile " + l); };
const room = %(data)s; const reserveOptions = room.reserveOptions;
window.model = { data: JSON.stringify(room), dev: "", onAction: (a) => sent.push(a) };
window.engine = { whenReady: Promise.resolve(), on: (n, f) => { if (n === "viewEnv.onDataChanged") onData = f; } };
window.viewEnv = { addDataChangedCallback() {}, getScale: () => %(s)d, pxToRem: (v) => v / %(s)d, remToPx: (v) => v * %(s)d,
  getClientSizePx: () => ({ width: %(w)d, height: %(h)d }), getClientSizeRem: () => ({ width: %(w)d / %(s)d, height: %(h)d / %(s)d }),
  getViewSizePx: () => ({ width: %(w)d, height: %(h)d }), setTrackMouseOnStage() {}, setInputArea: (...a) => { area = a; } };
</script><script>%(js)s
%(tests)s</script></body></html>''' % dict(s=scale, w=w, h=h, css=css, js=js, data=json.dumps(data), tests=open(HERE + '/ui_tests.js', encoding='utf-8').read())
done, result = threading.Event(), []


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200 if self.path == '/' else 404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        if self.path == '/':
            self.wfile.write(page.encode())

    def do_POST(self):
        result.append(self.rfile.read(int(self.headers['Content-Length'])).decode())
        self.send_response(200)
        self.end_headers()
        done.set()

    def log_message(self, *args):
        pass


server = http.server.HTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
os.makedirs(tmp + '/profile')
fox = subprocess.Popen(['firefox', '--headless', '--no-remote', '--profile', tmp + '/profile', '--window-size=%d,%d' % (w, h), 'http://127.0.0.1:%d/' % server.server_port],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
ok = done.wait(60)
fox.terminate()
text = result[0] if ok else 'FAIL keine Antwort vom Browser'
print(text)
lines = text.splitlines()
print('Skalierung %d: %d bestanden, %d Fehler' % (scale, sum(l.startswith('ok') for l in lines), sum(l.startswith('FAIL') for l in lines)))
sys.exit(any(l.startswith('FAIL') for l in lines))
