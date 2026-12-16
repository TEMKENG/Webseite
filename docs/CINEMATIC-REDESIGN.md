# Cinematic-Feature: Merge und Design-Abgleich

Stand: 2026-12-05. Zielbranch: `feature/cinematic-one-page-experience`.

## Ausgangslage und Repository-Verständnis

`origin/develop` (`40aa64d`, inklusive Editorial-Redesign `dfdf6a3`) wurde in den Cinematic-Featurestand `b99a7ed` integriert. Die Agent-Landkarte aus `develop` war der Einstieg; danach wurden die zusätzlichen Feature-Dateien, Kapitelquellen, Generatoren, Controller-/Stage-Verträge, Welten, Styles, Konfiguration und Dokumentation abgeglichen. Der Feature-Branch verwendet denselben statischen Vite-/TypeScript-/Three.js-/GSAP-Stack ohne Backend oder neue npm-Abhängigkeit.

Feature-Inventar: Hero, Profil, fünf scrollgesteuerte Kapitel mit **22 Phasen**, acht Kompetenzgruppen, Sprachen, Abschlüsse/weitere Projekte, Ehrenamt, Kontakt, Markenübersicht und Fallbacks. Die fünf Welten sind Computer Vision, LiDAR, VAIVA/Sensorik, Workflow-Automatisierung und lokale NLP-Demo. Die Kapitelquelle bleibt `src/story/chapters.ts`; generiertes HTML ist nicht die redaktionelle Quelle.

Das bisherige Cinematic-Layout legte Text auf eine Vollbildbühne und benötigte Dunkelmasken, Leuchteffekte und eine seitlich versteckte Kapitel-Leiste. Der Umbau trennt Text und Visualisierung, übernimmt aber die komplette Scroll-/Phasen-/Weltlogik.

## Merge-Konflikte und Erhalt

Fünf Konflikte wurden inhaltlich kombiniert, nicht durch pauschales Ersetzen einer Branch-Seite:

| Datei | Auflösung |
|---|---|
| `index.html` | Alle Feature-Kapitel/Sektionen erhalten; neuen Editorial-Hero übernehmen; eigene Visualgruppe, gültige Heading-Hierarchie und Legacy-Anker ergänzen |
| `src/main.ts` | Editorial-Menü/Mail/Fokus/Hero-Lifecycle mit DOM-basierter Feature-Abschnittsfolge und Story-Controller verbinden |
| `src/scene.ts` | Gemeinsames Fahrzeugmodell/Fading aus Feature plus Panel-Resize, Standbilder, Pause und Ressourcenfreigabe aus Editorial kombinieren |
| `README.md` | Beide Funktionsbereiche dokumentieren; tatsächlichen `/Webseite/`-Preview und automatische Story-Generierung erklären |
| `docs/ARCHITEKTUR.md` | Historische Zwischenstände erhalten und aktuellen Integrationsabschnitt ergänzen |

Nachgewiesen erhalten: alle Kapitel-/Phasentexte, fachlichen Daten, Links, Technologien und „Belegt/Illustrativ“-Kennzeichnungen. In der Kapitelquelle änderten sich ausschließlich die Datumsschreibweise „–“ → „bis“ und Farbreferenzen auf zentrale Tokens. Die Fachimplementierungen `vision`, `lidar`, `vaiva`, `automation`, Sensorparameter/-geometrie und Fahrzeugmodell blieben gegenüber dem Featurestand unverändert; NLP ergänzt nur ein Repaint-Signal für ruhende Welten.

Die vorher vorhandene lokale Änderung an **`public/404.html` wurde bytegenau erhalten und nicht in den Merge-Commit aufgenommen**. Originale Marken-SVGs und ihre bestehenden Verläufe bleiben unverändert. Kein Eingriff in andere Repositories, keine Abhängigkeit hinzugefügt, keine App-Daten eingeführt.

## Design-Skills und neun Redline-Pässe

Die bereits beschafften Original-Anleitungen für **Hallmark**, **Astryx**, **21st UI Explore/Build**, **Hairline** und **Unslop** wurden auf die Feature-Erweiterung angewandt, statt erneut ganze Bibliotheken/Quellen zu laden:

- **Hallmark:** Editorial-Richtung, eine eigene Bühne statt lesbarkeitsgefährdendem Overlay; statischer Floor- und echter Browser-Render-Check.
- **Astryx:** zuvor geprüfte Button-/Navigation-/Accessibility-Muster als native HTML-Primitives wiederverwenden; keine React-Abhängigkeiten.
- **21st:** vorhandene Projekt-Tokens/Designkontext für Toolbar, Kapitelindex und NLP-Formular verwenden; CLI-Review ausgeführt. Die Hosted-Komponentensuche war weiterhin nicht angemeldet; keine nicht abgerufenen Vorlagen oder Hosted-Generierung behauptet. Originale MA35-SVGs bleiben die passenden Brand-Assets.
- **Hairline:** lokale, bereits validierte pointer-/touch-/tastaturreaktive Sensorfigur als Hero-Fokus erhalten; unveränderten Kernel/Bench und Standalone-Artefakt erneut validieren.
- **Unslop:** neun Pässe in der gewünschten Reihenfolge:

1. **Richtung:** berufliche Stationen als lesbare technische Erklärung; Visuals sind ausdrücklich illustrativ.
2. **Spacing:** zentrale 4px-Skala, gleiche Außenränder und stabile getrennte Text-/Bühnenspuren.
3. **Farbe:** ruhige Navy-Flächen, Signalblau, zentraler kontraststarker Input-Rand; keine UI-Glows/Verlaufsschrift.
4. **Icons:** wenige vorhandene Linien-/Brand-/Flaggen-SVGs; kein dekoratives Emoji-/Replay-Zeichen.
5. **Copy:** konkrete Story-Einführung und Controls; sichtbarer Linktext entspricht dem zugänglichen Namen. Berufliche Fakten unverändert.
6. **Typografie:** vorhandene lokale Fontfamilien, klare h2→h3→h4-Hierarchie; Kapitelmetadaten unter statt über dem Titel; redundante Ehrenamt-Badges entfernt.
7. **Layout:** auf Desktop sticky Visualgruppe neben dem Text, auf Mobil darüber; offene Sprachen-/Projekt-/Ehrenamtsbereiche. Kein Scroll-Hijacking.
8. **Details:** `aria-current`, Fokus, Pause/Replay, Tastatur-Orbit und Deep Links; mobiler Sticky- und Scrollpadding-Offset auf 96px vereinheitlicht, damit Fokus/Klick nicht ungewollt die Phase verschiebt.
9. **Visuals & Motion:** ursprüngliche fünf 3D-Welten und Dissolve-Übergänge erhalten; Pause, Offscreen-Schlaf und echte Standbild-Renderung. Shader-/Sensorlichteffekte innerhalb der fachlichen Illustrationen bleiben bewusst erhalten und sind keine neu hinzugefügten Chrome-Glows.

Prozessreferenz: **Unslop von Damir Sokolovsky, CC BY 4.0**, wie im ursprünglichen [UI-REDESIGN.md](UI-REDESIGN.md) zugeschrieben. Quellen-/Lizenzhinweise der unveränderten Hairline-Dateien bleiben beigefügt.

## Funktionale Integration

- Kapitel-/Phasenwahl bleibt vorwärts und rückwärts an der Lesezeile. Kapitel-Leiste sind native Links; keine künstliche Wheel-/Touch-Scrollübernahme.
- Ein Promise-Cache besitzt die Bühne; ein Request-Token verwirft veraltete Welt-Imports bei schnellen Sprüngen. Alte Welt/Labels/Geometrien/Materialien werden freigegeben.
- `Stage` ergänzt `setPaused`/`requestRender`, `WorldCtx` dynamisches `reducedMotion`/`dur` und `invalidate`. Unter Pause/Reduced Motion gibt es **keine kontinuierlichen WebGL-Draws**; neue Phase, Orbit, Replay, Eingabe oder Resize zeichnet gezielt neu.
- Tastatur-Pfeile drehen nur die fokussierte Bühne. Pause/Replay behalten Position und Phase. Der Hero-Renderer pausiert zusätzlich, solange die Story sichtbar ist.
- Ohne WebGL, bei fehlendem Welt-Chunk oder Kontextverlust bleibt der vollständige Kapiteltext sichtbar; inaktive Controls verschwinden. Ohne JS stehen alle 22 Phasen im generierten HTML.
- Die NLP-Demo verwendet weiterhin lokale Tokenisierung, Hash-Vektoren und ein transparentes Stichwort-Lexikon, kein echtes LLM/Backend. Eingaben bleiben Text und werden nicht als HTML ausgeführt.
- Schematische Ultraschallwerte bleiben hinter der vorhandenen Quellen-/Formatierungsgrenze; keine erfundenen Projekt-/Herstellerparameter.
- Story und Kapitel-Leiste werden jetzt automatisch bei `npm run build` generiert, danach Hairline-Assemblierung, Typecheck und Vite. Generator validiert Marker und ist idempotent. Paket/Lockfile nennen **Node >=22.18**; GitHub Actions verwendet weiterhin den aktuellen Node-22-Zweig.

## Verifikation des endgültigen Standes

| Prüfung | Ergebnis |
|---|---|
| Build/TypeScript | Erfolgreich; keine neue Paketabhängigkeit |
| Basis-UI, Root | **38/38 bestanden** |
| Basis-UI, `/Webseite/` | **38/38 bestanden** |
| Reale Cinematic-Regression | **144/144 bestanden**: alle 22 Phasen vorwärts/rückwärts bei 1440/390px, tatsächliche Draw-Pause/Resume/Offscreen, Orbit, Replay, lokale NLP-/XSS-Checks, schnelle Sprünge, fünf kalte Deep Links, Reduced Motion/Resize und Kontextverlust |
| Weitere Unterpfadprüfung | Alle fünf Welt-Chunks unter `/Webseite/` real geladen |
| Importfehler-Fallback | Absichtlich blockierter VAIVA-Chunk → statische Ansicht, alle 22 Phasen erhalten, keine defekten Replay-Controls |
| 404 | Unter `/Webseite/` Status 404, passender Home-Link und Weiterleitung nach 5 Sekunden bestätigt; Nutzerdatei unverändert |
| axe | Keine gefundenen WCAG-2-A/AA-/2.1-A/AA-Verstöße in geprüften Hero-/Story-/Mobil-/NLP-Ansichten; kein vollständiger manueller Screenreader-/Hardware-Audit behauptet |
| Hallmark | **0 Floor-Fails, 0 Warnungen**, echter Render-Tier mit fünf Screenshots ausgeführt |
| 21st Review | **0 Fehler, 0 Warnungen**; reine Hinweise auf Farbliterale im zentralen Token-Block |
| Hairline | Originalvalidator bestanden, Kernel/Bench unverändert |
| Generator | Zweiter Lauf meldet „unverändert“; SHA-256 von `index.html` unverändert |
| Ressourcen/Konsole | In den regulären Browserregressionen keine fehlgeschlagenen Requests oder JavaScript-Ausnahmen; der separat geprüfte blockierte Import ist ein absichtlicher Fehlerfall |

Vollständige maschinelle Ergebnisse: [cinematic-review/checks.json](cinematic-review/checks.json). Hallmark verwendet wie zuvor einen temporären **unveränderten HTML-/CSS-Quellexport** für statische Analyse; Render-Tier und Browsertests prüfen dagegen den echten Produktions-Build. Dieser Export wird nicht ausgeliefert.

Reproduzierbar mit den Befehlen in [README.md](../README.md) und [agent.md](../agent.md). Die Browser laufen hier headless mit Software-WebGL; daraus wird kein GPU-/Framerate-Benchmark oder vollständiger Gerätezertifizierungsnachweis abgeleitet. Historische Nachweise in `docs/ui-review/` und `docs/screenshots/` wurden nicht überschrieben.

## Vorher → Nachher

| Story vorher | Story nachher |
|---|---|
| ![Vollbildbühne hinter dem Text](cinematic-review/before-story-desktop.webp) | ![Getrennte Text- und Bühnenfläche](cinematic-review/story-desktop.webp) |

| Mobil vorher | Mobil nachher |
|---|---|
| ![Bisherige mobile Bühne](cinematic-review/before-story-mobile.webp) | ![Mitlaufende Bühne und lesbare Textspur](cinematic-review/story-mobile.webp) |

Weitere aktuelle Ansichten:

- [Hero Desktop](cinematic-review/hero-desktop.webp) / [Hero Mobil](cinematic-review/hero-mobile.webp)
- [Computer Vision](cinematic-review/studium-desktop.webp), [LiDAR](cinematic-review/efs-desktop.webp), [Automatisierung](cinematic-review/kameni-desktop.webp)
- [NLP Desktop](cinematic-review/nlp-desktop.webp) / [NLP Mobil](cinematic-review/nlp-mobile.webp)
- [Sprachen](cinematic-review/sprachen.webp), [Projekte](cinematic-review/projekte.webp), [Ehrenamt](cinematic-review/ehrenamt.webp), [Kontakt](cinematic-review/kontakt.webp)

Die Screenshots sind gezielte Ansichten nach abgeschlossenen Phasenübergängen, keine irreführende Gesamtseiten-Montage mit einer einzigen eingefrorenen Sticky-Szene für alle Kapitel.
