# Schreibt FUNKTIONEN.md neu (Zeilennummern aus dem Code): python3 tools/funktionen.py
import os, re
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILES = {'impl': 'src/res/scripts/client/ez_room/impl.py', 'mod': 'src/res/scripts/client/gui/mods/mod_ez_room.py', 'app': 'src/res/gui/gameface/mods/ez_room/app.js'}
text = {k: open(os.path.join(ROOT, v), encoding='utf-8').read().splitlines() for k, v in FILES.items()}


def where(ref):
    # "impl:_pickVehicle" = Funktion, "impl:'takeSlot'" = Zweig der Aktion
    f, name = ref.split(':', 1)
    if name.startswith("'"):
        pat = r"action (==|in) .*" + re.escape(name)
    elif f == 'app':
        pat = r'(function |const |let )' + re.escape(name) + r'\b|' + re.escape(name)
    else:
        pat = r'(def|class) ' + re.escape(name) + r'\b'
    for i, line in enumerate(text[f], 1):
        if re.search(pat, line):
            return '%s:%d' % (os.path.basename(FILES[f]), i)
    raise SystemExit('nicht gefunden: ' + ref)


T = [
('Raum öffnen und schließen', [
 ('Raum statt WG-Raum', 'WG will sein Raumfenster zeigen (beitreten, Einladung, zurück aus dem Gefecht)', 'EZ ROOM öffnet sich; außerhalb eines Raums öffnet WG sein eigenes Fenster', 'mod:_showStrongholdsWindow impl:showRoom'),
 ('Umschalten über die Chat-Leiste', 'Klick auf den Raum unten in der Leiste', 'offen → minimieren, minimiert → öffnen', 'mod:_onCarouselClick'),
 ('Minimieren', 'Knopf „–“', 'Raum weg, man bleibt im Raum', "impl:'minimize'"),
 ('Schließen', 'Knopf „X“', 'WGs Rückfrage zum Verlassen; während einer Suche kein X', "impl:'close'"),
 ('Zurück', 'Link „‹ …“ im Kopf', 'zurück zur Raumliste mit WGs Rückfrage', "impl:'back'"),
 ('WG-Raum', 'Knopf „WG-Raum“', 'WGs Original für diesen Raum; nach dessen Schließen wieder EZ ROOM', "impl:'wgRoom' mod:_onWgWindowDispose"),
 ('Mods-Liste', 'Eintrag „EZ ROOM for ADV“', 'EZ ROOM wieder einschalten und zeigen', 'mod:_toggle'),
 ('Automatisch schließen', 'Raum verlassen, Gefecht, Verbindung weg', 'Fenster schließt, alle Anmeldungen und Timer enden', 'mod:_onRemoveChannel mod:_closeRoom impl:_finalize'),
 ('Wieder da mit der Garage', 'Spiel schließt das Fenster (z. B. Fahrzeugansicht)', 'Raum kommt zurück, sobald die Garage lädt', 'impl:armReopen'),
 ('Rückfall auf WGs Raum', 'Fehler, Oberfläche meldet sich 6 s nicht, Absturz beim Öffnen', 'WGs Raum öffnet sich', 'mod:_fallback mod:_setGuard'),
 ('Verschieben', 'Titelleiste ziehen', 'Raum folgt der Maus, Position wird gespeichert', "app:wdrag impl:'savePos'"),
 ('Größe ändern', 'Ecke unten rechts ziehen; Doppelklick = Originalgröße', 'der ganze Raum wächst oder schrumpft (70 bis 200 %, höchstens Bildschirmgröße), wird gespeichert', "app:zdrag impl:'saveZoom'"),
 ('Eigenes Fenster', 'Knopf „Eigenes Fenster“ in der Titelleiste; zurück mit „Zurück ins Spiel“, Fenster schließen oder dem WG-Kanalknopf', 'der Raum läuft im Browser weiter (nur auf diesem PC erreichbar), im Spiel ist er so lange versteckt', "app:POPOUT impl:_openPopout"),
 ('Garage bleibt bedienbar', 'immer', 'nur die Raumfläche nimmt Mausklicks an', 'app:updateInputArea'),
]),
('Panzerwahl', [
 ('Panzer aus dem Karussell', 'Klick auf einen Panzer in der Garage', 'Panzer kommt in den eigenen Platz. Immer nur eine Anfrage; der letzte Klick gewinnt', 'mod:_vehicleClick impl:_pickVehicle impl:_VehicleSwitch'),
 ('Panzer aus anderen Menüs', '„In der Garage auswählen“ (Forschungsbaum, Kontextmenü)', 'wie ein Karussell-Klick', 'impl:__onSelectInHangar'),
 ('WGs Panzerauswahl', 'Klick auf den Panzer im eigenen Platz', 'WGs Auswahlfenster (oder EZ TANK PICKER)', 'impl:_chooseVehicle impl:__onVehicleSelected'),
 ('Klick ohne Platz', 'Karussell-Klick, solange man keinen Platz hat', 'Panzer wird gemerkt und beim Einsteigen gesetzt', 'impl:_checkSlots'),
 ('Meldungen', 'Panzer nicht erlaubt oder abgelehnt', 'Text mit Grund über „Bereit“, der alte Panzer bleibt', 'impl:_pickProblem impl:_say app:TANK_TEXTS'),
]),
('Team und Freiwillige', [
 ('Platz nehmen', 'Klick auf einen freien Platz', 'man sitzt auf dem Platz', "impl:'takeSlot'"),
 ('Platz verlassen / Raus', 'Knopf in der Zeile', 'Spieler geht zu den Freiwilligen', "impl:'leaveSlot'"),
 ('Freiwilligen setzen', 'Kommandant: Klick', 'nächster freier erlaubter Platz', 'impl:_assignNext'),
 ('Freiwilligen ziehen', 'Kommandant: auf einen Platz ziehen', 'erlaubte Plätze gestrichelt golden; Loslassen setzt, Esc bricht ab', "app:DRAG_START_PX impl:'assign' impl:'highlight'"),
 ('Mitglied zurückziehen', 'Kommandant: Spieler auf die Freiwilligen ziehen', 'wie „Raus“', 'app:endDrag'),
 ('Kick', 'Kommandant: ✕', 'Spieler fliegt aus dem Raum', "impl:'kick'"),
 ('Rollen', 'Knöpfe Artillerie / Inspiration', 'Rolle geben oder nehmen', 'impl:_setEquipmentCommander'),
 ('Spielermenü', 'Rechtsklick auf Spieler oder Chatnamen', 'WGs Kontextmenü', 'impl:_contextMenu impl:_contextMenuByName'),
 ('Sortieren', 'Klick auf Spaltenkopf', 'sortiert, zweiter Klick = Platzreihenfolge; gespeichert', "app:sortedSlots app:sortedCandidates impl:'sort'"),
 ('Gleiche Panzer zuklappen', 'Pfeil bei Sortierung nach Panzer', 'nur eine Zeile je Panzer', 'app:foldTank'),
 ('Klassenzähler', 'automatisch', 'Anzahl je Panzerklasse neben „Team“', 'app:renderClassCount'),
 ('Sprachchat', 'Spieler spricht', 'Wellen hinter dem Namen', 'impl:_speaking'),
 ('Freund / ignoriert', 'automatisch', 'Quadrat vor dem Namen / durchgestrichen, dazu WGs Namensfarben', 'app:relation'),
 ('Eingefrorener Panzer', 'Event; Knopf für Berechtigte', 'Symbol, WGs Freigabe-Dialog', "app:renderFrozen impl:'unfreeze'"),
]),
('Bereit und Gefecht', [
 ('Bereit', 'Knopf „Bereit!“ / „Nicht bereit“', 'WGs Bereit-Funktion, gesperrt mit WGs Grund', "impl:'ready' app:renderReadyBar"),
 ('Nach dem Gefecht bereit', 'Häkchen, ab Werk aus', 'setzt dich nach einem Gefecht bis zu 30 s lang „Bereit“; wartet auf offene Fenster; nie beim Kommandanten', 'impl:_autoReady'),
 ('Timer', 'WGs Uhr', 'zählt herunter, letzte 10 s rot + WGs Ton', 'impl:_onTimer app:updateTimers'),
 ('Suche', 'Gegner- oder Legionärssuche', 'Abdeckung mit Uhr und „Abbrechen“', "impl:_searchInfo impl:'searchCancel'"),
 ('Wartung', 'WG meldet Wartung', 'Hinweis + „erneut versuchen“', "impl:_maintenanceInfo impl:'maintenanceRefresh'"),
 ('Kommando übernommen', 'man wird Kommandant', 'Hinweis für 2,5 s', 'impl:_showLeadershipNotification'),
 ('Sitzungszähler', 'automatisch', 'Gefechte, Siege, Zeiten in diesem Raum', 'impl:onServiceMessage app:renderSession'),
]),
('Raumverwaltung', [
 ('Einladen', 'Knopf', 'WGs Fenster; EZ ROOM ist solange versteckt', 'impl:_openInvites impl:_whileWgWindow'),
 ('Öffentlich / verborgen', 'Knopf', 'Raum für Legionäre zeigen oder verbergen', "impl:'toggleOpen'"),
 ('Konfigurieren', 'Knopf, Kommandant', 'WGs Webseite', 'impl:_openConfigure'),
 ('Reserven', 'Klick auf ein Reserve-Feld', 'Liste; wählen oder entfernen; Esc oder Klick daneben schließt', 'app:renderReservePopup impl:_packReserveOptions'),
 ('Event-Fortschritt zurücksetzen', 'Knopf für Berechtigte + Rückfrage', 'WGs Anfrage der Event-Seite, Meldung mit Ergebnis', 'impl:_EventReset app:renderResetConfirm'),
 ('Nationsvarianten', 'Raum öffnen, Lager ändert sich', 'wie WG: inaktive Variante wird durch die aktive ersetzt', 'impl:_postMinimiseFilterUpdate impl:_validateNationGroup'),
]),
('Karte und Chat', [
 ('Karte mit Basen', 'automatisch', 'Kartenbild, Basen in WGs Farben; bei Zufallskarte Würfel', 'app:renderMapGrid impl:_battleMapPoints'),
 ('Stelle markieren', 'Kommandant: Klick auf die Karte', 'alle sehen den Punkt etwa 5 s', "impl:'gridClick'"),
 ('Richtungsgrafik', 'automatisch', 'WGs Grafik; Maus darüber = WGs Tooltips', 'app:renderDirections impl:_showWgTip'),
 ('Chat', 'Eingabe + Enter oder Knopf; Esc verlässt das Feld', 'Nachricht geht in den Raumchat', "app:sendChat impl:'chatSend'"),
 ('Links kopieren', 'Klick auf einen Link im Chat', 'Link in der Zwischenablage', "app:linkify impl:'copyLink'"),
 ('Scrollen', 'Mausrad oder Balken', 'Listen und Chat scrollen', 'app:updateScrollbars'),
]),
('Nur im Dev-Modus', [
 ('Neu laden', 'F5 im Raum', 'Code frisch aus dem Projektordner', 'mod:_devReload'),
 ('Rohdaten', 'Knopf', 'alle Raumdaten als Text', 'app:renderRaw'),
 ('Testraum', 'Mods-Liste „EZ ROOM Testraum“', 'Raum mit Testdaten, sendet nichts', 'impl:EzTestRoomView'),
]),
]
out = ['# Funktionen von EZ ROOM', '', 'Erzeugt mit `python3 tools/funktionen.py`. `impl.py` und `mod_ez_room.py` liegen unter `src/res/scripts/client/`, `app.js` unter `src/res/gui/gameface/mods/ez_room/`.', '',
       '**Tasten:** Enter = Chat senden, Esc = Chat verlassen / Liste schließen / Ziehen abbrechen, F5 = neu laden (nur Dev).', '',
       '**Einstellungen** (`mods/configs/ez_room/settings.json`, Format unverändert, `zoom` ist neu): `pos`, `zoom`, `sort`, `candSort`, `autoReady`, `useWgRoom`, `windowMode`.', '']
for title, rows in T:
    out += ['## ' + title, '', '| Funktion | Auslöser | Erwartetes Verhalten | Code |', '|---|---|---|---|']
    out += ['| %s | %s | %s | %s |' % (a, b, c, ', '.join('`%s`' % where(r) for r in d.split())) for a, b, c, d in rows] + ['']
open(os.path.join(ROOT, 'FUNKTIONEN.md'), 'w', encoding='utf-8').write('\n'.join(out))
print(sum(len(r) for _, r in T), 'Funktionen')
