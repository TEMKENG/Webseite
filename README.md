# MA35 · Thibaut Temkeng

![Stationen-Story: VAIVA, Ultraschallsensorik](docs/screenshots/vaiva-2.jpg)

Persönliche Portfolio-Webseite mit echter 3D-Szene ("Virtuelle Probefahrt": LiDAR-Punktwolke, Radar-Fächer, Ultraschallwellen). Sie ist komplett statisch und läuft kostenlos auf **GitHub Pages**.

- Stack: Vite, TypeScript, Three.js (eigene GLSL-Shader), GSAP, selbst gehostete Schriften (OFL)
- Kein Server, keine Datenbank, keine API-Schlüssel, keine kostenpflichtigen Dienste
- Architektur- und Kostenbericht: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)
- Logo-Dateien: `public/brand/` (Bildmarke, Wortmarke für dunklen und hellen Hintergrund, Übersicht unter `/brand/`)

## Lokal starten

```bash
npm install
npm run dev          # Entwicklung: http://localhost:5173
npm run build        # Produktions-Build nach dist/
npm run preview:subpath   # Simuliert GitHub Pages unter http://localhost:4321/Webseite/
```

## Auf GitHub Pages veröffentlichen

Voraussetzung: kostenloses GitHub-Konto. Mit GitHub Free funktioniert Pages nur für **öffentliche** Repositories.

1. Auf GitHub ein neues **öffentliches** Repository anlegen, z. B. `Webseite`.
   - Soll die Seite direkt unter `https://<benutzername>.github.io/` erscheinen, das Repository `<benutzername>.github.io` nennen.
2. Projekt hochladen (im Projektordner):
   ```bash
   git init
   git add .
   git commit -m "MA35 Webseite"
   git branch -M main
   git remote add origin https://github.com/<benutzername>/Webseite.git
   git push -u origin main
   ```
3. Auf GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions** wählen.
4. Der Workflow `.github/workflows/deploy.yml` startet bei jedem Push auf `main` automatisch (Reiter **Actions**). Nach ca. 1 Minute ist die Seite online unter
   `https://<benutzername>.github.io/Webseite/`.

Es muss nichts am Base-Pfad angepasst werden: Der Build nutzt relative Pfade (`base: './'`) und funktioniert dadurch unter `/`, unter `/<repo>/` und unter einer Custom Domain.

### Optional: eigene Domain

Unter **Settings → Pages → Custom domain** die Domain eintragen und beim Domain-Anbieter einen DNS-Eintrag setzen (Anleitung: GitHub Docs, "Managing a custom domain for your GitHub Pages site"). Danach **Enforce HTTPS** aktivieren. Die Domain selbst kostet beim Anbieter Geld, GitHub Pages nicht.

## Inhalte ändern

Alle Texte stehen direkt in `index.html`, damit sie auch ohne JavaScript lesbar sind und von Suchmaschinen gefunden werden. Quelle ist `lebenslauf.yml`.

Bewusst **nicht** veröffentlicht, weil Repository und Seite öffentlich sind: Telefonnummer, Anschrift, Geburtsdatum und Geburtsort. Die E-Mail-Adresse wird erst im Browser zusammengesetzt.

## Barrierefreiheit und Fallbacks

- `prefers-reduced-motion`: Die Szene bleibt stehen, es gibt keine Einblend-Animationen.
- Ohne WebGL2 erscheint ein statischer Farbverlauf. Alle Inhalte bleiben erhalten.
- Ohne JavaScript sind alle Texte sichtbar (`<noscript>`).
- Die Animation pausiert, wenn der Tab im Hintergrund ist. Pixel-Ratio und Punktanzahl werden auf Smartphones reduziert.

## Lizenzen der Abhängigkeiten

| Paket | Lizenz |
|---|---|
| three | MIT |
| gsap | GSAP Standard "no charge" License (kostenlos, auch kommerziell) |
| vite, typescript | MIT, Apache-2.0 |
| @fontsource-variable/inter, space-grotesk | SIL Open Font License 1.1 |

## Aufbau der Seite (Cinematic One-Page)

- **Stationen-Story** (`#story`): Links stehen die Kapiteltexte, rechts läuft eine 3D-Bühne mit. Die Textphase, die die Lesezeile kreuzt, steuert die Animationsphase, vorwärts wie rückwärts. Es sind keine Klicks nötig. Zwischen den Kapiteln löst sich die Szene per Shader-Dissolve auf und die nächste baut sich auf.
- **Kapitel:** 01 Studium (Bildverarbeitung) · 02 e:fs TechHub (LiDAR) · 03 VAIVA (Unfallszenario → Rekonstruktion → Ultraschall → HiL) · 04 Kameni Immo (Nebenberuf, Automatisierung) · 05 Textklassifikation (Demo).
- **Inhalte ändern:** `src/story/chapters.ts` bearbeiten, dann `node scripts/gen-story.mjs` ausführen. Das Skript schreibt den Text auch als statisches HTML in `index.html`, damit er ohne JavaScript lesbar und für Suchmaschinen sichtbar ist.
- **Optionale Bedienung:** Kapitel-Leiste rechts zum Springen, „Phase erneut abspielen“ und Ziehen zum Drehen der Szene.
- Screenshots: `docs/screenshots/`.

## Umbenennung in „Webseite“

Lokal tragen Paketname und Vorschau-Pfad bereits den neuen Namen. Durch den relativen Base-Pfad (`base: './'`) gibt es keine hart codierten Repository-Pfade im Build.

- **GitHub-Repository umbenennen** (Settings → General → Repository name, oder `gh repo rename Webseite`):
  - Die Seite zieht von `…github.io/ma35-website/` nach `…github.io/Webseite/` um.
  - Die alte Pages-Adresse wird nicht weitergeleitet. Für das Repository selbst leitet GitHub Git-Zugriffe auf den alten Namen weiter.
  - Danach `git remote set-url origin https://github.com/<benutzername>/Webseite.git` ausführen.
- **Lokalen Ordner umbenennen:** Alle Programme schließen, die den Ordner offen haben (Editor, Terminal, Claude), dann `Rename-Item C:\GitHub\ma35-website Webseite`.
