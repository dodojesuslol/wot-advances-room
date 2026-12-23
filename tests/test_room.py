# -*- coding: utf-8 -*-
# Start: python2.7 tests/test_room.py   (Spiel nicht noetig, siehe fakes.py)
import json
import logging
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import fakes

ERRORS = []


class Collect(logging.Handler):
    def emit(self, record):
        if record.levelno >= logging.ERROR:
            text = record.getMessage()
            if record.exc_info:
                import traceback
                text += '\n' + ''.join(traceback.format_exception(*record.exc_info))
            ERRORS.append(text)


logging.getLogger('EZ_ROOM').addHandler(Collect())


class Room(unittest.TestCase):
    settings = None
    expectErrors = False

    def setUp(self):
        del ERRORS[:]
        self.w = fakes.makeWorld(self.settings)

    def tearDown(self):
        if not self.expectErrors:
            self.assertEqual(ERRORS, [], '\n'.join(ERRORS))


class TankPick(Room):

    def setUp(self):
        super(TankPick, self).setUp()
        self.w.open()

    def test_ohne_klick_keine_anfrage(self):
        w = self.w
        w.clock.run(60)
        w.current.selectVehicle(5002)  # Garage wechselt ohne Klick
        w.clock.run(5)
        self.assertEqual(w.setVehicle(), [])

    def test_ein_klick_eine_anfrage(self):
        w = self.w
        w.click(2)
        self.assertEqual((w.setVehicle(), w.message()), ([2], 'wait'))
        w.answer()
        w.confirm(2)
        w.clock.run(1)
        self.assertEqual((w.setVehicle(), w.message(), w.view._switch.active), ([2], None, 0))
        slot = json.loads(w.pushes[-1])['slots'][0]
        self.assertEqual(slot['selectedVehicle']['intCD'], 2)

    def test_schnelle_klicks_letzter_gewinnt(self):
        w = self.w
        for cd in (2, 3, 4, 3, 4):
            w.click(cd)
        self.assertEqual(w.setVehicle(), [2])  # nur eine unterwegs
        w.answer()
        w.confirm(2)
        w.clock.run(1)
        self.assertEqual(w.setVehicle(), [2, 4])
        w.answer()
        w.confirm(4)
        w.clock.run(1)
        self.assertEqual((w.setVehicle(), w.entity.slotCD, w.current.item.intCD), ([2, 4], 4, 4))

    def test_klick_kurz_vor_der_bestaetigung(self):
        # alter Fehler: WGs Rueckstellung der Garage hat diesen Klick verschluckt
        w = self.w
        w.click(2)
        w.answer()
        w.clock.run(0.3)
        w.click(3)
        w.confirm(2)
        w.clock.run(1)
        self.assertEqual(w.setVehicle(), [2, 3])

    def test_zurueck_zum_alten_panzer(self):
        w = self.w
        w.click(2)
        w.click(1)
        w.answer()
        w.confirm(2)
        w.clock.run(1)
        self.assertEqual(w.setVehicle(), [2, 1])

    def test_zurueck_zum_laufenden(self):
        w = self.w
        w.click(2)
        w.click(3)
        w.click(2)
        w.answer()
        w.confirm(2)
        w.clock.run(1)
        self.assertEqual(w.setVehicle(), [2])

    def test_gleicher_panzer(self):
        self.w.click(1)
        self.assertEqual((self.w.setVehicle(), self.w.message()), ([], None))

    def test_bestaetigung_vor_antwort(self):
        w = self.w
        w.click(2)
        w.confirm(2)
        w.clock.run(0.1)
        w.click(3)
        w.answer()  # spaete Antwort auf 2 darf 3 nicht beenden
        self.assertEqual((w.setVehicle(), w.view._switch.active), ([2, 3], 3))

    def test_server_lehnt_ab(self):
        w = self.w
        w.click(2)
        w.answer(False)
        w.clock.run(0.1)
        self.assertEqual((w.message(), w.entity.slotCD, w.view._switch.active), ('refused', 1, 0))
        w.clock.run(10)
        self.assertEqual((w.message(), w.setVehicle()), (None, [2]))

    def test_keine_antwort(self):
        w = self.w
        w.click(2)
        w.clock.run(36)
        self.assertEqual(w.message(), 'timeout')
        w.click(3)
        self.assertEqual(w.setVehicle(), [2, 3])

    def test_unerlaubte_panzer(self):
        w = self.w
        for cd, state, code in ((20, {'level': 8}, 'level'), (21, {'isInBattle': True}, 'battle'), (22, {'isBroken': True}, 'broken'),
                                (23, {'locked': True}, 'locked'), (24, {'rentalIsOver': True}, 'locked')):
            w.tank(cd, **state)
            w.click(cd)
            self.assertEqual((w.message(), w.entity.slotCD), (code, 1))
        w.entity.info.allowed = False
        w.click(2)
        self.assertEqual(w.message(), 'filter')
        self.assertEqual(w.setVehicle(), [])

    def test_stufe_in_der_meldung(self):
        self.w.tank(20, level=8)
        self.w.click(20)
        self.assertEqual(self.w.view._tankMessage, {'code': 'level', 'tank': u'Panzer20', 'arg': u'X'})

    def test_bereit_und_countdown(self):
        w = self.w
        w.entity.info.isReady = True
        w.click(2)
        self.assertEqual(w.message(), 'ready')
        w.entity.info.isReady = False
        w.entity.canSet = False
        w.click(3)
        self.assertEqual(w.message(), 'frozen')
        w.entity.canSet = True
        w.entity.flags.inQueue = True
        w.click(2)
        self.assertEqual(w.message(), 'frozen')
        self.assertEqual((w.setVehicle(), w.entity.readyToggles), ([], 0))

    def test_bereit_waehrend_des_wechsels(self):
        w = self.w
        w.click(2)
        w.click(3)
        w.entity.info.isReady = True
        w.answer()
        w.confirm(2)
        w.clock.run(0.5)
        self.assertEqual((w.setVehicle(), w.message()), ([2], 'ready'))

    def test_kommandant_ohne_filterpruefung(self):
        self.w.entity.info.commander = True
        self.w.entity.info.allowed = False
        self.w.click(2)
        self.assertEqual(self.w.setVehicle(), [2])

    def test_kein_slot_dann_einsteigen(self):
        w = self.w
        w.entity.info.isInSlot = False
        w.entity.slotCD = 0
        w.view.mark()
        w.clock.run(0.1)
        w.click(3)
        self.assertEqual((w.setVehicle(), w.message()), ([], 'saved'))
        w.entity.info.isInSlot = True
        w.view.mark()
        w.clock.run(0.1)
        self.assertEqual(w.setVehicle(), [3])

    def test_einsteigen_ohne_klick(self):
        w = self.w
        w.entity.info.isInSlot = False
        w.entity.slotCD = 0
        w.view.mark()
        w.clock.run(0.1)
        w.entity.info.isInSlot = True
        w.view.mark()
        w.clock.run(1)
        self.assertEqual(w.setVehicle(), [])

    def test_aus_dem_slot_geworfen(self):
        w = self.w
        w.click(2)
        w.click(3)
        w.entity.info.isInSlot = False
        w.view.mark()
        w.clock.run(0.1)
        w.answer(False)
        w.clock.run(60)
        self.assertEqual((w.setVehicle(), w.view._switch.active, w.message()), ([2], 0, None))

    def test_slot_gewechselt(self):
        w = self.w
        w.click(2)
        w.entity.info.slotIdx = 5
        w.view.mark()
        w.answer()
        w.confirm(2)
        w.clock.run(1)
        self.assertEqual((w.setVehicle(), w.message()), ([2], None))

    def test_raum_weg_waehrend_des_wechsels(self):
        w = self.w
        w.click(2)
        w.entity.unitID = 0
        w.listeners[0].onPrbEntitySwitched()
        w.clock.run(1)
        self.assertIsNone(w.state['window'])
        w.answer(False)
        w.clock.run(60)
        self.assertEqual(w.setVehicle(), [2])

    def test_wg_auswahl_am_slot(self):
        w = self.w
        ev = sys.modules['gui.shared.events'].CSVehicleSelectEvent('VEHICLE_SELECTED', [2])
        w.bus.handleEvent(ev)
        self.assertEqual(w.setVehicle(), [2])

    def test_in_der_garage_auswaehlen(self):
        w = self.w
        ev = sys.modules['gui.shared.events'].HangarVehicleEvent('SELECT_VEHICLE_IN_HANGAR', {'vehicleInvID': 5003})
        w.bus.handleEvent(ev, scope=1)
        self.assertEqual(w.setVehicle(), [3])

    def test_ohne_raum_nichts(self):
        w = self.w
        w.impl.closeRoom(w.state)
        w.click(2)
        w.clock.run(5)
        self.assertEqual(w.setVehicle(), [])


class Lifecycle(Room):

    def test_oeffnen_schliessen_raeumt_auf(self):
        w = self.w
        before = w.hooks()
        counts = set()
        for _ in range(20):
            w.open()
            counts.add(w.hooks())
            w.click(2)
            w.impl.closeRoom(w.state)
            w.pending = []
            w.current.item = w.vehicles[1]
            self.assertEqual(w.hooks(), before)
        self.assertEqual(len(counts), 1)
        w.clock.run(1)
        self.assertEqual(w.clock.jobs, {})
        self.assertTrue(counts.pop() > before + 5)

    def test_doppelt_oeffnen(self):
        w = self.w
        for _ in range(5):
            w.impl.showRoom(w.state)
        w.clock.run(1)
        self.assertEqual((len(w.windows), len(w.listeners)), (1, 1))

    def test_minimieren_und_wieder_auf(self):
        w = self.w
        w.open()
        w.impl.showRoom(w.state, toggle=True)
        self.assertEqual((w.windows, w.state['window']), ([], None))
        w.open()
        self.assertEqual(len(w.listeners), 1)

    def test_vom_spiel_geschlossen_kommt_wieder(self):
        w = self.w
        w.open()
        base = len(w.wm.onWindowStatusChanged)
        for _ in range(3):
            w.windows[0].destroy()
            self.assertEqual(len(w.wm.onWindowStatusChanged), 1)
            window = type('HangarWindow', (object,), {'layer': fakes.sys.modules['frameworks.wulf'].WindowLayer.SUB_VIEW})()
            w.wm.getWindow = lambda uniqueID: window
            w.wm.onWindowStatusChanged(9, fakes.sys.modules['frameworks.wulf'].WindowStatus.LOADED)
            w.clock.run(1)
            self.assertEqual((len(w.windows), len(w.wm.onWindowStatusChanged)), (1, base))
            w.state['window'].content._EzRoomView__onAction({'action': 'uiReady'})

    def test_verbindung_weg(self):
        w = self.w
        w.open()
        w.dispatcher = None
        w.impl.closeRoom(w.state)
        w.clock.run(60)
        self.assertEqual((w.windows, w.clock.jobs), ([], {}))

    def test_leere_daten(self):
        w = self.w
        w.entity.valid = False
        w.open()
        w.clock.run(2)
        self.assertTrue(w.pushes)


class Performance(Room):

    def timerEvent(self, **extra):
        ctx = {'currentBattle': None, 'enemyClan': None, 'textid': 'x', 'maxLevel': 10, 'isSortie': True, 'dtime': 100, 'peripheryStartTimestamp': 0,
               'forceUpdateBuildings': False, 'isFirstBattle': False, 'clan': None, 'direction': 0, 'matchmakerNextTick': 0}
        ctx.update(extra)
        self.w.bus.handleEvent(sys.modules['gui.shared.events'].StrongholdEvent('STRONGHOLD_ON_TIMER', ctx), scope=2)

    def test_sekundentakt_ohne_neuigkeit(self):
        w = self.w
        view = w.open()
        self.timerEvent()
        w.clock.run(3)
        packs = []
        orig = view._pack
        view._pack = lambda *a, **k: packs.append(1) or orig(*a, **k)
        for _ in range(60):
            w.clock.run(1)
            self.timerEvent()
        self.assertEqual(len(packs), 0)
        w.entity.levels = xrange(8, 9)  # eine Aenderung kommt an
        self.timerEvent()
        self.assertTrue(packs)

    def test_ereignisflut_ein_neubau(self):
        w = self.w
        view = w.open()
        builds = []
        orig = view._build
        view._build = lambda: builds.append(1) or orig()
        for _ in range(50):
            w.listeners[0].onUnitPlayerInfoChanged(None)
        w.clock.run(0.1)
        self.assertEqual(len(builds), 1)

    def test_fremder_kontakt(self):
        w = self.w
        view = w.open()
        user = lambda dbID: type('U', (object,), {'getID': lambda self: dbID})()
        w.clock.run(1)
        w.messengerEvents.users.onUserStatusUpdated(user(4242))
        self.assertFalse(view._dirty)
        w.messengerEvents.users.onUserStatusUpdated(user(100))
        self.assertTrue(view._dirty)


class Actions(Room):

    def do(self, action, **args):
        self.w.view._EzRoomView__onAction(dict(args, action=action))
        return self.w.sent[-1][0] if self.w.sent else None

    def test_alle_aktionen(self):
        w = self.w
        w.open()
        w.entity.info.commander = True
        self.assertEqual(self.do('kick', dbID=900), 'KickPlayerUnitCtx')
        self.assertEqual(self.do('assign', dbID=900, slot=3), 'AssignUnitCtx')
        self.assertEqual(self.do('leaveSlot', dbID=900), 'AssignUnitCtx')
        self.assertEqual(self.do('toggleOpen'), 'ChangeOpenedUnitCtx')
        self.assertEqual(self.do('reserveSelect', id=1, remove=False), 'SetReserveUnitCtx')
        self.assertEqual(self.do('reserveSelect', id=1, remove=True), 'UnsetReserveUnitCtx')
        self.assertEqual(self.do('role', dbID=900, kind='artillery', give=True), 'GiveEquipmentCommanderCtx')
        self.assertEqual(self.do('close'), 'leave')
        self.do('highlight', dbID=900)
        self.assertEqual(w.view._highlight, [2, 3])
        w.entity.info.commander = False
        self.assertEqual(self.do('takeSlot', slot=4), 'AssignUnitCtx')
        self.do('ready')
        self.assertEqual(w.entity.requests, [('doAction', None)])
        for action, args in (('back', {}), ('assignNext', {'dbID': 900}), ('contextMenu', {'dbID': 900}), ('contextMenuName', {'name': u'x'}),
                             ('chooseVehicle', {'cd': 1}), ('unfreeze', {'slot': 1}), ('invite', {}), ('configure', {}), ('searchCancel', {}),
                             ('maintenanceRefresh', {}), ('copyLink', {'url': u'https://x'}), ('chatSend', {'text': u'hallo'}), ('wgTip', {'kind': 'swords'}),
                             ('wgTipHide', {}), ('gridClick', {'x': 0.5, 'y': 0.5}), ('reserveOpen', {'slot': -1}), ('log', {'msg': 'x'}),
                             ('rawView', {'open': False}), ('moveTo', {'x': 1, 'y': 1})):
            self.do(action, **args)

    def test_kick_nur_kommandant(self):
        self.w.open()
        count = len(self.w.sent)
        self.do('kick', dbID=900)
        self.assertEqual(len(self.w.sent), count)

    def test_einstellungen(self):
        w = self.w
        w.open()
        self.do('savePos', x=12, y=34)
        self.do('sort', key='tank', dir=1)
        self.do('sort', target='cand', key='rating', dir=-1)
        self.do('autoReady')
        self.do('saveZoom', zoom=1.25)
        w.impl._settings = None  # Neustart
        self.assertEqual(w.impl.loadSettings(), {'pos': [12, 34], 'sort': {'key': 'tank', 'dir': 1}, 'candSort': {'key': 'rating', 'dir': -1}, 'autoReady': True, 'zoom': 1.25})


class AutoReady(Room):

    def back(self, on):
        w = self.w
        w.open()
        if on:
            w.view._EzRoomView__onAction({'action': 'autoReady'})
        w.state['autoReady'] = {'since': None, 'tried': 0.0}
        for _ in range(10):
            w.view.mark()
            w.clock.run(1)
        return w.entity.readyToggles

    def test_aus(self):
        self.assertEqual(self.back(False), 0)

    def test_an(self):
        self.assertTrue(self.back(True) >= 1)


class OwnWindow(Room):
    # eigenes Fenster mit echtem HTTP; die Spieluhr laeuft nebenbei weiter

    def setUp(self):
        super(OwnWindow, self).setUp()
        w = self.w
        self.browser, self.front = [], []
        big = sys.modules['BigWorld']
        big.wg_openWebBrowser = lambda url: self.browser.append(url) or True
        big.wg_bringWindowToForeground = lambda: self.front.append(1)
        res = sys.modules.get('ResMgr') or fakes._module('ResMgr')
        res.isFile = lambda path: 'fehlt' not in path
        res.openSection = lambda path: type('S', (object,), {'asBinary': 'a url(img://gui/x.png) ' + str(path)})()
        w.open()
        self.act('popout')
        self.popout = w.state['popout']
        self.url = self.browser[0]

    def tearDown(self):
        self.popout.popin()
        self.w.clock.run(3)
        super(OwnWindow, self).tearDown()

    def act(self, action, **args):
        self.w.view._EzRoomView__onAction(dict(args, action=action))

    def ask(self, path, body=None, host=None, base=None):
        # Anfrage im Thread, dabei die Spieluhr weiterdrehen
        import threading
        import time
        import urllib2
        out = []

        def run():
            request = urllib2.Request((base or self.url) + path, body, {'Host': host} if host else {})
            try:
                out.append((200, urllib2.urlopen(request, timeout=20).read()))
            except urllib2.HTTPError as e:
                out.append((e.code, ''))
        thread = threading.Thread(target=run)
        thread.start()
        while thread.is_alive():
            self.w.clock.run(0.05)
            time.sleep(0.005)
        self.w.clock.run(0.3)
        return out[0]

    def data(self, v='0'):
        answer = json.loads(self.ask('data?v=' + v)[1])
        return answer, json.loads(answer['data'] or 'null')

    def hidden(self):
        return json.loads(self.w.pushes[-1])['passive']

    def test_raum_wandert_hin_und_zurueck(self):
        self.assertFalse(self.hidden())  # Browser hat sich noch nicht gemeldet
        answer, data = self.data()
        self.assertEqual((data['passive'], len(data['slots']), self.hidden()), (False, 1, True))
        self.ask('bye', '')
        self.assertFalse(self.hidden())
        self.data()
        self.assertTrue(self.hidden())
        self.ask('action', '{"action": "popin"}')
        self.assertFalse(self.hidden())
        self.assertIsNone(self.w.state['popout'])
        self.assertIsNotNone(self.w.state['window'])

    def test_schalter_im_spiel_holt_zurueck(self):
        self.data()
        self.w.impl.showRoom(self.w.state, toggle=True)
        self.assertFalse(self.hidden())
        self.assertIsNotNone(self.w.state['window'])

    def test_aktionen(self):
        self.data()
        self.ask('action', '{"action": "ready"}')
        self.assertEqual(self.w.entity.requests, [('doAction', None)])
        for name in ('minimize', 'moveTo', 'devReload', 'quatsch'):
            self.ask('action', json.dumps({'action': name}))
        self.assertIsNotNone(self.w.state['window'])
        self.assertEqual(self.front, [])
        self.assertEqual(self.ask('action', 'kein json')[0], 400)

    def test_neue_daten_kommen_an(self):
        answer, data = self.data()
        self.w.tank(2)
        self.w.entity.slotCD = 2
        self.w.view.mark()
        self.w.clock.run(1)
        self.assertEqual(self.data(answer['v'])[1]['slots'][0]['selectedVehicle']['intCD'], 2)

    def test_raum_zu_und_wieder_auf(self):
        answer, data = self.data()
        self.w.impl.closeRoom(self.w.state)
        answer, data = self.data(answer['v'])
        self.assertIsNone(data)
        self.w.open()
        self.assertEqual(len(self.data(answer['v'])[1]['slots']), 1)
        self.assertTrue(self.hidden())

    def test_fremde_kommen_nicht_rein(self):
        root = self.url.rsplit('/', 2)[0] + '/'
        self.assertEqual(self.ask('', base=root)[0], 403)
        self.assertEqual(self.ask('data?v=0', base=root + '0' * 32 + '/')[0], 403)
        self.assertEqual(self.ask('', host='boese.example')[0], 403)
        for path in ('img/gui/../scripts/x.png', 'img/scripts/x.png', 'img/gui/x.xml', 'img/gui/fehlt.png'):
            self.assertEqual(self.ask(path)[0], 404, path)
        self.assertEqual(self.ask('img/gui/x.png')[0], 200)

    def test_dateien(self):
        self.assertIn('popout.js', self.ask('')[1])
        self.assertIn('url(img/gui/x.png)', self.ask('style.css')[1])


class DevMode(Room):

    def test_oberflaeche_aus_dem_projekt(self):
        self.w.impl.DEV = {'src': os.path.join(fakes.ROOT, 'src')}
        data = json.loads(self.w.impl._devUI())
        self.assertIn('#0E1116', data['css'])
        self.assertNotIn('$', data['css'])
        self.assertIn('engine.whenReady', data['js'])


class OldSettings(Room):
    settings = '{"pos": [5, 6], "sort": {"key": "clan", "dir": 1}, "autoReady": true, "eigenes": 7}'

    def test_bleiben(self):
        self.w.open()
        data = json.loads(self.w.pushes[-1])
        self.assertEqual((data['pos'], data['autoReady'], data['settings']['eigenes']), ([5, 6], True, 7))


class StrangeSettings(Room):
    settings = '{"pos": "links", "sort": 3, "zoom": "gross", "autoReady": true}'

    def test_schlechte_werte(self):
        self.w.open()
        self.assertEqual(self.w.impl.loadSettings(), {'autoReady': True})


class BrokenSettings(Room):
    settings = '{"pos": [1,'
    expectErrors = True

    def test_kaputte_datei(self):
        self.w.open()
        self.assertEqual(self.w.impl.loadSettings(), {})
        self.assertTrue(self.w.pushes)

    def test_absturz_beim_speichern(self):
        name = 'mods/configs/ez_room/settings.json'
        os.remove(name)
        with open(name + '.tmp', 'w') as f:
            f.write('{"pos": [3, 4]}')
        self.assertEqual(self.w.impl.loadSettings(), {'pos': [3, 4]})


if __name__ == '__main__':
    logging.basicConfig(level=logging.CRITICAL)
    unittest.main()
