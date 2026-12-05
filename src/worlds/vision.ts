import * as THREE from 'three';
import { gsap } from 'gsap';
import type { WorldFactory, Label } from './stage';

/**
 * Computer Vision: Bild → Merkmale → Schichten → Klassifikation → Evaluation → Deployment.
 * Bild und Werte sind illustrativ. Die Merkmalskarten werden aber tatsächlich aus dem Bild berechnet
 * (Sobel, Laplace, Glättung, Max-Pooling), damit der Ablauf technisch stimmig ist.
 */

// Deterministischer Zufall, damit das Bauteil bei jedem Besuch gleich aussieht
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Prozedural erzeugter Flansch mit sechs Bohrungen und einem Kratzer. Werte 0..1. */
function flange(n: number): Float32Array {
  const img = new Float32Array(n * n);
  const r = rng(35);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      const v = (j + 0.5) / n - 0.5;
      const d = Math.hypot(u, v);
      let g = 0.12;
      if (d < 0.46) g = 0.55;
      if (d < 0.4) g = 0.78;
      if (d < 0.17) g = 0.2;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        if (Math.hypot(u - 0.29 * Math.cos(a), v - 0.29 * Math.sin(a)) < 0.045) g = 0.15;
      }
      // Kratzer: schmale Linie über dem Ring
      const dist = Math.abs(0.55 * u - v + 0.12) / Math.hypot(0.55, 1);
      if (dist < 0.012 + 0.6 / n && u > -0.05 && u < 0.36 && d > 0.17) g = 0.32;
      img[j * n + i] = Math.min(1, Math.max(0, g + (r() - 0.5) * 0.08));
    }
  return img;
}

function convolve(img: Float32Array, n: number, k: number[]): Float32Array {
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let y = -1; y <= 1; y++)
        for (let x = -1; x <= 1; x++) {
          const ii = Math.min(n - 1, Math.max(0, i + x));
          const jj = Math.min(n - 1, Math.max(0, j + y));
          s += img[jj * n + ii] * k[(y + 1) * 3 + (x + 1)];
        }
      out[j * n + i] = s;
    }
  return out;
}
const normalize = (a: Float32Array) => {
  let mx = 1e-6;
  for (const v of a) mx = Math.max(mx, Math.abs(v));
  return a.map((v) => Math.abs(v) / mx);
};
function maxPool(a: Float32Array, n: number, f: number): Float32Array {
  const m = n / f;
  const out = new Float32Array(m * m);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < m; i++) {
      let mx = 0;
      for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) mx = Math.max(mx, a[(j * f + y) * n + i * f + x]);
      out[j * m + i] = mx;
    }
  return out;
}

const SOBEL_X = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
const SOBEL_Y = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
const LAPLACE = [0, 1, 0, 1, -4, 1, 0, 1, 0];
const BLUR = [1, 2, 1, 2, 4, 2, 1, 2, 1].map((v) => v / 16);

const MAP_VS = /* glsl */ `
  uniform float uPixelRatio, uSize, uReveal, uQuant, uPrune;
  attribute float aVal; attribute float aIdx;
  varying float vVal; varying float vOn;
  void main(){
    float v = mix(aVal, floor(aVal * 4. + .5) / 4., uQuant);
    vVal = v;
    vOn = step(aIdx, uReveal);
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (.35 + v * .9) * uPixelRatio / -mv.z * vOn;
  }`;
const MAP_FS = /* glsl */ `
  uniform vec3 uA, uB; uniform float uOpacity;
  varying float vVal; varying float vOn;
  void main(){
    if (vOn < .5) discard;
    vec2 c = gl_PointCoord - .5;
    float d = max(abs(c.x), abs(c.y));
    float m = smoothstep(.5, .32, d);
    gl_FragColor = vec4(mix(uA, uB, vVal), m * (.25 + vVal * .75) * uOpacity);
  }`;
const LINE_VS = /* glsl */ `
  attribute float aEnd; attribute float aRank;
  varying float vEnd; varying float vRank;
  void main(){ vEnd = aEnd; vRank = aRank; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_FS = /* glsl */ `
  uniform float uTime, uOpacity, uPrune, uFlow; uniform vec3 uColor;
  varying float vEnd; varying float vRank;
  void main(){
    float keep = smoothstep(uPrune - .05, uPrune + .05, vRank);
    float p = fract(uTime * .7 + vRank * 3.);
    float pulse = exp(-abs(vEnd - p) * 14.) * uFlow;
    float a = (.08 + vRank * .14 + pulse * .7) * keep * uOpacity;
    gl_FragColor = vec4(mix(uColor, vec3(1.), pulse * .6), a);
  }`;

export const createVision: WorldFactory = (ctx) => {
  const { scene, orbit, mobile, dpr } = ctx;
  orbit.limits({ theta: [-150, -10], phi: [35, 95] });
  orbit.idle(3);
  const VIOLET = new THREE.Color(0x8b9bff);
  const NAVY = new THREE.Color(0x13306f);
  const ICE = new THREE.Color(0xd8e8ff);

  // ---------- Daten ----------
  const N = mobile ? 24 : 32;
  const img = flange(N);
  const gy = convolve(img, N, SOBEL_Y);
  const l1 = normalize(convolve(img, N, SOBEL_X).map((v, i) => Math.hypot(v, gy[i])));
  const M1 = 16;
  const map1 = maxPool(l1, N, N / M1);
  const filters = [SOBEL_X, SOBEL_Y, LAPLACE, BLUR].map((k) => maxPool(normalize(convolve(img, N, k)), N, N / 8));
  const l3 = Array.from({ length: 8 }, (_, f) => {
    const a = filters[f % 4];
    const b = filters[(f + 1) % 4];
    return normalize(maxPool(a.map((v, i) => v * 0.6 + b[i] * 0.4 * (f > 3 ? -1 : 1)), 8, 2));
  });

  // ---------- Eingangsbild als 3D-Pixelraster ----------
  const S = 3.6;
  const cell = S / N;
  const X0 = -6;
  const box = new THREE.BoxGeometry(1, cell * 0.88, cell * 0.88);
  box.translate(0.5, 0, 0);
  const pixMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  const pixels = new THREE.InstancedMesh(box, pixMat, N * N);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const pixelPos = (i: number, j: number) => new THREE.Vector3(X0, (N / 2 - j - 0.5) * cell, (i - N / 2 + 0.5) * cell);
  const heights = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      heights[k] = 0.04 + img[k] * 0.45;
      const p = pixelPos(i, j);
      m4.makeScale(0.001, 1, 1).setPosition(p.x - heights[k], p.y, p.z);
      pixels.setMatrixAt(k, m4);
      pixels.setColorAt(k, col.copy(NAVY).lerp(ICE, img[k]));
    }
  scene.add(pixels);
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.02, S + 0.15, S + 0.15)),
    new THREE.LineBasicMaterial({ color: 0x8b9bff, transparent: true, opacity: 0.6 }),
  );
  frame.position.set(X0 + 0.02, 0, 0);
  scene.add(frame);
  const grow = { h: 0 };
  const applyHeights = () => {
    for (let k = 0; k < N * N; k++) {
      const i = k % N;
      const j = Math.floor(k / N);
      const p = pixelPos(i, j);
      const h = Math.max(0.001, heights[k] * grow.h);
      m4.makeScale(h, 1, 1).setPosition(p.x - h, p.y, p.z);
      pixels.setMatrixAt(k, m4);
    }
    pixels.instanceMatrix.needsUpdate = true;
  };

  // ---------- Merkmalskarten ----------
  const mapMat = (size: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: dpr },
        uSize: { value: size },
        uReveal: { value: -1 },
        uQuant: { value: 0 },
        uPrune: { value: 0 },
        uOpacity: { value: 1 },
        uA: { value: new THREE.Color(0x1d3fbf) },
        uB: { value: new THREE.Color(0xc9d4ff) },
      },
      vertexShader: MAP_VS,
      fragmentShader: MAP_FS,
    });
  const slab = (vals: Float32Array, m: number, x: number, size: number, cz = 0, cy = 0, scale = S) => {
    const pos: number[] = [];
    const val: number[] = [];
    const idx: number[] = [];
    const c = scale / m;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        pos.push(x, cy + (m / 2 - j - 0.5) * c, cz + (i - m / 2 + 0.5) * c);
        val.push(vals[j * m + i]);
        idx.push(j * m + i);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aVal', new THREE.Float32BufferAttribute(val, 1));
    g.setAttribute('aIdx', new THREE.Float32BufferAttribute(idx, 1));
    const p = new THREE.Points(g, mapMat(size));
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(scale + 0.1, scale + 0.1).rotateY(Math.PI / 2)),
      new THREE.LineBasicMaterial({ color: 0x8b9bff, transparent: true, opacity: 0 }),
    );
    outline.position.set(x, cy, cz);
    scene.add(p, outline);
    return { points: p, outline };
  };
  const L1 = slab(map1, M1, -3.4, mobile ? 70 : 90);
  const L2 = filters.map((f, k) => slab(f, 8, -1.2 + k * 0.32, mobile ? 90 : 110, (k - 1.5) * 0.25, (k - 1.5) * -0.12, 2.4));
  const L3 = l3.map((f, k) => slab(f, 4, 0.7 + k * 0.22, mobile ? 110 : 130, (k - 3.5) * 0.12, (k - 3.5) * -0.06, 1.5));
  const mapLayers = [L1, ...L2, ...L3];

  // Kernel, der über das Bild wandert
  const kernel = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, cell * 3, cell * 3)),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  );
  kernel.visible = false;
  scene.add(kernel);
  const kernelRay = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xc9d4ff, transparent: true, opacity: 0.7 }));
  kernelRay.visible = false;
  scene.add(kernelRay);

  // ---------- Dichte Schicht, Ausgabe ----------
  const r = rng(7);
  const NODES = 24;
  const nodePos = Array.from({ length: NODES }, (_, i) => new THREE.Vector3(3, (NODES / 2 - i - 0.5) * 0.14, Math.sin(i * 1.7) * 0.25));
  const nodeGeo = new THREE.BufferGeometry().setFromPoints(nodePos);
  nodeGeo.setAttribute('aVal', new THREE.Float32BufferAttribute(nodePos.map(() => 0.35 + r() * 0.65), 1));
  nodeGeo.setAttribute('aIdx', new THREE.Float32BufferAttribute(nodePos.map((_, i) => i), 1));
  const nodes = new THREE.Points(nodeGeo, mapMat(mobile ? 150 : 180));
  scene.add(nodes);
  const CLASSES = ['i. O.', 'Kratzer', 'Delle', 'Riss'];
  const PROBS = [0.12, 0.71, 0.1, 0.07]; // Beispielwerte, illustrativ
  const outPos = CLASSES.map((_, i) => new THREE.Vector3(4.9, (1.5 - i) * 0.55, 0));
  const lines: number[] = [];
  const ends: number[] = [];
  const ranks: number[] = [];
  const l3pts = L3.flatMap((s) => {
    const a = s.points.geometry.getAttribute('position');
    return Array.from({ length: a.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(a, i));
  });
  for (const n of nodePos)
    for (let k = 0; k < (mobile ? 3 : 5); k++) {
      const a = l3pts[Math.floor(r() * l3pts.length)];
      lines.push(a.x, a.y, a.z, n.x, n.y, n.z);
      ends.push(0, 1);
      const rk = r();
      ranks.push(rk, rk);
    }
  for (const n of nodePos)
    for (const o of outPos) {
      lines.push(n.x, n.y, n.z, o.x - 0.3, o.y, o.z);
      ends.push(0, 1);
      const rk = r();
      ranks.push(rk, rk);
    }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  lineGeo.setAttribute('aEnd', new THREE.Float32BufferAttribute(ends, 1));
  lineGeo.setAttribute('aRank', new THREE.Float32BufferAttribute(ranks, 1));
  const lineMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPrune: { value: 0 }, uFlow: { value: 0 }, uColor: { value: VIOLET } },
    vertexShader: LINE_VS,
    fragmentShader: LINE_FS,
  });
  scene.add(new THREE.LineSegments(lineGeo, lineMat));

  const barGeo = new THREE.BoxGeometry(1, 0.3, 0.3);
  barGeo.translate(0.5, 0, 0);
  const bars = outPos.map((p, i) => {
    const m = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: i === 1 ? 0xc9d4ff : 0x5b6bd6, transparent: true, opacity: 0.9 }));
    m.position.copy(p).setX(p.x - 0.25);
    m.scale.x = 0.001;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 0.3, 0.3).translate(1.1, 0, 0)), new THREE.LineBasicMaterial({ color: 0x8b9bff, transparent: true, opacity: 0.35 }));
    e.position.copy(m.position);
    scene.add(m, e);
    return m;
  });
  const fmt = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const barLabels: Label[] = outPos.map((p, i) => ctx.label(`${CLASSES[i]} · ${fmt.format(PROBS[i])}`, { x: p.x + 2.4, y: p.y, z: p.z + 0.3 }, i === 1 ? 'stage-label--accent' : ''));
  const exampleLabel = ctx.label('Beispielwerte · illustrativ', { x: 5.9, y: 1.45, z: 0 }, 'stage-label--note');

  // ---------- Konfusionsmatrix (illustrativ) ----------
  const CM = [
    [0.9, 0.05, 0.03, 0.02],
    [0.06, 0.84, 0.04, 0.06],
    [0.05, 0.06, 0.85, 0.04],
    [0.03, 0.08, 0.03, 0.86],
  ];
  const cmGeo = new THREE.BoxGeometry(0.42, 1, 0.42);
  cmGeo.translate(0, 0.5, 0);
  const cm = new THREE.InstancedMesh(cmGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.88 }), 16);
  const CMX = 8.2;
  const CMY = -2.2;
  const cmH = { k: 0 };
  const applyCm = () => {
    for (let a = 0; a < 4; a++)
      for (let b = 0; b < 4; b++) {
        const v = CM[a][b];
        const h = Math.max(0.001, v * 2.4 * cmH.k);
        m4.makeScale(1, h, 1).setPosition(CMX + (b - 1.5) * 0.5, CMY, (a - 1.5) * 0.5);
        cm.setMatrixAt(a * 4 + b, m4);
        cm.setColorAt(a * 4 + b, col.copy(a === b ? new THREE.Color(0xc9d4ff) : new THREE.Color(0x3d4fb8)).multiplyScalar(0.5 + v * 0.6));
      }
    cm.instanceMatrix.needsUpdate = true;
    if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
  };
  applyCm();
  scene.add(cm);
  const cmGrid = new THREE.GridHelper(2.2, 4, 0x8b9bff, 0x3d4fb8);
  cmGrid.position.set(CMX, CMY, 0);
  scene.add(cmGrid);
  const cmLabels = [
    ctx.label('Vorhersage →', { x: CMX, y: CMY, z: 1.45 }, ''),
    ctx.label('↓ Wahrheit', { x: CMX - 1.5, y: CMY, z: 0 }, ''),
    ctx.label('Konfusionsmatrix · illustrativ', { x: CMX, y: CMY + 2.7, z: 0 }, 'stage-label--note'),
  ];

  // ---------- Deployment: Modellblock, Chip ----------
  const modelBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(5.6, 4.4, 2.2)),
    new THREE.LineDashedMaterial({ color: 0x8b9bff, dashSize: 0.15, gapSize: 0.1, transparent: true, opacity: 0 }),
  );
  modelBox.computeLineDistances();
  modelBox.position.set(1.4, 0, 0);
  scene.add(modelBox);
  const chip = new THREE.Group();
  const chipBody = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.4, 0.25, 1.4)), new THREE.LineBasicMaterial({ color: 0xc9d4ff }));
  const pins: number[] = [];
  for (let i = 0; i < 6; i++) {
    const t = -0.55 + i * 0.22;
    pins.push(t, 0, 0.7, t, 0, 0.95, t, 0, -0.7, t, 0, -0.95, 0.7, 0, t, 0.95, 0, t, -0.7, 0, t, -0.95, 0, t);
  }
  const pinGeo = new THREE.BufferGeometry();
  pinGeo.setAttribute('position', new THREE.Float32BufferAttribute(pins, 3));
  chip.add(chipBody, new THREE.LineSegments(pinGeo, new THREE.LineBasicMaterial({ color: 0x8b9bff })));
  chip.position.set(1.4, -2.6, 0);
  chip.scale.setScalar(0.001);
  scene.add(chip);
  const deployLabels = [
    ctx.label('Pruning: schwache Verbindungen entfernen', { x: 1.4, y: 2.5, z: 0 }, ''),
    ctx.label('Gleitkomma → weniger Bit (Konzept)', { x: 1.4, y: -3.2, z: 0 }, 'stage-label--accent'),
  ];

  const stepLabels = [
    ctx.label('Input · 32 × 32 Pixel'.replace('32 × 32', `${N} × ${N}`), { x: X0, y: S / 2 + 0.35, z: 0 }, 'stage-label--big'),
    ctx.label('Sobel-Kanten · berechnet', { x: -3.4, y: S / 2 + 0.35, z: 0 }, ''),
    ctx.label('Conv + Pooling', { x: -0.7, y: 1.75, z: 0 }, ''),
    ctx.label('Dense', { x: 3, y: 2.05, z: 0 }, ''),
  ];
  const pixelLabel = ctx.label('', { x: 0, y: 0, z: 0 }, 'stage-label--accent');
  pixelLabel.visible = false;

  // ---------- Schritte ----------
  const all = () => [grow, cmH, kernel.position, chip.scale, ...mapLayers.flatMap((l) => [l.points.material.uniforms.uReveal, l.points.material.uniforms.uOpacity, l.points.material.uniforms.uQuant, l.outline.material]), lineMat.uniforms.uOpacity, lineMat.uniforms.uPrune, lineMat.uniforms.uFlow, nodes.material.uniforms.uReveal, nodes.material.uniforms.uQuant, modelBox.material, ...bars.map((b) => b.scale)];
  let tl: gsap.core.Timeline | null = null;
  const views: [number, number, number, [number, number, number]][] = [
    [-58, 74, mobile ? 8.5 : 7, [-6, 0, 0]],
    [-62, 70, mobile ? 9.5 : 8.2, [-4.7, 0, 0]],
    [-48, 68, mobile ? 13 : 11, [-1.4, 0, 0]],
    [-40, 72, mobile ? 10 : 8.5, [3.8, 0, 0]],
    [-35, 52, mobile ? 9 : 7.5, [CMX, CMY + 0.8, 0]],
    [-52, 66, mobile ? 14 : 12, [1.6, -0.4, 0]],
  ];
  let step = -1;
  const setVisibleLabels = (s: number) => {
    const pipeline = s <= 3 || s === 5;
    stepLabels[0].visible = s <= 2;
    stepLabels[1].visible = s >= 1 && pipeline;
    stepLabels[2].visible = s >= 2 && pipeline;
    stepLabels[3].visible = s === 3;
    barLabels.forEach((l) => (l.visible = s === 3));
    exampleLabel.visible = s === 3;
    cmLabels.forEach((l) => (l.visible = s === 4));
    deployLabels.forEach((l) => (l.visible = s === 5));
    pixelLabel.visible = pixelLabel.visible && s <= 1;
  };

  const go = (s: number) => {
    tl?.kill();
    gsap.killTweensOf(all());
    step = s;
    const d = ctx.dur;
    const v = views[s];
    orbit.set({ theta: v[0], phi: v[1], radius: v[2], target: { x: v[3][0], y: v[3][1], z: v[3][2] } }, 1.4);
    setVisibleLabels(s);
    tl = gsap.timeline();
    // Zustand bis zum vorherigen Schritt sofort herstellen (idempotent)
    grow.h = 1;
    if (s === 0) {
      grow.h = 0;
      tl.to(grow, { h: 1, duration: d(1.6), ease: 'power3.out', onUpdate: applyHeights }, 0);
    }
    applyHeights();
    const l1u = L1.points.material.uniforms;
    l1u.uReveal.value = s >= 2 ? M1 * M1 : -1;
    L1.outline.material.opacity = s >= 1 ? 0.5 : 0;
    kernel.visible = kernelRay.visible = s === 1;
    if (s === 1) {
      const scan = { k: 0 };
      tl.to(scan, {
        k: M1 * M1,
        duration: d(4.5),
        ease: 'none',
        onUpdate: () => {
          l1u.uReveal.value = Math.floor(scan.k);
          const idx = Math.min(M1 * M1 - 1, Math.floor(scan.k));
          const i = idx % M1;
          const j = Math.floor(idx / M1);
          const f = N / M1;
          const p = pixelPos(i * f + f / 2 - 0.5, j * f + f / 2 - 0.5);
          kernel.position.set(X0 + 0.05, p.y, p.z);
          const c = S / M1;
          const target = new THREE.Vector3(-3.4, (M1 / 2 - j - 0.5) * c, (i - M1 / 2 + 0.5) * c);
          (kernelRay.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, kernel.position.x + 0.3, p.y, p.z).setXYZ(1, target.x, target.y, target.z).needsUpdate = true;
        },
        onComplete: () => {
          kernel.visible = kernelRay.visible = false;
        },
      });
    }
    // Schichten 2 und 3
    [...L2, ...L3].forEach((l, k) => {
      const u = l.points.material.uniforms;
      const on = s >= 2;
      u.uQuant.value = s === 5 ? 1 : 0;
      if (s === 2) {
        u.uReveal.value = -1;
        tl!.to(u.uReveal, { value: 99, duration: d(0.9), ease: 'none' }, d(0.3 + k * 0.12));
        tl!.to(l.outline.material, { opacity: 0.35, duration: d(0.4) }, d(0.3 + k * 0.12));
      } else {
        u.uReveal.value = on ? 99 : -1;
        l.outline.material.opacity = on ? 0.35 : 0;
      }
    });
    l1u.uQuant.value = s === 5 ? 1 : 0;
    // Dichte Schicht und Ausgabe
    const nu = nodes.material.uniforms;
    nu.uQuant.value = s === 5 ? 1 : 0;
    if (s === 3) {
      nu.uReveal.value = -1;
      lineMat.uniforms.uOpacity.value = 0;
      bars.forEach((b) => (b.scale.x = 0.001));
      tl.to(nu.uReveal, { value: NODES, duration: d(0.8), ease: 'none' }, d(0.4));
      tl.to(lineMat.uniforms.uOpacity, { value: 1, duration: d(1) }, d(0.4));
      bars.forEach((b, i) => tl!.to(b.scale, { x: Math.max(0.001, PROBS[i] * 2.2), duration: d(1.2), ease: 'expo.out' }, d(1.1 + i * 0.1)));
    } else {
      nu.uReveal.value = s >= 3 ? NODES : -1;
      lineMat.uniforms.uOpacity.value = s >= 3 ? 1 : 0;
      bars.forEach((b, i) => (b.scale.x = s >= 3 ? Math.max(0.001, PROBS[i] * 2.2) : 0.001));
    }
    lineMat.uniforms.uFlow.value = ctx.reducedMotion ? 0 : s >= 3 ? 1 : 0;
    // Evaluation
    if (s === 4) {
      cmH.k = 0;
      tl.to(cmH, { k: 1, duration: d(1.6), ease: 'power3.out', onUpdate: applyCm }, d(0.6));
    } else {
      cmH.k = s >= 4 ? 1 : 0;
    }
    applyCm();
    cm.visible = cmGrid.visible = s >= 4;
    // Deployment
    if (s === 5) {
      lineMat.uniforms.uPrune.value = 0;
      modelBox.material.opacity = 0;
      chip.scale.setScalar(0.001);
      tl.to(modelBox.material, { opacity: 0.8, duration: d(0.6) }, d(0.3));
      tl.to(lineMat.uniforms.uPrune, { value: 0.55, duration: d(2), ease: 'power2.inOut' }, d(0.8));
      tl.to(chip.scale, { x: 1, y: 1, z: 1, duration: d(1), ease: 'back.out(1.6)' }, d(2.4));
    } else {
      lineMat.uniforms.uPrune.value = 0;
      modelBox.material.opacity = 0;
      chip.scale.setScalar(0.001);
    }
    if (ctx.reducedMotion) tl.progress(1);
  };

  go(0);

  return {
    setStep(i) {
      if (i !== step) go(i);
    },
    replay() {
      if (step >= 0) go(step);
    },
    update(_dt, t) {
      lineMat.uniforms.uTime.value = t;
    },
    tap() {
      const hit = ctx.pick([pixels]);
      if (hit?.instanceId == null) {
        pixelLabel.visible = false;
        return;
      }
      const k = hit.instanceId;
      const i = k % N;
      const j = Math.floor(k / N);
      const p = pixelPos(i, j);
      pixelLabel.pos.set(p.x - heights[k] - 0.2, p.y + 0.15, p.z);
      pixelLabel.el.textContent = `Pixel ${i},${j} · Grauwert ${fmt.format(img[k])}`;
      pixelLabel.visible = true;
      pixels.setColorAt(k, col.set(0xffffff));
      if (pixels.instanceColor) pixels.instanceColor.needsUpdate = true;
    },
    hover() {
      const hit = ctx.pick([pixels]);
      ctx.renderer.domElement.style.cursor = hit ? 'pointer' : '';
    },
    dispose() {
      tl?.kill();
      gsap.killTweensOf(all());
      ctx.renderer.domElement.style.cursor = '';
    },
  };
};
