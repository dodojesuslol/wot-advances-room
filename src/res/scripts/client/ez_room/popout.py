# -*- coding: utf-8 -*-
# Raum in einem eigenen Fenster (Browser), z. B. auf dem zweiten Bildschirm.
#
# Ein kleiner HTTP-Server nur auf 127.0.0.1 gibt dieselbe Oberflaeche (app.js, style.css) und dieselben
# Daten heraus wie an Gameface und nimmt dieselben Aktionen an. WG macht es beim Login ueber den
# Browser genauso (standalone/login/HttpServer.py). Die Server-Threads fassen das Spiel nie an: sie
# legen Auftraege in eine Warteschlange, die _pump im Hauptthread abarbeitet.
import json
import logging
import os
import Queue
import re
import threading
import time
from BaseHTTPServer import BaseHTTPRequestHandler, HTTPServer
from SocketServer import TCPServer, ThreadingMixIn

import BigWorld

_logger = logging.getLogger('EZ_ROOM')

_UI = 'gui/gameface/mods/ez_room/'
_HOLD = 5.0      # so lange wartet eine Abfrage auf neue Daten
_ALIVE = 12.0    # so lange ohne Abfrage gilt das Fenster noch als offen
_IDLE = 60.0     # danach wird der Server beendet
_MAX_BODY = 20000
_FILE = re.compile(r'^gui/[A-Za-z0-9_\-./]+\.(png|ttf)$')
_TYPES = {'png': 'image/png', 'ttf': 'font/ttf', 'js': 'application/javascript; charset=utf-8', 'css': 'text/css; charset=utf-8'}
# nur diese Aktionen nimmt das Fenster an (keine Fensterposition, keine WG-Tooltips/-Menues im Spiel)
_ACTIONS = frozenset(('close', 'back', 'autoReady', 'sort', 'takeSlot', 'assign', 'assignNext', 'leaveSlot', 'highlight', 'kick',
                      'ready', 'toggleOpen', 'reserveOpen', 'reserveSelect', 'chatSend', 'chooseVehicle', 'role', 'gridClick',
                      'unfreeze', 'invite', 'configure', 'eventReset', 'searchCancel', 'maintenanceRefresh', 'testBack'))
# hier geht im Spiel ein Fenster von WG auf: Spiel nach vorne holen
_IN_GAME = frozenset(('chooseVehicle', 'unfreeze', 'invite', 'configure'))

_PAGE = u'''<!DOCTYPE html><html><head><meta charset="UTF-8"><title>EZ ROOM</title><style>
@font-face { font-family: Warhelios; src: url(img/gui/gameface/fonts/Warhelios-Regular.ttf); }
@font-face { font-family: Warhelios; font-weight: bold; src: url(img/gui/gameface/fonts/Warhelios-Bold.ttf); }
html { font-size: 1px; background: #0E1116; }
</style><link rel="stylesheet" href="style.css"></head><body><div id="root"></div><script src="popout.js"></script><script src="app.js"></script></body></html>'''


def _read(path):
    # nur im Hauptthread: Datei aus den Spielpaketen
    import ResMgr
    if not ResMgr.isFile(path):
        return None
    section = ResMgr.openSection(path)
    return section.asBinary if section is not None else None


class _Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True
    allow_reuse_address = False

    def server_bind(self):
        # ohne die Namensabfrage von HTTPServer, die haengen kann
        TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def handle_error(self, request, client_address):
        pass  # Browser hat die Verbindung geschlossen


class _Handler(BaseHTTPRequestHandler):
    timeout = 20

    def log_message(self, *args):
        pass

    def _path(self):
        # Pfad ohne Schluessel; None = fremde Anfrage
        host = 'http://%s' % (self.headers.get('Host') or '')
        base = self.server.popout.url
        if not base.startswith(host + '/') or not (host + self.path).startswith(base):
            return None
        return (host + self.path)[len(base):]

    def _send(self, body, kind='text/plain', code=200, cache=False):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'max-age=3600' if cache else 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        popout = self.server.popout
        path = self._path()
        if path is None:
            self._send('', code=403)
            return
        path, _, query = path.partition('?')
        if path == '':
            self._send(_PAGE.encode('utf-8'), 'text/html; charset=utf-8')
        elif path == 'data':
            self._send(popout.wait(query[2:] if query.startswith('v=') else '0'), 'application/json')
        elif path in popout.files:
            self._send(popout.files[path], _TYPES[path.rsplit('.', 1)[1]])
        elif path.startswith('img/'):
            data = popout.image(path[4:])
            if data is None:
                self._send('', code=404)
            else:
                self._send(data, _TYPES[path.rsplit('.', 1)[1]], cache=True)
        else:
            self._send('', code=404)

    def do_POST(self):
        path = self._path()
        try:
            size = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            size = -1
        if path is None or not 0 <= size <= _MAX_BODY:
            self._send('', code=403)
            return
        body = self.rfile.read(size)
        if path == 'bye':
            self.server.popout.bye()
        elif path == 'action':
            try:
                args = json.loads(body.decode('utf-8'))
            except ValueError:
                args = None
            if not isinstance(args, dict):
                self._send('', code=400)
                return
            self.server.popout.jobs.put(('action', args))
        self._send('')


class Popout(object):

    def __init__(self, state, files):
        # files: Text von app.js, style.css, popout.js
        self.files = dict((name, text.replace(u'img://', u'img/').encode('utf-8')) for name, text in files.iteritems())
        self.jobs = Queue.Queue()
        self._state = state
        self._view = None
        self._changed = threading.Condition()
        self._version = 1
        self._payload = None   # JSON-Text der Raumdaten, None = kein Raum offen
        self._closed = False
        self._seen = 0.0       # letzte Abfrage des Browsers
        self._started = time.time()
        self._wasOpen = False
        self._images = {}
        self._server = _Server(('127.0.0.1', 0), _Handler)
        self._server.popout = self
        self.url = 'http://127.0.0.1:%d/%s/' % (self._server.server_port, os.urandom(16).encode('hex'))
        thread = threading.Thread(target=self._serve)
        thread.daemon = True
        thread.start()
        self._pump()

    def _serve(self):
        self._server.serve_forever()
        self._server.server_close()

    # --- Server-Threads --------------------------------------------------------------------

    def wait(self, version):
        # wartet, bis es etwas Neues gibt; '0' = Seite frisch geladen, braucht aktuelle Zeiten
        with self._changed:
            self._seen = time.time()
            first = version == '0'
            if first and self._view is not None:
                version = str(self._version)
                self.jobs.put(('refresh', None))
            end = time.time() + _HOLD
            while not self._closed and str(self._version) == version and time.time() < end:
                self._changed.wait(end - time.time())
            self._seen = max(self._seen, time.time()) if self._seen else 0.0
            # eine erste Abfrage ohne Antwort des Spiels bleibt "frisch"
            stale = first and str(self._version) == version
            return json.dumps({'v': '0' if stale else str(self._version), 'closed': self._closed, 'data': None if stale else self._payload,
                               'wait': stale})

    def image(self, path):
        if not _FILE.match(path) or '..' in path:
            return None
        if path not in self._images:
            done = threading.Event()
            self.jobs.put(('file', (path, done)))
            done.wait(10.0)
        return self._images.get(path)

    def bye(self):
        with self._changed:
            self._seen = 0.0

    # --- Hauptthread -----------------------------------------------------------------------

    def isOpen(self):
        return not self._closed and time.time() - self._seen < _ALIVE

    def publish(self, view, data):
        # neue Raumdaten; dieselben wie fuer Gameface, aber hier nie versteckt
        text = json.dumps(dict(data, passive=False, mode='full')).replace('img://', 'img/')
        with self._changed:
            self._view = view
            self._payload = text
            self._version += 1
            self._changed.notifyAll()

    def detach(self, view):
        # Raum im Spiel zu (Gefecht, verlassen): das Fenster bleibt und wartet auf den naechsten
        with self._changed:
            if self._view is not view:
                return
            self._view = self._payload = None
            self._version += 1
            self._changed.notifyAll()

    def attach(self, view):
        self._view = view

    def popin(self):
        # zurueck ins Spiel: das Fenster schliesst sich, der Raum erscheint wieder
        if self._closed:
            return
        with self._changed:
            self._closed = True
            self._changed.notifyAll()
        if self._state.get('popout') is self:
            self._state['popout'] = None
        BigWorld.callback(2.0, self._stopServer)  # die letzte Antwort soll noch raus
        self._refresh()
        _logger.info('own window: back in the game')

    def _stopServer(self):
        # shutdown wartet auf den Server-Thread, deshalb nicht im Hauptthread
        thread = threading.Thread(target=self._server.shutdown)
        thread.daemon = True
        thread.start()

    def _refresh(self):
        if self._view is not None:
            self._view._push(force=True)

    def _pump(self):
        try:
            for _ in range(100):
                try:
                    kind, value = self.jobs.get_nowait()
                except Queue.Empty:
                    break
                self._job(kind, value)
            if self._closed:
                return
            opened = self.isOpen()
            if opened != self._wasOpen:
                self._wasOpen = opened
                _logger.info('own window %s', 'connected' if opened else 'gone, room back in the game')
                self._refresh()
            if not opened and time.time() - max(self._seen, self._started) > _IDLE:
                self.popin()
                return
        except Exception:
            _logger.exception('own window failed')
        BigWorld.callback(0.05 if self._view is not None else 0.25, self._pump)

    def _job(self, kind, value):
        if kind == 'refresh':
            self._refresh()
        elif kind == 'file':
            path, done = value
            try:
                self._images[path] = _read(path)
            except Exception:
                _logger.exception('own window: reading %s failed', path)
            finally:
                done.set()
        elif kind == 'action':
            action = value.get('action')
            if action == 'popin':
                self.popin()
            elif action in _ACTIONS and self._view is not None:
                if action in _IN_GAME:
                    try:
                        BigWorld.wg_bringWindowToForeground()
                    except Exception:
                        _logger.exception('bringing the game to the front failed')
                self._view._EzRoomView__onAction(value)


def isOpen(state):
    popout = state.get('popout')
    return popout is not None and popout.isOpen()


def openWindow(state, view, files):
    # files: Texte im Entwicklermodus, sonst None = aus dem Paket
    popout = state.get('popout')
    if popout is None:
        if files is None:
            files = dict((name, _read(_UI + name).decode('utf-8')) for name in ('app.js', 'style.css', 'popout.js'))
        popout = state['popout'] = Popout(state, files)
    popout.attach(view)
    _logger.info('own window: opening the browser')
    if not BigWorld.wg_openWebBrowser(popout.url):
        _logger.warning('own window: the game reports that no browser was opened')
