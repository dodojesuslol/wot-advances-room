# -*- coding: utf-8 -*-
# Nachgebaute Spiel-Schnittstellen fuer die Tests (Python 2.7). Nur das Verhalten, das der Raum
# braucht; die Regeln (Anfragen, Bestaetigung) sind aus WGs Skripten von 2.4.2.2 abgelesen.
import imp
import os
import sys
import tempfile
import types

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src', 'res', 'scripts', 'client')


class Any(object):
    # nimmt alles an: Aufruf, Attribut, Index
    def __init__(self, name='any'):
        self.__dict__['_name'] = name

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        value = Any(name)
        self.__dict__[name] = value
        return value

    def __call__(self, *args, **kwargs):
        return Any(self._name + '()')

    def __getitem__(self, key):
        return Any(self._name)

    def __iter__(self):
        return iter(())

    def __or__(self, other):
        return self

    def __mod__(self, other):
        return self

    def __lt__(self, other):
        return False

    def __nonzero__(self):
        return True

    def __repr__(self):
        return '<%s>' % self._name


class Event(list):
    def __call__(self, *args, **kwargs):
        for fn in self[:]:
            fn(*args, **kwargs)

    def __iadd__(self, fn):
        if fn not in self:
            self.append(fn)
        return self

    def __isub__(self, fn):
        if fn in self:
            self.remove(fn)
        return self


class Bus(object):
    def __init__(self):
        self.handlers = {}

    def addListener(self, name, fn, scope=0, **kwargs):
        self.handlers.setdefault((scope, name), []).append(fn)

    def removeListener(self, name, fn, scope=0):
        self.handlers[(scope, name)].remove(fn)

    def handleEvent(self, event, scope=0):
        for fn in list(self.handlers.get((scope, getattr(event, 'type', None)), [])):
            fn(event)

    def count(self):
        return sum(len(v) for v in self.handlers.values())


class Clock(object):
    # BigWorld.callback mit eigener Uhr
    def __init__(self):
        self.now = 1000.0
        self.jobs = {}
        self.nextID = 1

    def callback(self, seconds, fn):
        self.nextID += 1
        self.jobs[self.nextID] = (self.now + seconds, self.nextID, fn)
        return self.nextID

    def cancel(self, jobID):
        if jobID not in self.jobs:
            raise ValueError('callback %s unknown' % jobID)
        del self.jobs[jobID]

    def run(self, seconds):
        end = self.now + seconds
        while self.jobs:
            when, jobID, fn = min(self.jobs.values())
            if when > end:
                break
            del self.jobs[jobID]
            self.now = max(self.now, when)
            fn()
        self.now = end


class Vehicle(object):
    def __init__(self, cd, level=10, **state):
        self.intCD = self.intCompactDescr = cd
        self.invID = cd + 5000
        self.level = level
        self.shortUserName = 'Panzer%d' % cd
        self.isInBattle = self.isBroken = self.rentalIsOver = self.lockMode = self.locked = False
        self.isDisabledInRoaming = self.isDisabledInPremIGR = self.isRotationGroupLocked = False
        self.activeInNationGroup = True
        self.__dict__.update(state)

    isAlive = property(lambda self: not self.isBroken and not self.locked and not self.isInBattle)

    def isGroupReady(self):
        return True, ''

    def hasLockMode(self):
        return self.lockMode


class Flags(object):
    inQueue = inArena = False

    def isInQueue(self):
        return self.inQueue

    def isInArena(self):
        return self.inArena

    def isLocked(self):
        return False

    def isExternalLegionariesMatchingChanged(self):
        return False


class PlayerInfo(object):
    dbID = 100
    isReady = False
    isInSlot = True
    slotIdx = 1
    commander = False
    allowed = True

    def __init__(self):
        self.unit = self

    def isCommander(self):
        return self.commander

    def isInArena(self):
        return False

    def getRoster(self):
        return self

    def checkVehicle(self, cd, slot):
        return self.allowed, 0

    def getSlotsToVehicles(self, force):
        return {1: [1, 2]}

    def getAvailableSlots(self, force):
        return [2, 3]


class Entity(object):
    # Raum + Server: SET_VEHICLE wird gemerkt und erst mit answer()/confirm() beantwortet
    def __init__(self, world):
        self.world = world
        self.info = PlayerInfo()
        self.flags = Flags()
        self.slotCD = 1
        self.unitID = 7
        self.canSet = True
        self.valid = True
        self.levels = xrange(10, 11)
        self.requests = []
        self.readyToggles = 0

    def isStrongholdSettingsValid(self):
        return self.valid

    def getFunctionalFlags(self):
        return 3

    def getID(self):
        return self.unitID

    def getPlayerInfo(self, dbID=None):
        return self.info

    def getPlayers(self):
        return {100: self.info, 900: self.info}

    def getFlags(self):
        return self.flags

    def getPermissions(self):
        entity = self

        class P(Any):
            def canSetVehicle(self):
                return entity.canSet and not entity.info.isReady

            def canChangeUnitState(self):
                return entity.info.commander

            def canSendInvite(self):
                return True

            def canChangeExtraEquipmentRole(self):
                return False
        return P()

    def getRosterSettings(self):
        entity = self

        class R(object):
            def getLevelsRange(self):
                return entity.levels
        return R()

    def getVehiclesInfo(self):
        cd = self.slotCD

        class V(object):
            vehTypeCD = cd

            def isEmpty(self):
                return not cd
        return [V()]

    def getSlotFilters(self):
        return {}

    def togglePlayerReadyAction(self, chain):
        self.readyToggles += 1

    def doAction(self, action=None):
        self.requests.append(('doAction', None))

    def isCommander(self):
        return self.info.commander

    def resetPlayerReadiness(self):
        pass

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        return Any(name)


class Ctx(object):
    kind = ''

    def __init__(self, *args, **kwargs):
        self.args, self.kwargs = args, kwargs


class World(object):
    pass


def _module(name, **attrs):
    parts = name.split('.')
    for i in range(1, len(parts) + 1):
        part = '.'.join(parts[:i])
        if part not in sys.modules or not isinstance(sys.modules[part], FakeModule):
            sys.modules[part] = FakeModule(part)
        if i > 1:
            setattr(sys.modules['.'.join(parts[:i - 1])], parts[i - 1], sys.modules[part])
    for key, value in attrs.items():
        setattr(sys.modules[name], key, value)
    return sys.modules[name]


class FakeModule(types.ModuleType):
    __path__ = []

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        value = Any(name)
        setattr(self, name, value)
        return value


class Importer(object):
    ROOTS = ('gui', 'helpers', 'skeletons', 'messenger', 'frameworks', 'constants', 'CurrentVehicle', 'UnitBase',
             'nation_change', 'account_helpers', 'chat_shared', 'adisp', 'PlayerEvents', 'ArenaType', 'ResMgr',
             'BigWorld', 'Event', 'advances_picker')

    def find_module(self, name, path=None):
        return self if name.split('.')[0] in self.ROOTS else None

    def load_module(self, name):
        return _module(name)


def _adisp(fn):
    # adisp_process: yield liefert das Ergebnis per Rueckruf
    def run(*args, **kwargs):
        gen = fn(*args, **kwargs)

        def step(value):
            try:
                task = gen.send(value)
            except StopIteration:
                return
            task(step)
        step(None)
    return run


def makeWorld(settings=None):
    # frische Spielwelt + frisch geladenes impl; Arbeitsordner = leerer Spielordner
    for name in list(sys.modules):
        if isinstance(sys.modules[name], FakeModule):
            del sys.modules[name]
    if not any(isinstance(i, Importer) for i in sys.meta_path):
        sys.meta_path.insert(0, Importer())
    w = World()
    w.folder = tempfile.mkdtemp(prefix='ezroom')
    os.chdir(w.folder)
    if settings is not None:
        os.makedirs('mods/configs/ez_room')
        with open('mods/configs/ez_room/settings.json', 'w') as f:
            f.write(settings)
    w.clock = Clock()
    w.bus = Bus()
    w.vehicles = {}
    w.pending = []       # offene SET_VEHICLE-Anfragen: (cd, callback)
    w.sent = []          # alle Anfragen in Reihenfolge: (Art, Argumente)
    w.pushes = []
    w.listeners = []
    w.entity = Entity(w)
    w.windows = []

    _module('BigWorld', callback=w.clock.callback, cancelCallback=w.clock.cancel, player=lambda: None, serverTime=lambda: w.clock.now)
    _module('Event', Event=Event)
    _module('adisp', adisp_process=_adisp)

    class ViewModel(object):
        def __init__(self, **kwargs):
            self.strings = {}
            self._initialize()

        def _initialize(self):
            pass

        def _addStringProperty(self, name, value):
            pass

        def _addCommand(self, name):
            return Event()

        def _setString(self, index, value):
            self.strings[index] = value
            if index == 0:
                w.pushes.append(value)

    class ViewSettings(object):
        def __init__(self, layoutID, flags=0, model=None):
            self.model = model

    _module('frameworks.wulf', ViewModel=ViewModel, ViewSettings=ViewSettings)

    class ViewImpl(object):
        def __init__(self, settings):
            self._model = settings.model
            self.window = None

        def getViewModel(self):
            return self._model

        def getParentWindow(self):
            return self.window

        def _onLoading(self, *args, **kwargs):
            for event, fn in self._getEvents():
                event += fn

        def _onLoaded(self, *args, **kwargs):
            pass

        def _finalize(self):
            pass

    _module('gui.impl.pub', ViewImpl=ViewImpl)

    class Window(object):
        uniqueID = 1

        def __init__(self, *args, **kwargs):
            self.content = kwargs.get('content')
            self.content.window = self

        def load(self):
            w.windows.append(self)
            self.content._onLoading()
            self.content._onLoaded()

        def destroy(self):
            if self in w.windows:
                w.windows.remove(self)
                self.content._finalize()

        def move(self, x, y):
            pass

    _module('gui.impl.pub.window_impl', WindowImpl=Window)
    _module('gui.impl.pub.lobby_window', LobbyWindow=Window, LobbyNotificationWindow=type('N', (object,), {}))

    class IGlobalListener(object):
        pass

    _module('gui.prb_control.entities.listener', IGlobalListener=IGlobalListener)
    flags = type('FUNCTIONAL_FLAG', (object,), {'UNIT': 1, 'STRONGHOLD': 2})
    _module('gui.prb_control.settings', FUNCTIONAL_FLAG=flags)

    class Dispatcher(object):
        def getEntity(self):
            return w.entity

        def addListener(self, listener):
            w.listeners.append(listener)

        def removeListener(self, listener):
            w.listeners.remove(listener)

        def sendPrbRequest(self, ctx):
            def task(callback):
                w.sent.append((type(ctx).__name__, ctx.args, ctx.kwargs))
                if type(ctx).__name__ == 'SetVehicleUnitCtx':
                    w.pending.append((ctx.kwargs['vTypeCD'], callback))
                else:
                    callback(True)
            return task

        def doLeaveAction(self, ctx):
            return lambda callback: (w.sent.append(('leave', (), ctx.kwargs)), callback(True))

    w.dispatcher = Dispatcher()
    _module('gui.prb_control.dispatcher', g_prbLoader=type('L', (object,), {'getDispatcher': lambda self: w.dispatcher})())
    for name in ('SetVehicleUnitCtx', 'AssignUnitCtx', 'KickPlayerUnitCtx', 'ChangeOpenedUnitCtx'):
        _module('gui.prb_control.entities.base.unit.ctx', **{name: type(name, (Ctx,), {})})
    for name in ('GiveEquipmentCommanderCtx', 'SetReserveUnitCtx', 'UnsetReserveUnitCtx'):
        _module('gui.prb_control.entities.stronghold.unit.ctx', **{name: type(name, (Ctx,), {})})
    _module('gui.prb_control.entities.base.ctx', LeavePrbAction=type('LeavePrbAction', (Ctx,), {}))
    _module('UnitBase', UNIT_SLOT=type('UNIT_SLOT', (object,), {'REMOVE': -2}))
    _module('account_helpers', getAccountDatabaseID=lambda: 100)

    events = _module('gui.shared.events')
    _module('gui.shared', g_eventBus=w.bus, events=events)
    for cls, names in (('StrongholdEvent', ['STRONGHOLD_ON_TIMER']), ('CoolDownEvent', ['PREBATTLE']),
                       ('FightButtonEvent', ['FIGHT_BUTTON_UPDATE']), ('HideWindowEvent', ['HIDE_UNIT_WINDOW', 'HIDE_VEHICLE_SELECTOR_WINDOW']),
                       ('CSVehicleSelectEvent', ['VEHICLE_SELECTED']), ('HangarVehicleEvent', ['SELECT_VEHICLE_IN_HANGAR']),
                       ('ChannelCarouselEvent', ['OPEN_BUTTON_CLICK', 'ON_WINDOW_CHANGE_OPEN_STATE']), ('PreBattleChannelEvent', ['REQUEST_TO_REMOVE_PRE_BATTLE_CHANNEL'])):
        def init(self, type=None, ctx=None, clientID=None, *args, **kwargs):
            self.type, self.ctx, self.clientID = type, ctx, clientID
        setattr(events, cls, type(cls, (object,), dict(((n, n) for n in names), __init__=init)))
    _module('gui.shared.event_bus', EVENT_BUS_SCOPE=type('S', (object,), {'DEFAULT': 0, 'LOBBY': 1, 'STRONGHOLD': 2}), EventPriority=Any())
    _module('messenger.ext.channel_num_gen', getClientID4Prebattle=lambda kind: 55)
    sys.modules['messenger.ext'].channel_num_gen = sys.modules['messenger.ext.channel_num_gen']

    class Holder(object):
        pass
    messengerEvents = Holder()
    messengerEvents.users, messengerEvents.voip, messengerEvents.serviceChannel = Holder(), Holder(), Holder()
    for name in ('onUsersListReceived', 'onUserActionReceived', 'onUserStatusUpdated'):
        setattr(messengerEvents.users, name, Event())
    messengerEvents.voip.onPlayerSpeaking = Event()
    messengerEvents.serviceChannel.onChatMessageReceived = Event()
    _module('messenger.proto.events', g_messengerEvents=messengerEvents)
    w.messengerEvents = messengerEvents

    class CurrentVehicle(object):
        def __init__(self):
            self.onChanged = Event()
            self.item = None

        def isPresent(self):
            return self.item is not None

        def selectVehicle(self, invID):
            # wie WG: sofort umgestellt, onChanged erst 0,2 s spaeter
            item = w.vehicles.get(invID - 5000)
            if item is self.item:
                return
            self.item = item
            w.clock.callback(0.2, self.onChanged)
    w.current = CurrentVehicle()
    _module('CurrentVehicle', g_currentVehicle=w.current)

    class Items(object):
        def getItemByCD(self, cd):
            return w.vehicles[cd]

        def getVehicle(self, invID):
            return w.vehicles.get(invID - 5000)

        def __getattr__(self, name):
            return Any(name)

    cache = Holder()
    cache.items, cache.onSyncCompleted = Items(), Event()
    core = Holder()
    core.onSettingsChanged = Event()
    loader = Holder()
    loader.windowsManager = Holder()
    loader.windowsManager.onWindowStatusChanged = Event()
    loader.windowsManager.getWindow = lambda uniqueID: None
    loader.windowsManager.findWindows = lambda fn: []
    w.cache, w.core, w.wm = cache, core, loader.windowsManager
    names = {}
    for module, name, value in (('skeletons.gui.shared', 'IItemsCache', cache), ('skeletons.account_helpers.settings_core', 'ISettingsCore', core),
                                ('skeletons.gui.impl', 'IGuiLoader', loader)):
        cls = type(name, (object,), {})
        names[cls] = value
        _module(module, **{name: cls})
    _module('helpers', getClientLanguage=lambda: 'de', int2roman=lambda n: ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][n])
    _module('helpers.dependency', instance=lambda cls: names.get(cls) or Any())
    sys.modules['helpers'].dependency = sys.modules['helpers.dependency']
    _module('helpers.i18n', makeString=lambda key, *a, **k: key if isinstance(key, str) else 'text')
    _module('gui.impl.gen', R=Any('R'))

    def slots(entity, unitID, maxPlayerCount=15):
        return True, [{'player': {'dbID': 100, 'userName': 'ich'}, 'selectedVehicle': {'intCD': entity.slotCD}}]
    _module('gui.Scaleform.daapi.view.lobby.fortifications.vo_converters', makeStrongholdsSlotsVOs=slots)
    rally = _module('gui.Scaleform.daapi.view.lobby.rally.vo_converters', MAX_PLAYER_COUNT_ALL=15)
    rally.makeFortClanBattleRoomVO = lambda *args, **kwargs: {'args': repr(args[1:]), 'headerDescr': 'x'}
    sys.modules['gui.Scaleform.daapi.view.lobby.rally'].vo_converters = rally
    _module('gui.prb_control.entities.base.cooldown', getPrbRequestCoolDown=lambda kind: 0)
    _module('nation_change.nation_change_helpers', hasNationGroup=lambda cd: False, iterVehTypeCDsInNationGroup=lambda cd: iter([cd]))

    path = os.environ.get('EZ_IMPL') or os.path.join(SRC, 'ez_room', 'impl.py')
    sys.dont_write_bytecode = True
    w.impl = imp.load_source('ez_room_impl_test', path)
    w.impl._layoutID = lambda: 1
    w.impl._blockingWindow = lambda ignore: None
    w.impl._wgWindowIDs = lambda ignore: set()

    class Time(object):
        time = staticmethod(lambda: w.clock.now)
    w.impl.time = Time
    w.state = {}
    package = types.ModuleType('ez_room')
    package.__path__ = [os.path.join(SRC, 'ez_room')]
    sys.modules['ez_room'] = package
    sys.modules.pop('ez_room.popout', None)

    def tank(cd, **state):
        w.vehicles[cd] = Vehicle(cd, **state)
        return w.vehicles[cd]
    w.tank = tank
    for cd in (1, 2, 3, 4):
        tank(cd)
    w.current.item = w.vehicles[1]

    def click(cd):
        # Karussell-Klick: erst WG, dann der Haken des Loaders
        w.current.selectVehicle(cd + 5000)
        w.impl.onVehicleClick(w.state)
    w.click = click

    def confirm(cd):
        # Server meldet den Panzer im Slot; WG stellt dabei auch die Garage um (entity.unit_onUnitVehicleChanged)
        w.entity.slotCD = cd
        w.current.selectVehicle(cd + 5000)
        for listener in list(w.listeners):
            listener.onUnitVehiclesChanged(100, [])
    w.confirm = confirm

    def answer(ok=True):
        cd, callback = w.pending.pop(0)
        callback(ok)
        return cd
    w.answer = answer

    def openRoom():
        w.impl.showRoom(w.state)
        w.clock.run(0.1)
        w.view = w.state['window'].content
        w.view._EzRoomView__onAction({'action': 'uiReady'})
        return w.view
    w.open = openRoom
    w.setVehicle = lambda: [kwargs['vTypeCD'] for name, args, kwargs in w.sent if name == 'SetVehicleUnitCtx']
    w.message = lambda: (w.view._tankMessage or {}).get('code')

    def hooks():
        # alle Anmeldungen, die ein offener Raum haelt
        events_ = [w.current.onChanged, cache.onSyncCompleted, core.onSettingsChanged, w.wm.onWindowStatusChanged, messengerEvents.voip.onPlayerSpeaking]
        events_ += [getattr(messengerEvents.users, n) for n in ('onUsersListReceived', 'onUserActionReceived', 'onUserStatusUpdated')]
        return w.bus.count() + len(w.listeners) + sum(len(e) for e in events_)
    w.hooks = hooks
    return w
