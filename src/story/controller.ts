import type { Stage, World, WorldFactory } from '../worlds/stage';
import { CHAPTERS, type Chapter } from './chapters';

/** The reading line chooses a chapter/phase. Native document scrolling is never intercepted. */
const LOADERS: Record<Chapter['world'], () => Promise<WorldFactory>> = {
  vision: () => import('../worlds/vision').then((m) => m.createVision),
  lidar: () => import('../worlds/lidar').then((m) => m.createLidar),
  vaiva: () => import('../worlds/vaiva').then((m) => m.createVaiva),
  automation: () => import('../worlds/automation').then((m) => m.createAutomation),
  nlp: () => import('../worlds/nlp').then((m) => m.createNlp),
};

export function initStory(opts: { mobile: boolean; reducedMotion: boolean; hasWebGL: boolean; onStageVisible(v: boolean): void }) {
  const root = document.querySelector<HTMLElement>('.story');
  if (!root) return;
  const visual = root.querySelector<HTMLElement>('.story__visual')!;
  const stageEl = root.querySelector<HTMLElement>('.story__stage')!;
  const canvas = root.querySelector<HTMLCanvasElement>('.story__canvas')!;
  const overlay = root.querySelector<HTMLElement>('.story__labels')!;
  const hudChapter = root.querySelector<HTMLElement>('.story__hud-chapter')!;
  const hudPhase = root.querySelector<HTMLElement>('.story__hud-phase')!;
  const bars = root.querySelector<HTMLElement>('.story__bars')!;
  const replayBtn = root.querySelector<HTMLButtonElement>('.story__replay')!;
  const pauseBtn = root.querySelector<HTMLButtonElement>('.story__pause')!;
  const railLinks = [...root.querySelectorAll<HTMLAnchorElement>('.story__rail a')];
  if (!opts.hasWebGL) { root.classList.add('story--static'); return; }
  root.classList.add('story--live');
  const chapters = [...root.querySelectorAll<HTMLElement>('.chapter')].map((el) => {
    const meta = CHAPTERS.find((chapter) => chapter.id === el.dataset.chapter)!;
    return { el, meta, phases: [...el.querySelectorAll<HTMLElement>('.phase')], ui: el.querySelector<HTMLElement>('.chapter__ui')! };
  });
  let stage: Stage | null = null;
  let world: World | null = null;
  let curChapter = -1;
  let curPhase = -1;
  let token = 0;
  let inView = false;
  let failed = false;
  let paused = false;
  let disposed = false;
  let frame = 0;
  let stagePromise: Promise<Stage | null> | null = null;
  const fallback = () => {
    if (disposed || failed) return;
    failed = true; token++;
    stage?.dispose(); stage = null; world = null;
    chapters.forEach((chapter) => chapter.ui.replaceChildren());
    root.classList.replace('story--live', 'story--static');
    root.classList.remove('is-in-view');
    stageEl.classList.remove('is-loading');
    stageEl.setAttribute('aria-busy', 'false');
    pauseBtn.hidden = replayBtn.hidden = true;
    opts.onStageVisible(false);
  };
  const ensureStage = () => (stagePromise ??= (async () => {
    if (disposed || failed) return null;
    try {
      const { createStage } = await import('../worlds/stage');
      if (disposed || failed) return null;
      stage = createStage(canvas, overlay, { mobile: opts.mobile, reducedMotion: opts.reducedMotion, viewShift: () => 0 });
      if (!stage) { fallback(); return null; }
      canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); fallback(); }, { once: true });
      stage.setPaused(paused);
      stage.setActive(inView);
      return stage;
    } catch { fallback(); return null; }
  })());

  const renderHud = () => {
    const chapter = chapters[curChapter];
    if (!chapter) return;
    const phase = chapter.meta.phases[curPhase] ?? chapter.meta.phases[0];
    hudChapter.textContent = `${chapter.meta.no} · ${chapter.meta.org[0]?.name ?? chapter.meta.title}`;
    hudPhase.textContent = `${phase.label} · ${phase.title}`;
    bars.replaceChildren(...chapter.meta.phases.map((_, index) => {
      const bar = document.createElement('i');
      if (index < curPhase) bar.className = 'is-done';
      if (index === curPhase) bar.className = 'is-on';
      return bar;
    }));
    canvas.setAttribute('aria-label', `3D-Szene: ${chapter.meta.title}, Phase ${curPhase + 1}: ${phase.title} (illustrative Visualisierung)`);
  };
  const mountChapter = async (index: number) => {
    const request = ++token;
    const chapter = chapters[index];
    root.style.setProperty('--accent', chapter.meta.accent);
    stageEl.classList.add('is-loading');
    stageEl.setAttribute('aria-busy', 'true');
    try {
      const [st, factory] = await Promise.all([ensureStage(), LOADERS[chapter.meta.world]()]);
      if (disposed || failed || request !== token || !st) return;
      const accent = getComputedStyle(chapter.el).getPropertyValue('--accent').trim();
      world = st.show(factory, { accent, ui: chapter.ui, animated: world !== null && !paused });
      world.setStep(Math.max(0, curPhase));
      st.requestRender();
      stageEl.dataset.chapter = chapter.meta.id;
      stageEl.dataset.phase = String(curPhase);
      replayBtn.hidden = false;
      pauseBtn.hidden = opts.reducedMotion;
    } catch { fallback(); }
    finally {
      if (request === token) {
        stageEl.classList.remove('is-loading');
        stageEl.setAttribute('aria-busy', 'false');
      }
    }
  };
  const readLine = () => {
    if (window.innerWidth < 900) {
      const bottom = Math.min(visual.getBoundingClientRect().bottom, window.innerHeight * .7);
      return bottom + Math.max(0, window.innerHeight - bottom) * .35;
    }
    return window.innerHeight * .5;
  };
  const evaluate = () => {
    frame = 0;
    if (disposed || failed) return;
    const line = readLine();
    let nextChapter = 0, nextPhase = 0;
    chapters.forEach((chapter, index) => {
      if (chapter.el.getBoundingClientRect().top <= line) {
        nextChapter = index; nextPhase = 0;
        chapter.phases.forEach((phase, phaseIndex) => { if (phase.getBoundingClientRect().top <= line) nextPhase = phaseIndex; });
      }
    });
    chapters.forEach((chapter, index) => {
      const rect = chapter.el.getBoundingClientRect();
      railLinks[index]?.style.setProperty('--p', String(Math.min(1, Math.max(0, (line - rect.top) / Math.max(1, rect.height)))));
      const active = index === nextChapter;
      railLinks[index]?.classList.toggle('is-active', active);
      if (active) railLinks[index]?.setAttribute('aria-current', 'location');
      else railLinks[index]?.removeAttribute('aria-current');
      chapter.el.classList.toggle('is-active', active);
      chapter.phases.forEach((phase, phaseIndex) => phase.classList.toggle('is-active', active && phaseIndex === nextPhase));
    });
    if (nextChapter !== curChapter) {
      curChapter = nextChapter; curPhase = nextPhase;
      renderHud(); void mountChapter(nextChapter);
    } else if (nextPhase !== curPhase) {
      curPhase = nextPhase; renderHud();
      world?.setStep(nextPhase); stage?.requestRender();
      stageEl.dataset.phase = String(nextPhase);
    }
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(evaluate); };
  replayBtn.addEventListener('click', () => { world?.replay?.(); stage?.requestRender(); });
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.textContent = paused ? 'Bewegung fortsetzen' : 'Bewegung pausieren';
    stage?.setPaused(paused);
  });
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      inView = entry.isIntersecting && !failed;
      root.classList.toggle('is-in-view', inView);
      stage?.setActive(inView);
      opts.onStageVisible(inView);
      if (inView) {
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll); onScroll();
      } else {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
      }
    }
  }, { threshold: 0 });
  io.observe(root.querySelector('.story__body')!);
  const pre = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      pre.disconnect(); void ensureStage();
    }
  }, { rootMargin: '600px 0px' });
  pre.observe(root);
  document.fonts.ready.then(() => { if (inView) onScroll(); });
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    disposed = true; token++; cancelAnimationFrame(frame);
    io.disconnect(); pre.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    stage?.dispose();
  });
}
