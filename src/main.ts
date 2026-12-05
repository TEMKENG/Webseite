import './style.css';
import './styles/components.css';
import './styles/story.css';
import { initStory } from './story/controller';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import { mountSensors } from './visuals';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
root.classList.add('js');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;

// ---------- E-Mail erst im Browser zusammensetzen ----------
document.querySelectorAll<HTMLAnchorElement>('a[data-u][data-d]').forEach((a) => {
  const addr = `${a.dataset.u}@${a.dataset.d}`;
  a.href = `mailto:${addr}`;
  const span = a.querySelector('span');
  if (span) span.textContent = addr;
});
document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = String(new Date().getFullYear())));

// ---------- Mobiles Menü ----------
const toggle = document.querySelector<HTMLButtonElement>('.nav__toggle');
const links = document.querySelector<HTMLElement>('.nav__links');
const setMenu = (open: boolean) => {
  toggle?.setAttribute('aria-expanded', String(open));
  toggle?.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  links?.classList.toggle('is-open', open);
};
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
links?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    toggle.focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (event.target instanceof Node && !links?.contains(event.target) && !toggle?.contains(event.target)) setMenu(false);
});
links?.addEventListener('focusout', () => {
  requestAnimationFrame(() => { if (!links.contains(document.activeElement) && document.activeElement !== toggle) setMenu(false); });
});
window.matchMedia('(min-width: 861px)').addEventListener('change', () => setMenu(false));
mountSensors().catch(() => { /* Keep the static sensor drawing if the enhancement cannot load. */ });

// ---------- 3D-Szene (lazy geladen, damit Text sofort sichtbar ist) ----------
type Api = import('./scene').SceneApi;
let sceneApi: Api | null = null;
const canvas = document.getElementById('scene') as HTMLCanvasElement | null;

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
})();

const sensor = document.querySelector<HTMLElement>('.sensor');
const viewButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.sensor__views button'));
const pauseButton = document.querySelector<HTMLButtonElement>('.sensor__pause');
let sceneLoading: Promise<void> | null = null;
let paused = false;
let sceneInView = true;
let storyVisible = false;
const syncScene = () => sceneApi?.setPaused(paused || sensor?.dataset.view !== 'scene' || !sceneInView || storyVisible);
const loadScene = () => {
  if (!canvas || !hasWebGL || sceneLoading) return sceneLoading;
  sceneLoading = import('./scene').then(({ createScene }) => {
    sceneApi = createScene(canvas, { reducedMotion, mobile });
    if (!sceneApi) throw new Error('WebGL renderer unavailable');
    sceneApi.setProgress(scrollProgress());
    syncScene();
    const angle = document.querySelector('[data-hud="angle"]');
    const points = document.querySelector('[data-hud="points"]');
    const speed = document.querySelector('[data-hud="speed"]');
    sceneApi.onHud((h) => {
      if (angle) angle.textContent = `${String(h.angle).padStart(3, '0')}°`;
      if (points) points.textContent = h.points.toLocaleString('de-DE');
      if (speed) speed.textContent = String(h.speed);
    });
  }).catch(() => {
    root.classList.add('no-webgl');
    setView('sensors');
    const button = viewButtons.find((b) => b.dataset.view === 'scene');
    if (button) { button.disabled = true; button.textContent = '3D nicht verfügbar'; }
  });
  return sceneLoading;
};
function setView(view: string) {
  if (sensor) sensor.dataset.view = view;
  viewButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  if (pauseButton) pauseButton.hidden = view !== 'scene' || reducedMotion;
  const stage = document.getElementById('sensor-stage');
  if (stage) stage.tabIndex = view === 'scene' ? -1 : 0;
  const read = document.getElementById('sensor-read');
  if (read) read.hidden = view === 'scene';
  const help = document.getElementById('sensor-help');
  if (help) help.textContent = view === 'scene' ? 'Illustrative Simulation, keine Messdaten' : 'Maus, Touch oder Pfeiltasten';
  if (view === 'scene') void loadScene();
  syncScene();
}
viewButtons.forEach((button) => button.addEventListener('click', () => setView(button.dataset.view ?? 'sensors')));
pauseButton?.addEventListener('click', () => {
  paused = !paused;
  pauseButton.setAttribute('aria-pressed', String(paused));
  pauseButton.textContent = paused ? 'Fortsetzen' : 'Pause';
  syncScene();
});
if (!hasWebGL) {
  root.classList.add('no-webgl');
  const button = viewButtons.find((b) => b.dataset.view === 'scene');
  if (button) { button.disabled = true; button.textContent = '3D nicht verfügbar'; }
}
if (sensor) new IntersectionObserver(([entry]) => { sceneInView = entry.isIntersecting; syncScene(); }).observe(sensor);

// ---------- Scroll-Fortschritt: Kamera + Navigationsleiste ----------
// Kamera-Stationen sind an die Abschnitte gekoppelt: Hero = 0, Kontakt = 1.
const sections = [document.querySelector<HTMLElement>('.hero'), ...document.querySelectorAll<HTMLElement>('main > section[id]')].filter((section): section is HTMLElement => !!section);
const sectionIds = sections.map((section) => section.classList.contains('hero') ? 'top' : section.id);

function scrollProgress(): number {
  const y = window.scrollY + window.innerHeight * 0.4;
  const tops = sections.map((s) => (s ? s.getBoundingClientRect().top + window.scrollY : 0));
  const n = tops.length - 1;
  for (let i = 0; i < n; i++) {
    if (y < tops[i + 1]) {
      const local = (y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]);
      return (i + Math.min(Math.max(local, 0), 1)) / n;
    }
  }
  return 1;
}

const bar = document.querySelector<HTMLElement>('.nav__progress i');
const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav__links a'));
const onScroll = () => {
  const p = scrollProgress();
  sceneApi?.setProgress(p);
  const docP = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  if (bar) bar.style.transform = `scaleX(${docP})`;
  let activeId = sectionIds[0];
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= window.innerHeight * 0.5) activeId = sectionIds[index];
  });
  navLinks.forEach((a) => {
    const active = a.getAttribute('href') === `#${activeId}`;
    a.classList.toggle('is-active', active);
    if (active) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
};
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

// A deep link must land at the same place after self-hosted fonts finish loading.
const initialHash = location.hash;
if (initialHash) {
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise<void>((resolve) => window.addEventListener('load', () => resolve(), { once: true }));
  Promise.all([loaded, document.fonts.ready]).then(() => {
    if (location.hash !== initialHash) return;
    try {
      document.getElementById(decodeURIComponent(initialHash.slice(1)))?.scrollIntoView({ behavior: 'instant', block: 'start' });
    } catch { /* An invalid URL fragment must not stop page enhancements. */ }
    onScroll();
  });
}

// ---------- Cinematic-Stationen: eigene Bühne, höchstens eine aktive 3D-Schleife ----------
initStory({ mobile, reducedMotion, hasWebGL, onStageVisible(visible) {
  storyVisible = visible;
  syncScene();
} });

// ---------- Pointer bleibt an die echte 3D-Szene gebunden ----------
if (!mobile && !reducedMotion) {
  canvas?.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    sceneApi?.setPointer((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1));
  }, { passive: true });
  canvas?.addEventListener('pointerleave', () => sceneApi?.setPointer(0, 0));
}

// ---------- Animationen ----------
if (!reducedMotion) {
  gsap.from('.hero__copy', { y: 8, opacity: 0, duration: 0.6, ease: 'power2.out', clearProps: 'all' });

  // Einblenden per IntersectionObserver: robust auch bei Ankersprüngen und späten Layoutänderungen
  let queue: HTMLElement[] = [];
  let flushScheduled = false;
  const flush = () => {
    gsap.to(queue, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, overwrite: true });
    queue = [];
    flushScheduled = false;
  };
  const revealIo = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        revealIo.unobserve(e.target);
        queue.push(e.target as HTMLElement);
      }
      if (queue.length && !flushScheduled) {
        flushScheduled = true;
        requestAnimationFrame(flush);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0 },
  );
  document.querySelectorAll('.reveal').forEach((el) => revealIo.observe(el));

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh());

  // Zähler in den Kennzahlen
  const countIo = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      countIo.unobserve(e.target);
      const el = e.target as HTMLElement;
      const target = Number(el.dataset.count);
      const prefix = el.dataset.prefix ?? '';
      const suffix = el.dataset.suffix ?? '';
      const obj = { v: 0 };
      gsap.to(obj, {
        v: target,
        duration: 1.6,
        ease: 'power2.out',
        onUpdate: () => (el.textContent = `${prefix}${Math.round(obj.v)}${suffix}`),
      });
    }
  });
  document.querySelectorAll('[data-count]').forEach((el) => countIo.observe(el));
} else {
  document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
    el.style.opacity = '1';
    el.style.transform = 'none';
  });
}
