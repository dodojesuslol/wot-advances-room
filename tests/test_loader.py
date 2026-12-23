# -*- coding: utf-8 -*-
# Loader (mod_ez_room.py) + fertiges Paket: python2.7 tests/test_loader.py [paket.wotmod]
import imp
import logging
import marshal
import os
import sys
import unittest
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import fakes

logging.getLogger('EZ_ROOM').addHandler(logging.NullHandler())
PACKAGE = os.path.abspath(sys.argv.pop()) if len(sys.argv) > 1 and sys.argv[-1].endswith('.wotmod') else None


class Loader(unittest.TestCase):

    def setUp(self):
        w = self.w = fakes.makeWorld()
        self.wgRoom = []
        test = self

        class EventDispatcher(object):
            def __getattr__(self, name):
                return fakes.Any(name)

            def showStrongholdsWindow(self):
                test.wgRoom.append(1)
        self.dispatcher = EventDispatcher()
        fakes._module('gui.prb_control.events_dispatcher', EventDispatcher=EventDispatcher, g_eventDispatcher=self.dispatcher)

        class Inventory(object):
            def _VehicleInventoryPresenter__onSelectVehicle(self, vehId):
                w.current.selectVehicle(int(vehId['id']))

        class Old(object):
            def selectVehicle(self, invID):
                w.current.selectVehicle(invID)
        self.garage, self.oldGarage = Inventory(), Old()
        fakes._module('gui.impl.lobby.hangar.presenters.vehicle_inventory_presenter', VehicleInventoryPresenter=Inventory)
        fakes._module('gui.Scaleform.daapi.view.common.vehicle_carousel.carousel_environment', CarouselEnvironment=Old)
        fakes._module('gui.Scaleform.daapi.view.lobby.fortifications.stronghold_battle_room_window',
                      StrongholdBattleRoomWindow=type('W', (object,), {'_dispose': lambda self: None}))
        self.player = type('P', (object,), {})()
        for name in ('onAvatarBecomePlayer', 'onAccountBecomeNonPlayer', 'onDisconnected', 'onAvatarReady', 'onArenaPeriodChange'):
            setattr(self.player, name, fakes.Event())
        fakes._module('PlayerEvents', g_playerEvents=self.player)
        for name in ('ez_room', 'ez_room.impl'):
            sys.modules.pop(name, None)
        package = fakes.types.ModuleType('ez_room')
        package.__path__, package.impl = [], w.impl
        sys.modules['ez_room'], sys.modules['ez_room.impl'] = package, w.impl
        self.mod = imp.load_source('mod_ez_room_test', os.path.join(fakes.SRC, 'gui', 'mods', 'mod_ez_room.py'))
        w.state = self.mod._state

    def show(self):
        self.dispatcher.showStrongholdsWindow()
        self.w.clock.run(0.1)
        window = self.w.state['window']
        if window is not None:
            window.content._EzRoomView__onAction({'action': 'uiReady'})
        return window

    def test_raum_statt_wg(self):
        self.assertIsNotNone(self.show())
        self.assertEqual(self.wgRoom, [])

    def test_ohne_raum_wg(self):
        self.w.entity.unitID = 0
        self.assertIsNone(self.show())
        self.assertEqual(self.wgRoom, [1])

    def test_karussell_neu_und_alt(self):
        w = self.w
        self.show()
        self.garage._VehicleInventoryPresenter__onSelectVehicle({'id': 5002})
        self.assertEqual(w.setVehicle(), [2])
        w.answer()
        w.confirm(2)
        w.clock.run(1)
        self.oldGarage.selectVehicle(5003)
        self.assertEqual(w.setVehicle(), [2, 3])

    def test_karussell_ohne_raum_normal(self):
        self.garage._VehicleInventoryPresenter__onSelectVehicle({'id': 5002})
        self.assertEqual((self.w.current.item.intCD, self.w.setVehicle()), (2, []))

    def test_gefecht_und_verbindung_schliessen(self):
        for event in (self.player.onAvatarBecomePlayer, self.player.onDisconnected, self.player.onAccountBecomeNonPlayer):
            self.show()
            event()
            self.assertEqual((self.w.windows, self.w.state['window']), ([], None))
        self.show()  # danach geht es wieder
        self.assertEqual((len(self.w.windows), len(self.w.listeners)), (1, 1))

    def test_wg_raum_knopf(self):
        self.show().content._EzRoomView__onAction({'action': 'wgRoom'})
        self.w.clock.run(1)
        self.assertEqual((self.wgRoom, self.w.windows), ([1], []))

    def test_oberflaeche_meldet_sich_nicht(self):
        self.dispatcher.showStrongholdsWindow()
        self.w.clock.run(7)
        self.assertEqual((self.wgRoom, self.w.windows), ([1], []))

    def test_kein_dateizugriff_im_gefecht(self):
        self.mod._impl()
        reads = []
        self.mod._devConfig = lambda: reads.append(1)
        for _ in range(50):
            self.player.onArenaPeriodChange(1, 0, 0)
        self.assertEqual(reads, [])


@unittest.skipUnless(PACKAGE, 'kein Paket angegeben')
class Package(unittest.TestCase):

    def test_aufbau(self):
        z = zipfile.ZipFile(PACKAGE)
        self.assertIsNone(z.testzip())
        names = z.namelist()
        self.assertEqual(set(i.compress_type for i in z.infolist()), set([zipfile.ZIP_STORED]))
        self.assertEqual(len(names), len(set(names)))
        for name in ('meta.xml', 'res/scripts/client/gui/mods/mod_ez_room.pyc', 'res/scripts/client/ez_room/impl.pyc', 'res/scripts/client/ez_room/__init__.pyc',
                     'res/gui/gameface/mods/ez_room/index.html', 'res/gui/gameface/mods/ez_room/boot.js', 'res/gui/gameface/mods/ez_room/app.js',
                     'res/gui/gameface/mods/ez_room/style.css', 'res/gui/gen_resources/ez_room.json'):
            self.assertIn(name, names)
        self.assertFalse([n for n in names if n.endswith('.py') or 'test' in n.lower()])
        for name in names:  # alle Ordner einzeln eingetragen
            if '/' in name.rstrip('/'):
                self.assertIn(name.rstrip('/').rsplit('/', 1)[0] + '/', names)
        for name in names:
            if name.endswith('.pyc'):
                data = z.read(name)
                self.assertEqual(data[:4], imp.get_magic())
                marshal.loads(data[8:])
        css = z.read('res/gui/gameface/mods/ez_room/style.css').decode('utf-8')
        self.assertNotIn('$', css)
        self.assertIn('#0D0D0D', css)


if __name__ == '__main__':
    logging.disable(logging.CRITICAL)
    unittest.main()
