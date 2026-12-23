# -*- coding: utf-8 -*-
# Zahlen im Nachbau (nicht im Spiel): python2.7 tests/compare.py; alte Fassung: EZ_IMPL=<datei> ...
import logging, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import fakes
logging.getLogger('EZ_ROOM').addHandler(logging.NullHandler())
logging.disable(logging.CRITICAL)


def click(w, cd):
    w.current.selectVehicle(cd + 5000)
    if hasattr(w.impl, 'onVehicleClick'):
        w.impl.onVehicleClick(w.state)


def world():
    w = fakes.makeWorld()
    view = w.open()
    w.clock.run(3)
    return w, view


# 1. fuenf Klicks im Abstand von 0,3 s, Server braucht je 1 s
w, view = world()
most = 0
for step in range(80):
    if step % 3 == 0 and step < 15:
        click(w, [2, 3, 4, 2, 3][step // 3])
    if step % 10 == 9 and w.pending:
        w.confirm(w.answer())
    most = max(most, len(w.pending))
    w.clock.run(0.1)
print '5 schnelle Klicks (Wunsch: 3): %d Anfragen, hoechstens %d gleichzeitig, am Ende im Slot: %d' % (len(w.setVehicle()), most, w.entity.slotCD)

# 2. ein Klick waehrend der Bestaetigung des vorigen
w, view = world()
click(w, 2)
w.clock.run(1)
cd = w.answer()
click(w, 3)
w.clock.run(0.1)
w.confirm(cd)
for _ in range(5):
    w.clock.run(1)
    if w.pending:
        w.confirm(w.answer())
print 'Klick kurz vor der Bestaetigung (Wunsch: 3): im Slot %d' % w.entity.slotCD

# 3. eine Minute offener Raum, WG meldet sich jede Sekunde
w, view = world()
ctx = {'currentBattle': None, 'enemyClan': None, 'textid': 'x', 'maxLevel': 10, 'isSortie': True, 'dtime': 100, 'peripheryStartTimestamp': 0,
       'forceUpdateBuildings': False, 'isFirstBattle': False, 'clan': None, 'direction': 0, 'matchmakerNextTick': 0}
event = sys.modules['gui.shared.events'].StrongholdEvent('STRONGHOLD_ON_TIMER', ctx)
w.bus.handleEvent(event, scope=2)
packs, orig = [], view._pack
view._pack = lambda *a, **k: packs.append(1) or orig(*a, **k)
for _ in range(60):
    w.clock.run(1)
    w.bus.handleEvent(event, scope=2)
print '60 s offener Raum ohne Aenderung: Daten %d x zusammengestellt' % len(packs)

# 4. 100 fremde Kontakte gehen on-/offline (Raum ist je ein Bild lang ruhig)
w, view = world()
builds, orig = [], view._build
view._build = lambda: builds.append(1) or orig()
for i in range(100):
    w.messengerEvents.users.onUserStatusUpdated(type('U', (object,), {'getID': lambda self: 5000})())
    w.clock.run(0.02)
print '100 fremde Kontakte on-/offline: %d Neubauten' % len(builds)
