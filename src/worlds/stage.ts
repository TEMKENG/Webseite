import * as THREE from 'three';

/**
 * Gemeinsame 3D-Bühne für die Kompetenz-Welten.
 * Ein Renderer, ein Canvas: Beim Wechsel der Welt werden die GPU-Ressourcen der alten Welt freigegeben.
 * Kamerasteuerung ohne OrbitControls: horizontales Ziehen dreht, vertikales Wischen scrollt die Seite (touch-action: pan-y).
 */

export interface Orbit {
  target: THREE.Vector3;
  /** Setzt Blickwinkel (Grad) und Abstand, optional animiert. */
  set(v: { theta?: number; phi?: number; radius?: number; target?: THREE.Vector3Like }, duration?: number): void;
  limits(l: { theta?: [number, number]; phi?: [number, number] }): void;
  /** Langsames Drehen im Leerlauf (Grad pro Sekunde); 0 = aus. */
  idle(degPerSec: number): void;
}

export interface Label {
  el: HTMLElement;
  pos: THREE.Vector3;
  visible: boolean;
  remove(): void;
}

export interface WorldCtx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  dpr: number;
  mobile: boolean;
  reducedMotion: boolean;
  orbit: Orbit;
  /** Bereich im Panel für weltspezifische Bedienelemente. */
  ui: HTMLElement;
  /** HTML-Beschriftung an einem 3D-Punkt. */
  label(text: string, pos: THREE.Vector3Like, cls?: string): Label;
  /** Raycast an der letzten Zeigerposition. */
  pick(objects: THREE.Object3D[], recursive?: boolean): THREE.Intersection | null;
  /** Für Animationen, die nur laufen sollen, wenn Bewegung erwünscht ist. */
  dur(seconds: number): number;
}

export interface World {
  setStep(i: number): void;
  update(dt: number, t: number): void;
  /** Tippen/Klicken auf die Bühne. */
  tap?(): void;
  /** Mausbewegung über der Bühne (nur Maus, nicht Touch). */
  hover?(): void;
  /** Welt meldet einen Schrittwechsel an die Oberfläche (z. B. nach Sensorauswahl). */
  bindStepUi?(fn: (i: number) => void): void;
  dispose?(): void;
}

export type WorldFactory = (ctx: WorldCtx) => World;

export interface Stage {
  mount(factory: WorldFactory): World;
  setActive(active: boolean): void;
  dispose(): void;
}

export function createStage(
  canvas: HTMLCanvasElement,
  overlay: HTMLElement,
  ui: HTMLElement,
  opts: { mobile: boolean; reducedMotion: boolean },
): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.mobile, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.25 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  let scene = new THREE.Scene();
  let world: World | null = null;
  let labels: Label[] = [];

  // ---------- Kamera-Orbit ----------
  const sph = { theta: 30, phi: 62, radius: 9 };
  const lim = { theta: [-180, 180] as [number, number], phi: [20, 85] as [number, number] };
  const vel = { theta: 0, phi: 0 };
  let idleSpeed = 0;
  let lastInput = -1e9;
  const target = new THREE.Vector3();
  let tween: { from: typeof sph & { t: THREE.Vector3 }; to: typeof sph & { t: THREE.Vector3 }; time: number; dur: number } | null = null;
  const clampSph = () => {
    sph.theta = THREE.MathUtils.clamp(sph.theta, lim.theta[0], lim.theta[1]);
    sph.phi = THREE.MathUtils.clamp(sph.phi, lim.phi[0], lim.phi[1]);
  };
  const orbit: Orbit = {
    target,
    set(v, duration = 0) {
      const to = {
        theta: v.theta ?? sph.theta,
        phi: v.phi ?? sph.phi,
        radius: v.radius ?? sph.radius,
        t: v.target ? new THREE.Vector3(v.target.x, v.target.y, v.target.z) : target.clone(),
      };
      if (duration <= 0 || opts.reducedMotion) {
        Object.assign(sph, { theta: to.theta, phi: to.phi, radius: to.radius });
        target.copy(to.t);
        tween = null;
      } else {
        tween = { from: { ...sph, t: target.clone() }, to, time: 0, dur: duration };
      }
      vel.theta = vel.phi = 0;
    },
    limits(l) {
      if (l.theta) lim.theta = l.theta;
      if (l.phi) lim.phi = l.phi;
      clampSph();
    },
    idle(deg) {
      idleSpeed = opts.reducedMotion ? 0 : deg;
    },
  };

  const applyCamera = () => {
    const th = THREE.MathUtils.degToRad(sph.theta);
    const ph = THREE.MathUtils.degToRad(sph.phi);
    camera.position.set(
      target.x + sph.radius * Math.sin(ph) * Math.sin(th),
      target.y + sph.radius * Math.cos(ph),
      target.z + sph.radius * Math.sin(ph) * Math.cos(th),
    );
    camera.lookAt(target);
  };

  // ---------- Zeiger ----------
  const ndc = new THREE.Vector2(-9, -9);
  const raycaster = new THREE.Raycaster();
  let drag: { id: number; x: number; y: number; sx: number; sy: number; t: number; moved: boolean; mouse: boolean } | null = null;
  const setNdc = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const onDown = (e: PointerEvent) => {
    setNdc(e);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, mouse: e.pointerType === 'mouse' };
    if (drag.mouse) canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    setNdc(e);
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
      if (drag.moved) {
        vel.theta = -dx * 0.35;
        vel.phi = drag.mouse ? -dy * 0.25 : 0; // Touch: vertikal scrollt die Seite
        sph.theta += vel.theta;
        sph.phi += vel.phi;
        clampSph();
        tween = null;
        lastInput = performance.now();
        canvas.classList.add('is-dragging');
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
    } else if (e.pointerType === 'mouse') {
      hoverPending = true;
    }
  };
  let hoverPending = false;
  const onUp = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const isTap = !drag.moved && performance.now() - drag.t < 450;
    drag = null;
    canvas.classList.remove('is-dragging');
    if (isTap) {
      setNdc(e);
      world?.tap?.();
    }
  };
  const onCancel = () => {
    drag = null;
    canvas.classList.remove('is-dragging');
  };
  const onLeave = () => {
    ndc.set(-9, -9);
    hoverPending = true;
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onLeave);

  // ---------- Größe ----------
  let running = false;
  let w = 1;
  let h = 1;
  const resize = () => {
    const r = canvas.parentElement!.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 52 : 42;
    camera.updateProjectionMatrix();
    // Auch bei pausierter Schleife ein Bild zeichnen, sonst bleibt der Canvas leer
    if (!running && world) renderer.render(scene, camera);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);
  resize();

  // ---------- Beschriftungen ----------
  const v3 = new THREE.Vector3();
  const updateLabels = () => {
    for (const l of labels) {
      if (!l.visible) {
        l.el.style.opacity = '0';
        continue;
      }
      v3.copy(l.pos).project(camera);
      const behind = v3.z > 1 || v3.z < -1;
      const x = Math.round((v3.x * 0.5 + 0.5) * w);
      const y = Math.round((-v3.y * 0.5 + 0.5) * h);
      const off = behind || x < -40 || x > w + 40 || y < -20 || y > h + 20;
      l.el.style.opacity = off ? '0' : '1';
      l.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    }
  };

  const ctx = (): WorldCtx => ({
    scene,
    camera,
    renderer,
    dpr,
    mobile: opts.mobile,
    reducedMotion: opts.reducedMotion,
    orbit,
    ui,
    label(text, pos, cls = '') {
      const el = document.createElement('span');
      el.className = `stage-label ${cls}`.trim();
      el.textContent = text;
      overlay.appendChild(el);
      const l: Label = {
        el,
        pos: new THREE.Vector3(pos.x, pos.y, pos.z),
        visible: true,
        remove() {
          el.remove();
          labels = labels.filter((x) => x !== l);
        },
      };
      labels.push(l);
      return l;
    },
    pick(objects, recursive = false) {
      if (ndc.x < -2) return null;
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(objects, recursive)[0] ?? null;
    },
    dur: (s) => (opts.reducedMotion ? 0 : s),
  });

  const disposeScene = (s: THREE.Scene) => {
    s.traverse((o) => {
      // InstancedMesh.dispose() gibt instanceMatrix/instanceColor auf der GPU frei
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
      const anyMat = mat as unknown as { uniforms?: Record<string, { value: unknown }> } | undefined;
      if (anyMat && !Array.isArray(anyMat) && anyMat.uniforms) {
        for (const u of Object.values(anyMat.uniforms)) (u.value as THREE.Texture | null)?.isTexture && (u.value as THREE.Texture).dispose();
      }
      (m.material as THREE.MeshBasicMaterial | undefined)?.map?.dispose?.();
    });
  };

  // ---------- Schleife ----------
  const clock = new THREE.Clock();
  let elapsed = 0;
  let raf = 0;
  let active = false;
  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    if (tween) {
      tween.time += dt;
      const k = Math.min(1, tween.time / tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      sph.theta = THREE.MathUtils.lerp(tween.from.theta, tween.to.theta, e);
      sph.phi = THREE.MathUtils.lerp(tween.from.phi, tween.to.phi, e);
      sph.radius = THREE.MathUtils.lerp(tween.from.radius, tween.to.radius, e);
      target.lerpVectors(tween.from.t, tween.to.t, e);
      if (k >= 1) tween = null;
    } else if (!drag) {
      // Nachlaufen nach dem Ziehen, dann langsames Drehen im Leerlauf
      vel.theta *= 0.9;
      vel.phi *= 0.9;
      sph.theta += vel.theta * 0.25;
      sph.phi += vel.phi * 0.25;
      if (idleSpeed && performance.now() - lastInput > 4000) sph.theta += idleSpeed * dt;
      if (lim.theta[1] - lim.theta[0] < 360 && idleSpeed) {
        // Pendeln zwischen den Grenzen statt Anschlagen
        if (sph.theta >= lim.theta[1] - 0.5 || sph.theta <= lim.theta[0] + 0.5) idleSpeed = -idleSpeed;
      }
      if (sph.theta > 180) sph.theta -= 360;
      if (sph.theta < -180) sph.theta += 360;
      clampSph();
    }
    applyCamera();
    if (hoverPending) {
      hoverPending = false;
      world?.hover?.();
    }
    world?.update(dt, elapsed);
    renderer.render(scene, camera);
    updateLabels();
    if (running) raf = requestAnimationFrame(frame);
  };
  const sync = () => {
    const should = active && !document.hidden;
    if (should && !running) {
      running = true;
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  };
  document.addEventListener('visibilitychange', sync);

  return {
    mount(factory) {
      world?.dispose?.();
      disposeScene(scene);
      labels.forEach((l) => l.el.remove());
      labels = [];
      ui.replaceChildren();
      scene = new THREE.Scene();
      orbit.limits({ theta: [-180, 180], phi: [20, 85] });
      orbit.idle(0);
      vel.theta = vel.phi = 0;
      world = factory(ctx());
      applyCamera();
      // Ein Bild sofort rendern, auch wenn die Schleife gerade pausiert
      world.update(0, elapsed);
      renderer.render(scene, camera);
      updateLabels();
      return world;
    },
    setActive(a) {
      active = a;
      sync();
    },
    dispose() {
      active = false;
      sync();
      world?.dispose?.();
      disposeScene(scene);
      ro.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
      renderer.dispose();
    },
  };
}

/** Gemeinsamer Shader für leuchtende Punkte (wie im Hintergrund). */
export function glowPointsMaterial(dpr: number, size = 40) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: { uPixelRatio: { value: dpr }, uSize: { value: size }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio, uSize;
      attribute float aSize;
      varying vec3 vColor;
      void main(){
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * aSize * uPixelRatio / -mv.z;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      void main(){
        float d = length(gl_PointCoord - .5);
        float m = smoothstep(.5, 0., d);
        if (m < .01) discard;
        gl_FragColor = vec4(vColor, m * m * uOpacity);
      }`,
  });
}

export const COLORS = {
  blue: new THREE.Color(0x2f6bff),
  ice: new THREE.Color(0x7cc4ff),
  frost: new THREE.Color(0xe6f2ff),
  navy: new THREE.Color(0x0a1a3f),
  red: new THREE.Color(0xff5470),
  violet: new THREE.Color(0x8b9bff),
  cyan: new THREE.Color(0x3dd9f5),
  aqua: new THREE.Color(0x5eead4),
};
