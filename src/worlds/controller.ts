import { WORLDS, type WorldMeta } from './meta';
import type { Stage, World, WorldFactory } from './stage';

type Id = WorldMeta['id'];

const LOADERS: Record<Id, () => Promise<WorldFactory>> = {
  automotive: () => import('./automotive').then((m) => m.createAutomotive),
  vision: () => import('./vision').then((m) => m.createVision),
  nlp: () => import('./nlp').then((m) => m.createNlp),
  lifecycle: () => import('./lifecycle').then((m) => m.createLifecycle),
};

const BADGE: Record<'real' | 'sim', string> = { real: 'Belegt', sim: 'Illustrativ' };

export function initWorlds(opts: {
  mobile: boolean;
  reducedMotion: boolean;
  hasWebGL: boolean;
  onStageVisible(visible: boolean): void;
}) {
  const rootEl = document.querySelector<HTMLElement>('.worlds');
  if (!rootEl) return;
  const root: HTMLElement = rootEl;
  const section = root.closest('section')!;
  const tabsEl = root.querySelector<HTMLElement>('.worlds__tabs')!;
  const canvas = root.querySelector<HTMLCanvasElement>('.worlds__canvas')!;
  const overlay = root.querySelector<HTMLElement>('.worlds__labels')!;
  const ui = root.querySelector<HTMLElement>('.worlds__ui')!;
  const loading = root.querySelector<HTMLElement>('.worlds__loading')!;
  const panel = root.querySelector<HTMLElement>('.worlds__panel')!;
  const q = <T extends HTMLElement>(sel: string) => panel.querySelector<T>(sel)!;
  const stepsEl = q<HTMLOListElement>('.worlds__steps');
  const stepBox = q<HTMLElement>('.worlds__step');
  stepBox.setAttribute('aria-live', 'off');
  const hudBadge = root.querySelector<HTMLElement>('.worlds__hud .badge')!;
  const hudHint = root.querySelector<HTMLElement>('.worlds__hint')!;

  if (!opts.hasWebGL) {
    root.classList.add('worlds--static');
    return;
  }
  root.classList.add('worlds--live');

  // ---------- Tabs (Rollen nur mit JS, damit die statische Fassung einfache Überschriften bleibt) ----------
  tabsEl.setAttribute('role', 'tablist');
  tabsEl.setAttribute('aria-label', 'Kompetenz-Welten');
  const tabs = WORLDS.map((w, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'worlds__tab';
    b.id = `tab-${w.id}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', 'welt-panel');
    b.dataset.world = w.id;
    b.innerHTML = `<span class="worlds__tabno">${w.letter}</span><span class="worlds__tabtext"><b></b><small></small></span>`;
    b.querySelector('b')!.textContent = w.name;
    b.querySelector('small')!.textContent = w.short;
    b.addEventListener('click', () => select(w.id, { user: true }));
    b.addEventListener('pointerenter', () => LOADERS[w.id]().catch(() => {}), { once: true });
    b.addEventListener('keydown', (e) => {
      const n = WORLDS.length;
      let k = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') k = (i + 1) % n;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') k = (i - 1 + n) % n;
      if (e.key === 'Home') k = 0;
      if (e.key === 'End') k = n - 1;
      if (k >= 0) {
        e.preventDefault();
        tabs[k].focus();
        select(WORLDS[k].id, { user: true });
      }
    });
    tabsEl.appendChild(b);
    return b;
  });
  panel.setAttribute('role', 'tabpanel');
  panel.id = 'welt-panel';

  // ---------- Zustand ----------
  let stage: Stage | null = null;
  let world: World | null = null;
  let current: WorldMeta = WORLDS[0];
  let step = 0;
  let visible = false;
  let interacted = false;
  let token = 0;
  let autoTimer = 0;

  const renderSteps = () => {
    stepsEl.replaceChildren(
      ...current.steps.map((s, i) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `step-btn step-btn--${s.kind}`;
        b.innerHTML = `<span class="step-btn__no">${String(i + 1).padStart(2, '0')}</span><span class="step-btn__name"></span>`;
        b.querySelector('.step-btn__name')!.textContent = s.title;
        b.addEventListener('click', () => {
          interacted = true;
          goStep(i);
        });
        li.appendChild(b);
        return li;
      }),
    );
  };

  const showStepUi = (i: number) => {
    step = i;
    stepsEl.querySelectorAll('button').forEach((b, k) => {
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
      b.classList.toggle('is-done', k < i);
    });
    const s = current.steps[i];
    const box = q<HTMLElement>('.worlds__step');
    box.querySelector('.badge')!.textContent = BADGE[s.kind];
    box.querySelector('.badge')!.className = `badge badge--${s.kind === 'real' ? 'real' : 'sim'}`;
    box.querySelector('h4')!.textContent = `${String(i + 1).padStart(2, '0')} · ${s.title}`;
    box.querySelector('p')!.textContent = s.text;
    canvas.setAttribute('aria-label', `${current.ariaLabel}. Schritt ${i + 1}: ${s.title}`);
  };

  const goStep = (i: number) => {
    showStepUi(i);
    world?.setStep(i);
    scheduleAuto();
  };

  const scheduleAuto = () => {
    window.clearTimeout(autoTimer);
    if (opts.reducedMotion || interacted || !visible) return;
    autoTimer = window.setTimeout(() => {
      if (!visible || interacted) return;
      goStep((step + 1) % current.steps.length);
    }, 6500);
  };

  const renderPanel = () => {
    root.dataset.world = current.id;
    q<HTMLElement>('.worlds__kicker').textContent = `${current.letter} · ${current.kicker}`;
    q<HTMLElement>('.worlds__title').textContent = current.title;
    q<HTMLElement>('.worlds__lead').textContent = current.lead;
    hudBadge.textContent = current.badge;
    hudHint.textContent = current.hint;
    const ev = q<HTMLUListElement>('.worlds__evidence ul');
    ev.replaceChildren(
      ...current.evidence.map((e) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = e.href;
        a.textContent = e.label;
        li.appendChild(a);
        return li;
      }),
    );
    q<HTMLElement>('.worlds__note').textContent = current.evidenceNote;
    tabs.forEach((t) => {
      const on = t.dataset.world === current.id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `tab-${current.id}`);
    renderSteps();
    showStepUi(0);
  };

  let stageFailed = false;
  const goStatic = () => {
    stageFailed = true;
    root.classList.replace('worlds--live', 'worlds--static');
    stage?.setActive(false);
    opts.onStageVisible(false);
  };
  const ensureStage = async () => {
    if (stage || stageFailed) return stage;
    const { createStage } = await import('./stage');
    stage = createStage(canvas, overlay, ui, { mobile: opts.mobile, reducedMotion: opts.reducedMotion });
    if (!stage) goStatic();
    else stage.setActive(visible);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      goStatic();
    }, { once: true });
    return stage;
  };

  const mountCurrent = async () => {
    const my = ++token;
    root.classList.add('is-loading');
    loading.hidden = false;
    try {
      const [st, factory] = await Promise.all([ensureStage(), LOADERS[current.id]()]);
      if (my !== token || !st) return;
      world = st.mount(factory);
      world.bindStepUi?.((i) => showStepUi(i));
      world.setStep(step);
    } catch (err) {
      console.error(err);
      goStatic();
    } finally {
      if (my === token) {
        root.classList.remove('is-loading');
        loading.hidden = true;
      }
    }
  };

  let started = false;
  function select(id: Id, o: { user?: boolean; fromHash?: boolean } = {}) {
    const next = WORLDS.find((w) => w.id === id) ?? WORLDS[0];
    if (o.user) stopAuto();
    const changed = next !== current;
    current = next;
    renderPanel();
    if (!o.fromHash) history.replaceState(null, '', `#welt-${id}`);
    if (started && (changed || !world)) {
      root.classList.add('is-switching');
      window.setTimeout(() => root.classList.remove('is-switching'), 450);
      void mountCurrent();
    }
    scheduleAuto();
  }

  // Jede Zuwendung zur Welt (Zeiger, Fokus, Tippen) stoppt das Autoplay dauerhaft.
  // Erst danach wird die Schrittbox als Live-Region angekündigt (keine Dauer-Ansagen durch Autoplay).
  function stopAuto() {
    interacted = true;
    window.clearTimeout(autoTimer);
    stepBox.setAttribute('aria-live', 'polite');
  }
  root.addEventListener('pointerenter', stopAuto);
  root.addEventListener('pointerdown', stopAuto);
  root.addEventListener('focusin', stopAuto);

  // ---------- Deep-Links ----------
  const fromHash = (initial = false) => {
    const m = location.hash.match(/^#welt-(automotive|vision|nlp|lifecycle)$/);
    if (!m) return false;
    select(m[1] as Id, { fromHash: true });
    const jump = () => {
      const top = section.getBoundingClientRect().top + window.scrollY - 72;
      // 'instant' umgeht scroll-behavior: smooth, das beim Laden von ScrollTrigger unterbrochen würde
      window.scrollTo({ top, behavior: initial || opts.reducedMotion ? 'instant' : 'smooth' });
    };
    // Beim ersten Laden erst springen, wenn Layout, Schriften und ScrollTrigger stehen
    if (initial) {
      const later = () => window.setTimeout(jump, 120);
      if (document.readyState === 'complete') later();
      else window.addEventListener('load', later, { once: true });
    } else jump();
    return true;
  };
  window.addEventListener('hashchange', () => fromHash());
  if (!fromHash(true)) renderPanel();

  // ---------- Sichtbarkeit: Lazy-Init und Pausieren ----------
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target === section && e.isIntersecting && !started) {
          started = true;
          void mountCurrent();
        }
      }
    },
    { rootMargin: '300px 0px' },
  );
  io.observe(section);
  const ioStage = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        visible = e.isIntersecting && e.intersectionRatio >= 0.3 && !stageFailed;
        stage?.setActive(visible);
        opts.onStageVisible(visible);
        scheduleAuto();
      }
    },
    { threshold: [0, 0.3] },
  );
  ioStage.observe(canvas);
}
