# Tutorial

[English](TUTORIAL.md)

## 1. Starten

Mach einen Doppelklick auf `Pixpaw-Portable-….exe`. Warnt Windows, klick auf **Weitere Informationen** und dann auf **Trotzdem ausführen**. Der erste Start dauert ein paar Sekunden.

<img src="welcome.png" width="640" alt="Willkommensseite mit den Tieren">

Lies, was dein Tier kann und darf, setz beide Häkchen und stimme zu. Lehnst du ab, beendet sich Pixpaw und lädt nichts herunter.

**Auf dem Mac:** Öffne die DMG und zieh Pixpaw in „Programme“. Öffne es einmal, schließ die Warnung und klick dann unter **Systemeinstellungen > Datenschutz & Sicherheit** auf **Dennoch öffnen**. macOS fragt außerdem, bevor Pixpaw das Mikrofon benutzen, den Bildschirm sehen oder andere Apps wie Musik steuern darf. Erlaube, was du nutzen willst. Zum Sprechen drückst du `Control+Umschalt+Leertaste`. Helligkeit und Zwischenablageverlauf gibt es nur unter Windows.

## 2. Tier aussuchen

Such Tierart und Namen aus, danach Fell, Muster und Farben.

<img src="setup.png" width="640" alt="Muster und Farben">

## 3. Stimme aussuchen

**Anhören** spielt eine kurze Probe. **Laden** holt die Stimme (meist etwa 60 MB). Dein Tier spricht die Sprache seiner Stimme. Mit der Tonhöhe klingt es tiefer oder niedlicher.

## 4. Mikrofon und Gehirn

- **Mikrofon:** Wähl das richtige aus und schau beim Sprechen auf den Pegel. **Testen** braucht die Spracherkennung und erscheint deshalb erst nach der ersten Einrichtung.
- **Gehirn:** Pixpaw schlägt das schnellste Modell vor. Passt ein schlaueres auf deine Karte, steht es darunter. Es gibt deutlich bessere Antworten.

Klick auf **Aufwecken**. Die Downloads dauern ein paar Minuten.

## 5. Zusammen leben

| Du willst | So geht’s |
|---|---|
| schreiben | Tier anklicken |
| sprechen | `Strg+Umschalt+Leertaste` oder der Mikrofonknopf |
| unterbrechen | `Esc` oder einfach das Nächste fragen |
| es verschieben | ziehen |
| die Größe ändern | Mausrad über dem Tier oder Plus und Minus |
| ein Bild zeigen | auf das Tier ziehen oder `Strg+V` im Textfeld |
| Einstellungen, stumm, beenden | Rechtsklick auf das Tier |

## 6. Befehle

Sag **„Was kannst du?“** für die ganze Liste. Ein paar Beispiele:

- **Programme:** „Öffne Steam“, „Schließe Discord“, „Wechsle zu Chrome“
- **Mehreres auf einmal:** „Öffne Discord, dann den Ordner Downloads und spiel Lofi“
- **Musik und Ton:** „Spiel Lofi“, „Nächstes Lied“, „Lautstärke auf 30“
- **Erinnern:** „Timer auf 10 Minuten“, „Weck mich um 7:30“, „Notiere Milch kaufen“
- **Kopierter Text:** „Fass die Zwischenablage zusammen“, „Korrigiere den kopierten Text“
- **Gedächtnis:** „Merk dir, dass ich Ben heiße“, „Was weißt du über mich?“, „Vergiss alles über mich“
- **Wiederholen:** „Nochmal“ wiederholt den Auftrag, „Was hast du gesagt?“ die Antwort

**Die Karte unter dem Tier** zeigt, was gleich passiert. *Erlauben* gilt einmal. Mit *Immer erlauben* fragt es bei harmlosen Dingen nicht mehr. Herunterfahren, Neustart, Standby, Papierkorb leeren und große Downloads fragen immer. Persönliche Daten auch, außer du schaltest den Schutz unter **Einstellungen > Befehle** aus.

## 7. Wenn etwas nicht klappt

| Problem | Versuch das |
|---|---|
| Es hört mich nicht | Die Mikrofonseite öffnet sich von selbst. Wähl ein anderes Mikrofon und prüf, ob sich der Pegel bewegt. |
| Es versteht falsche Wörter | Stell unter **Mikrofon** „Du sprichst“ auf nur Deutsch oder nur Englisch. |
| „Mein Gehirn schläft“ | Starte Ollama über das Startmenü oder starte Pixpaw neu. |
| Es antwortet langsam | Wähl unter **Gehirn** das **Schnellste**. |
| Die Antworten sind schwach | Wähl unter **Gehirn** das **Schlauste**. |
| Es ist beleidigt | Entschuldige dich. Zweimal, wenn du richtig gemein warst. |
| Es findet ein Programm nicht | Nimm den Namen aus dem Startmenü. |
| Der Virenscanner meckert | Schalte ihn nicht aus. Vergleich die Datei mit `SHA256SUMS.txt` im Release und eröffne ein Issue mit der genauen Meldung. |

## 8. Entfernen

Rechtsklick auf das Tier, **Pixpaw löschen …** wählen und bestätigen. Das löscht App, Stimmen, Notizen und Modelle. Ob Ollama auch wegkommt, entscheidest du.

Startet Pixpaw nicht mehr, nimm **Uninstall Pixpaw**. Es liegt unter Windows im Ordner `%APPDATA%\Pixpaw`, auf dem Mac in `~/Library/Application Support/Pixpaw` und in der DMG.
