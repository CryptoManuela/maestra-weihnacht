# maestra-weihnacht

Ein Weihnachts-Theme für die Claude-Desktop-App (Bereich Code). Hinter deinem Chat liegt eine Weihnachtsnacht in tiefem Mitternachtsblau. Kerzen mit flackernden Flammen, Christbaumkugeln, eine Girlande mit Lichtern, ein geschmückter Baum und leiser Schneefall. Dazu kommen kleine Bewohner: Eine Schneeeule gleitet über den Himmel, ein Rehpaar zieht durch den Schnee, und neben dem Baum steht ein Nikolaus mit Laterne. Goldene Sternchen folgen deinem Mauszeiger. Auf Wunsch klingen dazu leise Glöckchen wie von einer Spieluhr. Keine KI, kostet kein Kontingent.

## Installieren

Am einfachsten in der Desktop-App im Bereich Code. Schreib Claude

> Bitte installiere mir das Plugin maestra-weihnacht von github.com/CryptoManuela/maestra-weihnacht. Bitte im Anschluss noch mal alles kontrollieren.

Oder selbst in einer Terminal-Session von Claude Code

```
/plugin install maestra-weihnacht --marketplace CryptoManuela/maestra-weihnacht
```

Aus der Shell (Mac Terminal, Windows PowerShell mit `claude.cmd`)

```
claude plugin install maestra-weihnacht --marketplace CryptoManuela/maestra-weihnacht
```

In der Desktop-App per Klick: neben dem Eingabefeld auf +, dann Plugins, Add marketplace mit `CryptoManuela/maestra-weihnacht`, dann Add plugin.

## Benutzen

Nach der Installation eine neue Session starten. Das Theme gilt je Chat.

- `/weihnacht` setzt die Weihnachtsnacht für diesen Chat. Sie erscheint mit deiner nächsten Nachricht.
- `/weihnacht gezeichnet` zeigt die gezeichnete Szene mit flackernden Kerzen und Baum.
- `/weihnacht magnific` zeigt eine Fassung nach einem Magnific-Bild, mit Schnee und Kerzenschein.
- `/weihnacht aus` nimmt das Theme in diesem Chat wieder weg.
- Den Klang schaltest du mit dem Lautsprecher oben in der Titelleiste der Session ein.
- Fahr mit der Maus über den freien Himmel: Goldene Sternchen ziehen mit, ein Klick lässt einen kleinen Sternenkranz aufblühen. Kommst du der Eule nahe, weicht sie aus. Die Rehe bleiben stehen und lauschen, und der Nikolaus winkt dir zu.

Eule, Rehe, Nikolaus und Sternchen brauchen eine App-Version mit bewegten Hintergründen. Ist auf dem Mac „Bewegung reduzieren“ eingeschaltet, zeigt die App nur die Szene ohne sie. Am kleinen Laptop-Fenster rücken Kerzen, Baum und Kugeln von selbst in die freien Ränder.

Läuft für das Projekt schon ein Theme aus dem Plugin theme-examples, zuerst `/custom-theme off` tippen, sonst überdeckt es die Weihnachtsnacht. Themes gibt es nur im Bereich Code der Desktop-App, nicht in Cowork, Claude Projects oder im Terminal.

## Stoppen und entfernen

- `/weihnacht aus` nimmt die Weihnachtsnacht in diesem Chat weg. Andere Chats behalten ihr Theme.
- Ganz entfernen in der Desktop-App im Bereich Code. Schreib Claude

> Bitte deinstalliere das Plugin maestra-weihnacht. Bitte im Anschluss noch mal alles kontrollieren.

- Oder aus der Shell (Mac Terminal, Windows PowerShell mit `claude.cmd`)

```
claude plugin uninstall maestra-weihnacht
```

## Aufbau

- `hooks/register.tsx` setzt Farben, Szene und Klang und stellt den Befehl `/weihnacht` bereit.
- `hooks/scene.ts` ist die gezeichnete Szene, erzeugt mit `node tools/gen-scene.mjs hooks/scene.ts`.
- `hooks/sterne.ts` ist der bewegte Teil auf der Grafikkarte: Sternchen am Mauszeiger, Schneeeule, Rehpaar und Nikolaus.
- `hooks/scene-magnific.ts` ist die Magnific-Fassung (Vektorbild mit Schnee und Kerzenschein, Quelle in `tools/magnific/`).
- `hooks/make-colors.*` stammt unverändert aus dem Claude-Code-Skill plugin-authoring.
- `vorschau.html` zeigt die gezeichnete Szene im Browser.

Von Manuela Ruppert, Maestra.

## Lizenz

MIT, siehe `LICENSE`. Du darfst das Theme nutzen, verändern und weitergeben, solange der Name Manuela Ruppert und der Lizenztext drinbleiben. Ausgenommen sind `hooks/make-colors.*`, die unverändert aus Anthropics Skill plugin-authoring stammen.
