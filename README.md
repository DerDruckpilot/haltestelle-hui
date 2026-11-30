# Haltestelle Hui!

Haltestelle Hui! ist ein eigenständiges 3D-Bus-Puzzle auf Deutsch. Es hat 60 Level in zwölf Themengebieten mit 34 bis 71 Fahrzeugen und drei benennbaren Familienprofilen. Nach dem ersten Laden funktioniert es offline. Alle Level und Hilfen sind ohne Werbung oder In-App-Käufe verfügbar.

## Auf dem iPhone

1. [Haltestelle Hui!](https://derdruckpilot.github.io/haltestelle-hui/) in Safari öffnen. Die öffentliche Spielfassung ist ohne Anmeldung erreichbar.
2. **Teilen → Zu Home-Bildschirm hinzufügen** wählen. Wenn Safari **Als Web-App öffnen** anbietet, die Option aktivieren und auf **Hinzufügen** tippen.
3. Das Spiel einmal bei bestehender Internetverbindung vom Home-Bildschirm aus öffnen, damit die Web-App ihre Offline-Dateien ablegen kann.

Spielstände und Einstellungen bleiben im jeweiligen Browser beziehungsweise in der installierten Web-App. Jede Spieladresse hat ihren eigenen Speicher. Version 1.8 übernimmt Profilnamen, abgeschlossene Level, Sterne, Münzen, Stellplätze und Einstellungen. Angefangene Fahrten aus älteren Versionen starten mit dem neuen Rundlauf von vorn. Die [bisherige Spieladresse](https://haltestelle-hui.creamy-mint-9630.chatgpt.site) bleibt ebenfalls erreichbar.

Unter **Einstellungen → Spielstände übertragen** lässt sich eine JSON-Datei mit allen drei Profilen exportieren. Sie enthält auch laufende Fahrten, freigeschaltete Stellplätze und Einstellungen. Auf einem anderen Gerät öffnest du die Datei im selben Menü. Eine Vorschau zeigt die enthaltenen Profile. Das Spiel ersetzt die vorhandenen Daten erst nach deiner Bestätigung.

## So geht’s

- Ein Fahrzeug fährt in Richtung seines Dachpfeils, wenn der Weg frei ist. Beim Antippen reserviert es seinen Stellplatz. Weitere Fahrzeuge können gleichzeitig losfahren, solange Stellplätze frei sind. Die Anzeige „…“ markiert ankommende Fahrzeuge. Manche fahren schräg. Verdeckte Fahrzeuge zeigen ihre Farbe erst bei freier Ausfahrt.
- Die ersten Level haben acht Farben, spätere bis zu elf. Schicke zuerst Fahrzeuge für Gruppen, die bereits groß genug sind. Sonst können alle Stellplätze belegt sein, während die passenden Fahrgäste noch in den seitlichen Warteschlangen stehen.
- Die Warteschlangen führen von den beiden Bildschirmrändern über den Vorplatz zum Kreisel. Alle Fahrgäste auf dem unteren Abschnitt des Rundlaufs können zu einem Fahrzeug ihrer Farbe abbiegen, sobald ein Sitz frei ist. Beim Einsteigen und Nachrücken gehen sie zügiger als auf dem Rundweg.
- Im Rundlauf haben 42 Fahrgäste Platz. Belegte Stellplätze zeigen in der Fahrzeugfarbe, wie viele Fahrgäste bis zur Abfahrt fehlen. Schnelle Abfahrten hintereinander ergeben eine Serie.
- Halte eine freie Stelle auf dem Spielfeld oder die Leertaste bei fokussiertem Spielfeld gedrückt, um Verkehr und Fahrgäste mit doppeltem Tempo zu bewegen. Loslassen stellt normales Tempo wieder her.
- Halte ein Fahrzeug gedrückt, um seine Ausfahrt und die Hindernisse auf dem Weg zu sehen.
- Ab Level 41 öffnet ein Schlüsselbus seine Schranke, sobald er voll abfährt. Der Buchstabe auf dem Dach gehört zur gleich beschrifteten Schranke.
- Ein zweifarbiger Gelenkbus hat zwei Abteile mit je 18 Plätzen. Beide Abteile müssen voll sein. Das Haltestellenschild zeigt die fehlenden Fahrgäste pro Farbe mit ihrem Symbol.
- Ab Level 2 reisen manche Fahrgäste in Gruppen. Koffer mit demselben Zeichen gehören zusammen. Eine Gruppe steigt erst ein, wenn alle im Kreisel sind und im selben Abteil genug Plätze frei sind. Die Fahrgastaufstellung wird beim Start einer Fahrt festgelegt.
- Stehen mehrere passende Fahrzeuge bereit, steigen die Fahrgäste zuerst in das mit den wenigsten noch verfügbaren Plätzen. Für Reisegruppen müssen genug Plätze im selben farblich passenden Abteil frei sein.
- Im Hauptmenü unter **Lernfahrten** kannst du Schlüsselbusse, Reisegruppen und zweifarbige Gelenkbusse in drei kleinen Rätseln üben. Abgeschlossene Übungen werden im eigenen Profil markiert.
- Reisegruppen winken beim Aufbruch zum Fahrzeug. An den Zuläufen schauen manche wartenden Figuren auf ihre Uhr oder halten nach ihrem Bus Ausschau. Jede Welt hat eigene Fahrzeugformen, etwa Sonnendächer in der Wüstenoase und Bullaugen im Korallenreich.
- Nach jedem Viertel der Fahrt verändert sich das Wahrzeichen im Kreisel. Auf der Weltkarte fährt der Bus zum nächsten Halt. Wenn alle fünf Level einer Welt gelöst sind, wird ihr Wahrzeichen auf der Karte lebendig.
- Beim Einsteigen gibt es einen Lichtimpuls und je nach Einstellung einen Ton. Browser mit Vibration API können außerdem kurz vibrieren.
- Spielgeräusche und Musik lassen sich pro Profil getrennt schalten. Der erste Tipp aktiviert den Audiokontext. Auf unterstützten iPhones behandelt die App aktiviertes Spielaudio als Medienwiedergabe.
- Die zwölf Umgebungsgeräusche haben einen eigenen Lautstärkeregler. Im Akkumodus zeichnet die App bis zu 30 Bilder pro Sekunde und reduziert Umgebungsanimationen. Beim Pausieren bleibt das letzte Spielfeldbild stehen. Beim Wechsel zu einer anderen App ruhen Spiel und Ton bis zur Rückkehr.
- Jedes Profil startet mit drei Stellplätzen. Ein erstmals gelöstes Level bringt 40 Münzen. Über **Pause → Stellplätze** oder einen gesperrten Stellplatz kannst du vier weitere Plätze für 80, 140, 220 und 320 Münzen freischalten. Ab Level 26 sind vier Stellplätze vorgesehen, ab Level 36 fünf, ab Level 41 sechs und ab Level 51 sieben.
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

Der Service Worker prüft die Dateirevisionen. Ein Update verwendet unveränderte Dateien aus dem vorhandenen Offline-Cache. Die neue Version wird erst aktiv, wenn alle benötigten Dateien vorliegen.

Vor einer Veröffentlichung `npm run check:release` ausführen. Die Prüfung baut die PWA, testet den Offline-Updatepfad und spielt die neue Weltkarten-, Ton-, Pause- und Spielstandlogik im Browser durch. Der Belastungstest öffnet Level 60 im iPhone-Hochformat und lässt vier Fahrzeuge gleichzeitig losfahren. Er misst Ladezeit, gezeichnete WebGL-Bilder sowie die Dauer langsamer Frames im Chromium-Softwarerenderer. Hardware und Browser beeinflussen die Werte.

Mit `HUI_PERF_REPORT=level-60-performance.json npm run test:performance` lässt sich ein Lauf als JSON speichern. Für einen Vergleich auf demselben Rechner kann `HUI_PERF_BASELINE` auf einen früheren Bericht zeigen. `HUI_PERF_DIST` wählt bei Bedarf ein anderes Build-Verzeichnis.

## Themenwelten der Level 41–60

Bambusgarten, Wüstenoase, Uhrwerkstadt und Korallenreich haben je eine eigene Kulisse, ein Kreiselmotiv und einen Abfahrtseffekt. Alle acht WebP-Motive wurden mit dem eingebauten ImageGen-Modus erstellt.

<details>
<summary>Bilddateien und ImageGen-Prompts</summary>

- [bambusgarten Panorama](public/art/panoramen/bambusgarten.webp)

  > Create a single original premium handcrafted 3D miniature diorama, a 4:3 landscape background for the German family puzzle Haltestelle Hui! Scene is a East Asian mountain bamboo garden, ivory and jade moon-gate pavilion with deep jade ceramic roof and little peach bells, towering bamboo, vermilion maples, floating hills behind, cool stone terrace with jade inlays. Saturated jewel colors, strong sunlit beveled figurine surfaces, fine detailed pavement, crisp high-contrast orthographic toy render. Composition: landmark sits centered near top and is fully visible with breathing room above, horizon across upper third. Camera high and looking gently down, no perspective vanishing lines across foreground. The LOWER FORTY-SIX PERCENT is a continuous unobstructed paved plaza; playable roads and center roundabout will be placed there later. Small scenic planters may frame the two very bottom corners at outer 12% only. Side edge around y=65–77% must be clear flat pavement to take horizontal pedestrian paths. No tiny vehicle models, no pedestrians, no words, text, signage labels, no game UI, no perspective blur. Fill the entire canvas with the finished environment.

- [bambusgarten Kreisel](public/art/kreisel/bambusgarten.webp)

  > One isolated transparent game centerpiece for a handcrafted premium toy diorama: tiny jade moon gate and stepped koi pond with miniature bamboo shoots and two orange koi, oval beige stone plinth. Show complete base and object, centered in a landscape 3:2 canvas, fit object snugly with margin. Camera moderately high three-quarter slightly overhead facing straight forward, rounded toy proportions, crisply modeled, bright jewel colors, believable miniature lighting. Important: true transparent background, no surrounding ground, no colored matte, no landscape, no labels or UI, no cropped edges. Faint self-shadows inside the base only.

- [wuestenoase Panorama](public/art/panoramen/wuestenoase.webp)

  > Create a single original premium handcrafted 3D miniature diorama, a 4:3 landscape background for the German family puzzle Haltestelle Hui! Scene is a sunny sandstone oasis city, sweeping pale turquoise tiled palace entrance with onion roof, palms and low gold sandstone buildings and dunes behind, apricot flagstones and lapis mosaics. Saturated jewel colors, strong sunlit beveled figurine surfaces, fine detailed pavement, crisp high-contrast orthographic toy render. Composition: landmark sits centered near top and is fully visible with breathing room above, horizon across upper third. Camera high and looking gently down, no perspective vanishing lines across foreground. The LOWER FORTY-SIX PERCENT is a continuous unobstructed paved plaza; playable roads and center roundabout will be placed there later. Small scenic planters may frame the two very bottom corners at outer 12% only. Side edge around y=65–77% must be clear flat pavement to take horizontal pedestrian paths. No tiny vehicle models, no pedestrians, no words, text, signage labels, no game UI, no perspective blur. Fill the entire canvas with the finished environment.

- [wuestenoase Kreisel](public/art/kreisel/wuestenoase.webp)

  > One isolated transparent game centerpiece for a handcrafted premium toy diorama: tiny turquoise oasis pool with layered ochre sandstone and three green palms, round sandstone plinth and small lapis mosaics. Show complete base and object, centered in a landscape 3:2 canvas, fit object snugly with margin. Camera moderately high three-quarter slightly overhead facing straight forward, rounded toy proportions, crisply modeled, bright jewel colors, believable miniature lighting. Important: true transparent background, no surrounding ground, no colored matte, no landscape, no labels or UI, no cropped edges. Faint self-shadows inside the base only.

- [uhrwerkstadt Panorama](public/art/panoramen/uhrwerkstadt.webp)

  > Create a single original premium handcrafted 3D miniature diorama, a 4:3 landscape background for the German family puzzle Haltestelle Hui! Scene is a fantastical clockwork tram town, handsome copper-roof railway terminus with a great antique brass station clock, tidy aubergine rooflines and brass street lanterns, copper-hued flagstone railway plaza. Saturated jewel colors, strong sunlit beveled figurine surfaces, fine detailed pavement, crisp high-contrast orthographic toy render. Composition: landmark sits centered near top and is fully visible with breathing room above, horizon across upper third. Camera high and looking gently down, no perspective vanishing lines across foreground. The LOWER FORTY-SIX PERCENT is a continuous unobstructed paved plaza; playable roads and center roundabout will be placed there later. Small scenic planters may frame the two very bottom corners at outer 12% only. Side edge around y=65–77% must be clear flat pavement to take horizontal pedestrian paths. No tiny vehicle models, no pedestrians, no words, text, signage labels, no game UI, no perspective blur. Fill the entire canvas with the finished environment.

- [uhrwerkstadt Kreisel](public/art/kreisel/uhrwerkstadt.webp)

  > One isolated transparent game centerpiece for a handcrafted premium toy diorama: tiny bronze and brass clockwork orrery with large polished gears and a clock globe, dark circular ceramic base and teal highlights. Show complete base and object, centered in a landscape 3:2 canvas, fit object snugly with margin. Camera moderately high three-quarter slightly overhead facing straight forward, rounded toy proportions, crisply modeled, bright jewel colors, believable miniature lighting. Important: true transparent background, no surrounding ground, no colored matte, no landscape, no labels or UI, no cropped edges. Faint self-shadows inside the base only.

- [korallenreich Panorama](public/art/panoramen/korallenreich.webp)

  > Create a single original premium handcrafted 3D miniature diorama, a 4:3 landscape background for the German family puzzle Haltestelle Hui! Scene is a colorful undersea transport village, domed opaline station encrusted with painted ceramic coral motifs, shafts of clear aqua sunlight, luminous coral gardens in corners, broad seafoam cobblestone plaza; fairy-tale crafted miniature, no fog. Saturated jewel colors, strong sunlit beveled figurine surfaces, fine detailed pavement, crisp high-contrast orthographic toy render. Composition: landmark sits centered near top and is fully visible with breathing room above, horizon across upper third. Camera high and looking gently down, no perspective vanishing lines across foreground. The LOWER FORTY-SIX PERCENT is a continuous unobstructed paved plaza; playable roads and center roundabout will be placed there later. Small scenic planters may frame the two very bottom corners at outer 12% only. Side edge around y=65–77% must be clear flat pavement to take horizontal pedestrian paths. No tiny vehicle models, no pedestrians, no words, text, signage labels, no game UI, no perspective blur. Fill the entire canvas with the finished environment.

- [korallenreich Kreisel](public/art/kreisel/korallenreich.webp)

  > One isolated transparent game centerpiece for a handcrafted premium toy diorama: tiny coral reef sculpture with vivid apricot coral branches, ivory spiral shell, small purple anemones and clear jade water on circular stone base. Show complete base and object, centered in a landscape 3:2 canvas, fit object snugly with margin. Camera moderately high three-quarter slightly overhead facing straight forward, rounded toy proportions, crisply modeled, bright jewel colors, believable miniature lighting. Important: true transparent background, no surrounding ground, no colored matte, no landscape, no labels or UI, no cropped edges. Faint self-shadows inside the base only.

</details>

## 3D-Modelle und Schriften

- **Fahrzeuge von Innerscene** — [Kleinwagen](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-car-6f062e21), [Kleinbus](https://www.innerscene.com/tools/library/3d-parts/minibus-8-m-8f4e1345) und [Stadtbus](https://www.innerscene.com/tools/library/3d-parts/low-poly-city-bus-49c04273), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Modellquellen früherer Versionen.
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

Die Spielfahrzeuge und Fahrgäste werden aus den parametrischen 3D-Formen in [miniatures.js](src/miniatures.js) gerendert und beruhen auf dem Farb- und Formstil der Vorlage.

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

### Titelbild und Kreisel in Version 1.8

Das Titelbild und die acht Kreiselmotive entstanden im eingebauten ImageGen-Modus. Die Motive wurden zugeschnitten und als WebP gespeichert. Die Kreiselmotive stehen auf einer im Spiel gebauten 3D-Fläche. Wege, Bordsteine, Fahrgäste und Partikeleffekte werden in Echtzeit gerendert.

<details>
<summary>Bilddateien und ImageGen-Prompts</summary>

- [blumenpark](public/art/kreisel/blumenpark.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A small round limestone fountain with a teal water pool and blue water streams, petunia beds, two compact rounded flower bushes, antique rose-gold trim.
+
- [sonnenbucht](public/art/kreisel/sonnenbucht.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A low white and coral striped toy lighthouse at the center of a flat oval of pale sand and turquoise tidepool, one shell and sea grasses. Sea-green, bright sun.
+
- [wolkenviertel](public/art/kreisel/wolkenviertel.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A miniature pastel blue and ivory observatory on a low cloud island, floating lilac rings, glossy golden globe barely above the clouds, two little star finials. White and sky-blue dominate.
+
- [sterneninsel](public/art/kreisel/sterneninsel.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A polished midnight-violet island with a raised cream crescent moon sculpture, brass and glass orrery, tiny lavender star lights and dark purple stones. Soft gold highlights, deep indigo and lilac.
+
- [kristallgrotte](public/art/kreisel/kristallgrotte.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A compact cluster of luminous purple and cyan crystal shards in a low circular basin of midnight blue stone with facets, turquoise runes without writing, small reflections at the base.
+
- [herbstwald](public/art/kreisel/herbstwald.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A single compact amber maple tree with a golden and copper canopy and a few russet leaves, surrounded by a low ring of maple roots and tiny toy mushrooms on a low mossy round base.
+
- [vulkanhafen](public/art/kreisel/vulkanhafen.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A small flat rocky lava island with a low black basalt cone, a glowing orange lava tidepool in front, a couple of softly lit ember stones. Friendly and sculptural, glowing orange against charcoal edges.
+
- [polarlichtstation](public/art/kreisel/polarlichtstation.webp)

  > Use case: stylized-concept. Generate one original high-quality 3D toy-diorama centerpiece asset for the middle of a compact traffic roundabout in an indie game. Genuine transparent background, isolated, no sky, no canvas color, no surrounding ground beyond the object’s compact low oval base. God-view at roughly 55 degrees above the ground, looking down from the front, absolutely no yaw tilt and horizontal center axis. This object will be composited into a live Three.js game from the exact same fixed angle, keep the whole silhouette centred inside the asset, no floating props outside its low oval base, no extra shadow outside the object, avoid tall objects. Premium warm miniature game style with sculpted glossy details and soft shadows, sharp at small size. No people, road, characters, vehicles, text or labels. A miniature navy and mint expedition cabin with warm lit windows, two small snow-dusted conifers, blue ice crystals and flat round snow at the base. A small mint weather beacon, no sky.
+
- [Titelbild](public/art/titelbild.webp)

  > Use case: stylized-concept. Portrait 2:3 premium original 3D game key art for a playful miniature bus puzzle. A gorgeous hand-built translucent emerald garden valley with little rosy lanterns, an amber-yellow retro toy city bus with large black glass and cream stripes and a turquoise mini shuttle on a curving terracotta road leading from lower middle into a blossoming valley station; fallen petals and miniature daisies. Early evening blue fir-lined hills recede toward a luminous mint and pale gold sky, softly lit rooftops and a tiny station arch. Wide enough to crop on phones. Keep the TOP THIRD quiet in deep green-blue atmosphere with subtle shapes to read white branding, concentrate beauty, depth and bus details in the middle 45 percent, and keep the very bottom naturally dark, no lettering, no vehicles cut in half, no characters, no UI, no logo, no watermark. Crisp tactile 3D illustrated visual, believable directional light and rich playful emerald and peach color grading.
+
</details>

### Spielkulissen und Materialien in Version 1.9

Die acht neuen Panoramen entstanden im eingebauten ImageGen-Modus. Die WebP-Dateien haben 1448 × 1086 Pixel. Im Spiel liegt das Panorama ohne Deckkraftmaske hinter den begehbaren Wegen. Der Übergang zur Asphaltfläche sitzt am projizierten Rand des Bahnsteigs.

Die vier ebenfalls mit ImageGen erstellten Materialtexturen haben jeweils 1024 × 1024 Pixel. Asphalt und Beton werden je nach Welt eingefärbt. Feine Oberflächenstrukturen auf der Kleidung und dem Fahrzeuglack ergänzen die Lichtreflexe in der 3D-Szene.

<details>
<summary>Bilddateien und ImageGen-Prompts</summary>

Für jedes Panorama gilt der folgende Rahmen. Die Szenenbeschreibung aus der Liste steht zwischen Rahmen und Komposition.

> Use case: stylized-concept. Asset type: full-bleed environment backplate for the top 44 percent of an original 3D toy transit puzzle, no interface. Create a single extremely polished small-scale 3D diorama render with tactile bevels, fine craft texture, vivid color, coherent sharp soft-edged sunlight and baked ambient occlusion. Medium landscape roughly 4:3, straight-on and symmetrical composition, orthographic slightly raised camera looking down at 32 degrees; view over a larger foreground terrace into a tall landmark and the local scenery.

- [blumenpark](public/art/panoramen/blumenpark.webp) — An abundant spring flower garden. A teal glass and burnished brass conservatory with a few ivory columns at upper center. Cascades of rosy cherry blossom and pink azaleas on the flanks, topiary, a few packed clusters of daffodils, blond and warm pink limestone terrace with small rectangular sett joints. Bright sapphire blue sky, vivid fresh emerald leaves. No fountain.
- [sonnenbucht](public/art/panoramen/sonnenbucht.webp) — A Mediterranean holiday harbor. Broad turquoise sea and a red-and-cream lighthouse on a short sandstone headland at upper center, ornate ceramic planters, little striped red beach umbrellas and flowering palms to the sides, clean pale honey travertine terrace with subtle mosaic accents. Strong vivid coral and aquamarine, crisp late morning. No other lighthouse.
- [wolkenviertel](public/art/panoramen/wolkenviertel.webp) — A luxurious small fantasy district above the clouds. A crisp periwinkle, ivory and brushed gold observatory with a cobalt glass dome upper center, little golden air lanterns to both sides, white cloud banks behind, detailed pale blue limestone plaza edged in gold and lilac tile. Rich sky blues, sunny crystal clear air close to camera. Local clouds stay away from the ground. No mist on the plaza.
- [sterneninsel](public/art/panoramen/sterneninsel.webp) — A little astronomy island at cobalt blue hour. A small antique gold observatory on a deep blue rocky hill upper center, two glass lamps and indigo flower beds with tiny star-shaped flowers on the sides, inky blue-violet slate paving with traces of pale mineral and a few brass studs. High contrast sapphire sky and sharp local details, illuminated terraces. No crescent statue.
- [kristallgrotte](public/art/panoramen/kristallgrotte.webp) — A jewel-toned mine visitor terrace carved inside a rock grotto. A distant upper central opening backed with enormous vivid violet amethyst and aqua crystals edged with frosty facets. Distinct groups of smaller blue gems beside dark teal slate and dark blue gray paving. Warm little miner lanterns give a pleasing contrast to intense cyan and purple, sharp clear air with no hazy wash.
- [herbstwald](public/art/panoramen/herbstwald.webp) — A richly detailed autumn woodland with a miniature half-timber shelter beyond a low covered bridge at upper center; bronze, russet and ochre maple trees along the flanks, a scattering of tiny rust leaves on the bronze limestone and ochre brick forecourt, little black iron lanterns. Amber sun, deep earthy color and defined shadows.
- [vulkanhafen](public/art/panoramen/vulkanhafen.webp) — A whimsical volcanic freight harbor with a toy-sized basalt volcano across a teal-black inlet at upper center. Obsidian stones, weathered orange harbor cranes, brass beacons and narrow glowing lava on the extreme outside edges, sturdy dark warm gray basalt block paving with tiny copper-colored insets. Clear warm red light, eye-catching dark and orange color contrast. No smoke across the scene.
- [polarlichtstation](public/art/panoramen/polarlichtstation.webp) — A little Arctic research campus at aurora blue hour, detailed glass-roofed blue research station at upper center, vibrant green teal aurora above, frosted spruce clusters and little glowing ice lamps to the sides. Lower ground is pale blue packed snow on pale gray granite setts with brushed snow crystals, subtle packed tracks on the edges. Crisp luminous air, color contrast, no fog.

> Vertical layout is mandatory: from y=0 to y=22 percent is the skyline; the principal landmark is centered at x=50 percent and occupies y=22 to y=51 percent. Detailed architecture and plantings flank that landmark with little edges down to y=78 percent, concentrated around x=17 to 28 and x=72 to 83 percent; extreme lower corners can contain cropped garden decor. From y=54 to the bottom, a continuous richly detailed but level foreground terrace with visible paving and colors. Keep the broad center of this lower half EMPTY of objects: it will receive the real-time pedestrian ring. The texture and terrain extend all the way to each edge. Details in distant scenery stay vivid and crisp; no fog, desaturation, haze, depth-of-field, backdrop fade or vignette. No people, vehicles, paths or rings, billboards, words, symbols, writing, UI, watermarks or frames.

Für jede Materialtextur gilt derselbe Rahmen mit der jeweiligen Materialbeschreibung. Der letzte Satz lautete „No objects, text, borders, icons, labels or watermarks.“.

> Use case: stylized-concept. Asset type: 1:1 square texture for a repeatable PBR color and roughness map in a 3D miniature transit game. Exactly top-down orthographic macro of just the material, completely filling the square, seamless and tileable on all four sides. Neutral even diffuse flat illumination, no perspective, zero inherent directional shadows, prominent but pleasing micro detail and high resolution.

- [asphalt](public/art/materialien/asphalt.webp) — Warm neutral dark charcoal grey finely packed asphalt aggregate, close-up uniform texture with small grey angular mineral grains, a few subtle darker patches, clear fine texture, game-friendly contrast. No road marks, cracks, shadows, perimeter or larger objects.
- [paving](public/art/materialien/paving.webp) — Medium value neutral gray fine sandblasted concrete with tightly packed small pore and mineral speckle details, some extremely subtle broad variations. For a clean decorated miniature bus boarding platform and its curbs. No joints, symbols, linework, marks, or edges.
- [kleidung](public/art/materialien/kleidung.webp) — Fine, light gray finely woven brushed cotton twill, microscopic diagonal fiber texture and soft weft. Designed for tinted miniature game uniforms, visible weave, steady value across all edges. No seams, wrinkles, buttons, shapes or discolored features.
- [karosserie](public/art/materialien/karosserie.webp) — Fine silver-gray car lacquer basecoat with small fine metallic flakes and subtle paint microstructure, realistic evenly scattered metallic dust just below satin varnish in a neutral light-gray paint with tiny silver highlights. Material sample. No objects, gradients, cracks, defects, streaks, edge defects, highlights from any particular light or shadow.

</details>
