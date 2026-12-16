# MA35 — UI-Redesign und Prüfprotokoll

Stand: 2026-12-05. Branch: `design/engineering-editorial`.

Dieser Bericht dokumentiert die ursprüngliche Editorial-Variante. Für die spätere Integration in den Cinematic-Branch gilt zusätzlich [CINEMATIC-REDESIGN.md](CINEMATIC-REDESIGN.md).

## 1. Vollständige Repository-Analyse vor dem ersten Code-Edit

### Stack und Setup

- Vite 8, TypeScript 7 im Strict-Modus, native HTML-/DOM-Komponenten; kein React, Next.js oder Tailwind.
- Three.js mit eigenen GLSL-Shadern; GSAP und ScrollTrigger für Animation und Kennzahlen.
- Inter und Space Grotesk aus lokalen Fontsource-Paketen, keine Font-CDNs.
- `npm run build` prüft TypeScript und erstellt den statischen Build; Dev-, Preview- und GitHub-Pages-Unterpfadserver sind vorhanden. Vorher kein eigener Test-Runner.
- Deployment über `.github/workflows/deploy.yml`: Build mit `npm ci`, anschließend GitHub Pages. `base: './'` erlaubt Root, Projekt-Unterpfad und Custom Domain.
- Ausgangsstyles in `src/style.css`: Navy-/Blautöne, Glasflächen, Verlaufsschrift, Glows, uneinheitliche Abstände und viele abgerundete Karten.

### Architektur und Datenfluss

| Datei / Bereich | Aufgabe und erhaltener Vertrag |
|---|---|
| `index.html` | Alle öffentlichen Portfolio-Inhalte, Abschnitts-IDs, Links, Metadaten und `data-ma35-home` |
| `src/main.ts` | E-Mail aus `data-u`/`data-d`, aktuelles Jahr, Menü mit `aria-expanded`, Ankerfortschritt, Zähler und Szenensteuerung |
| `src/scene.ts` | Fahrzeug, Punktwolken, Radar, Ultraschall, Shader; `setProgress`, `setPointer`, `onHud`, `dispose` |
| `public/brand/*.svg`, `public/favicon.svg` | Eigene Markenassets; nicht verändert |
| `public/brand/index.html` | Eigenständige Übersicht der Markenassets |
| `public/404.html` | Ermittelt per Fetch die Startseite anhand von `data-ma35-home` und leitet nach fünf Sekunden zurück |
| `scripts/serve-subpath.mjs` | Produktions-Build unter `/ma35-website/`, unbekannte Pfade liefern die echte 404-Datei |
| Konfiguration, Lockfile, Workflow, Dokumentation | Vollständig geprüft; kein Frameworkwechsel und keine neue Paketabhängigkeit |

Es gibt weder Auth noch Formulare, CMS, Datenbank oder App-API. Laufzeitzustand liegt lokal in DOM-Attributen, GSAP-Zählern und der SceneApi. Der einzige bestehende Netzwerkaufruf in der Anwendungslogik ist die lokale Startseitenprüfung der 404-Seite. Kontakt bleibt `mailto:`, LinkedIn und GitHub.

### UI-Inventar und Schwächen

Geprüft wurden Hero, Profil mit vier Kennzahlen, drei Berufsstationen, acht Kompetenzgruppen, Studien-/Projektblöcke, drei Engagement-Blöcke, Kontakt mit Sprach-/Regionsangaben, Footer, Desktop-/Mobilnavigation, Markenübersicht und 404.

Die ursprüngliche 3D-Szene ist fachlich passend und bleibt erhalten. Problematisch waren vor allem die konkurrierenden Ebenen hinter dem Text, doppelte Markeninszenierung im Hero, Verlaufsschrift, Leuchteffekte, pillenartige Bedienelemente, verschachtelte Chips und eine beinahe überall identische Kartenbehandlung. Eine schon vor Beginn vorhandene lokale Änderung an `public/404.html` wurde ausdrücklich aus dem Edit-Scope genommen.

## 2. Richtung und eingesetzte Design-Skills

**Engineering editorial:** ein persönliches Portfolio für technische Entscheider und potenzielle Arbeitgeber. Ruhig, präzise, fachlich; die Welt ist ein virtueller Sensorprüfstand. Die Person und der berufliche Werdegang führen zum Kontakt. Die Sensorfigur ist der visuelle Schwerpunkt, nicht die Seiten-Chrome.

| Skill / Werkzeug | Anwendung |
|---|---|
| **Hallmark redesign** | Originale Redesign-Anleitung gelesen; bestehende Inhalte, Marke und Wiring als Material verwendet. Neue Komposition und zentraler Token-Satz; Vorher-/Nachher-Render und `sloplint`-Prüfung |
| **Astryx** | `search button`, `search navigation accessibility`, `component Button IconButton SideNav --props`. Native HTML-Entsprechungen mit konsistenten Varianten, Labels, Fokus und Disclosure-Navigation statt unnötigem React-Import |
| **21st UI Explore / Build** | Originale Skill-Anleitungen und CLI-Designkontext verwendet. Technisch-editoriale Richtung gegen immersive Probefahrt und Projektarchiv abgewogen. `logo`-CLI geprüft; eigene originale MA35-SVGs sind das passende Markenmaterial und bleiben erhalten |
| **Hairline create** | Eigene isometrische Fahrzeug-/Sensorfigur auf unveränderter Original-Engine. Feste Hit-Flächen, ein aktiver Strichakzent, begrenzter Hub, Disposer und offscreen schlafende Animation. Standalone-HTML mit unveränderter Bench; statischer Validator bestanden |
| **Unslop** | Vollständiger Redline-Pass in den neun unten dokumentierten Schritten |

**Werkzeuggrenze:** Die 21st-Komponentensuche verlangte eine Anmeldung. Es wurden deshalb keine nicht abgerufenen Vorlagen behauptet, keine Hosted-AI-Generierung ausgeführt und keine React-Komponenten in den Vanilla-Stack eingebaut. Die vorhandenen Primitives und die lokalen Skill-Regeln wurden verwendet; `21st review` funktioniert ohne Anmeldung und wurde ausgeführt.

Quellen: [Hallmark, Nutlope](https://github.com/Nutlope/hallmark), [Hairline, Lucas Markes](https://github.com/lucasmarkes/hairline), [Unslop, Damir Sokolovsky](https://github.com/heydamir/unslop). Der Redline-Prozess orientiert sich an **Unslop von Damir Sokolovsky, CC BY 4.0**. Die übernommenen Hairline-Dateien stehen unter MIT; die Lizenz liegt bei den Assets.

## 3. Neun Redline-Pässe

1. **Richtung:** Lebenslauf als lesbares Dokument; Fachbezug durch ein Fahrzeug mit Radar-, LiDAR- und Ultraschallfeldern statt universeller Deko.
2. **Spacing:** Zentrale 4px-Skala, ein begrenzter Container, konsistente Sektionseinstiege und getrennte Gruppenabstände.
3. **Farbe:** Ruhige Navy-Neutralrampe, drei Textrollen, bestehendes Signalblau. Für weiße Button-Schrift eine dunklere, kontrastgeprüfte Aktionsvariante. Keine UI-Glows oder Verlaufsschrift.
4. **Icons:** Keine Emoji-Dekoration; wenige einheitliche Linienzeichen für Navigation und vorhandene echte Social-Marken.
5. **Copy:** „Testfahrt starten“ → „Berufserfahrung ansehen“ bei unverändertem Ziel. Hero-Fachtext konkretisiert und Kontaktmetapher durch eine persönliche Einladung ersetzt. Datumsbereiche verwenden „bis“ statt Gedankenstrich; Sprachangaben stehen in getrennten Zeilen. Keine neuen fachlichen Behauptungen.
6. **Typografie:** Bestehende selbst gehostete Familien, Gewichte 400–600, klare Größenhierarchie, keine gesperrten Versallabels, lesbare Zahlen.
7. **Layout:** Asymmetrischer Hero mit eigener Visualfläche, offene Kennzahlen, flache Laufbahn und Kompetenzindex. Studienabschlüsse in breiten Zeilen; zwei kompakte Projekte als zusammengehöriges Paar.
8. **Details:** Sofort sichtbarer Fokus, native Buttons mit Typ, `aria-current`, Escape-Fokus-Rückgabe, Außenklick-/Focusout-Schließen, stabile Deep Links nach Font-Laden, sichere E-Mail-Zeilenumbrüche und SVG-Downloads in der Markenübersicht.
9. **Visuals & Motion:** Pointer-/Touch-/Tastatur-Sensorfigur. Bestehende Three.js-Szene als zweite Ansicht mit Pause; sie lädt erst bei Auswahl und schläft außerhalb des Viewports, im Hintergrund und in der Sensoransicht. Reduced Motion rendert Standbilder einschließlich Resize. Eine kurze Hero-Einblendung; keine Karten-Lichteffekte oder wegdriftenden Hero-Texte.

Originale Marken-SVGs bleiben einschließlich ihrer bestehenden Markenverläufe unverändert. Die originale 3D-Simulation behält ihre fachlichen Sensor-/Lichteffekte. Die nicht bearbeitete 404-Seite gehört nicht zu den neu gestalteten Flächen.

## 4. Erhalt und Änderungen

Der maschinelle Vorher-/Nachher-Inhaltsvergleich bestätigt:

- **90/90 Listeneinträge**, **29/29 Überschriften**, **26/26 Linkziele** erhalten; bei Datumstexten wird nur die Schreibweise „–“/„bis“ normalisiert.
- Alle beruflichen Fakten, Arbeitgeber, Hochschulen, Projekte, Technologien, Daten, externen Ziele und Abschnitts-IDs erhalten.
- E-Mail-Aufbau, Jahr, Zähler, Kamera-/Pointer-/HUD-Bindings, Reduced-Motion-Verhalten und relative Asset-Pfade erhalten.
- `SceneApi` nur um `setPaused` erweitert; keine bestehende Methode entfernt.
- `public/404.html` **bytegenau identisch zum bei Arbeitsbeginn vorhandenen Stand**, einschließlich der bestehenden Nutzeränderung. Ursprüngliche Logo-/Favicon-Dateien nicht bearbeitet.

Bearbeitet: `index.html`, `src/style.css`, `src/main.ts`, `src/scene.ts`, `public/brand/index.html`, Build-Skript in `package.json`, README und Architekturbericht.

Neu: `public/design-tokens.css`, `src/visuals.ts`, `src/visuals/sensors.js` samt Deklaration, `public/visuals/` mit Kernel/Lizenz/Standalone-HTML/SVG-Fallback, `scripts/build-sensor-figure.mjs`, unveränderte Hairline-Bench, `scripts/check-ui.py`, `.21st/`-Designkontext und dieses Prüfprotokoll mit Bildern. Keine neue npm-Abhängigkeit, kein geändertes Lockfile, kein neuer Laufzeitdienst.

## 5. Verifikation

| Prüfung | Ergebnis |
|---|---|
| `npm run build` | Erfolgreich, einschließlich TypeScript Strict-Check und reproduzierbarer Hairline-Assemblierung |
| Browser-Regression, Root | **38/38 bestanden** |
| Browser-Regression, `/ma35-website/` | **38/38 bestanden** gegen den vorhandenen Node-Unterpfadserver |
| Breiten | 320, 375, 390, 600, 768, 860, 861, 1024, 1280, 1440, 1920 px; kein horizontales Überlaufen |
| Hero-Fold | Titel und Aktionen bei 1280 × 800 sichtbar |
| Bedienung | Menü, Escape, Fokus-Rückgabe, Außenklick, Anker, Sensor-Tastatursteuerung, Ansichtswechsel, HUD und Pause geprüft |
| Fallbacks | Ohne JavaScript, ohne WebGL und mit Reduced Motion geprüft |
| 404 | HTTP 404, korrekter Home-Link und Rückleitung nach fünf Sekunden unter Projekt-Unterpfad bestätigt |
| Accessibility | axe-core: **keine WCAG 2 A/AA bzw. 2.1 A/AA-Verstöße** auf Desktop, Mobil und Markenübersicht; kein vollständiger manueller Accessibility-Audit behauptet |
| Hallmark | **0 Floor-Fails, 0 Warnungen**, Render-Tier tatsächlich ausgeführt |
| 21st Review | **0 Fehler, 0 Warnungen**; reine Hinweise auf Farbliterale im zentralen Token-Block |
| Hairline | Statischer Originalvalidator bestanden; acht Ansichten geprüft: Ruhe, Antwort, 240px, 240px-Antwort, beide Intensitätsenden, hell/dunkel. Geometrie in allen Zuständen innerhalb des ViewBox |
| Ressourcen / Konsole | Keine fehlgeschlagenen Ressourcen oder JavaScript-Ausnahmen im Regressionstest |
| Diff | Keine Whitespace-Fehler in unseren Änderungen; bereits vorhandene CRLF-Änderung der 404-Datei nicht angefasst |

`sloplint` verfolgt CSS-Imports aus dem TypeScript-Vite-Einstieg nicht selbst. Für seinen statischen Teil wurden daher die **unveränderten Quelltexte** von HTML, Tokens und Styles in ein temporäres Analysedokument exportiert. Der Render-Tier prüfte dagegen die **echte laufende Produktionsseite**. Dieses Analysedokument gehört nicht zum ausgelieferten Build. Vollständige maschinelle Ergebnisse: [ui-review/checks.json](ui-review/checks.json).

Browser-Prüfungen sind mit den Befehlen im [README](../README.md#designsystem-und-ui-prüfung) reproduzierbar. Die externen Skill-/Review-Werkzeuge wurden nicht als App-Abhängigkeiten installiert.

## 6. Vorher → Nachher

| Desktop vorher | Desktop nachher |
|---|---|
| ![Vorher: Text konkurriert mit der Vollbildszene](ui-review/before-desktop.webp) | ![Nachher: persönliche Einführung und abgegrenzte Sensorfigur](ui-review/after-desktop.webp) |

| Mobil vorher | Mobil nachher |
|---|---|
| ![Vorher auf Mobil](ui-review/before-mobile.webp) | ![Nachher auf Mobil](ui-review/after-mobile.webp) |

Weitere Belege:

- [Vollständige überarbeitete Seite](ui-review/after-full.webp)
- [Erhaltene 3D-Probefahrt](ui-review/after-3d.webp)
- [Gemeinsame Markenübersicht](ui-review/after-brand.webp)

Die eigenständige interaktive Figur lässt sich nach dem Build unter `/visuals/hairline-sensors.html` öffnen, auch mit `?theme=dark` oder `?play=1`. Metapher: Der Zeiger wählt das Sensorfeld eines virtuellen Fahrzeugs und hebt dessen Linien an. Die Tour führt über Radar, LiDAR, Ultraschall und zurück in Ruhe. Der manuelle Erzählwert der automatisch abgespielten Tour wurde nicht durch eine zweite Person beurteilt.
