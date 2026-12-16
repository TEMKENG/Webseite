# MA35 – Architektur- und Kostenbericht

Stand: 2026-11-19. Grundlage: offizielle GitHub-Dokumentation (am selben Tag abgerufen) und die Lizenzangaben der npm-Pakete.

## 1. Geprüfte GitHub-Pages-Bedingungen (GitHub Free)

| Punkt | Offizielle Aussage | Folge für MA35 |
|---|---|---|
| Tarif | GitHub Free für persönliche Konten: Pages nur in **öffentlichen** Repositories ("GitHub Pages in public repositories"). Private Pages gibt es nur mit GitHub Enterprise Cloud. | Repository muss öffentlich sein. Keine Geheimnisse ins Repo. |
| Art des Hostings | "Static site hosting service" für HTML, CSS und JavaScript, optional mit Build-Prozess. Kein serverseitiger Code. | Komplett statischer Vite-Build, keine API, keine Datenbank. |
| Größe der Seite | Höchstens 1 GB. | Build ist rund 1 MB groß. |
| Repository-Größe | Empfohlen höchstens 1 GB. | Kein Problem. |
| Bandbreite | Weiche Grenze von 100 GB pro Monat. | Bei ca. 400 KB gzip pro Besuch reicht das für rund 250 000 Besuche. |
| Builds | Weiche Grenze von 10 Builds pro Stunde. Gilt nicht für eigene Actions-Workflows. | Wir veröffentlichen per Actions-Workflow. |
| Deployment-Zeit | Deployments brechen nach 10 Minuten ab. | Der Build dauert unter 1 Minute. |
| GitHub Actions | Standard-Runner sind in öffentlichen Repositories kostenlos und belasten das Freikontingent nicht. | Deployment kostet nichts. |
| Seitentypen | Nutzer-Seite: Repo `<name>.github.io` (eine pro Konto). Projektseite: eine pro Repository unter `/<repo>/`. | Beide Fälle werden unterstützt (relativer Base-Pfad). |
| 404 | `404.html` im veröffentlichten Stammverzeichnis. | `public/404.html` wird mitgebaut. |
| Custom Domain | Möglich, eigene Anleitung bei GitHub. | Optional, siehe README. Der relative Base-Pfad funktioniert auch dort. |
| Nutzungsregeln | Keine Geschäfts-, E-Commerce- oder SaaS-Seiten, keine sensiblen Transaktionen wie Passwörter oder Kreditkarten. | Persönliches Portfolio ohne Formulare und ohne Datenerfassung. |

## 2. Architektur- und Kosten-Audit

| Technologie / Dienst | Zweck | Kosten | Lizenz | GitHub Pages Free kompatibel? | Einschränkungen / Hinweise |
|---|---|---|---|---|---|
| HTML5 / CSS3 | Struktur, Layout, Glas-Effekte, Responsivität | Kostenlos | Offener Standard | Ja | – |
| TypeScript 7.0.2 | Typsichere Logik, nur zur Build-Zeit | Kostenlos | Apache-2.0 | Ja | Wird nicht ausgeliefert |
| Vite 8.3.8 | Statischer Build nach `dist/` | Kostenlos | MIT | Ja | `base: './'` für beliebige Unterpfade |
| Three.js 0.187.0 | Echtes WebGL-3D: Punktwolken-Landschaft, Radarkegel, Fahrzeug | Kostenlos | MIT | Ja | Läuft nur im Browser |
| GLSL-Shader (eigene) | Radar-Sweep, LiDAR-Punkte, Wellen | Kostenlos | Eigener Code | Ja | Fallback ohne WebGL vorhanden |
| GSAP 3.15.1 (+ ScrollTrigger) | Kamerafahrt beim Scrollen, Text-Reveals | Kostenlos | GSAP Standard "no charge" License | Ja | Kommerzielle Nutzung erlaubt. Ausnahme: Tools, die mit Webflow konkurrieren. Trifft hier nicht zu |
| Space Grotesk Variable (@fontsource) | Überschriften | Kostenlos | OFL-1.1 | Ja | Selbst gehostet, keine Google-Anfragen (DSGVO) |
| Inter Variable (@fontsource) | Fließtext | Kostenlos | OFL-1.1 | Ja | Selbst gehostet |
| MA35-Logo (SVG) | Marke, Favicon | Kostenlos | Eigenes Werk | Ja | Keine Fremd-Assets |
| GitHub Actions | Build und Deployment | Kostenlos (öffentliches Repo) | – | Ja | Offizielle Actions `checkout`, `setup-node`, `configure-pages`, `upload-pages-artifact`, `deploy-pages` |
| GitHub Pages | Hosting | Kostenlos | – | Ja | Siehe Tabelle 1 |

**Bewusst nicht verwendet:**

| Kandidat | Entscheidung | Begründung |
|---|---|---|
| React / React Three Fiber | Nicht verwendet | Wäre kompatibel. Bei einer einzigen Seite ohne komplexen Zustand kostet es aber ca. 45 KB gzip mehr und bringt keinen Gewinn. Three.js direkt ist schlanker. |
| Framer Motion | Nicht verwendet | Setzt React voraus. GSAP deckt alle Animationen ab. |
| Astro | Nicht verwendet | Wäre kompatibel. Für eine Seite genügt Vite. |
| Kontaktformular-Dienste, Analytics, CMS | Nicht verwendet | Bräuchten Fremddienste oder ein Backend. Kontakt läuft über `mailto:`, LinkedIn und GitHub. |
| Google Fonts per CDN | Nicht verwendet | Externe Anfrage mit IP-Übertragung. Fonts sind selbst gehostet. |

## 3. Entscheidungen nach Rollen

- **Creative Director:** Leitidee "Virtuelle Probefahrt". Die Seite ist eine nächtliche Testfahrt durch eine Landschaft aus LiDAR-Punkten. Ein Radar tastet die Szene ab. Primärfarbe Blau (`#2F6BFF` Signal, `#0A1A3F` Navy, `#7CC4FF` Eisblau, `#020617` Hintergrund). Marke: MA35-Monogramm mit drei Radarbögen. Alles ist eigener Code, kein kostenpflichtiges Designsystem.
- **UI/UX Designer:** Eine Seite mit Ankern (`#profil`, `#erfahrung` …). Es gibt kein Routing, also auch keine Rewrites. Navigation hat Fortschrittsanzeige, ist per Tastatur bedienbar, hat einen Skip-Link und ein mobiles Menü. Inhalte sind echtes HTML und funktionieren auch ohne JavaScript und ohne WebGL.
- **3D & Motion Designer:** Three.js-Szene mit ca. 18 000 Punkten (auf Smartphones weniger), eigenen Vertex- und Fragment-Shadern, Radar-Sweep, Fahrzeug aus Linien und Partikel-Sternfeld. Die Kamera fährt per GSAP ScrollTrigger mit. `prefers-reduced-motion` schaltet auf eine ruhige Standszene um. Pixel-Ratio ist begrenzt, und die Animation pausiert, wenn der Tab nicht sichtbar ist.
- **Frontend Architect:** Vite, TypeScript, Three.js, GSAP. Alles wird zur Build-Zeit gebündelt. Assets werden über Vite-Imports oder `public/` mit relativen Pfaden eingebunden. Es gibt keine Laufzeit-Abhängigkeit von Servern, CDNs oder Schlüsseln.
- **Critical Reviewer:** Ein Kontaktformular wurde verworfen, weil es einen Server oder einen Drittanbieter braucht. Google Fonts wurden verworfen (Datenschutz). Telefonnummer, Anschrift und Geburtsdatum werden nicht veröffentlicht, da das Repository und die Seite öffentlich sind. Die E-Mail-Adresse wird erst im Browser zusammengesetzt, damit einfache Spam-Crawler sie schwerer finden.

## 4. Routing und Pfade

- `base: './'` in `vite.config.ts`: Alle Asset-URLs im Build sind relativ. Die Seite funktioniert deshalb unter `https://name.github.io/`, `https://name.github.io/repo/`, einer Custom Domain und sogar lokal über `file://` (nur ohne Module-Fonts).
- Navigation nur über Hash-Anker. Unbekannte Pfade landen auf `404.html`, die nach 5 Sekunden zur Startseite zurückleitet. Der Pfad dorthin wird im Browser ermittelt: Liefert `/<erstes Segment>/` die MA35-Startseite, ist das eine Projektseite, sonst geht es zu `/`.

## 5. Validierung (2026-11-19)

| Prüfung | Ergebnis |
|---|---|
| Produktions-Build (`npm run build`, inkl. `tsc`) | Fehlerfrei, `dist/` ca. 1,1 MB |
| Ausgabeformat | Nur HTML, CSS, JS, SVG, WOFF2 |
| Assets unter Unterpfad `/ma35-website/` und unter `/` | Alle Status 200, keine absoluten Pfade im Build |
| 404 unter Unterpfad | Status 404, Link führt zu `/ma35-website/` |
| Interne Anker | Alle Ziele vorhanden, Einblendungen funktionieren auch bei direkten Sprüngen (`#kontakt`) |
| 3D und Animation | Szene rendert, Kamerafahrt folgt dem Scrollen |
| Desktop und Smartphone (375 px) | Kein horizontales Scrollen, mobiles Menü funktioniert |
| Backend / bezahlte Dienste | Keine. Externe Links nur zu LinkedIn, GitHub, Arbeitgebern und Hochschulen |

## 6. Erweiterung „Kompetenz-Welten“ (Branch `feature/portfolio-3d-expansion`, 2026-11-19)

| Baustein | Datei | Zweck |
|---|---|---|
| Gemeinsame 3D-Bühne | `src/worlds/stage.ts` | Ein Renderer und ein Canvas für alle Welten, eigener Orbit (horizontal ziehen, vertikal scrollt die Seite: `touch-action: pan-y`), Picking, HTML-Labels, Pausieren außerhalb des Sichtbereichs |
| Steuerung | `src/worlds/controller.ts` | Tabs mit Tastaturbedienung (Pfeile, Home/End), Schritte mit `aria-current="step"`, Deep-Links `#welt-*` per `replaceState`, Lazy-Loading per IntersectionObserver, Autoplay bis zur ersten Interaktion |
| Texte und Belege | `src/worlds/meta.ts` | Einzige Quelle für Welt-Texte, Kennzeichnung „Belegt“ vs. „Illustrativ“; `scripts/gen-static-worlds.mjs` erzeugt daraus die Textfassung ohne JS/WebGL in `index.html` |
| A Automotive | `src/worlds/automotive.ts`, `src/data/sensors.ts`, `src/three/car.ts` | 12 Ultraschallsektoren als räumliche Volumen, Bodenprojektionen (Überlappungen leuchten additiv heller), Winkelbögen, Sensorauswahl per Klick und Liste |
| B Computer Vision | `src/worlds/vision.ts` | Pixelraster (InstancedMesh), echte Sobel-/Laplace-/Glättungsfilter und Max-Pooling im Browser, Dense-Schicht, Softmax, Konfusionsmatrix, Pruning und Quantisierung |
| C NLP | `src/worlds/nlp.ts` | Eingabe bleibt lokal, Tokenisierung, Hash-Vektoren, Aufmerksamkeitsbögen, Stichwort-Lexikon als transparenter Demo-Klassifikator |
| D ML-Lifecycle | `src/worlds/lifecycle.ts` | Geschlossene Bahn mit vier Stationen, Partikelstrom, Klick fokussiert eine Station |

**Ehrlichkeitsregeln**
- Ultraschall: Es gibt keine dokumentierten Öffnungswinkel oder Reichweiten. Alle Werte in `sensors.ts` sind `schematic`. Zahlen erscheinen nur über `formatAngle()`/`formatRange()` und nur bei `documented` mit Quelle. Sonst steht dort `α_h`, `α_v`, „nicht dokumentiert“.
- ML-Szenen: Bilder, Klassen, Wahrscheinlichkeiten und Konfusionsmatrix sind als „illustrativ“ gekennzeichnet. Die Stationstexte nennen nur Erfahrungen aus dem Lebenslauf.

**Performance und Kompatibilität**
- Höchstens zwei WebGL-Kontexte (Hintergrund und Bühne). Der Hintergrund pausiert, solange die Bühne sichtbar ist, und wird auf Smartphones ausgeblendet.
- Weltwechsel gibt Geometrien, Materialien und Texturen frei. Pixel-Ratio der Bühne auf Smartphones ≤ 1,25.
- Jede Welt ist ein eigener Chunk (5–12 KB), `three` liegt in einem gemeinsamen Chunk. Es gibt keine neuen Abhängigkeiten, kein Backend und keine externen Dienste. Die Seite bleibt mit GitHub Pages Free kompatibel.


## 7. Cinematic One-Page (Branch `feature/cinematic-one-page-experience`, 2026-11-23)

Die Kompetenz-Welten mit Tabs und Schritt-Buttons sind durch eine scrollgesteuerte Story ersetzt. Es gibt kein Scroll-Hijacking: Die Seite scrollt normal, die Bühne reagiert nur.

| Baustein | Datei | Zweck |
|---|---|---|
| Inhalte | `src/story/chapters.ts` → `scripts/gen-story.mjs` | Einzige Quelle für Kapitel, Phasen, Technologien und Kennzeichnung „Belegt/Illustrativ“. Daraus wird statisches HTML in `index.html` erzeugt |
| Steuerung | `src/story/controller.ts` | Lesezeile (50 % Desktop, unter der Bühne auf Smartphones) → Kapitel/Phase. Lazy-Loading der Welt-Chunks, HUD, Fortschrittsleiste, Pausieren außerhalb des Sichtbereichs |
| Bühne | `src/worlds/stage.ts` | Ein Renderer. Kapitelwechsel als Noise-Dissolve über zwei Render-Targets mit Scan-Kante, alte Kamera fährt hinein, neue zoomt heran. Dauerhafte Partikel-Atmosphäre in Kapitelfarbe. Bildversatz (`setViewOffset`) stellt die Szene rechts neben den Text |
| Welten | `vision.ts`, `lidar.ts`, `vaiva.ts`, `automation.ts`, `nlp.ts` | Je Station eine eigene Inszenierung mit 3 bis 6 Phasen (Ausgangspunkt → Prozess/Werkzeuge → Lösung) |
| Sensorik | `src/worlds/sensor-geometry.ts`, `src/data/sensors.ts` | Ultraschallsektoren (schematisch, Zahlen nur bei dokumentierter Quelle) |

**Neue Abhängigkeit:** keine. `MeshSurfaceSampler` stammt aus `three/addons` (MIT, Teil des three-Pakets).

**Validierung** (Headless-Chrome mit SwiftShader, 1440×900 und 390×844):

| Prüfung | Ergebnis |
|---|---|
| Build | `tsc` und `vite build` fehlerfrei |
| Pfade `/Webseite/` und `/` | Alle 30 Dateien Status 200, 404-Seite greift |
| Alle 22 Phasen in 5 Kapiteln, inkl. Kapitelübergängen | Keine Konsolen- oder Seitenfehler |
| Smartphone | Kein horizontaler Überlauf (390 px), Bühne oben, Text darunter |
| `prefers-reduced-motion` | Endzustand jeder Phase sofort, keine Übergänge |

## 8. Übernommene UI-Revision (2026-12-05)

Der ursprüngliche Bericht oben dokumentiert den Ausgangsstand. Seit der UI-Revision ist die Sensorzeichnung die Standardansicht; die bisherige Three.js-Szene ist als lazy geladene **3D-Probefahrt** auf derselben Seite verfügbar. Keine Route, kein Backend und kein externer Laufzeitdienst wurden hinzugefügt.

- `public/design-tokens.css`: gemeinsame Grundlage für Hauptseite und Markenübersicht.
- `src/visuals.ts`: lokale Hairline-Einbindung, Tastaturbrücke und Lifecycle. Der unveränderte Kernel liegt in `public/visuals/` (MIT); die eigene Figur in `src/visuals/sensors.js`.
- `SceneApi` behält `setProgress`, `setPointer`, `onHud`, `dispose` und ergänzt `setPaused`. Canvas-Größe folgt seiner eigenen Fläche statt dem Fenster. Reduced Motion rendert einzelne Standbilder, auch nach Größenänderungen.
- Der Build setzt mit `scripts/build-sensor-figure.mjs` das eigenständige Hairline-HTML zusammen, prüft TypeScript und führt anschließend Vite aus.
- E-Mail-Aufbau, Kennzahlen, Abschnittsanker, GitHub-Pages-Base-Pfad und 404-Erkennung sind erhalten. `public/404.html` wurde bei dieser Revision wegen einer bereits vorhandenen lokalen Änderung nicht bearbeitet.
- Prüfungen und visuelle Belege stehen in [UI-REDESIGN.md](UI-REDESIGN.md).

## 9. Aktuelle Cinematic-/Editorial-Integration (2026-12-05)

`origin/develop` (`40aa64d`) ist in `feature/cinematic-one-page-experience` integriert. Die Abschnitte 6–8 beschreiben historische Zwischenstände; die aktuelle Dateilandkarte steht in `../agent.md`.

- Hero und Story verwenden denselben zentralen Token-Satz. Hero: Hairline-Sensorfigur plus optionale alte Probefahrt. Story: eigene sticky Visualgruppe neben der Textspur, auf Mobil über dem Text. Keine abgedunkelte Vollbildbühne hinter Inhalt.
- `src/story/chapters.ts` bleibt alleinige Quelle für die fünf Kapitel/22 Phasen; `scripts/gen-story.mjs` läuft vor Hairline-Assemblierung/Typecheck/Vite und validiert die Marker. Node >=22.18 ist in Paket/Lockfile dokumentiert.
- `Stage` ergänzt `setPaused`/`requestRender`; `WorldCtx.reducedMotion` ist dynamisch und `invalidate` zeichnet statische Controls neu. Pausierte/Reduced-Motion-Welten haben keine Dauer-Render-Schleife. Neue Phasen, Größenänderungen und NLP-Eingaben liefern trotzdem ein korrektes Standbild.
- Controller: natives Vorwärts-/Rückwärtsscrollen, Lazy-Imports mit Race-Token, native Kapitelanker, `aria-current`, Pause/Replay, Tastatur-Orbit und statischer Fehler-/Kontextverlust-Fallback. Mobiler Sticky-Abstand entspricht dem 96px-Anker-Offset; dadurch verschiebt Fokus auf Bühne/Controls nicht die ausgewählte Phase.
- Alle Fakten/Phasen bleiben erhalten. Schmalere Schrift-/Control-/Metadatenlayouts ersetzen Karten, Glows und Badges. Nebentätigkeit Kameni bleibt getrennt vom Ehrenamt; Sprachen haben einen eigenen Abschnitt. `#erfahrung`/`#engagement` bleiben Legacy-Aliase.
- Neue Regression: `scripts/check-story.py` (144 Checks), Basisregression erkennt beide Seitenvarianten. Aktuelle Ergebnisse und Bilder: `CINEMATIC-REDESIGN.md` / `cinematic-review/`; ältere Belege werden nicht überschrieben.
