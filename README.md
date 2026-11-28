# Haltestelle Hui!

Haltestelle Hui! ist ein eigenständiges 3D-Bus-Puzzle auf Deutsch. Es hat 20 Level mit 188 bis 664 Fahrgästen in vier Vierteln und drei benennbare Familienprofile. Nach dem ersten Laden funktioniert es offline. Alle Level und Hilfen sind ohne Werbung oder In-App-Käufe verfügbar.

## Auf dem iPhone

1. [Haltestelle Hui!](https://haltestelle-hui.creamy-mint-9630.chatgpt.site) in Safari öffnen. Die gehostete Fassung ist privat und nutzt den Zugriff des Site-Inhabers.
2. **Teilen → Zum Home-Bildschirm** wählen. Wenn Safari **Als Web-App öffnen** anbietet, die Option aktivieren und auf **Hinzufügen** tippen.
3. Das Spiel einmal bei bestehender Internetverbindung vom Home-Bildschirm aus öffnen, damit die Web-App ihre Offline-Dateien ablegen kann.

Spielstände und Einstellungen bleiben im jeweiligen Browser beziehungsweise in der installierten Web-App. Jedes Profil hat seinen eigenen Fortschritt und eigene Einstellungen. Die Web-App speichert beides auf dem Gerät. Begonnene Fahrten aus der ersten Version behalten beim Fortsetzen ihr altes Rätsel. **Neu starten** lädt die erweiterte Runde.

## So geht’s

- Ein Fahrzeug fährt in Richtung seines Dachpfeils, wenn der Weg frei ist. Kleinwagen haben 8, Kleinbusse 16 und Stadtbusse 28 Plätze.
- Fahrgäste laufen im Ring und rücken von links und rechts nach. Am Ausgang steigen sie der Reihe nach ein, sobald ein Fahrzeug ihrer Farbe am Bahnsteig bereitsteht.
- Ein volles Fahrzeug fährt los und gibt seinen Bahnsteig frei. Die Anzeige am Bahnsteig zählt noch freie Plätze.
- Sind alle Bahnsteige blockiert, hilft **Zurück**. **Tipp** markiert einen sinnvollen Zug. Es gibt kein Zeitlimit.

## Lokal entwickeln

Voraussetzung ist Node.js 22 oder neuer.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview -- --port 4187
```

Der Offline-Modus ist im Produktions-Build aktiv. Für die Browserprüfungen bei laufender Vorschau `npx playwright install chromium webkit` und `npm run test:browser` ausführen. Zum Hosten den Inhalt von `dist/` über HTTPS bereitstellen. Auch Unterverzeichnisse werden von Build, Manifest und Service Worker unterstützt.

## 3D-Modelle und Schriften

- **Fahrzeuge von Innerscene** — [Kleinwagen](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-car-6f062e21), [Kleinbus](https://www.innerscene.com/tools/library/3d-parts/minibus-8-m-8f4e1345) und [Stadtbus](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-bus-49c04273), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Im Spiel eingefärbt, skaliert und mit Dachsymbolen versehen.
- **Fahrgäste** — [Blocky Characters 2.0 von Kenney](https://kenney.nl/assets/blocky-characters), CC0. Modelle A und B mit eingefärbten Oberteilen. Originaler Lizenztext unter `public/models/`.
- **Schriften** — Bricolage Grotesque und Nunito, SIL Open Font License 1.1. Lizenztexte unter `public/fonts/`.
