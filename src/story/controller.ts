import type { Stage, World, WorldFactory } from '../worlds/stage';
import { CHAPTERS, type Chapter } from './chapters';

/**
 * Scrollgesteuerte Story: Die Textphase links, die gerade die Lesezeile kreuzt, bestimmt
 * Kapitel und Animationsphase rechts. Keine Klicks nötig, kein Scroll-Hijacking:
 * Die Seite scrollt normal, die Bühne reagiert nur.
 */

const LOADERS: Record<Chapter['world'], () => Promise<WorldFactory>> = {
  vision: () => import('../worlds/vision').then((m) => m.createVision),
  lidar: () => import('../worlds/lidar').then((m) => m.createLidar),
  vaiva: () => import('../worlds/vaiva').then((m) => m.createVaiva),
  automation: () => import('../worlds/automation').then((m) => m.createAutomation),
  nlp: () => import('../worlds/nlp').then((m) => m.createNlp),
};

export function initStory(opts: { mobile: boolean; reducedMotion: boolean; hasWebGL: boolean; onStageVisible(v: boolean): void }) {
  const story = document.querySelector<HTMLElement>('.story');
  if (!story) return;
  const root: HTMLElement = story;
  const stageEl = root.querySelector<HTMLElement>('.story__stage')!;
  const canvas = root.querySelector<HTMLCanvasElement>('.story__canvas')!;
  const overlay = root.querySelector<HTMLElement>('.story__labels')!;
  const hudChapter = root.querySelector<HTMLElement>('.story__hud-chapter')!;
  const hudPhase = root.querySelector<HTMLElement>('.story__hud-phase')!;
  const bars = root.querySelector<HTMLElement>('.story__bars')!;
  const replayBtn = root.querySelector<HTMLButtonElement>('.story__replay')!;
  const chapterEls = [...root.querySelectorAll<HTMLElement>('.chapter')];
  const railLinks = [...root.querySelectorAll<HTMLAnchorElement>('.story__rail a')];

  if (!opts.hasWebGL) {
    root.classList.add('story--static');
    return;
  }
  root.classList.add('story--live');

  const chapters = chapterEls.map((el) => {
    const meta = CHAPTERS.find((c) => c.id === el.dataset.chapter)!;
    return { el, meta, phases: [...el.querySelectorAll<HTMLElement>('.phase')], ui: el.querySelector<HTMLElement>('.chapter__ui')! };
  });

  let stage: Stage | null = null;
  let world: World | null = null;
  let curChapter = -1;
  let curPhase = -1;
  let token = 0;
  let inView = false;
  let failed = false;

  const viewShift = () => {
    const w = window.innerWidth;
    if (w >= 1200) return 0.24;
    if (w >= 900) return 0.2;
    return 0;
  };

  // Promise-Cache: parallele Aufrufe (Vorladen + Kapitelstart) erzeugen nur eine Bühne
  let stagePromise: Promise<Stage | null> | null = null;
  const ensureStage = () => (stagePromise ??= createStageOnce());
  const createStageOnce = async () => {
    if (stage || failed) return stage;
    const { createStage } = await import('../worlds/stage');
    stage = createStage(canvas, overlay, { mobile: opts.mobile, reducedMotion: opts.reducedMotion, viewShift });
    if (!stage) {
      failed = true;
      root.classList.replace('story--live', 'story--static');
      return null;
    }
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        failed = true;
        stage?.setActive(false);
        opts.onStageVisible(false);
        root.classList.replace('story--live', 'story--static');
      },
      { once: true },
    );
    stage.setActive(inView);
    return stage;
  };

  const renderHud = () => {
    const c = chapters[curChapter];
    if (!c) return;
    const p = c.meta.phases[curPhase] ?? c.meta.phases[0];
    hudChapter.textContent = `${c.meta.no} · ${c.meta.org[0]?.name ?? c.meta.title}`;
    hudPhase.textContent = `${p.label} · ${p.title}`;
    bars.replaceChildren(
      ...c.meta.phases.map((_, i) => {
        const b = document.createElement('i');
        if (i < curPhase) b.className = 'is-done';
        if (i === curPhase) b.className = 'is-on';
        return b;
      }),
    );
    canvas.setAttribute('aria-label', `3D-Szene: ${c.meta.title}, Phase ${curPhase + 1}: ${p.title}${p.kind === 'sim' ? ' (illustrativ)' : ''}`);
  };

  const mountChapter = async (i: number) => {
    const my = ++token;
    const c = chapters[i];
    root.style.setProperty('--accent', c.meta.accent);
    stageEl.classList.add('is-loading');
    try {
      const [st, factory] = await Promise.all([ensureStage(), LOADERS[c.meta.world]()]);
      if (my !== token || !st) return;
      world = st.show(factory, { accent: c.meta.accent, ui: c.ui, animated: curChapter >= 0 && world !== null });
      world.setStep(Math.max(0, curPhase));
      replayBtn.hidden = false;
    } catch (err) {
      console.error(err);
    } finally {
      if (my === token) stageEl.classList.remove('is-loading');
    }
  };

  // ---------- Scroll → Kapitel/Phase ----------
  const readLine = () => {
    if (window.innerWidth < 900) {
      // Bühne oben fixiert: Lesezeile knapp unterhalb der Bühne
      const sb = stageEl.getBoundingClientRect();
      return sb.bottom + (window.innerHeight - sb.bottom) * 0.35;
    }
    return window.innerHeight * 0.5;
  };
  let ticking = false;
  const evaluate = () => {
    ticking = false;
    const line = readLine();
    let ci = 0;
    let pi = 0;
    chapters.forEach((c, k) => {
      if (c.el.getBoundingClientRect().top <= line) {
        ci = k;
        pi = 0;
        c.phases.forEach((ph, j) => {
          if (ph.getBoundingClientRect().top <= line) pi = j;
        });
      }
    });
    // Fortschritt je Kapitel in der Leiste
    chapters.forEach((c, k) => {
      const r = c.el.getBoundingClientRect();
      const prog = Math.min(1, Math.max(0, (line - r.top) / Math.max(1, r.height)));
      railLinks[k]?.style.setProperty('--p', String(prog));
      railLinks[k]?.classList.toggle('is-active', k === ci);
      c.el.classList.toggle('is-active', k === ci);
    });
    if (ci !== curChapter) {
      curChapter = ci;
      curPhase = pi;
      renderHud();
      chapters[ci].phases.forEach((ph, j) => ph.classList.toggle('is-active', j === pi));
      void mountChapter(ci);
      return;
    }
    if (pi !== curPhase) {
      curPhase = pi;
      chapters[ci].phases.forEach((ph, j) => ph.classList.toggle('is-active', j === pi));
      renderHud();
      world?.setStep(pi);
    }
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(evaluate);
    }
  };

  replayBtn.addEventListener('click', () => world?.replay?.());

  // Bühne nur aktiv, solange die Story im Bild ist
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        inView = e.isIntersecting && !failed;
        root.classList.toggle('is-in-view', inView);
        stage?.setActive(inView);
        opts.onStageVisible(inView);
        if (inView) {
          window.addEventListener('scroll', onScroll, { passive: true });
          window.addEventListener('resize', onScroll);
          onScroll();
        } else {
          window.removeEventListener('scroll', onScroll);
          window.removeEventListener('resize', onScroll);
        }
      }
    },
    { rootMargin: '0px 0px -1px 0px', threshold: 0 },
  );
  io.observe(root.querySelector('.story__body')!);
  // Vorladen, bevor die Story erreicht ist
  const pre = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        pre.disconnect();
        void ensureStage();
        void LOADERS[CHAPTERS[0].world]();
      }
    },
    { rootMargin: '900px 0px' },
  );
  pre.observe(root);
}
