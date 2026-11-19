import * as THREE from 'three';
import { gsap } from 'gsap';
import type { WorldFactory, Label } from './stage';
import { glowPointsMaterial } from './stage';

/**
 * ML-Lebenszyklus als geschlossener Kreislauf mit vier Stationen.
 * Datenpartikel fließen entlang der Bahn; ein Klick auf eine Station fokussiert sie.
 * Die Belege je Station stehen im Panel (meta.ts), hier nur kurze Hinweise.
 */

interface Station {
  name: string;
  hint: string;
  t: number;
  pos: THREE.Vector3;
  obj: THREE.Object3D;
  proxy: THREE.Mesh;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  label: Label;
  hintLabel: Label;
  spin: THREE.Vector3;
}

export const createLifecycle: WorldFactory = (ctx) => {
  const { scene, orbit, mobile, dpr } = ctx;
  orbit.limits({ theta: [-180, 180], phi: [20, 80] });
  orbit.idle(4);
  const AQUA = 0x5eead4;

  // ---------- Bahn ----------
  const anchors = [0, 1, 2, 3].map((k) => {
    const a = (k / 4) * Math.PI * 2 - Math.PI / 2;
    return new THREE.Vector3(Math.cos(a) * 4.4, Math.sin(k * 1.7) * 0.5, Math.sin(a) * 3.1);
  });
  const ctrl: THREE.Vector3[] = [];
  anchors.forEach((p, k) => {
    ctrl.push(p);
    const q = anchors[(k + 1) % 4];
    const mid = p.clone().lerp(q, 0.5).multiplyScalar(1.22);
    mid.y += 0.6 * (k % 2 ? -1 : 1);
    ctrl.push(mid);
  });
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const SAMPLES = 400;
  const spaced = curve.getSpacedPoints(SAMPLES);
  const track = new THREE.Line(new THREE.BufferGeometry().setFromPoints(spaced), new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.35 }));
  scene.add(track);
  // Zweite, versetzte Bahn für Tiefe
  const track2 = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(spaced.map((p) => p.clone().multiplyScalar(1.06).setY(p.y - 0.12))),
    new THREE.LineDashedMaterial({ color: 0x2f6bff, dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.5 }),
  );
  track2.computeLineDistances();
  scene.add(track2);

  const tAt = (p: THREE.Vector3) => {
    let best = 0;
    let bd = Infinity;
    spaced.forEach((s, i) => {
      const d = s.distanceToSquared(p);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best / SAMPLES;
  };

  // Boden
  const grid = new THREE.PolarGridHelper(7, 16, 6, 64, 0x1d6b66, 0x123a4a);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.35;
  grid.position.y = -1.4;
  scene.add(grid);

  // ---------- Stationen ----------
  const edgeMat = new THREE.LineBasicMaterial({ color: AQUA });
  const names: [string, string, THREE.BufferGeometry][] = [
    ['Development', 'Daten · Labeling', new THREE.IcosahedronGeometry(0.62, 0)],
    ['Training', 'Netze trainieren', new THREE.TorusGeometry(0.5, 0.17, 8, 20)],
    ['Evaluation', 'Architekturen bewerten', new THREE.BoxGeometry(0.9, 0.9, 0.9)],
    ['Deployment', 'Pruning · Quantisierung', new THREE.OctahedronGeometry(0.66, 0)],
  ];
  const stations: Station[] = names.map(([name, hint, geo], k) => {
    const pos = anchors[k].clone().setY(anchors[k].y + 0.75);
    const obj = new THREE.Group();
    obj.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    obj.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0a2a3f, transparent: true, opacity: 0.6, depthWrite: false })));
    obj.position.copy(pos);
    scene.add(obj);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.82, 48), new THREE.MeshBasicMaterial({ color: AQUA, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(anchors[k]).setY(anchors[k].y - 0.02);
    scene.add(ring);
    const pillar = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(pos.x, -1.4, pos.z), new THREE.Vector3(pos.x, pos.y - 0.7, pos.z)]),
      new THREE.LineDashedMaterial({ color: AQUA, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.5 }),
    );
    pillar.computeLineDistances();
    scene.add(pillar);
    const proxy = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    proxy.position.copy(pos);
    scene.add(proxy);
    const label = ctx.label(`${k + 1} · ${name}`, { x: pos.x, y: pos.y + 1.05, z: pos.z }, 'stage-label--big');
    const hintLabel = ctx.label(hint, { x: pos.x, y: pos.y - 1.1, z: pos.z }, '');
    return { name, hint, t: tAt(anchors[k]), pos, obj, proxy, ring, label, hintLabel, spin: new THREE.Vector3(0.3 + k * 0.1, 0.5, 0.2) };
  });
  const feedback = ctx.label('Erkenntnisse aus dem Einsatz → zurück in die Entwicklung', { x: 0, y: 1.6, z: -4.2 }, 'stage-label--note');
  const principle = ctx.label('Prinzipdarstellung', { x: 0, y: -1.3, z: 0 }, 'stage-label--note');

  // Station-Details: kleine Animationen je Phase
  // Development: farbige Datenpunkte, die sich sortieren
  const DEV_N = mobile ? 60 : 120;
  const devPos = new Float32Array(DEV_N * 3);
  const devTarget = new Float32Array(DEV_N * 3);
  const devStart = new Float32Array(DEV_N * 3);
  const devCol = new Float32Array(DEV_N * 3);
  const devSize = new Float32Array(DEV_N);
  const palette = [new THREE.Color(0x5eead4), new THREE.Color(0x7cc4ff), new THREE.Color(0x8b9bff)];
  let seed = 11;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < DEV_N; i++) {
    const c = i % 3;
    const p = stations[0].pos;
    devStart.set([p.x + (rnd() - 0.5) * 2.2, p.y + (rnd() - 0.5) * 1.6, p.z + (rnd() - 0.5) * 2.2], i * 3);
    const a = (c / 3) * Math.PI * 2;
    devTarget.set([p.x + Math.cos(a) * 1.05 + (rnd() - 0.5) * 0.25, p.y - 0.2 + (rnd() - 0.5) * 0.25, p.z + Math.sin(a) * 1.05 + (rnd() - 0.5) * 0.25], i * 3);
    palette[c].toArray(devCol, i * 3);
    devSize[i] = 0.8 + rnd() * 0.6;
  }
  devPos.set(devStart);
  const devGeo = new THREE.BufferGeometry();
  devGeo.setAttribute('position', new THREE.BufferAttribute(devPos, 3));
  devGeo.setAttribute('color', new THREE.BufferAttribute(devCol, 3));
  devGeo.setAttribute('aSize', new THREE.BufferAttribute(devSize, 1));
  const devPts = new THREE.Points(devGeo, glowPointsMaterial(dpr, 70));
  scene.add(devPts);
  const sortK = { k: 0 };
  const applySort = () => {
    for (let i = 0; i < DEV_N * 3; i++) devPos[i] = devStart[i] + (devTarget[i] - devStart[i]) * sortK.k;
    devGeo.attributes.position.needsUpdate = true;
  };

  // Evaluation: Scan-Ebene durch den Würfel
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ color: AQUA, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  scanPlane.rotation.x = -Math.PI / 2;
  scene.add(scanPlane);

  // ---------- Partikelstrom entlang der Bahn ----------
  const PN = mobile ? 260 : 600;
  const pPos = new Float32Array(PN * 3);
  const pCol = new Float32Array(PN * 3);
  const pSize = new Float32Array(PN);
  const pT = new Float32Array(PN);
  const pOff = new Float32Array(PN * 2);
  for (let i = 0; i < PN; i++) {
    pT[i] = rnd();
    pOff[i * 2] = (rnd() - 0.5) * 0.35;
    pOff[i * 2 + 1] = (rnd() - 0.5) * 0.35;
    new THREE.Color(0x5eead4).lerp(new THREE.Color(0x7cc4ff), rnd()).toArray(pCol, i * 3);
    pSize[i] = 0.5 + rnd() * 0.8;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  const pMat = glowPointsMaterial(dpr, 60);
  const flow = new THREE.Points(pGeo, pMat);
  flow.frustumCulled = false;
  scene.add(flow);

  // ---------- Zustand ----------
  let focus = -1;
  let step = -1;
  const sample = (t: number, out: THREE.Vector3) => {
    const f = (((t % 1) + 1) % 1) * SAMPLES;
    const i = Math.floor(f);
    return out.copy(spaced[i]).lerp(spaced[(i + 1) % (SAMPLES + 1)] ?? spaced[0], f - i);
  };
  const tmp = new THREE.Vector3();

  const go = (s: number) => {
    step = s;
    focus = s - 1;
    const d = ctx.dur;
    if (focus < 0) {
      orbit.set({ theta: 20, phi: 52, radius: mobile ? 15 : 12.5, target: { x: 0, y: 0, z: 0 } }, 1.4);
    } else {
      const st = stations[focus];
      const ang = Math.atan2(st.pos.x, st.pos.z) * (180 / Math.PI);
      orbit.set({ theta: ang + 18, phi: 62, radius: mobile ? 8 : 6.2, target: { x: st.pos.x * 0.85, y: st.pos.y - 0.2, z: st.pos.z * 0.85 } }, 1.4);
    }
    stations.forEach((st, k) => {
      const on = k === focus;
      gsap.to(st.ring.material, { opacity: on ? 1 : focus < 0 ? 0.5 : 0.18, duration: d(0.5) });
      gsap.to(st.obj.scale, { x: on ? 1.25 : 1, y: on ? 1.25 : 1, z: on ? 1.25 : 1, duration: d(0.7), ease: 'back.out(1.6)' });
      st.hintLabel.visible = on || focus < 0;
      st.label.el.classList.toggle('stage-label--accent', on);
    });
    feedback.visible = focus < 0 || focus === 3;
    principle.visible = focus < 0;
    gsap.killTweensOf(sortK);
    if (focus === 0) {
      sortK.k = 0;
      applySort();
      gsap.to(sortK, { k: 1, duration: d(2.2), ease: 'power2.inOut', delay: d(0.6), onUpdate: applySort });
    } else {
      sortK.k = focus > 0 ? 1 : 0;
      applySort();
    }
  };
  go(0);

  let setStepUi: ((i: number) => void) | undefined;

  return {
    setStep(i) {
      if (i !== step) go(i);
    },
    bindStepUi(fn) {
      setStepUi = fn;
    },
    update(dt, t) {
      const motion = ctx.reducedMotion ? 0 : 1;
      // Partikel: langsamer in der Nähe der fokussierten Station
      for (let i = 0; i < PN; i++) {
        let speed = 0.035;
        if (focus >= 0) {
          const dd = Math.abs(((pT[i] - stations[focus].t + 1.5) % 1) - 0.5);
          speed *= 0.25 + Math.min(1, dd * 6) * 0.75;
        }
        pT[i] = (pT[i] + speed * dt * motion) % 1;
        sample(pT[i], tmp);
        pPos[i * 3] = tmp.x + pOff[i * 2];
        pPos[i * 3 + 1] = tmp.y + pOff[i * 2 + 1] * 0.6;
        pPos[i * 3 + 2] = tmp.z + pOff[i * 2 + 1];
      }
      pGeo.attributes.position.needsUpdate = true;
      stations.forEach((st, k) => {
        const f = k === focus ? 2.4 : 1;
        st.obj.rotation.x += st.spin.x * dt * f * motion;
        st.obj.rotation.y += st.spin.y * dt * f * motion;
      });
      // Evaluation-Scan
      const ev = stations[2].pos;
      scanPlane.position.set(ev.x, ev.y + Math.sin(t * 2) * 0.45 * motion, ev.z);
      scanPlane.visible = focus === 2 || focus < 0;
      // Deployment: Oktaeder pulsiert (kompakter werdend)
      const dep = stations[3].obj;
      if (focus === 3) dep.scale.setScalar(1.25 * (0.82 + 0.12 * Math.sin(t * 3) * motion));
    },
    tap() {
      const hit = ctx.pick(stations.map((s) => s.proxy));
      if (!hit) return;
      const k = stations.findIndex((s) => s.proxy === hit.object);
      const next = focus === k ? 0 : k + 1;
      go(next);
      setStepUi?.(next);
    },
    hover() {
      ctx.renderer.domElement.style.cursor = ctx.pick(stations.map((s) => s.proxy)) ? 'pointer' : '';
    },
    dispose() {
      gsap.killTweensOf(sortK);
      stations.forEach((s) => gsap.killTweensOf([s.ring.material, s.obj.scale]));
      ctx.renderer.domElement.style.cursor = '';
    },
  };
};
