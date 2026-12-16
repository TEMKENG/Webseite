// Erzeugt das statische HTML der Story-Kapitel aus src/story/chapters.ts.
// Aufruf: node scripts/gen-story.mjs  (ersetzt den Block zwischen STORY_START und STORY_END in index.html)
import { readFile, writeFile } from 'node:fs/promises';
// Node >= 22.18 entfernt die Typen des deklarativen TypeScript-Moduls selbst.
const { CHAPTERS } = await import('../src/story/chapters.ts');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const { GITHUB_PROJECTS } = await import('../src/data/projects.ts');
const projects = GITHUB_PROJECTS.map(p => `<article class="repo" id="${esc(p.id)}">
  <div><h3><a href="${esc(p.repoUrl)}" target="_blank" rel="noopener">${esc(p.id)} <span aria-hidden="true">↗</span></a></h3>
  <p>${[p.language, ...p.stack].map(esc).join(' · ')}</p></div>
  <div><h4>${esc(p.title)}</h4><p>${esc(p.problem)} ${esc(p.solution)}</p></div>
</article>`).join('\n');

const BADGE = { real: ['real', 'Belegt'], sim: ['sim', 'Illustrativ'] };
const ind = (n, s) => s.split('\n').map((l) => (l ? ' '.repeat(n) + l : l)).join('\n');

const chapter = (c) => {
  const org = c.org.map((o) => (o.href ? `<a href="${esc(o.href)}" target="_blank" rel="noopener">${esc(o.name)}</a>` : esc(o.name))).join(' · ');
  const phases = c.phases
    .map((p, i) => {
      const links = p.links?.length ? `\n<p class="chapter__links">${p.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</p>` : '';
      const [cls, txt] = BADGE[p.kind];
      const bullets = p.bullets?.length ? `\n  <ul class="bullets">${p.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '';
      const tech = p.tech?.length ? `\n  <ul class="tech" aria-label="Technologien">${p.tech.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
      const mentoring = p.scene === 'mentoring';
      return `<li class="phase" data-phase="${i}" data-scene="${p.scene}"${mentoring ? ' id="ehrenamt"' : ''}>${mentoring ? '<span id="engagement" class="anchor-alias" aria-hidden="true"></span>' : ''}
  <p class="phase__label"><span class="phase__count">${c.no}${i + 1}</span> ${esc(p.label)} <span class="badge badge--${cls}">${txt}</span></p>
  <h4>${esc(p.title)}</h4>
  <p>${esc(p.text)}</p>${bullets}${tech}${links}
</li>`;
    })
    .join('\n');
  const extra = c.extra ? `\n<div class="chapter__extra"><h4>${esc(c.extra.title)}</h4><ul class="bullets">${c.extra.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  const note = c.note ? `\n  <p class="chapter__note">${esc(c.note)}</p>` : '';
  const meta = [c.time, c.place].filter(Boolean).map(esc).join(' · ');
  const aliases = { studium: [], industrie: ['kapitel-efs', 'kapitel-vaiva'], 'ki-automation': ['kapitel-kameni'] };
  return `${aliases[c.id].map(id => `<span id="${id}" class="anchor-alias" aria-hidden="true"></span>`).join('')}<article id="kapitel-${c.id}" class="chapter" data-chapter="${c.id}" data-world="${c.world}" style="--accent: ${c.accent}">
<header class="chapter__head">
  <h3>${esc(c.title)}</h3>
  <p class="chapter__kicker"><span class="chapter__no">${c.no}</span>${esc(c.kicker)}</p>
  ${org ? `<p class="chapter__org">${org}</p>` : ''}
  <p class="chapter__role">${esc(c.role)}</p>
  ${meta ? `<p class="chapter__meta">${meta}</p>` : ''}
  <p class="chapter__intro">${esc(c.intro)}</p>${note}
</header>
<ol class="chapter__phases">
${phases}
</ol>${extra}
<div class="chapter__ui"></div>
</article>`;
};

const RAIL_LABELS = { studium: 'Studium', industrie: 'Industrie', 'ki-automation': 'KI & Praxis' };
const rail = CHAPTERS.map(
  (c) => `<li><a href="#kapitel-${c.id}" title="${esc(c.org[0]?.name ?? c.title)}" data-chapter="${c.id}" style="--accent: ${c.accent}"><span class="rail__no">${c.no}</span> <span class="rail__name">${esc(RAIL_LABELS[c.id])}</span><i></i></a></li>`,
).join('\n');

const file = new URL('../index.html', import.meta.url);
const page = await readFile(file, 'utf8');
for (const marker of ['STORY_START', 'STORY_END', 'RAIL_START', 'RAIL_END', 'PROJECTS_START', 'PROJECTS_END']) {
  if (!page.includes(`<!-- ${marker} -->`)) throw new Error(`Missing story marker: ${marker}`);
}
const eol = page.includes('\r\n') ? '\r\n' : '\n';
const fix = (s) => s.replace(/\n/g, eol);
let out = page.replace(/(<!-- STORY_START -->)[\s\S]*?(\r?\n[ \t]*<!-- STORY_END -->)/, (_m, a, b) => `${a}${eol}${fix(ind(10, CHAPTERS.map(chapter).join('\n')))}${b}`);
out = out.replace(/(<!-- RAIL_START -->)[\s\S]*?(\r?\n[ \t]*<!-- RAIL_END -->)/, (_m, a, b) => `${a}${eol}${fix(ind(10, rail))}${b}`);
out = out.replace(/<!-- PROJECTS_START -->[\s\S]*?<!-- PROJECTS_END -->/, () =>
  '<!-- PROJECTS_START -->' + eol + fix(ind(6, projects)) + eol + '      <!-- PROJECTS_END -->');
await writeFile(file, out);
console.log(out === page ? 'unverändert' : 'Story aktualisiert');
