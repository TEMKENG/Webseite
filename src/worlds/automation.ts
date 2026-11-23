import * as THREE from 'three';
import { gsap } from 'gsap';
import type { WorldFactory } from './stage';
import { glowPointsMaterial } from './stage';

/**
 * Kameni Immo (Nebenberuf): Viele Kanäle → Workflows (n8n/Make/Zite) → Webseite und CRM-Portal.
 * Darstellung illustrativ; die eingesetzten Werkzeuge sind belegt (lebenslauf.yml).
 */

export const createAutomation: WorldFactory = (ctx) => {
  const { scene, orbit, mobile, dpr } = ctx;
  orbit.limits({ theta: [-70, 70], phi: [35, 88] });
  orbit.idle(2);
  const d = ctx.dur;
  const CYAN = 0x3dd9f5;

  const edgeMat = (color = CYAN, opacity = 1) => new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x072a3a, transparent: true, opacity: 0.7, depthWrite: false });
  const node = (geo: THREE.BufferGeometry, at: THREE.Vector3, color = CYAN) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, fillMat), new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edgeMat(color)));
    g.position.copy(at);
    scene.add(g);
    return g;
  };

  // ---------- Quellen (links) ----------
  const SRC = [new THREE.Vector3(-7, 2.4, 0), new THREE.Vector3(-7.4, 0, 0.6), new THREE.Vector3(-7, -2.4, 0)];
  const phone = node(new THREE.TorusGeometry(0.55, 0.16, 10, 28), SRC[0]);
  const form = node(new THREE.BoxGeometry(0.9, 1.2, 0.1), SRC[1]);
  const table = node(new THREE.BoxGeometry(1.2, 0.8, 0.3), SRC[2]);
  [phone, form, table].forEach((n, i) => (n.userData.spin = 0.4 + i * 0.15));

  // ---------- Workflow-Knoten (Mitte) ----------
  const HUB = { n8n: new THREE.Vector3(-1.6, 1.4, 0), make: new THREE.Vector3(-1.2, -1.6, 0.4), zite: new THREE.Vector3(1.8, 0, -0.2) };
  const n8n = node(new THREE.OctahedronGeometry(0.62, 0), HUB.n8n);
  const make = node(new THREE.IcosahedronGeometry(0.58, 0), HUB.make);
  const zite = node(new THREE.DodecahedronGeometry(0.6, 0), HUB.zite);
  // Docker-Container um n8n
  const docker = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.9, 1.7, 1.5)), new THREE.LineDashedMaterial({ color: 0x2f6bff, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0 }));
  docker.computeLineDistances();
  docker.position.copy(HUB.n8n);
  scene.add(docker);
  const hubs = [n8n, make, zite];
  hubs.forEach((h) => h.scale.setScalar(0.001));

  // ---------- Ergebnisse (rechts): Webseite und CRM-Portal ----------
  const panel = (w: number, h: number, at: THREE.Vector3, rows: number) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x05202e, transparent: true, opacity: 0.85, depthWrite: false })));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), edgeMat(0x9ef0ff)));
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.22), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.5 }));
    bar.position.set(0, h / 2 - 0.11, 0.01);
    g.add(bar);
    const blocks: THREE.Mesh[] = [];
    for (let r = 0; r < rows; r++) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w * (0.55 + ((r * 37) % 40) / 100), 0.16), new THREE.MeshBasicMaterial({ color: r % 3 === 0 ? 0x9ef0ff : 0x1f6f9a, transparent: true, opacity: 0.9 }));
      b.position.set(-w * 0.05, h / 2 - 0.55 - r * 0.32, 0.01);
      b.scale.x = 0.001;
      g.add(b);
      blocks.push(b);
    }
    g.position.copy(at);
    g.rotation.y = -0.35;
    scene.add(g);
    g.userData.blocks = blocks;
    return g;
  };
  const web = panel(3.2, 2.2, new THREE.Vector3(6.2, 1.5, -0.4), 4);
  const crm = panel(3.2, 2.2, new THREE.Vector3(6.8, -1.4, 0.6), 4);
  [web, crm].forEach((pnl) => pnl.scale.setScalar(0.001));
  const aiSpark = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 40 }, () => new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4))),
    new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.09, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  aiSpark.position.set(4.2, 3.2, 0.4);
  scene.add(aiSpark);

  // ---------- Kanten (Bezier) ----------
  const curve = (a: THREE.Vector3, b: THREE.Vector3) => {
    const m1 = a.clone().lerp(b, 0.35).add(new THREE.Vector3(0, 0, 0.8));
    const m2 = a.clone().lerp(b, 0.65).add(new THREE.Vector3(0, 0, -0.8));
    return new THREE.CubicBezierCurve3(a, m1, m2, b);
  };
  const routes = [
    [SRC[0], HUB.make, HUB.zite, web.position],
    [SRC[1], HUB.n8n, HUB.zite, crm.position],
    [SRC[2], HUB.n8n, HUB.zite, web.position],
    [SRC[1], HUB.make, HUB.zite, crm.position],
  ].map((pts) => {
    const segs = pts.slice(0, -1).map((a, i) => curve(a, pts[i + 1]));
    const path = new THREE.CurvePath<THREE.Vector3>();
    segs.forEach((c) => path.add(c));
    return path;
  });
  const edgeGeo = new THREE.BufferGeometry().setFromPoints(
    routes.flatMap((r) => {
      const pts = r.getSpacedPoints(80);
      return pts.slice(0, -1).flatMap((pt, i) => [pt, pts[i + 1]]);
    }),
  );
  const edgeLines = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(edgeLines);
  const samples = routes.map((r) => r.getSpacedPoints(200));

  // ---------- Datenpakete ----------
  const PN = mobile ? 160 : 340;
  const pPos = new Float32Array(PN * 3);
  const pCol = new Float32Array(PN * 3);
  const pSize = new Float32Array(PN);
  const pT = new Float32Array(PN);
  const pRoute = new Uint8Array(PN);
  const pChaos = new Float32Array(PN * 3);
  const palette = [new THREE.Color(0x3dd9f5), new THREE.Color(0x9ef0ff), new THREE.Color(0x7cc4ff), new THREE.Color(0xffe9a8)];
  for (let i = 0; i < PN; i++) {
    pT[i] = Math.random();
    pRoute[i] = i % routes.length;
    pChaos.set([(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4], i * 3);
    palette[i % 4].toArray(pCol, i * 3);
    pSize[i] = 0.6 + Math.random() * 0.9;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  const pMat = glowPointsMaterial(dpr, 70);
  const packets = new THREE.Points(pGeo, pMat);
  packets.frustumCulled = false;
  scene.add(packets);

  // ---------- Beschriftungen ----------
  const L = (t: string, at: THREE.Vector3Like, c = '') => {
    const l = ctx.label(t, at, c);
    l.visible = false;
    return l;
  };
  const lb = {
    phone: L('Telefonanlage · Sipgate', { x: SRC[0].x, y: SRC[0].y + 0.95, z: 0 }, 'stage-label--tech'),
    form: L('Formulare · Fillout', { x: SRC[1].x, y: SRC[1].y + 0.95, z: 0.6 }, 'stage-label--tech'),
    table: L('Daten · Airtable', { x: SRC[2].x, y: SRC[2].y + 0.85, z: 0 }, 'stage-label--tech'),
    n8n: L('n8n', { x: HUB.n8n.x, y: HUB.n8n.y + 1.15, z: 0 }, 'stage-label--tech'),
    docker: L('Docker', { x: HUB.n8n.x + 1.05, y: HUB.n8n.y - 0.95, z: 0 }, 'stage-label--note'),
    make: L('Make', { x: HUB.make.x, y: HUB.make.y - 1, z: 0.4 }, 'stage-label--tech'),
    zite: L('Zite', { x: HUB.zite.x, y: HUB.zite.y + 0.95, z: 0 }, 'stage-label--tech'),
    clickup: L('ClickUp', { x: 0.2, y: -3, z: 0 }, 'stage-label--tech'),
    web: L('Webseite für Partner', { x: 6.2, y: 2.9, z: -0.4 }, 'stage-label--big'),
    crm: L('CRM-Portal', { x: 6.8, y: -2.8, z: 0.6 }, 'stage-label--big'),
    ai: L('mit KI-Unterstützung · Claude · Codex', { x: 4.2, y: 4.3, z: 0.4 }, 'stage-label--accent'),
    chaos: L('Viele Kanäle', { x: -3, y: 3.6, z: 0 }, 'stage-label--big'),
  };
  const showL = (ids: (keyof typeof lb)[]) => Object.entries(lb).forEach(([k, l]) => (l.visible = ids.includes(k as keyof typeof lb)));

  // ---------- Phasen ----------
  let step = -1;
  let tl: gsap.core.Timeline | null = null;
  const st = { order: 0, hubs: 0, edges: 0, docker: 0, out: 0, rows: 0, ai: 0 };
  const apply = () => {
    hubs.forEach((h) => h.scale.setScalar(Math.max(0.001, st.hubs)));
    (edgeLines.material as THREE.LineBasicMaterial).opacity = st.edges * 0.28;
    (docker.material as THREE.LineDashedMaterial).opacity = st.docker * 0.9;
    [web, crm].forEach((pnl) => {
      pnl.scale.setScalar(Math.max(0.001, st.out));
      (pnl.userData.blocks as THREE.Mesh[]).forEach((b, i) => (b.scale.x = Math.max(0.001, THREE.MathUtils.clamp(st.rows * 4 - i, 0, 1))));
    });
    (aiSpark.material as THREE.PointsMaterial).opacity = st.ai;
  };
  const VIEWS: [number, number, number, [number, number, number]][] = [
    [-24, 72, mobile ? 17 : 14, [-6, 0, 0]],
    [8, 70, mobile ? 20 : 17, [-2.2, 0, 0]],
    [26, 74, mobile ? 19 : 16, [4.4, 0.4, 0]],
  ];
  const go = (s: number) => {
    tl?.kill();
    step = s;
    const v = VIEWS[s];
    orbit.set({ theta: v[0], phi: v[1], radius: v[2], target: { x: v[3][0], y: v[3][1], z: v[3][2] } }, 1.5);
    tl = gsap.timeline({ onUpdate: apply });
    Object.assign(st, { order: s >= 1 ? 1 : 0, hubs: s >= 1 ? 1 : 0, edges: s >= 1 ? 1 : 0, docker: s >= 1 ? 1 : 0, out: s >= 2 ? 1 : 0, rows: s >= 2 ? 1 : 0, ai: 0 });
    if (s === 0) {
      showL(['phone', 'form', 'table', 'chaos']);
    } else if (s === 1) {
      Object.assign(st, { order: 0, hubs: 0, edges: 0, docker: 0 });
      tl.to(st, { hubs: 1, duration: d(1), ease: 'back.out(1.7)' }, d(0.2));
      tl.to(st, { edges: 1, duration: d(1.2) }, d(0.8));
      tl.to(st, { order: 1, duration: d(1.6), ease: 'power2.inOut' }, d(1));
      tl.to(st, { docker: 1, duration: d(0.6) }, d(1.6));
      showL(['phone', 'form', 'table', 'n8n', 'docker', 'make', 'zite', 'clickup']);
    } else {
      Object.assign(st, { out: 0, rows: 0 });
      tl.to(st, { ai: 1, duration: d(0.6) }, d(0.2));
      tl.to(st, { out: 1, duration: d(1.1), ease: 'back.out(1.5)' }, d(0.5));
      tl.to(st, { rows: 1, duration: d(2), ease: 'none' }, d(1.4));
      tl.to(st, { ai: 0.35, duration: d(1) }, d(3));
      showL(['n8n', 'zite', 'web', 'crm', 'ai']);
    }
    apply();
    if (ctx.reducedMotion) {
      tl.progress(1);
      apply();
    }
  };
  go(0);

  const tmp = new THREE.Vector3();
  return {
    setStep(i) {
      if (i !== step) go(i);
    },
    replay() {
      if (step >= 0) go(step);
    },
    update(dt, t) {
      const motion = ctx.reducedMotion ? 0 : 1;
      [phone, form, table].forEach((n) => (n.rotation.y += (n.userData.spin as number) * dt * motion));
      hubs.forEach((h, i) => (h.rotation.y += (0.5 + i * 0.2) * dt * motion));
      aiSpark.rotation.y += dt * 0.8 * motion;
      // Pakete: chaotisch (Phase 0) bis geordnet entlang der Workflows
      const ord = st.order;
      for (let i = 0; i < PN; i++) {
        pT[i] = (pT[i] + dt * (0.06 + (i % 7) * 0.006) * motion) % 1;
        const sp = samples[pRoute[i]];
        const limit = step >= 2 ? 1 : step === 1 ? 0.72 : 0.3;
        const f = pT[i] * limit * (sp.length - 1);
        const k = Math.floor(f);
        tmp.copy(sp[k]).lerp(sp[Math.min(sp.length - 1, k + 1)], f - k);
        const cx = pChaos[i * 3] * Math.sin(t * 0.6 + i) * 0.5;
        const cy = pChaos[i * 3 + 1] * Math.cos(t * 0.5 + i * 1.3) * 0.5;
        const cz = pChaos[i * 3 + 2] * 0.5;
        const chaos = (1 - ord) * Math.min(1, pT[i] * 3);
        pPos[i * 3] = tmp.x + cx * chaos * 0.6;
        pPos[i * 3 + 1] = tmp.y + cy * chaos;
        pPos[i * 3 + 2] = tmp.z + cz * chaos;
      }
      pGeo.attributes.position.needsUpdate = true;
      void t;
    },
    dispose() {
      tl?.kill();
    },
  };
};
