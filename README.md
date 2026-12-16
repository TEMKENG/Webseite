# MA35 · Thibaut Temkeng

Persönliche Portfolio-Webseite mit interaktiver isometrischer Sensorzeichnung und umschaltbarer 3D-Szene ("Virtuelle Probefahrt": LiDAR-Punktwolke, Radar-Fächer, Ultraschallwellen). Sie ist komplett statisch und läuft kostenlos auf **GitHub Pages**.

- Stack: Vite, TypeScript, Three.js (eigene GLSL-Shader), GSAP, selbst gehostete Schriften (OFL)
- Kein Server, keine Datenbank, keine API-Schlüssel, keine kostenpflichtigen Dienste
- Architektur- und Kostenbericht: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)
- Einstieg für Coding-Agenten: [agent.md](agent.md) (Landkarte und Pflegepflicht; automatisch auffindbare Regeln in [AGENTS.md](AGENTS.md))
- Logo-Dateien: `public/brand/` (Bildmarke, Wortmarke für dunklen und hellen Hintergrund, Übersicht unter `/brand/`)

## Lokal starten

Voraussetzung: Node.js **>=22.18** (Story-Generator nutzt natives TypeScript-Stripping).

```bash
npm install
npm run dev          # Entwicklung: http://localhost:5173
npm run build        # Produktions-Build nach dist/
npm run preview:subpath   # Simuliert GitHub Pages unter http://localhost:4321/Webseite/
```

## Git-Workflow

```text
develop → feature/*, fix/* oder docs/* → Pull Request nach develop
                                      → Prüfung und Freigabe
                                      → Release-PR develop → main
```

Neue Arbeiten beginnen immer auf dem aktuellen Entwicklungsstand, nicht direkt auf `main`. Bereits vorhandene lokale Änderungen vorher prüfen und vom eigenen Commit abgrenzen:

```bash
git status --short
git fetch origin
git switch -c feature/meine-aenderung origin/develop
# Implementieren, agent.md pflegen, prüfen und nur eigene Änderungen committen.
git push -u origin feature/meine-aenderung
gh pr create --base develop --head feature/meine-aenderung
```

Für Bugfixes bzw. Dokumentationsarbeit entsprechend `fix/*` oder `docs/*` verwenden. Bestehende Feature-Branches dürfen `origin/develop` per Merge nachziehen; kein unnötiger Rebase/Force-Push.

Erst **nach** dem geprüften Merge nach `develop` wird der Release vorbereitet:

```bash
gh pr create --base main --head develop --title "Release: geprüften Entwicklungsstand veröffentlichen"
```

Sind `develop` und `main` noch identisch, gibt es keinen Release-PR-Diff. Feature-PRs nicht als Abkürzung direkt nach `main` öffnen. Direkte Entwicklungscommits auf `develop`/`main` und automatische Merges ohne Freigabe sind nicht Teil dieses Ablaufs. Der Merge des Release-PRs nach `main` löst die Veröffentlichung über GitHub Pages aus.

## Auf GitHub Pages veröffentlichen

Voraussetzung: kostenloses GitHub-Konto. Mit GitHub Free funktioniert Pages nur für **öffentliche** Repositories.

1. Auf GitHub ein neues **öffentliches** Repository anlegen, z. B. `Webseite`.
   - Soll die Seite direkt unter `https://<benutzername>.github.io/` erscheinen, das Repository `<benutzername>.github.io` nennen.
2. Änderungen über den oben beschriebenen Ablauf integrieren: Feature-/Fix-/Docs-PR nach `develop`, anschließend Release-PR `develop → main`. Nicht direkt nach `main` pushen.
3. Auf GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions** wählen.
4. Der Workflow `.github/workflows/deploy.yml` startet bei jedem Push auf `main` automatisch (Reiter **Actions**). Nach ca. 1 Minute ist die Seite online unter
   `https://<benutzername>.github.io/Webseite/`.

Es muss nichts am Base-Pfad angepasst werden: Der Build nutzt relative Pfade (`base: './'`) und funktioniert dadurch unter `/`, unter `/<repo>/` und unter einer Custom Domain.

### Optional: eigene Domain

Unter **Settings → Pages → Custom domain** die Domain eintragen und beim Domain-Anbieter einen DNS-Eintrag setzen (Anleitung: GitHub Docs, "Managing a custom domain for your GitHub Pages site"). Danach **Enforce HTTPS** aktivieren. Die Domain selbst kostet beim Anbieter Geld, GitHub Pages nicht.

## Inhalte ändern

Alle Inhalte sind im erzeugten `index.html` auch ohne JavaScript lesbar. Die Story-Kapitel und ihre 22 Phasen werden ausschließlich in `src/story/chapters.ts` gepflegt; `npm run build` führt `scripts/gen-story.mjs` automatisch aus. Übrige Portfolio-Texte stehen direkt in `index.html`. Das als fachliche Grundlage erwähnte `lebenslauf.yml` wird nicht im öffentlichen Repository mitgeliefert.

Bewusst **nicht** veröffentlicht, weil Repository und Seite öffentlich sind: Telefonnummer, Anschrift, Geburtsdatum und Geburtsort. Die E-Mail-Adresse wird erst im Browser zusammengesetzt.

## Barrierefreiheit und Fallbacks

- `prefers-reduced-motion`: Keine Dauer-Render-Schleife oder Einblend-Animationen. Hero und Story zeigen Standbilder, die bei Phase, Resize oder manueller Eingabe neu gezeichnet werden.
- Ohne WebGL2 bleibt die interaktive SVG-Sensoransicht nutzbar; nur die 3D-Auswahl wird deaktiviert. Ohne JavaScript erscheint die statische SVG-Version.
- Ohne JavaScript sind alle Texte sichtbar (`<noscript>`).
- Die 3D-Animation hat eine Pause-Taste und pausiert außerdem bei unsichtbarem Tab, außerhalb des Viewports und in der Sensoransicht. Pixel-Ratio und Punktanzahl werden auf Smartphones reduziert.

## Lizenzen der Abhängigkeiten

| Paket | Lizenz |
|---|---|
| three | MIT |
| Hairline-Kernel / Bench (vendored) | MIT |
| gsap | GSAP Standard "no charge" License (kostenlos, auch kommerziell) |
| vite, typescript | MIT, Apache-2.0 |
| @fontsource-variable/inter, space-grotesk | SIL Open Font License 1.1 |

## Designsystem und UI-Prüfung

Aktuelle Cinematic-Integration: [docs/CINEMATIC-REDESIGN.md](docs/CINEMATIC-REDESIGN.md).

- Zentrale Tokens: `public/design-tokens.css` (Farben, selbst gehostete Schriftfamilien, 4px-Abstände, Fokus, Motion). Die Hauptseite und `/brand/` teilen diese Grundlage.
- Sensorfigur bearbeiten: `src/visuals/sensors.js`. `npm run build` setzt daraus auch die eigenständig öffnende Datei `public/visuals/hairline-sensors.html` zusammen. Hairline-Kernel und Bench bleiben unveränderte MIT-Upstream-Dateien; Lizenz unter `public/visuals/HAIRLINE-LICENSE`.
- Die Three.js-Szene wird erst bei Auswahl von **3D-Probefahrt** geladen. Die vorhandenen Kamera-, Pointer- und HUD-Schnittstellen bleiben erhalten.
- Analyse, Designentscheidungen, Redline-Pässe und Vorher-/Nachher-Bilder: [docs/UI-REDESIGN.md](docs/UI-REDESIGN.md).

Browser-Regressionen gegen einen laufenden Produktions-Preview:

```bash
npm run build
npm run preview -- --port 4174
# In einem zweiten Terminal (uv und Chromium erforderlich):
uv run --with playwright python -m playwright install chromium
uv run --with playwright python scripts/check-ui.py --url http://localhost:4174/
uv run --with playwright python scripts/check-story.py --url http://localhost:4174/
# Optional: Screenshots außerhalb des Repositories ablegen
uv run --with playwright python scripts/check-ui.py --url http://localhost:4174/ --screenshots /tmp/ma35-review
```

Für die GitHub-Pages-Simulation denselben Test mit `--url http://localhost:4321/Webseite/` ausführen.

## Aufbau der Seite (Cinematic One-Page)

- **Stationen-Story** (`#story`): Links stehen die Kapiteltexte, rechts läuft eine 3D-Bühne mit. Die Textphase, die die Lesezeile kreuzt, steuert die Animationsphase, vorwärts wie rückwärts. Es sind keine Klicks nötig. Zwischen den Kapiteln löst sich die Szene per Shader-Dissolve auf und die nächste baut sich auf.
- **Kapitel:** 01 Studium (Bildverarbeitung) · 02 e:fs TechHub (LiDAR) · 03 VAIVA (Unfallszenario → Rekonstruktion → Ultraschall → HiL) · 04 Kameni Immo (Nebenberuf, Automatisierung) · 05 Textklassifikation (Demo).
- **Inhalte ändern:** `src/story/chapters.ts` bearbeiten; `npm run build` regeneriert Story und Kapitel-Leiste automatisch (einzeln: `node scripts/gen-story.mjs`). Das Skript schreibt den Text auch als statisches HTML in `index.html`, damit er ohne JavaScript lesbar und für Suchmaschinen sichtbar ist.
- **Optionale Bedienung:** Kapitel-Leiste unter der Bühne, „Phase wiederholen“, „Bewegung pausieren“ sowie Maus/Touch/Pfeiltasten zum Drehen. Text und 3D haben getrennte, lesbare Spuren; normale Scrollbewegung bleibt erhalten.
- Aktuelle Vergleichsbilder: `docs/cinematic-review/`; ältere Cinematic-Bilder bleiben unter `docs/screenshots/`.

## Umbenennung in „Webseite“

Lokal tragen Paketname und Vorschau-Pfad bereits den neuen Namen. Durch den relativen Base-Pfad (`base: './'`) gibt es keine hart codierten Repository-Pfade im Build.

- **GitHub-Repository umbenennen** (Settings → General → Repository name, oder `gh repo rename Webseite`):
  - Die Seite zieht von `…github.io/ma35-website/` nach `…github.io/Webseite/` um.
  - Die alte Pages-Adresse wird nicht weitergeleitet. Für das Repository selbst leitet GitHub Git-Zugriffe auf den alten Namen weiter.
  - Danach `git remote set-url origin https://github.com/<benutzername>/Webseite.git` ausführen.
- **Lokalen Ordner umbenennen:** Alle Programme schließen, die den Ordner offen haben (Editor, Terminal, Claude), dann `Rename-Item C:\GitHub\ma35-website Webseite`.
