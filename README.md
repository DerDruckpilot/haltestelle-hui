# Haltestelle Hui!

Haltestelle Hui! ist ein eigenständiges 3D-Bus-Puzzle auf Deutsch. Es hat 20 Level in vier Vierteln, drei benennbare Familienprofile und funktioniert nach dem ersten Laden offline. Alle Level und Hilfen sind ohne Werbung oder In-App-Käufe verfügbar.

## Auf dem iPhone

1. [Haltestelle Hui!](https://haltestelle-hui.creamy-mint-9630.chatgpt.site) in Safari öffnen. Die gehostete Fassung ist privat und nutzt den Zugriff des Site-Inhabers.
2. **Teilen → Zum Home-Bildschirm** wählen. Wenn Safari **Als Web-App öffnen** anbietet, die Option aktivieren und auf **Hinzufügen** tippen.
3. Das Spiel einmal bei bestehender Internetverbindung vom Home-Bildschirm aus öffnen, damit die Web-App ihre Offline-Dateien ablegen kann.

Spielstände und Einstellungen bleiben im jeweiligen Browser beziehungsweise in der installierten Web-App. Die drei Profile teilen weder Level-Freischaltungen noch Einstellungen. Eine geräteübergreifende Synchronisierung gibt es nicht.

## So geht’s

- Ein Bus fährt in Richtung seines Dachpfeils, wenn der Weg frei ist.
- Am Bahnsteig steigen die Fahrgäste der Reihe nach ein, sobald ein Bus ihrer Farbe bereitsteht. Ein voller Bus fährt los und gibt seinen Bahnsteig frei.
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

- **Bus** — [Low-poly City – Bus von Innerscene](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-bus-49c04273), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Im Spiel eingefärbt, skaliert und mit Dachsymbolen versehen.
- **Fahrgäste** — [Blocky Characters 2.0 von Kenney](https://kenney.nl/assets/blocky-characters), CC0. Modelle A und B mit eingefärbten Oberteilen. Originaler Lizenztext unter `public/models/`.
- **Schriften** — Bricolage Grotesque und Nunito, SIL Open Font License 1.1. Lizenztexte unter `public/fonts/`.
