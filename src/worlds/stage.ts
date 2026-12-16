import * as THREE from 'three';

/**
 * Gemeinsame 3D-Bühne der Story.
 * - Ein Renderer, ein Canvas für alle Kapitel. Beim Kapitelwechsel werden alte und neue Szene in Render-Targets
 *   gezeichnet und per Noise-Dissolve mit leuchtender Scan-Kante überblendet (Kamera der alten Szene fährt hinein,
 *   die neue zoomt heran). Danach werden die GPU-Ressourcen der alten Welt freigegeben.
 * - Eine dauerhafte Partikel-Atmosphäre im Hintergrund wechselt pro Kapitel die Farbe und beschleunigt beim Übergang.
 * - Kamera ohne OrbitControls: optionales horizontales Ziehen, vertikales Wischen scrollt die Seite (touch-action: pan-y).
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
  readonly reducedMotion: boolean;
  /** Paint one frame after a control changes a paused/still world. */
  invalidate(): void;
  orbit: Orbit;
  /** Bereich im Text für optionale Bedienelemente der Welt. */
  ui: HTMLElement;
  /** HTML-Beschriftung an einem 3D-Punkt. */
  label(text: string, pos: THREE.Vector3Like, cls?: string): Label;
  /** Raycast an der letzten Zeigerposition. */
  pick(objects: THREE.Object3D[], recursive?: boolean): THREE.Intersection | null;
  /** Dauer nur, wenn Bewegung erwünscht ist. */
  dur(seconds: number): number;
}

export interface World {
  setStep(i: number): void;
  /** Aktuelle Phase erneut abspielen. */
  replay?(): void;
  update(dt: number, t: number): void;
  tap?(): void;
  hover?(): void;
  dispose?(): void;
}

export type WorldFactory = (ctx: WorldCtx) => World;

export interface Stage {
  /** Zeigt eine neue Welt; mit animated = true als kinoreifer Übergang. */
  show(factory: WorldFactory, o: { accent: string; ui: HTMLElement; animated: boolean }): World;
  setActive(active: boolean): void;
  setPaused(paused: boolean): void;
  requestRender(): void;
  /** Ambiente-Farbe ohne Weltwechsel ändern. */
  setAccent(accent: string): void;
  dispose(): void;
}

const AMBIENT_VS = /* glsl */ `
  uniform float uTime, uWarp, uPixelRatio;
  attribute float aRand;
  varying float vA;
  void main(){
    vec3 p = position;
    // Langsames Driften, beim Übergang Sog nach vorn
    p.z = mod(p.z + uTime * (0.6 + aRand) + uWarp * 60. * (0.5 + aRand), 80.) - 60.;
    p.x += sin(uTime * .2 + aRand * 20.) * .6;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.2 + aRand * 2.6) * (1. + uWarp * 3.) * uPixelRatio * (24. / -mv.z);
    vA = (.25 + aRand * .55) * smoothstep(-60., -40., p.z) * smoothstep(20., 5., p.z);
  }`;
const AMBIENT_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity;
  varying float vA;
  void main(){
    float d = length(gl_PointCoord - .5);
    float m = smoothstep(.5, 0., d);
    gl_FragColor = vec4(uColor, m * m * vA * uOpacity);
  }`;

const DISSOLVE_FS = /* glsl */ `
  uniform sampler2D tA, tB;
  uniform float uP, uTime, uAspect;
  uniform vec3 uAccent;
  varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
    return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
  float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a * n(p); p *= 2.1; a *= .5; } return v; }
  void main(){
    vec2 c = vUv - .5;
    float nz = fbm(vec2(vUv.x * uAspect, vUv.y) * 4. + uTime * .08);
    // Front läuft von rechts (Bühne) nach links, organisch verrauscht
    float sweep = (1. - vUv.x) * .55 + nz * .45 + length(c) * .15;
    float p = uP * 1.35 - .2;
    float band = smoothstep(p - .07, p, sweep) - smoothstep(p, p + .045, sweep);
    float m = 1. - smoothstep(p - .015, p + .015, sweep);
    vec2 uvA = .5 + c * (1. - uP * .16) + vec2(band * .03, 0.);
    vec2 uvB = .5 + c * (1. + (1. - uP) * .22);
    vec4 A = texture2D(tA, uvA);
    vec4 B = texture2D(tB, uvB);
    // A zerfällt in Pixel-Splitter kurz vor der Front
    float shard = step(.55, h(floor(vUv * vec2(uAspect, 1.) * 90.))) * smoothstep(p + .18, p, sweep);
    A *= 1. - shard * .85;
    vec4 col = mix(A, B, m);
    float scan = step(.8, fract(vUv.y * 140.)) * band;
    col.rgb += uAccent * (band * 1.25 + scan * .9);
    col.a = clamp(max(col.a, band * .9), 0., 1.);
    gl_FragColor = col;
    #include <colorspace_fragment>
  }`;

export function createStage(
  canvas: HTMLCanvasElement,
  overlay: HTMLElement,
  opts: { mobile: boolean; reducedMotion: boolean; viewShift: () => number },
): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.mobile, alpha: true, powerPreference: 'high-performance', premultipliedAlpha: true });
  } catch {
    return null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.25 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  let scene = new THREE.Scene();
  let world: World | null = null;
  let ui: HTMLElement = document.createElement('div');
  let labels: Label[] = [];

  // ---------- Ambiente ----------
  const AN = opts.mobile ? 700 : 1600;
  const aPos = new Float32Array(AN * 3);
  const aRand = new Float32Array(AN);
  for (let i = 0; i < AN; i++) {
    aPos[i * 3] = (Math.random() - 0.5) * 70;
    aPos[i * 3 + 1] = (Math.random() - 0.5) * 40;
    aPos[i * 3 + 2] = Math.random() * 80 - 60;
    aRand[i] = Math.random();
  }
  const ambGeo = new THREE.BufferGeometry();
  ambGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  ambGeo.setAttribute('aRand', new THREE.BufferAttribute(aRand, 1));
  const ambMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uWarp: { value: 0 },
      uPixelRatio: { value: dpr },
      uColor: { value: new THREE.Color(0x7cc4ff) },
      uOpacity: { value: 1 },
    },
    vertexShader: AMBIENT_VS,
    fragmentShader: AMBIENT_FS,
  });
  const ambScene = new THREE.Scene();
  const ambPoints = new THREE.Points(ambGeo, ambMat);
  ambPoints.frustumCulled = false;
  ambScene.add(ambPoints);
  const ambCam = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  ambCam.position.set(0, 0, 10);
  const accentTo = new THREE.Color(0x7cc4ff);

  // ---------- Kamera-Orbit ----------
  let paused = false;
  let disposed = false;
  let stillFrame = 0;
  const motionStopped = () => opts.reducedMotion || paused;
  const invalidate = () => {
    if (disposed || running || stillFrame) return;
    stillFrame = requestAnimationFrame(() => { stillFrame = 0; if (!disposed) tick(0); });
  };
  const sph = { theta: 30, phi: 62, radius: 9 };
  const lim = { theta: [-180, 180] as [number, number], phi: [20, 85] as [number, number] };
  const vel = { theta: 0, phi: 0 };
  let idleSpeed = 0;
  let lastInput = -1e9;
  const target = new THREE.Vector3();
  type Snap = typeof sph & { t: THREE.Vector3 };
  type Tween = { from: Snap; to: Snap; time: number; dur: number };
  let tween: Tween | null = null;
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
      if (duration <= 0 || motionStopped()) {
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
      idleSpeed = deg;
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

  // ---------- Zeiger (optional) ----------
  const ndc = new THREE.Vector2(-9, -9);
  const raycaster = new THREE.Raycaster();
  let drag: { id: number; x: number; sx: number; sy: number; t: number; moved: boolean; mouse: boolean; y: number } | null = null;
  let hoverPending = false;
  const setNdc = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const onDown = (e: PointerEvent) => {
    setNdc(e);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, mouse: e.pointerType === 'mouse' };
  };
  const onMove = (e: PointerEvent) => {
    setNdc(e);
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) {
        if (!drag.moved && drag.mouse) canvas.setPointerCapture(e.pointerId);
        drag.moved = true;
      }
      if (drag.moved) {
        vel.theta = -dx * 0.3;
        vel.phi = drag.mouse ? -dy * 0.2 : 0;
        sph.theta += vel.theta;
        sph.phi += vel.phi;
        clampSph();
        tween = null;
        lastInput = performance.now();
        invalidate();
        canvas.classList.add('is-dragging');
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
    } else if (e.pointerType === 'mouse') hoverPending = true;
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const isTap = !drag.moved && performance.now() - drag.t < 450;
    drag = null;
    canvas.classList.remove('is-dragging');
    if (isTap && !trans) {
      setNdc(e);
      world?.tap?.();
      invalidate();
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
  const onKey = (event: KeyboardEvent) => {
    const directions: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    sph.theta += direction[0]; sph.phi += direction[1];
    vel.theta = vel.phi = 0; tween = null; lastInput = performance.now();
    clampSph(); invalidate();
  };
  canvas.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onLeave);

  // ---------- Übergang: Render-Targets + Dissolve ----------
  const rtOpts = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace } as const;
  const rtA = new THREE.WebGLRenderTarget(2, 2, rtOpts);
  const rtB = new THREE.WebGLRenderTarget(2, 2, rtOpts);
  const quadMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      tA: { value: rtA.texture },
      tB: { value: rtB.texture },
      uP: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uAccent: { value: new THREE.Color(0x7cc4ff) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: DISSOLVE_FS,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  interface Old {
    scene: THREE.Scene;
    world: World;
    cam: THREE.PerspectiveCamera;
    camFrom: THREE.Vector3;
    camTo: THREE.Vector3;
    labels: Label[];
  }
  let old: Old | null = null;
  let trans: { t: number; dur: number } | null = null;

  // ---------- Größe ----------
  let running = false;
  let w = 1;
  let h = 1;
  const applyView = (cam: THREE.PerspectiveCamera) => {
    const shift = opts.viewShift();
    if (Math.abs(shift) > 0.001) cam.setViewOffset(w, h, -w * shift, 0, w, h);
    else if (cam.view?.enabled) cam.clearViewOffset();
  };
  const resize = () => {
    const r = canvas.parentElement!.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    rtA.setSize(bw, bh);
    rtB.setSize(bw, bh);
    quadMat.uniforms.uAspect.value = w / h;
    camera.aspect = ambCam.aspect = w / h;
    camera.fov = w < h ? 55 : 40;
    // Volle Bildschirmhöhe: etwas Abstand, damit Szenen nicht anschneiden
    camera.zoom = opts.mobile ? 0.82 : 0.74;
    camera.updateProjectionMatrix();
    applyView(camera);
    ambCam.updateProjectionMatrix();
    if (!running && world) draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);

  // ---------- Beschriftungen ----------
  const v3 = new THREE.Vector3();
  const updateLabels = (list: Label[], cam: THREE.Camera, fade = 1) => {
    for (const l of list) {
      if (!l.visible || fade <= 0.01) {
        l.el.style.opacity = '0';
        continue;
      }
      v3.copy(l.pos).project(cam);
      const behind = v3.z > 1 || v3.z < -1;
      const x = Math.round((v3.x * 0.5 + 0.5) * w);
      const y = Math.round((-v3.y * 0.5 + 0.5) * h);
      const off = behind || x < -40 || x > w + 40 || y < -20 || y > h + 20;
      l.el.style.opacity = off ? '0' : String(fade);
      l.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    }
  };

  const makeCtx = (): WorldCtx => ({
    scene,
    camera,
    renderer,
    dpr,
    mobile: opts.mobile,
    get reducedMotion() { return motionStopped(); },
    invalidate,
    orbit,
    ui,
    label(text, pos, cls = '') {
      const el = document.createElement('span');
      el.className = `stage-label ${cls}`.trim();
      el.textContent = text;
      el.style.opacity = '0';
      overlay.appendChild(el);
      const owner = labels;
      const l: Label = {
        el,
        pos: new THREE.Vector3(pos.x, pos.y, pos.z),
        visible: true,
        remove() {
          el.remove();
          const i = owner.indexOf(l);
          if (i >= 0) owner.splice(i, 1);
        },
      };
      owner.push(l);
      return l;
    },
    pick(objects, recursive = false) {
      if (ndc.x < -2 || trans) return null;
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(objects, recursive)[0] ?? null;
    },
    dur: (s) => (motionStopped() ? 0 : s),
  });

  const disposeScene = (s: THREE.Scene) => {
    s.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
      for (const x of mats) {
        const u = (x as THREE.ShaderMaterial).uniforms;
        if (u) for (const v of Object.values(u)) if ((v.value as THREE.Texture | null)?.isTexture) (v.value as THREE.Texture).dispose();
        (x as THREE.MeshBasicMaterial).map?.dispose();
        x.dispose();
      }
    });
  };
  const finishOld = () => {
    if (!old) return;
    old.world.dispose?.();
    disposeScene(old.scene);
    old.labels.forEach((l) => l.el.remove());
    old = null;
    trans = null;
    overlay.classList.remove('is-transitioning');
  };

  // ---------- Zeichnen ----------
  // Eigene Uhr statt des veralteten THREE.Clock
  let lastT = performance.now();
  const clock = { getDelta: () => { const n = performance.now(); const dt = (n - lastT) / 1000; lastT = n; return dt; } };
  let elapsed = 0;
  let raf = 0;
  let active = false;
  const draw = () => {
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(ambScene, ambCam);
    if (trans && old) {
      const k = Math.min(1, trans.t / trans.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      // Alte Kamera fährt in ihre Szene hinein
      old.cam.position.lerpVectors(old.camFrom, old.camTo, e * 0.55);
      renderer.setRenderTarget(rtA);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(old.scene, old.cam);
      renderer.setRenderTarget(rtB);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      quadMat.uniforms.uP.value = e;
      quadMat.uniforms.uTime.value = elapsed;
      renderer.render(quadScene, quadCam);
      updateLabels(old.labels, old.cam, Math.max(0, 1 - k * 2.5));
      updateLabels(labels, camera, Math.max(0, (k - 0.65) / 0.35));
    } else {
      renderer.render(scene, camera);
      updateLabels(labels, camera);
    }
  };

  const frame = () => {
    // Bis 0,12 s pro Bild: Übergänge bleiben auch bei gedrosselter Bildrate zügig
    tick(Math.min(clock.getDelta(), 0.12));
    if (running) raf = requestAnimationFrame(frame);
  };
  const tick = (dt: number) => {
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
    } else if (!drag && !motionStopped()) {
      vel.theta *= 0.9;
      vel.phi *= 0.9;
      sph.theta += vel.theta * 0.25;
      sph.phi += vel.phi * 0.25;
      if (idleSpeed && performance.now() - lastInput > 4000) sph.theta += idleSpeed * dt;
      if (lim.theta[1] - lim.theta[0] < 360 && idleSpeed && (sph.theta >= lim.theta[1] - 0.5 || sph.theta <= lim.theta[0] + 0.5)) idleSpeed = -idleSpeed;
      if (sph.theta > 180) sph.theta -= 360;
      if (sph.theta < -180) sph.theta += 360;
      clampSph();
    }
    applyCamera();
    // Ambiente: Farbe gleitet zum Kapitelton, Sog beim Übergang
    const motion = motionStopped() ? 0 : 1;
    ambMat.uniforms.uTime.value = elapsed * motion;
    ambMat.uniforms.uColor.value.lerp(accentTo, Math.min(1, dt * 1.5));
    const warpTarget = trans ? Math.sin(Math.min(1, trans.t / trans.dur) * Math.PI) : 0;
    ambMat.uniforms.uWarp.value += (warpTarget * motion - ambMat.uniforms.uWarp.value) * Math.min(1, dt * 4);
    ambCam.position.x = Math.sin(elapsed * 0.05) * 1.5 * motion;
    ambCam.lookAt(0, 0, -20);
    if (hoverPending && !trans) {
      hoverPending = false;
      world?.hover?.();
    }
    world?.update(dt, elapsed);
    if (trans && old) {
      old.world.update(dt, elapsed);
      trans.t += dt;
      if (trans.t >= trans.dur) finishOld();
    }
    draw();
  };
  const sync = () => {
    const should = active && !document.hidden && !motionStopped();
    if (should && !running) {
      running = true;
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
    if (active && !document.hidden && motionStopped()) invalidate();
  };
  document.addEventListener('visibilitychange', sync);
  resize();

  return {
    show(factory, o) {
      accentTo.set(o.accent);
      quadMat.uniforms.uAccent.value.set(o.accent);
      // Laufenden Übergang sofort abschließen (schnelles Scrollen)
      finishOld();
      const animated = o.animated && !motionStopped() && !!world;
      if (world && animated) {
        const cam = camera.clone();
        const camFrom = camera.position.clone();
        const camTo = camera.position.clone().lerp(target, 0.9);
        old = { scene, world, cam, camFrom, camTo, labels };
        overlay.classList.add('is-transitioning');
      } else if (world) {
        world.dispose?.();
        disposeScene(scene);
        labels.forEach((l) => l.el.remove());
      }
      labels = [];
      ui.replaceChildren();
      ui = o.ui;
      scene = new THREE.Scene();
      orbit.limits({ theta: [-180, 180], phi: [20, 85] });
      orbit.idle(0);
      vel.theta = vel.phi = 0;
      tween = null;
      world = factory(makeCtx());
      if (animated) {
        // Neue Szene zoomt aus der Ferne heran – Ziel ist die Kameraposition, die die Welt angefordert hat
        // tween wurde ggf. in factory() über orbit.set gesetzt (TS sieht das nicht)
        const req = tween as Tween | null;
        const to = req ? { ...req.to, t: req.to.t.clone() } : { ...sph, t: target.clone() };
        Object.assign(sph, { theta: to.theta, phi: to.phi, radius: to.radius });
        target.copy(to.t);
        const from = { theta: to.theta + 35, phi: Math.max(lim.phi[0], to.phi - 12), radius: to.radius * 1.9, t: to.t.clone() };
        Object.assign(sph, { theta: from.theta, phi: from.phi, radius: from.radius });
        tween = { from, to, time: 0, dur: 1.6 };
        trans = { t: 0, dur: 1.5 };
      }
      applyCamera();
      world.update(0, elapsed);
      if (!running) draw();
      return world;
    },
    setActive(a) {
      active = a;
      sync();
    },
    setPaused(value) {
      paused = value;
      if (paused) { finishOld(); world?.replay?.(); }
      sync();
      invalidate();
    },
    requestRender: invalidate,
    setAccent(accent) {
      accentTo.set(accent);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(stillFrame);
      active = false;
      sync();
      finishOld();
      world?.dispose?.();
      disposeScene(scene);
      ambGeo.dispose();
      ambMat.dispose();
      quadMat.dispose();
      quad.geometry.dispose();
      rtA.dispose();
      rtB.dispose();
      ro.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
      renderer.dispose();
    },
  };
}

/** Gemeinsamer Shader für leuchtende Punkte. */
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
