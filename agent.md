# MA35 — Repository-Landkarte für Agenten

Stand: 2026-12-05. Einstieg für neue Sitzungen; Pflegepflicht siehe `AGENTS.md`.

## 1. Schnellstart und Aktualität

Diese Datei ersetzt die **routinemäßige erneute Gesamterkundung**. Zuerst diesen Überblick lesen, dann nur auftragsrelevante Quellen prüfen. Er ist eine gepflegte Landkarte, kein Ersatz für die konkrete Quelldatei vor einem Edit und kein Beweis einer neuen vollständigen Codeprüfung.

1. `git status --short` und `git branch --show-current`: fremde Änderungen respektieren, nicht direkt auf `main` editieren.
2. `git log -1 --format='%h %s' -- agent.md`: letzte dokumentierte Pflege feststellen. Falls spätere Commits existieren, deren Dateiliste/Diffs gezielt auf undokumentierte Änderungen prüfen; zusätzlich den aktuellen Arbeitsbaum beachten.
3. Die passende Zeile der Landkarte unten wählen. Nicht pauschal `node_modules/`, `dist/`, Bilder, die große Hairline-Engine oder das Lockfile einlesen.
4. Bei einem Widerspruch gewinnt der echte Code. Nur den fraglichen Bereich nachprüfen und diese Datei korrigieren. Einen explizit neu angeforderten Tiefen-Audit transparent von der Nutzung dieser Zusammenfassung unterscheiden.

## 2. Produkt und Stack

- **MA35**, deutschsprachiges persönliches Portfolio von Thibaut Temkeng. Zweck: beruflichen Werdegang, Software-/Sensorikkenntnisse und Kontakt zeigen.
- Statische **Vite-8-/TypeScript-7-App**, ES-Module, ES2022, TypeScript `strict`, natives HTML/CSS/DOM. Kein React, Next.js, Tailwind oder Component-Framework.
- Laufzeitpakete: **Three.js**, **GSAP + ScrollTrigger**, selbst gehostete Fontsource-Familien **Inter Variable** und **Space Grotesk Variable**. Genaue Versionen: `package.json`/Lockfile.
- Kein Backend, CMS, Auth, Formular, Datenspeicher, Analytics, App-API oder API-Key. E-Mail läuft über `mailto:`; externe Ziele öffnen überwiegend neue Tabs.
- Fachlich passende Standardvisualisierung: interaktive isometrische SVG-Sensorfigur. Optional umschaltbare, lazy geladene Three.js-Probefahrt.
- Deployment: statisches `dist/` auf GitHub Pages; relative Asset-Pfade, kein SPA-Router.

## 3. Wo liegt was?

| Pfad | Zuständigkeit / Wann lesen? |
|---|---|
| `index.html` | Gesamter Portfolio-Inhalt, SEO-Metadaten, DOM-Struktur, Anker, Buttons und `data-*`-Bindings. Texte hier ändern, nicht in TypeScript duplizieren. |
| `src/main.ts` | App-Einstieg: CSS/Fonts, Menü, E-Mail/Jahr, Scroll/Navigation, Kennzahlen, Auswahl und Lifecycle der 3D-Ansicht. |
| `src/style.css` | Layout und gemeinsame Primitives: Navigation, Hero, `.btn`, `.section`, `.card`, `.stats`, `.timeline`, `.skills`, `.edu`, Kontakt, Footer; Responsive-/Reduced-Motion-Regeln. |
| `public/design-tokens.css` | Zentrales `:root`: Farben, Schriften, 4px-Abstände, Radien, Fokus, Motion, Container und Hairline-Palette. Wird von Haupt-CSS importiert und auf der Markenübersicht direkt verlinkt. |
| `src/visuals.ts` | Brücke zur lokalen Hairline-Engine: Kernel laden, Figur mounten, Tastatur-/Fokussteuerung, Readout übersetzen, Lifecycle/BFCache beachten. |
| `src/visuals/sensors.js` | **Eigene** Hairline-Figur und Geometrie: Fahrzeug, Radar-/LiDAR-/Ultraschallfelder, feste Hit-Flächen, Tween-/Readout-Verhalten. |
| `src/visuals/sensors.d.ts` | Moduldeklaration für die JS-Figur beim TypeScript-Import. JS-Geometrie zusätzlich über Build/Browser prüfen. |
| `src/scene.ts` | Three.js-Renderer, Shader, Landschaft/Fahrzeug/Sensoren, Kamera-Stationen, Pointer, HUD, Resize/Visibility/Pause. Für 3D-Änderungen hier lesen. |
| `public/visuals/hairline-kernel.js` | Unveränderter vendorter MIT-Upstream-Kernel; globale `HL`-API. Nicht als normalen App-Code umschreiben. Lizenz: `HAIRLINE-LICENSE`. |
| `scripts/hairline-bench.html` | Unveränderte MIT-Upstream-Bench mit Slots für Kernel/Figur. Nicht für Portfolio-Layoutänderungen editieren. |
| `scripts/build-sensor-figure.mjs` | Setzt Kernel + Bench + eigene Figur zu eigenständigem HTML zusammen. Keine externe Laufzeitabfrage. |
| `public/visuals/hairline-sensors.html` | **Generiertes, versioniertes** Standalone-Artefakt. Nicht direkt editieren; mit Build regenerieren und bei Quelländerungen mitcommitten. |
| `public/visuals/sensors-static.svg` | Statische Version der realen Figur ohne JS. Bei Geometrieänderungen ebenfalls nachführen; wird derzeit nicht automatisch vom Build erzeugt. |
| `public/brand/index.html` | Eigenständige `/brand/`-Übersicht, SVG-Downloads, direkte Token-Nutzung; nicht über den Haupt-Vite-Einstieg gerendert. |
| `public/brand/*.svg`, `public/favicon.svg` | Originale MA35-Markenassets; nicht ungefragt ersetzen oder umfärben. |
| `public/404.html` | Eigenständige Fehlerseite. Ermittelt Startseite unter Root/Repo-Unterpfad und leitet nach 5 Sekunden zurück. |
| `scripts/serve-subpath.mjs` | Node-Server für echtes `dist/` unter `/ma35-website/`; unbekannte Pfade liefern `404.html` mit Status 404. |
| `scripts/check-ui.py` | Playwright-Browserregression, via `uv` ohne neue npm-Abhängigkeit. URL/Screenshot-Ziel als Parameter. |
| `package.json`, `package-lock.json` | Befehle und Abhängigkeiten; nicht ohne Anlass lesen/ändern. |
| `vite.config.ts`, `tsconfig.json` | Relatives `base: './'`, statischer Build; strenge TS-Prüfung. |
| `.github/workflows/deploy.yml` | GitHub Actions: `npm ci` → `npm run build` → Pages. Push auf `main` oder manuell; Branch-Push allein deployt nicht automatisch. |
| `.gitignore` | Build/Dependencies, lokale Tool-/Testausgaben, Python-Cache, `.env`/Logs/OS-Dateien ignoriert. Env-Vorlagen erlaubt. |
| `.21st/DESIGN.md`, `.21st/design.json` | Gepflegte Designentscheidungen/-Constraints; keine Pflicht zu externem Toolabruf für normale Änderungen. |
| `README.md` | Lokaler Betrieb, Veröffentlichung, Inhalte, Lizenzen und Browser-Prüfbefehle. |
| `docs/ARCHITEKTUR.md` | Hintergrundbericht: historischer Ausgangsstand plus Abschnitt zur UI-Revision. Für aktuelle Architektur zuerst diese Landkarte verwenden. |
| `docs/UI-REDESIGN.md`, `docs/ui-review/` | Redesign-Begründung, historische Prüfergebnisse und bewusst versionierte Vorher-/Nachher-Bilder. Nicht mit temporären Screenshots überschreiben. |
| `src/assets/` | Aktuell ohne benötigte Assets. `dist/`/`node_modules/` sind generierte bzw. installierte Dateien, keine Edit-Ziele. |

## 4. Seiten, Routing und Inhalt

Hauptseite: Hero → `#profil` → `#erfahrung` → `#kompetenzen` → `#projekte` → `#engagement` → `#kontakt` → Footer. `#top` ist der Header-/Home-Anker.

- Profil: vier Kennzahlen. Erfahrung: drei Stationen. Kompetenzen: acht Gruppen. Projekte: zwei Studienabschlüsse und zwei weitere Projekte. Engagement: drei Tätigkeiten. Kontakt: E-Mail, LinkedIn/GitHub, Sprachen, Weiterbildung, Region.
- Keine Router-/Rewrite-Konfiguration. Weitere statische URLs: `/brand/`, `/visuals/hairline-sensors.html` (auch `?theme=dark`, `?play=1`) und die 404-Datei; alle auch unter dem Repo-Unterpfad.
- `data-ma35-home` am Haupt-HTML wird von der 404-Startseitenerkennung gelesen: nicht entfernen.
- Berufliche Fakten, Daten und Linkziele nicht für ein Redesign erfinden/verändern. Keine privaten Telefon-/Adress-/Geburtsdaten veröffentlichen. Das im README erwähnte `lebenslauf.yml` liegt **nicht** im Repository; Website-Inhalte stehen in `index.html`.

## 5. Datenfluss und wichtige Verträge

### App / DOM (`src/main.ts`)

- Setzt `.js` am Dokument; liest Reduced Motion und Mobile/Coarse Pointer über Media Queries.
- `a[data-u][data-d]` → Adresse im Browser zusammensetzen → `href="mailto:…"` und inneres `span` aktualisieren. HTML hält lesbare `[at]`-Rückfallebene. `[data-year]` → aktuelles Jahr.
- `.nav__toggle` steuert `.nav__links.is-open`, `aria-expanded` und Label. Schließt bei Linkwahl, Escape (Fokus zurück), Außenklick, Focusout oder Wechsel zum Desktop-Breakpoint.
- `sectionIds` in `main.ts` bestimmt die Reihenfolge der sieben Kamera-/Scroll-Stationen. `scrollProgress()` → `SceneApi.setProgress`; Dokumentfortschritt → `.nav__progress i`; aktive Links → `.is-active`/`aria-current`. Neue/geänderte Abschnitte mit Kamera-Arrays abgleichen.
- Initiale Hash-Ziele werden nach Laden der Seite/Fonts ausgerichtet. Direkte Deep Links müssen auch mit Font-Reflow funktionieren.
- `[data-count]`, `[data-prefix]`, `[data-suffix]`: IntersectionObserver/GSAP zählt die vorhandenen Kennzahlen; bei Reduced Motion bleiben fertige HTML-Werte sichtbar.
- Eine kurze Hero-Einblendung; `.reveal`-Inhalte sind grundsätzlich sichtbar. Keine CSS-Versteckpflicht, die Inhalte bei fehlendem JS verschwinden lässt.

### SVG und 3D

- `mountSensors()` lädt den **lokalen** Kernel über einen aus `import.meta.env.BASE_URL` abgeleiteten Pfad. Globale `HL`-/`hairline`-Brücke wird vor dem dynamischen Import der Figur bereitgestellt. Statische SVG erst beim erfolgreichen Mount ersetzen.
- Figur: `mount({stage, svg, read}, value)` → `{set(value), destroy()}`. Kernel besitzt Pointer/Frames/Reduced-Motion-/Offscreen-Verhalten. Eigene Figur soll feste Rest-Hit-Flächen und begrenzte Bewegung behalten, keine zweite Endlosschleife hinzufügen.
- IDs `sensor-stage`, `sensor-read`, `sensor-help`, `sensor-viewport` sowie `.sensor[data-view]` und View-Buttons gehören zusammen. Pfeile wählen Sensorfelder; Escape/Blur zurück in Ruhe. `pagehide` mit `persisted=true` darf die Figur für den BFCache nicht zerstören.
- `.sensor__views button[data-view]`: `sensors` (Standard) oder `scene`. `.sensor__pause` steuert Pause. `setView()` aktualisiert Pressed-Zustände, Fokus, Hilfetext und Sichtbarkeit.
- `scene.ts` wird erst bei **3D-Probefahrt** importiert. WebGL-Prüfung oder Lade-/Rendererfehler → Sensoransicht behalten und 3D-Auswahl deaktivieren.
- `SceneApi`: `setProgress(number)`, `setPointer(x,y)`, `onHud(callback)`, `setPaused(boolean)`, `dispose()`. HUD-Felder: `angle`, `points`, `speed` → `[data-hud]`.
- `CAM_POS`/`CAM_TARGET` passen zur Abschnittsreihenfolge. Canvas-Größe stammt von `canvas.clientWidth/clientHeight`, nicht vom Vollfenster. Pointer wird relativ zur Canvas-Fläche normalisiert.
- Szene pausiert bei manueller Pause, anderer Ansicht, Offscreen oder verborgenem Tab. Reduced Motion: Standbilder statt Dauerloop, auch nach Resize. Mobile: geringere Punktanzahl/DPR. Bei API-/Lifecycle-Änderungen diese Bedingungen erhalten.

### 404 / Pfade

`public/404.html` prüft per lokalem Fetch, ob `/<erstes Segment>/` die Startseite mit `data-ma35-home` ist; dann dorthin, sonst `/`. Home-Link und Weiterleitung nach 5 Sekunden müssen stimmen. Keine führenden absoluten Asset-Pfade einführen: Root, `/ma35-website/` und Custom Domains müssen funktionieren.

## 6. Design-Grundlage

„Engineering editorial“: technische, ruhige Navy-Flächen, Signalblau, klare Hierarchie, Haarlinien und offene Dokument-/Listenlayouts statt Card-in-Card.

- Tokens ausschließlich zentral pflegen. Originales `--blue` ist Marken-Signal; `--blue-action` ist die dunklere kontrastgeprüfte Variante für weiße Button-Schrift.
- 4px-Skala, maximal 1248px Außencontainer; Space Grotesk für Überschriften, Inter für Text, selbst gehostet. Buttons/Navigation native HTML-Primitives.
- UI-Breakpoints liegen überwiegend bei 1000/860/600px. Die 760px-Media-Query in JS betrifft 3D-/Pointer-Optimierung, nicht das Menü.
- Fokus sofort sichtbar, `prefers-reduced-motion` beachten. Keine Verlaufsschrift, Chrome-Glows, dekorative Statusdots oder Inhaltskarten-Hover-Lifts. Die vorhandenen originalen Marken-SVGs und fachlichen 3D-Sensoreffekte sind bewusst erhalten.
- Neue Content-Blöcke und Markup-Änderungen mit zugehörigen CSS-Selektoren und Browserchecks abgleichen. Nicht wegen eines kleinen UI-Auftrags ein Framework/Designpaket installieren.

## 7. Build und Verifikation

```bash
npm install                         # bzw. npm ci für lockfile-exakte Installation
npm run dev                         # Vite-Entwicklung
npm run build                       # Standalone-HTML generieren → tsc --noEmit → vite build
npm run preview -- --port 4174       # laufender Produktions-Preview
npm run preview:subpath              # Node-Server, Port 4321, /ma35-website/
```

Browserprüfung in einem zweiten Terminal (`uv`/Python/Chromium erforderlich):

```bash
uv run --with playwright python -m playwright install chromium
uv run --with playwright python scripts/check-ui.py --url http://localhost:4174/
uv run --with playwright python scripts/check-ui.py --url http://localhost:4321/ma35-website/
# Temporäre Bilder nicht in die versionierten Belege mischen:
uv run --with playwright python scripts/check-ui.py --url http://localhost:4174/ --screenshots .ui-review/
```

- Kein `npm test`/ESLint-Skript vorhanden. Build ist der bestehende Typecheck. Browserchecks decken 11 Breiten (320–1920px), Inhalte/Anker, Kontakt, Menü/Fokus, Sensor-Tastatursteuerung, 3D/HUD/Pause, Brand-Assets, Reduced Motion sowie fehlendes JS/WebGL ab.
- 404-Status, Home-Ermittlung und 5-Sekunden-Redirect bei Pfad-/Deploymentänderungen zusätzlich prüfen; nicht Bestandteil der 38 Browserchecks.
- Dokumentierter UI-Ausgangsnachweis: 38/38 Browserchecks jeweils unter Root und Unterpfad; axe/Hallmark/21st ohne Fehler/Warnungen gemäß `docs/ui-review/checks.json`. Das sind **historische** Ergebnisse, keine Bestätigung für spätere Änderungen.
- Hairline-Validator und Design-CLIs sind externe, nicht im Projekt installierte Werkzeuge. Für normale Aufgaben keine erneute Skill-Installation/-Suche oder bild-/lockfileweite Analyse nötig. Neue UI visuell und bei Bedarf auf Kontrast prüfen.
- WSL-Hinweis: `npm` kann Windows-Node benutzen, während `node` nur als `node.exe` verfügbar ist. Windows-Server aus WSL ggf. über Host-Gateway statt `localhost` erreichen. Linux-Playwright kann separate Browser-Systembibliotheken benötigen. Das ist kein Grund, App-Abhängigkeiten zu ändern.

## 8. Verbindlicher Abschluss- und Pflegecheck

Vor jeder Fertigmeldung / jedem Code-Commit:

- [ ] Betroffene Quelle und direkte Verträge geprüft; keine fremden Änderungen überschrieben oder ungefragt gestaged.
- [ ] Code, Markup/Inhalte, CSS, Config, Build oder Tests geändert? **Dann diese `agent.md` im selben Änderungssatz nachführen**, inklusive kurzer „Letzte Pflege“; nicht nur eine unveränderte Datei neu speichern.
- [ ] Bei Struktur-/API-/Dateiänderungen die passende Tabelle und den Datenfluss oben korrigieren. Bei neuem Verhalten Fallbacks, Prüfbefehle und Tests anpassen. Historisches UI-Protokoll nicht stillschweigend als aktuelle Architektur behandeln.
- [ ] Bei Figuränderungen Standalone-HTML regenerieren und statisches Fallback prüfen/nachführen; Kernel/Bench/Lizenz respektieren.
- [ ] `npm run build`; bei UI/Logik passende Browserprüfungen. Nicht ausgeführte Prüfungen ausdrücklich benennen. Dokumentationsänderungen benötigen keine erneute komplette UI-Testmatrix, wenn Code/Assets unverändert sind.
- [ ] `git diff --check` auf den eigenen Änderungssatz, Staging-Inhalt und Branch kontrollieren. Kein Push/Merge ohne Auftrag.
- [ ] Kurz melden: Änderung, betroffene Dateien, Prüfstatus und verbleibende Punkte. Diese Landkarte aktuell halten, nicht mit fortlaufenden Sitzungslogs aufblasen.

## Letzte Pflege

2026-12-05: Erstellt nach der vollständigen Repository-Analyse und dem Engineering-Editorial-Redesign samt `.gitignore`-Erweiterung. Zuständigkeiten, DOM-/SceneApi-Verträge, Build-Artefakte, Fallbacks und Prüfbefehle gezielt mit den Quellen abgeglichen. `AGENTS.md` verweist auf diesen einzigen kompakten Architektur-Einstieg und macht seine Pflege bei Änderungen verpflichtend.
