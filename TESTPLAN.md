# Testplan im Spiel (0.10.0)

Nach jedem Punkt abhaken. Klappt etwas nicht: Nummer und ungefähre Uhrzeit merken, der Rest steht in `game.log`.

## Ohne Clan-Gefecht (Mods-Liste → „EZ ROOM Testraum“)
| Nr. | Schritt | Erwartet |
|---|---|---|
| 1 | Testraum öffnen | dunkelblauer Raum mit Gold, Grün (bereit) und Rot (Fehler), alles lesbar, nichts abgeschnitten |
| 2 | Maus über Knöpfe, Spieler, Reserven | werden heller, nichts flackert |
| 3 | Raum an der Titelleiste ziehen, auch halb über den rechten Rand | folgt der Maus; danach lässt sich die Garage daneben anklicken |
| 4 | Erlaubten Panzer im Karussell anklicken | steht sofort im eigenen Platz |
| 5 | Panzer mit falscher Stufe anklicken | Meldung „falsche Stufe“, alter Panzer bleibt |
| 6 | „Bereit!“, dann anderen Panzer anklicken | Meldung „Du bist Bereit“, alter Panzer bleibt |
| 7 | UI-Skalierung im Spiel ändern | Raum bleibt im Bild, Klicks treffen richtig |
| 7a | Ecke unten rechts größer und kleiner ziehen, dann Knöpfe, Liste und Karte anklicken | alles wächst mit, Schrift bleibt scharf, Klicks treffen; Doppelklick auf die Ecke = Originalgröße |
| 7b | „Eigenes Fenster“ anklicken, im Browser Bereit, Chat und Panzer probieren, dann „Zurück ins Spiel“ | der Raum öffnet sich im Browser und ist im Spiel versteckt; Klicks wirken im Spiel; danach ist er wieder im Spiel |
| 8 | Raum schließen, Karussell benutzen | Garage normal |

## Im echten Raum
| Nr. | Schritt | Erwartet |
|---|---|---|
| 9 | Raum betreten, ohne einen Panzer anzuklicken | es wird **kein** Panzer von selbst gesetzt |
| 10 | Panzer im Karussell anklicken | „wird gesetzt …“, dann im Platz; Mitspieler sehen denselben |
| 11 | Schnell 4 bis 5 Panzer anklicken | am Ende steht der letzte im Platz |
| 12 | Panzer anklicken, der noch im Gefecht oder kaputt ist | Meldung mit Grund, alter Panzer bleibt |
| 13 | Bei „Bereit“ und im Countdown Panzer anklicken | Meldung, „Bereit“ bleibt wie es war |
| 14 | Platz verlassen, Panzer anklicken, Platz nehmen | „gemerkt“, beim Einsteigen gesetzt |
| 15 | Klick auf den Panzer im eigenen Platz | WGs Auswahl geht auf und funktioniert |
| 16 | Rechtsklick auf Spieler und Chatnamen | WGs Menü |
| 17 | Chat: tippen, während andere bereit werden | Text und Cursor bleiben |
| 18 | Minimieren, unten wieder öffnen, 5-mal | alles da, nichts doppelt |
| 19 | Raum verlassen und wieder betreten | funktioniert wie vorher |
| 20 | Ein Gefecht spielen, zurück in den Raum | Raum ist wieder da; mit Häkchen „Nach dem Gefecht bereit“ wirst du bereit gesetzt, ohne Häkchen nicht |
| 21 | Als Kommandant: Spieler klicken, ziehen, raus, kicken, Reserve wählen, Karte anklicken | wie bisher |
| 22 | Einladen und Konfigurieren öffnen und schließen | WGs Fenster, danach ist EZ ROOM wieder da |
| 23 | Knopf „WG-Raum“ | WGs Original; nach dem Minimieren kommt wieder EZ ROOM |
