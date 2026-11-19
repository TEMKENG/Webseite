// Erzeugt die statische Fassung (ohne JS/WebGL) der Kompetenz-Welten aus src/worlds/meta.ts.
// Aufruf: node scripts/gen-static-worlds.mjs  (ersetzt den Block zwischen den Markern in index.html)
import { readFile, writeFile } from 'node:fs/promises';
// Node >= 23 entfernt TypeScript-Typen selbst, meta.ts lässt sich direkt laden.
const { WORLDS } = await import('../src/worlds/meta.ts');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = WORLDS.map(
  (w) => `          <article id="welt-${w.id}" class="worlds__static-item">
            <p class="kicker">${w.letter} · ${esc(w.kicker)}</p>
            <h3>${esc(w.title)}</h3>
            <p>${esc(w.lead)}</p>
            <ol class="bullets">
${w.steps.map((s) => `              <li><strong>${esc(s.title)}:</strong> ${esc(s.text)}</li>`).join('\n')}
            </ol>
            <p class="muted">${esc(w.evidenceNote)}</p>
          </article>`,
).join('\n');
const file = new URL('../index.html', import.meta.url);
const page = await readFile(file, 'utf8');
const eol = page.includes('\r\n') ? '\r\n' : '\n';
const out = page.replace(/(<!-- STATIC_WORLDS_START -->\r?\n)[\s\S]*?(\s*<!-- STATIC_WORLDS_END -->)/, `$1${html.replace(/\n/g, eol)}$2`);
await writeFile(file, out);
console.log(out === page ? 'unverändert' : 'statische Welten aktualisiert');
