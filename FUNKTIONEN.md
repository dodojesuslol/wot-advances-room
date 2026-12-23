# Funktionen von EZ ROOM

Erzeugt mit `python3 tools/funktionen.py`. `impl.py` und `mod_ez_room.py` liegen unter `src/res/scripts/client/`, `app.js` unter `src/res/gui/gameface/mods/ez_room/`.

**Tasten:** Enter = Chat senden, Esc = Chat verlassen / Liste schließen / Ziehen abbrechen, F5 = neu laden (nur Dev).

**Einstellungen** (`mods/configs/ez_room/settings.json`, Format unverändert, `zoom` ist neu): `pos`, `zoom`, `sort`, `candSort`, `autoReady`, `useWgRoom`, `windowMode`.

## Raum öffnen und schließen

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Raum statt WG-Raum | WG will sein Raumfenster zeigen (beitreten, Einladung, zurück aus dem Gefecht) | EZ ROOM öffnet sich; außerhalb eines Raums öffnet WG sein eigenes Fenster | `mod_ez_room.py:151`, `impl.py:2877` |
| Umschalten über die Chat-Leiste | Klick auf den Raum unten in der Leiste | offen → minimieren, minimiert → öffnen | `mod_ez_room.py:169` |
| Minimieren | Knopf „–“ | Raum weg, man bleibt im Raum | `impl.py:2466` |
| Schließen | Knopf „X“ | WGs Rückfrage zum Verlassen; während einer Suche kein X | `impl.py:2468` |
| Zurück | Link „‹ …“ im Kopf | zurück zur Raumliste mit WGs Rückfrage | `impl.py:2471` |
| WG-Raum | Knopf „WG-Raum“ | WGs Original für diesen Raum; nach dessen Schließen wieder EZ ROOM | `impl.py:2473`, `mod_ez_room.py:226` |
| Mods-Liste | Eintrag „EZ ROOM for ADV“ | EZ ROOM wieder einschalten und zeigen | `mod_ez_room.py:211` |
| Automatisch schließen | Raum verlassen, Gefecht, Verbindung weg | Fenster schließt, alle Anmeldungen und Timer enden | `mod_ez_room.py:190`, `mod_ez_room.py:204`, `impl.py:1205` |
| Wieder da mit der Garage | Spiel schließt das Fenster (z. B. Fahrzeugansicht) | Raum kommt zurück, sobald die Garage lädt | `impl.py:3030` |
| Rückfall auf WGs Raum | Fehler, Oberfläche meldet sich 6 s nicht, Absturz beim Öffnen | WGs Raum öffnet sich | `mod_ez_room.py:123`, `mod_ez_room.py:93` |
| Verschieben | Titelleiste ziehen | Raum folgt der Maus, Position wird gespeichert | `app.js:1143`, `impl.py:2481` |
| Größe ändern | Ecke unten rechts ziehen; Doppelklick = Originalgröße | der ganze Raum wächst oder schrumpft (70 bis 200 %, höchstens Bildschirmgröße), wird gespeichert | `app.js:1130`, `impl.py:2485` |
| Eigenes Fenster | Knopf „Eigenes Fenster“ in der Titelleiste; zurück mit „Zurück ins Spiel“, Fenster schließen oder dem WG-Kanalknopf | der Raum läuft im Browser weiter (nur auf diesem PC erreichbar), im Spiel ist er so lange versteckt | `app.js:1132`, `impl.py:2306` |
| Garage bleibt bedienbar | immer | nur die Raumfläche nimmt Mausklicks an | `app.js:1255` |

## Panzerwahl

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Panzer aus dem Karussell | Klick auf einen Panzer in der Garage | Panzer kommt in den eigenen Platz. Immer nur eine Anfrage; der letzte Klick gewinnt | `mod_ez_room.py:288`, `impl.py:1438`, `impl.py:892` |
| Panzer aus anderen Menüs | „In der Garage auswählen“ (Forschungsbaum, Kontextmenü) | wie ein Karussell-Klick | `impl.py:1567` |
| WGs Panzerauswahl | Klick auf den Panzer im eigenen Platz | WGs Auswahlfenster (oder EZ TANK PICKER) | `impl.py:2655`, `impl.py:1560` |
| Klick ohne Platz | Karussell-Klick, solange man keinen Platz hat | Panzer wird gemerkt und beim Einsteigen gesetzt | `impl.py:1511` |
| Meldungen | Panzer nicht erlaubt oder abgelehnt | Text mit Grund über „Bereit“, der alte Panzer bleibt | `impl.py:1459`, `impl.py:1496`, `app.js:745` |

## Team und Freiwillige

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Platz nehmen | Klick auf einen freien Platz | man sitzt auf dem Platz | `impl.py:2513` |
| Platz verlassen / Raus | Knopf in der Zeile | Spieler geht zu den Freiwilligen | `impl.py:2525` |
| Freiwilligen setzen | Kommandant: Klick | nächster freier erlaubter Platz | `impl.py:2597` |
| Freiwilligen ziehen | Kommandant: auf einen Platz ziehen | erlaubte Plätze gestrichelt golden; Loslassen setzt, Esc bricht ab | `app.js:1898`, `impl.py:2519`, `impl.py:2531` |
| Mitglied zurückziehen | Kommandant: Spieler auf die Freiwilligen ziehen | wie „Raus“ | `app.js:1920` |
| Kick | Kommandant: ✕ | Spieler fliegt aus dem Raum | `impl.py:2535` |
| Rollen | Knöpfe Artillerie / Inspiration | Rolle geben oder nehmen | `impl.py:314` |
| Spielermenü | Rechtsklick auf Spieler oder Chatnamen | WGs Kontextmenü | `impl.py:2620`, `impl.py:2633` |
| Sortieren | Klick auf Spaltenkopf | sortiert, zweiter Klick = Platzreihenfolge; gespeichert | `app.js:599`, `app.js:366`, `impl.py:2498` |
| Gleiche Panzer zuklappen | Pfeil bei Sortierung nach Panzer | nur eine Zeile je Panzer | `app.js:19` |
| Klassenzähler | automatisch | Anzahl je Panzerklasse neben „Team“ | `app.js:625` |
| Sprachchat | Spieler spricht | Wellen hinter dem Namen | `impl.py:259` |
| Freund / ignoriert | automatisch | Quadrat vor dem Namen / durchgestrichen, dazu WGs Namensfarben | `app.js:216` |
| Eingefrorener Panzer | Event; Knopf für Berechtigte | Symbol, WGs Freigabe-Dialog | `app.js:548`, `impl.py:2576` |

## Bereit und Gefecht

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Bereit | Knopf „Bereit!“ / „Nicht bereit“ | WGs Bereit-Funktion, gesperrt mit WGs Grund | `impl.py:2538`, `app.js:763` |
| Nach dem Gefecht bereit | Häkchen, ab Werk aus | setzt dich nach einem Gefecht bis zu 30 s lang „Bereit“; wartet auf offene Fenster; nie beim Kommandanten | `impl.py:2203` |
| Timer | WGs Uhr | zählt herunter, letzte 10 s rot + WGs Ton | `impl.py:2341`, `app.js:1100` |
| Suche | Gegner- oder Legionärssuche | Abdeckung mit Uhr und „Abbrechen“ | `impl.py:2090`, `impl.py:2585` |
| Wartung | WG meldet Wartung | Hinweis + „erneut versuchen“ | `impl.py:2082`, `impl.py:2591` |
| Kommando übernommen | man wird Kommandant | Hinweis für 2,5 s | `impl.py:1716` |
| Sitzungszähler | automatisch | Gefechte, Siege, Zeiten in diesem Raum | `impl.py:2975`, `app.js:1434` |

## Raumverwaltung

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Einladen | Knopf | WGs Fenster; EZ ROOM ist solange versteckt | `impl.py:2692`, `impl.py:2745` |
| Öffentlich / verborgen | Knopf | Raum für Legionäre zeigen oder verbergen | `impl.py:2541` |
| Konfigurieren | Knopf, Kommandant | WGs Webseite | `impl.py:2706` |
| Reserven | Klick auf ein Reserve-Feld | Liste; wählen oder entfernen; Esc oder Klick daneben schließt | `app.js:324`, `impl.py:759` |
| Event-Fortschritt zurücksetzen | Knopf für Berechtigte + Rückfrage | WGs Anfrage der Event-Seite, Meldung mit Ergebnis | `impl.py:540`, `app.js:998` |
| Nationsvarianten | Raum öffnen, Lager ändert sich | wie WG: inaktive Variante wird durch die aktive ersetzt | `impl.py:1667`, `impl.py:1684` |

## Karte und Chat

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Karte mit Basen | automatisch | Kartenbild, Basen in WGs Farben; bei Zufallskarte Würfel | `app.js:945`, `impl.py:674` |
| Stelle markieren | Kommandant: Klick auf die Karte | alle sehen den Punkt etwa 5 s | `impl.py:2571` |
| Richtungsgrafik | automatisch | WGs Grafik; Maus darüber = WGs Tooltips | `app.js:275`, `impl.py:2776` |
| Chat | Eingabe + Enter oder Knopf; Esc verlässt das Feld | Nachricht geht in den Raumchat | `app.js:889`, `impl.py:2557` |
| Links kopieren | Klick auf einen Link im Chat | Link in der Zwischenablage | `app.js:815`, `impl.py:2503` |
| Scrollen | Mausrad oder Balken | Listen und Chat scrollen | `app.js:1710` |

## Nur im Dev-Modus

| Funktion | Auslöser | Erwartetes Verhalten | Code |
|---|---|---|---|
| Neu laden | F5 im Raum | Code frisch aus dem Projektordner | `mod_ez_room.py:138` |
| Rohdaten | Knopf | alle Raumdaten als Text | `app.js:1065` |
| Testraum | Mods-Liste „EZ ROOM Testraum“ | Raum mit Testdaten, sendet nichts | `impl.py:3084` |
