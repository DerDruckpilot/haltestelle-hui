# Haltestelle Hui!

Haltestelle Hui! ist ein eigenständiges 3D-Bus-Puzzle auf Deutsch. Es hat 40 Level in acht Themengebieten mit 34 bis 55 Fahrzeugen und drei benennbaren Familienprofilen. Nach dem ersten Laden funktioniert es offline. Alle Level und Hilfen sind ohne Werbung oder In-App-Käufe verfügbar.

## Auf dem iPhone

1. [Haltestelle Hui!](https://derdruckpilot.github.io/haltestelle-hui/) in Safari öffnen. Die öffentliche Spielfassung ist ohne Anmeldung erreichbar.
2. **Teilen → Zu Home-Bildschirm hinzufügen** wählen. Wenn Safari **Als Web-App öffnen** anbietet, die Option aktivieren und auf **Hinzufügen** tippen.
3. Das Spiel einmal bei bestehender Internetverbindung vom Home-Bildschirm aus öffnen, damit die Web-App ihre Offline-Dateien ablegen kann.

Spielstände und Einstellungen bleiben im jeweiligen Browser beziehungsweise in der installierten Web-App. Jedes Profil hat seinen eigenen Fortschritt und eigene Einstellungen. Die Web-App speichert beides auf dem Gerät. Wer schon über die [bisherige Spieladresse](https://haltestelle-hui.creamy-mint-9630.chatgpt.site) spielt, findet seinen vorhandenen Spielstand weiterhin dort. Jede Spieladresse hat ihren eigenen Speicher. Begonnene Fahrten aus der ersten Version behalten beim Fortsetzen ihr altes Rätsel. **Neu starten** lädt die erweiterte Runde.

## So geht’s

- Ein Fahrzeug fährt in Richtung seines Dachpfeils, wenn der Weg frei ist. Manche fahren schräg. Verdeckte Fahrzeuge zeigen ihre Farbe erst bei freier Ausfahrt. In den neuen Gebieten fahren auch Express-Shuttles und Gelenkbusse.
- Die ersten Level haben acht Farben, spätere bis zu elf. Schicke zuerst Fahrzeuge für Gruppen, die bereits groß genug sind. Sonst können alle Stellplätze belegt sein, während die passenden Fahrgäste noch in den seitlichen Warteschlangen stehen.
- Alle Fahrgäste auf dem unteren Abschnitt des Rundlaufs können zu einem Fahrzeug ihrer Farbe abbiegen, sobald ein Sitz frei ist. Beim Einsteigen und Nachrücken von beiden Seiten gehen sie zügiger als auf dem Rundweg.
- Im verkleinerten Rundlauf haben 72 Fahrgäste Platz. Belegte Stellplätze zeigen in der Fahrzeugfarbe, wie viele Fahrgäste bis zur Abfahrt fehlen. Schnelle Abfahrten hintereinander ergeben eine Serie.
- Halte eine freie Stelle auf dem Spielfeld oder die Leertaste bei fokussiertem Spielfeld gedrückt, um Verkehr und Fahrgäste mit doppeltem Tempo zu bewegen. Loslassen stellt normales Tempo wieder her.
- Beim Einsteigen gibt es einen Lichtimpuls und je nach Einstellung einen Ton. Browser mit Vibration API können außerdem kurz vibrieren.
- Jedes Profil startet mit drei Stellplätzen. Ein erstmals gelöstes Level bringt 40 Münzen. Über **Pause → Stellplätze** oder einen gesperrten Stellplatz kannst du vier weitere Plätze für 80, 140, 220 und 320 Münzen freischalten. Ab Level 26 sind vier Stellplätze vorgesehen, ab Level 36 fünf.
- Sind alle Stellplätze blockiert, hilft **Zurück**. **Pause → Tipp** markiert einen sinnvollen Zug. Es gibt kein Zeitlimit.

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

- **Fahrzeuge von Innerscene** — [Kleinwagen](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-car-6f062e21), [Kleinbus](https://www.innerscene.com/tools/library/3d-parts/minibus-8-m-8f4e1345) und [Stadtbus](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-bus-49c04273), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Für die Szene im Hauptmenü eingefärbt und skaliert.
- **Fahrgäste** — [Blocky Characters 2.0 von Kenney](https://kenney.nl/assets/blocky-characters), CC0. Modelle A und B mit eingefärbten Oberteilen. Originaler Lizenztext unter `public/models/`.
- **Schriften** — Bricolage Grotesque und Nunito, SIL Open Font License 1.1. Lizenztexte unter `public/fonts/`.

### Blumenpark-Kulisse und Spielfiguren

Die Kulisse liegt als [blumenpark.webp](public/art/blumenpark.webp) vor. Sie wurde mit ImageGen im eingebauten Modus aus der mitgelieferten Haltestelle-Hui-Gestaltung abgeleitet.

Für die zweite Vorlage kamen der [Pavillon](public/art/blumenpark-pavillon.webp) und die [Blütenranke](public/art/bluetenranke.webp) mit dem eingebauten ImageGen-Modus hinzu.

<details>
<summary>ImageGen-Prompts für Pavillon und Blütenranke</summary>

> Use case: stylized-concept. Create a shallow panoramic background plate for the top of the Blumenpark scene in the user's own 3D puzzle, borrowing the gazebo and blue sky from the top of the park in the reference. Wide horizontal composition, about 4:1, favor the top two thirds. Center a small toy-model cream stone pavilion with a teal glass dome, about one sixth of the image width, behind a sunny pink-paver garden terrace with low lime green hedges and vivid pink flowering trees at both ends. Distant rounded green garden treetops against vivid cyan, very small soft clouds. Match the reference's saturated miniature 3D toy materials and daylight. Composition ends at the front of the background terrace just behind the main park, able to blend along the bottom with the companion pink stone floor and blossoms. No roundabout, fountain, foreground benches, people, vehicles, labels, letters, UI or framing. Edge to edge art.

> Use case: stylized-concept. Create one game UI corner flourish on a genuinely transparent background. Use the pink blossom and olive-gold vine motifs in the four corners of the user's reference game rendering. Single compact cluster that fits the upper-left corner of a rounded dark teal plaque. Small slender curling vine, tapered shiny olive and bright green leaves, exactly one prominent five-petal pink and cream flower, a tiny pink bud. Follow an L-shaped border curve, leaves toward right and down, softly sculpted 3D toy material with subtle gold rim, crisp small silhouette readable around 48 pixels, daylight. Isolated and centered within the asset with enough transparent margins. No plaque, panels, shadows outside the contour, text, additional clusters, colored background, monograms or borders.

</details>

<details>
<summary>ImageGen-Prompts</summary>

Parkbereich aus der Vorlage ableiten

> Use case: precise-object-edit, for a static game art plate of the user's own game Haltestelle Hui. Edit the reference image. Match the reference at exactly the same framing, geometry, positions, lighting and color. Preserve the pink blossom trees, stone plaza, ring, round fountain with blue water, tiny white daisies, planted pots, wood benches and lamp posts wherever they are in the reference. Remove all miniature human figures from the plaza, ring and the two curving side walkways, filling their positions only with the underlying uninterrupted charcoal smooth stone and greenery. Remove all vehicles, numbers, UI, parking outlines and road from the deliverable by framing the output as only the park section, edge-to-edge (the original image's pixel rectangle x 0 to 589, y 134 to 454). Wide landscape aspect ratio of 589:320 or as close as possible. The bottom edge is just below the lower benches and all the way across the light pink paver floor; no asphalt at the bottom. Top edge cuts through the streetlamps and flower tops as in the original rectangle. No added content, no borders, no text, no visible people. On the output normalized x/y coordinate rectangle, the center of the fountain water is at x .50 y .49; the outside of the oval ring extends to x .176 and .824, bottom y .94 and top y .16. Both feeder sidewalks curve from the upper corners across to the left and right sides of the ring as in the reference. Beautifully detailed original polished 3D toy town art, little soft shadows, high clarity. Retain those original anchors and crop tightly.

Seitliche Wege präzisieren

> Precise object edit. Image 1 is the edit target. Image 2 is the original map-layout reference. Preserve the exact landscape framing and all parts of Image 1, including the complete dark oval, fountain, trees, paving, statues, flowerpots, lamps, benches and their positions. Make only two local changes: in Image 1 the long curved grassy bed behind the left cherry trees must have a wide dark blue-gray asphalt footpath through it, and the matching grassy bed on the right must have the same continuous footpath through it. Each of these two paths begins cut off by the top edge between x 3% and 11% (left) and x 89% and 97% (right). The paths begin heading downward and curve toward the oval. Connect the left path seamlessly into the oval on its upper-left side at x 24% y 40% and right path into the upper-right side x 76% y 40%, exactly like the connected layout in Image 2. Replace only the narrow strip of grass and obstructing curb needed to connect the asphalt. The feeder paths are the same dark bluish asphalt as the oval, with narrow pink marble kerbs. Match the wide landscape aspect ratio and the positions of all elements in Image 1, no people, no labels, no cars, no standalone UI.

</details>

Die Spielfahrzeuge und Fahrgäste werden aus den parametrischen 3D-Formen in [miniatures.js](src/miniatures.js) gerendert und beruhen auf dem Farb- und Formstil der Vorlage. Die bisher lizenzierten 3D-Modelle werden weiterhin im Hauptmenü verwendet.

### Themenkulissen in Version 1.7

Die Kulissen wurden mit dem eingebauten ImageGen-Modus erstellt. Jeder Prompt beginnt mit dieser gemeinsamen Beschreibung. Die Zeile bei der Datei ist die daran angehängte Szene.

> Use case: stylized-concept. Create an original 3D miniature panoramic backdrop for the upper edge and garden verges of a colourful mobile puzzle. Playful premium detailed toy-diorama materials, soft directional shadows, vivid readable colors. Edge to edge wide 3:1 panoramic layout. Strong centred landmark with the recognizable part between 20% and 62% of image height, small ornaments at both ends, quiet ground across the lowest third for blending. No people, vehicles, paths in circles, graphics, interfaces, letters, watermarks or text.

- [sonnenbucht.webp](public/art/districts/sonnenbucht.webp) — A sunny bay with golden sand, turquoise surf, a small red-and-ivory lighthouse on a rocky headland, palms on the far sides and striped beach umbrellas.
- [wolkenviertel.webp](public/art/districts/wolkenviertel.webp) — A bright lavender and periwinkle city floating among white puffy clouds, a delicate glass skybridge, rounded sky-blue observatory towers, and tiny balloon silhouettes.
- [sterneninsel.webp](public/art/districts/sterneninsel.webp) — An indigo island floating at night, a slim crescent above a little brass and lavender observatory at the center, bioluminescent blue garden edges and tiny stars.
- [kristallgrotte.webp](public/art/districts/kristallgrotte.webp) — A luminous amethyst cave, clusters of luminous cyan and purple crystals to either side, arch in the middle and blue reflections in wet stone.
- [herbstwald.webp](public/art/districts/herbstwald.webp) — Warm amber and scarlet forest, copper and gold miniature maple canopies, small timber covered bridge in the middle, a clear copper-pink autumn sky.
- [vulkanhafen.webp](public/art/districts/vulkanhafen.webp) — A playful toy volcanic harbor, orange sunset, slate basalt, a distant small volcano and red-orange glowing lava channels, tiny harbour beacons and steamy rocks.
- [polarlichtstation.webp](public/art/districts/polarlichtstation.webp) — A snowy toy expedition station in indigo polar twilight, small glass-roofed cyan research cabin in the centre, evergreen pines and ice to the sides, mint aurora ribbons.
