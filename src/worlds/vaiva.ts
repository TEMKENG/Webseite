import * as THREE from 'three';
import { gsap } from 'gsap';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import type { WorldFactory, Label } from './stage';
import { COLORS } from './stage';
import { createCar, type CarModel } from '../three/car';
import { SENSOR_CONFIG, formatAngle, isDocumented, isoToThree } from '../data/sensors';
import { D2R, dir, sectorGeometry, footprintGeometry, SECTOR_VS, SECTOR_FS, FOOT_VS, FOOT_FS } from './sensor-geometry';

/**
 * VAIVA: eine durchgehende Szene in vier Phasen.
 * 0 Unfallszenario → 1 Rekonstruktion (Scan zur Punktwolke, Simulationsmodelle) → 2 Ultraschallsensorik → 3 HiL-Testautomatisierung.
 * Alle Szenarien sind illustrativ; Sensorgeometrie schematisch (siehe data/sensors.ts).
 */

const PTS_VS = /* glsl */ `
  uniform float uScan, uPixelRatio, uSize, uTime, uFade;
  attribute vec3 aColor; attribute float aRand;
  varying vec3 vColor; varying float vA;
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.);
    float on = step(wp.x, uScan);
    float band = exp(-abs(wp.x - uScan) * 2.2);
    vColor = mix(aColor, vec3(.9, .97, 1.), band);
    vA = on * (.55 + aRand * .45 + band) * uFade;
    vec4 mv = viewMatrix * wp;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (.6 + aRand * .7 + band * 1.5) * uPixelRatio / -mv.z * on;
  }`;
const PTS_FS = /* glsl */ `
  varying vec3 vColor; varying float vA;
  void main(){
    float d = length(gl_PointCoord - .5);
    float m = smoothstep(.5, .1, d);
    if (m < .01 || vA < .01) discard;
    gl_FragColor = vec4(vColor, m * vA);
  }`;
const SCAN_FS = /* glsl */ `
  uniform float uTime, uOpacity; varying vec2 vUv;
  void main(){
    float core = exp(-abs(vUv.x - .5) * 30.);
    float lines = step(.86, fract(vUv.y * 40. - uTime * 2.)) * .35;
    float a = (core * .9 + (lines + .08) * smoothstep(.5, .0, abs(vUv.x - .5))) * smoothstep(0., .15, vUv.y) * smoothstep(1., .8, vUv.y);
    gl_FragColor = vec4(mix(vec3(.3,.6,1.), vec3(.9,.97,1.), core), a * uOpacity);
  }`;

export const createVaiva: WorldFactory = (ctx) => {
  const { scene, orbit, mobile, dpr, renderer } = ctx;
  orbit.limits({ theta: [-180, 180], phi: [25, 82] });
  orbit.idle(2.2);
  renderer.localClippingEnabled = true;
  const d = ctx.dur;
  const tmp = new THREE.Vector3();

  const root = new THREE.Group(); // gesamte Verkehrsszene (schrumpft in Phase 3 auf den Prüfstand)
  scene.add(root);

  // ---------- Clipping für den Scan ----------
  const clip = new THREE.Plane(new THREE.Vector3(1, 0, 0), 16); // behält x > -16 (alles sichtbar)
  const clipMats: THREE.Material[] = [];
  const clipped = <T extends THREE.Material>(m: T) => {
    m.clippingPlanes = [clip];
    clipMats.push(m);
    return m;
  };

  // ---------- Straße, Gebäude ----------
  const roadMat = clipped(new THREE.MeshBasicMaterial({ color: 0x0b1a3d, transparent: true, opacity: 0.92 }));
  const roads = [new THREE.Mesh(new THREE.PlaneGeometry(36, 6.4), roadMat), new THREE.Mesh(new THREE.PlaneGeometry(6.4, 36), roadMat)];
  roads.forEach((r) => {
    r.rotation.x = -Math.PI / 2;
    root.add(r);
  });
  const lanePts: number[] = [];
  for (let i = -18; i < 18; i += 1.6) {
    if (Math.abs(i) < 3.6) continue;
    lanePts.push(i, 0.01, 0, i + 0.8, 0.01, 0, 0, 0.01, i, 0, 0.01, i + 0.8);
  }
  for (const s of [-3.2, 3.2]) lanePts.push(-18, 0.01, s, -3.2, 0.01, s, 3.2, 0.01, s, 18, 0.01, s, s, 0.01, -18, s, 0.01, -3.2, s, 0.01, 3.2, s, 0.01, 18);
  // Zebrastreifen vor dem Ego-Fahrzeug
  for (let k = -2.6; k <= 2.6; k += 0.65) lanePts.push(k, 0.012, 3.5, k, 0.012, 4.3);
  const laneGeo = new THREE.BufferGeometry();
  laneGeo.setAttribute('position', new THREE.Float32BufferAttribute(lanePts, 3));
  root.add(new THREE.LineSegments(laneGeo, clipped(new THREE.LineBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.55 }))));

  const bFill = clipped(new THREE.MeshBasicMaterial({ color: 0x0e2358, transparent: true, opacity: 0.75, depthWrite: false }));
  const bEdge = clipped(new THREE.LineBasicMaterial({ color: 0x4d85ff, transparent: true, opacity: 0.7 }));
  const buildings: THREE.Mesh[] = [];
  const blocks: [number, number, number, number, number][] = [
    [-9, -9, 7, 4.5, 6],
    [9, -9, 6, 6.5, 7],
    [-9.5, 9.5, 6, 3.2, 6],
    [9.5, 10, 7, 5, 5],
    [-15, -3, 3, 2.4, 2.6],
    [15, 4.5, 3, 3.6, 3],
  ];
  for (const [x, z, w, h, dd] of blocks) {
    const g = new THREE.BoxGeometry(w, h, dd);
    const m = new THREE.Mesh(g, bFill);
    m.position.set(x, h / 2, z);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), bEdge);
    e.position.copy(m.position);
    root.add(m, e);
    buildings.push(m);
  }

  // ---------- Verkehrsteilnehmer ----------
  const ego: CarModel = createCar(dpr);
  ego.group.position.set(1.6, 0, 12);
  root.add(ego.group);
  const other: CarModel = createCar(dpr);
  other.group.rotation.y = -Math.PI / 2; // fährt in +x-Richtung
  other.group.position.set(-14, 0, -1.6);
  root.add(other.group);
  other.group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m && !(m as THREE.ShaderMaterial).isShaderMaterial) clipped(m);
  });
  const person = new THREE.Group();
  const bodyGeo = new THREE.CapsuleGeometry(0.22, 0.95, 4, 10);
  const headGeo = new THREE.SphereGeometry(0.17, 12, 8);
  const pFill = clipped(new THREE.MeshBasicMaterial({ color: 0x3a1430, transparent: true, opacity: 0.8 }));
  const pEdge = clipped(new THREE.LineBasicMaterial({ color: 0xff8fa3 }));
  const body = new THREE.Mesh(bodyGeo, pFill);
  body.position.y = 0.72;
  const head = new THREE.Mesh(headGeo, pFill);
  head.position.y = 1.55;
  const bodyE = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 30), pEdge);
  bodyE.position.copy(body.position);
  const headE = new THREE.LineSegments(new THREE.EdgesGeometry(headGeo, 30), pEdge);
  headE.position.copy(head.position);
  person.add(body, head, bodyE, headE);
  person.position.set(4.6, 0, 3.9);
  root.add(person);

  // Trajektorien und Konfliktpunkt
  const trajMat = clipped(new THREE.LineDashedMaterial({ color: 0xffb4c2, dashSize: 0.35, gapSize: 0.25, transparent: true, opacity: 0 }));
  const traj = new THREE.Group();
  const path = (pts: [number, number, number][]) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(40)), trajMat);
    l.computeLineDistances();
    traj.add(l);
  };
  path([[1.6, 0.05, 14], [1.6, 0.05, 6], [1.6, 0.05, -2], [1.6, 0.05, -14]]);
  path([[-16, 0.05, -1.6], [-6, 0.05, -1.6], [2, 0.05, -1.6], [14, 0.05, -1.6]]);
  path([[5.4, 0.05, 3.9], [3, 0.05, 3.9], [0.5, 0.05, 3.9]]);
  root.add(traj);
  const conflict = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 48), clipped(new THREE.MeshBasicMaterial({ color: 0xff5470, transparent: true, opacity: 0, side: THREE.DoubleSide })));
  conflict.rotation.x = -Math.PI / 2;
  conflict.position.set(1.6, 0.03, -1.6);
  root.add(conflict);

  // Datenanalyse-Panel (illustrativ)
  const chart = new THREE.Group();
  chart.position.set(-8.5, 5.6, -4);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(6, 3.6)), new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.7 }));
  chart.add(frame);
  const barGeo = new THREE.BoxGeometry(0.42, 1, 0.12);
  barGeo.translate(0, 0.5, 0);
  const bars = [0.35, 0.6, 0.9, 0.55, 0.75, 0.4, 0.68, 0.3, 0.5].map((v, i) => {
    const b = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: i === 2 ? 0xff8fa3 : 0x4d85ff, transparent: true, opacity: 0.85 }));
    b.position.set(-2.4 + i * 0.6, -1.5, 0);
    b.userData.v = v;
    b.scale.y = 0.001;
    chart.add(b);
    return b;
  });
  const chartLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 30 }, (_, i) => new THREE.Vector3(-2.7 + i * 0.19, -0.4 + Math.sin(i * 0.5) * 0.35 + i * 0.03, 0.08))),
    new THREE.LineBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.8 }),
  );
  chart.add(chartLine);
  chart.scale.setScalar(0.001);
  root.add(chart);

  // ---------- Punktwolke (aus allen Oberflächen gesampelt) ----------
  root.updateMatrixWorld(true);
  const egoParked = new THREE.Vector3(1.6, 0, 6.2); // Endposition des Ego-Fahrzeugs
  const otherParked = new THREE.Vector3(-3.4, 0, -1.6);
  const personParked = new THREE.Vector3(2.9, 0, 3.9);
  const samplers: { mesh: THREE.Mesh; count: number; color: THREE.Color; at: THREE.Matrix4 }[] = [];
  const total = mobile ? 4200 : 9000;
  const addS = (mesh: THREE.Mesh, share: number, color: THREE.Color, at: THREE.Matrix4) => samplers.push({ mesh, count: Math.round(total * share), color, at });
  const mAt = (p: THREE.Vector3, rotY = 0) => new THREE.Matrix4().makeRotationY(rotY).setPosition(p);
  roads.forEach((r) => addS(r, 0.17, new THREE.Color(0x2f6bff), r.matrixWorld.clone()));
  buildings.forEach((b) => addS(b, 0.07, new THREE.Color(0x8b9bff), b.matrixWorld.clone()));
  const carMeshes = (c: CarModel) => c.group.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh && !(o as THREE.Points).isPoints);
  carMeshes(ego).forEach((m) => addS(m, 0.035, new THREE.Color(0x7cc4ff), mAt(egoParked).multiply(new THREE.Matrix4().compose(m.position, m.quaternion, m.scale))));
  carMeshes(other).forEach((m) => addS(m, 0.035, new THREE.Color(0xc9d4ff), mAt(otherParked, -Math.PI / 2).multiply(new THREE.Matrix4().compose(m.position, m.quaternion, m.scale))));
  [body, head].forEach((m) => addS(m, 0.025, new THREE.Color(0xff8fa3), mAt(personParked).multiply(new THREE.Matrix4().compose(m.position, m.quaternion, m.scale))));
  const pos: number[] = [];
  const colors: number[] = [];
  const rands: number[] = [];
  const p = new THREE.Vector3();
  for (const s of samplers) {
    const sampler = new MeshSurfaceSampler(s.mesh).build();
    for (let i = 0; i < s.count; i++) {
      sampler.sample(p);
      p.applyMatrix4(s.at);
      pos.push(p.x, p.y + 0.02, p.z);
      colors.push(s.color.r, s.color.g, s.color.b);
      rands.push(Math.random());
    }
  }
  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ptsGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  ptsGeo.setAttribute('aRand', new THREE.Float32BufferAttribute(rands, 1));
  const ptsMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScan: { value: -16 }, uPixelRatio: { value: dpr }, uSize: { value: mobile ? 34 : 30 }, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: PTS_VS,
    fragmentShader: PTS_FS,
  });
  const cloud = new THREE.Points(ptsGeo, ptsMat);
  cloud.frustumCulled = false;
  root.add(cloud);

  // Scan-Ebene
  const scanMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: SCAN_FS,
  });
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 10), scanMat);
  scanPlane.rotation.y = Math.PI / 2;
  scanPlane.scale.set(1, 1, 1);
  const scanWall = new THREE.Group();
  scanWall.add(scanPlane);
  scanPlane.position.y = 4;
  const scanStrip = new THREE.Mesh(new THREE.PlaneGeometry(36, 10), scanMat);
  scanStrip.rotation.y = Math.PI / 2;
  scanStrip.scale.set(1, 1, 1);
  scanStrip.position.y = 4;
  scanWall.clear();
  scanWall.add(scanStrip);
  root.add(scanWall);

  // Simulationsmodelle (Bounding-Boxen) und Raster der virtuellen Testumgebung
  const simMat = new THREE.LineDashedMaterial({ color: 0xe6f2ff, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0 });
  const simBox = (size: THREE.Vector3, at: THREE.Vector3, rotY = 0) => {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), simMat);
    e.computeLineDistances();
    e.position.copy(at).setY(size.y / 2);
    e.rotation.y = rotY;
    root.add(e);
    return e;
  };
  simBox(new THREE.Vector3(2.1, 1.6, 4.6), egoParked);
  simBox(new THREE.Vector3(2.1, 1.6, 4.6), otherParked, -Math.PI / 2);
  simBox(new THREE.Vector3(0.7, 1.9, 0.7), personParked);
  const simGrid = new THREE.GridHelper(36, 36, 0x7cc4ff, 0x23408a);
  const simGridMat = simGrid.material as THREE.LineBasicMaterial;
  simGridMat.transparent = true;
  simGridMat.opacity = 0;
  simGrid.position.y = 0.03;
  root.add(simGrid);

  // ---------- Ultraschall-Sensoren am Ego-Fahrzeug ----------
  const sensors = SENSOR_CONFIG.sensors.map((spec) => {
    const schematic = !isDocumented(spec);
    const h = spec.hFovDeg * D2R;
    const v = spec.vFovDeg * D2R;
    const R = spec.rangeM;
    const g = new THREE.Group();
    g.position.set(...isoToThree(spec.pos));
    g.rotation.y = spec.yawDeg * D2R;
    const color = spec.group === 'front' ? COLORS.ice.clone() : COLORS.blue.clone().lerp(COLORS.violet, 0.35);
    const seg = mobile ? { az: 12, el: 4, f: 16 } : { az: 22, el: 7, f: 28 };
    const sector = new THREE.Mesh(
      sectorGeometry(h, v, R, seg.az, seg.el),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: color },
          uSel: { value: 0 },
          uDim: { value: 0 },
          uHatch: { value: schematic ? 1 : 0 },
          uReveal: { value: 0 },
          uTime: { value: 0 },
          uPulse: { value: ctx.reducedMotion ? 0 : 1 },
          uAlpha: { value: 1 },
        },
        vertexShader: SECTOR_VS,
        fragmentShader: SECTOR_FS,
      }),
    );
    const foot = new THREE.Mesh(
      footprintGeometry(h, R, seg.f),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: color }, uSel: { value: 0 }, uDim: { value: 0 }, uReveal: { value: 0 }, uFoot: { value: 1.6 }, uHatch: { value: schematic ? 1 : 0 } },
        vertexShader: FOOT_VS,
        fragmentShader: FOOT_FS,
      }),
    );
    foot.position.y = -spec.pos[2] + 0.015;
    const puck = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0 }));
    g.add(foot, sector, puck);
    ego.group.add(g);
    return { spec, g, sector, foot, puck, h, v, R };
  });
  // Winkelbögen an einem Beispielsensor (vorn innen rechts, Richtung Person)
  const demo = sensors.find((s) => s.spec.id === 'F4') ?? sensors[0];
  const arcMat = new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: 0 });
  const arcPts = (fn: (t: number) => THREE.Vector3) => Array.from({ length: 41 }, (_, i) => fn(i / 40));
  const rA = demo.R * 0.42;
  const hArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts((t) => dir(-demo.h / 2 + demo.h * t, 0, rA))), arcMat);
  const vArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts((t) => dir(0, -demo.v / 2 + demo.v * t, rA * 0.8))), arcMat);
  hArc.computeLineDistances();
  vArc.computeLineDistances();
  const rays = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), dir(-demo.h / 2, 0, demo.R), new THREE.Vector3(), dir(demo.h / 2, 0, demo.R), new THREE.Vector3(), dir(0, demo.v / 2, demo.R), new THREE.Vector3(), dir(0, -demo.v / 2, demo.R)]),
    new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0 }),
  );
  demo.g.add(hArc, vArc, rays);

  // Echos: Linien vom Sensor zu den erfassten Objekten
  const echoMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uTime, uOpacity; varying float vT;
      void main(){ float p = fract(uTime * .9); float a = exp(-abs(vT - p) * 12.) + exp(-abs(vT - (1. - p)) * 12.) * .6;
      gl_FragColor = vec4(1., .75, .82, (a * .9 + .12) * uOpacity); }`,
  });
  const echoGeo = new THREE.BufferGeometry();
  echoGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  echoGeo.setAttribute('aT', new THREE.Float32BufferAttribute([0, 1, 0, 1], 1));
  const echo = new THREE.LineSegments(echoGeo, echoMat);
  echo.frustumCulled = false;
  root.add(echo);

  // ---------- HiL-Prüfstand ----------
  const hil = new THREE.Group();
  hil.position.set(4.2, 0, 0);
  const rackGeo = new THREE.BoxGeometry(1.6, 3.6, 1.1);
  const rack = new THREE.LineSegments(new THREE.EdgesGeometry(rackGeo), new THREE.LineBasicMaterial({ color: 0x7cc4ff }));
  rack.position.y = 1.8;
  const rackFill = new THREE.Mesh(rackGeo, new THREE.MeshBasicMaterial({ color: 0x0a1a3f, transparent: true, opacity: 0.8, depthWrite: false }));
  rackFill.position.copy(rack.position);
  hil.add(rackFill, rack);
  const unitPts: number[] = [];
  for (let u = 0; u < 7; u++) {
    const y = 0.4 + u * 0.46;
    unitPts.push(-0.8, y, 0.56, 0.8, y, 0.56);
  }
  const unitGeo = new THREE.BufferGeometry();
  unitGeo.setAttribute('position', new THREE.Float32BufferAttribute(unitPts, 3));
  hil.add(new THREE.LineSegments(unitGeo, new THREE.LineBasicMaterial({ color: 0x2f6bff })));
  const ledGeo = new THREE.BufferGeometry();
  const ledPos: number[] = [];
  for (let u = 0; u < 7; u++) for (let k = 0; k < 4; k++) ledPos.push(-0.55 + k * 0.16, 0.62 + u * 0.46, 0.57);
  ledGeo.setAttribute('position', new THREE.Float32BufferAttribute(ledPos, 3));
  const ledMat = new THREE.PointsMaterial({ color: 0x5eead4, size: 0.09, transparent: true, opacity: 0.9 });
  hil.add(new THREE.Points(ledGeo, ledMat));
  // Testmatrix: 10 × 6 Testfälle, die nacheinander automatisiert ablaufen (Darstellung illustrativ)
  const TC = 60;
  const tcGeo = new THREE.BoxGeometry(0.16, 0.16, 0.05);
  const tcs = new THREE.InstancedMesh(tcGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 }), TC);
  const m4 = new THREE.Matrix4();
  const tcCol = new THREE.Color();
  for (let i = 0; i < TC; i++) {
    m4.makeTranslation(-2.6 + (i % 10) * 0.22, 3.2 - Math.floor(i / 10) * 0.22, 0.9);
    tcs.setMatrixAt(i, m4);
    tcs.setColorAt(i, tcCol.set(0x1d2f5f));
  }
  hil.add(tcs);
  const tcProgress = { k: 0 };
  const AUTO = 55; // Anteil > 90 %, Darstellung illustrativ
  const applyTc = () => {
    const done = Math.floor(tcProgress.k * TC);
    for (let i = 0; i < TC; i++) {
      const isAuto = i < AUTO;
      tcs.setColorAt(i, tcCol.set(i < done ? (isAuto ? 0x5eead4 : 0x8b9bff) : 0x1d2f5f));
    }
    if (tcs.instanceColor) tcs.instanceColor.needsUpdate = true;
  };
  hil.scale.setScalar(0.001);
  scene.add(hil);
  // Kabel vom Rack zur Miniatur-Szene
  const cableMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uTime, uOpacity; varying float vT;
      void main(){ float a = .15 + exp(-abs(fract(vT * 3. - uTime * .8) - .5) * 14.) * .85; gl_FragColor = vec4(.37,.92,.83, a * uOpacity); }`,
  });
  const cablePos: number[] = [];
  const cableT: number[] = [];
  for (let c = 0; c < 4; c++) {
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(3.4, 0.6 + c * 0.7, 0.3),
      new THREE.Vector3(2.2, 0.1, 0.8 - c * 0.3),
      new THREE.Vector3(0.2, 0.1, 0.6 - c * 0.3),
      new THREE.Vector3(-1.2, 0.9, 0.2 - c * 0.2),
    );
    const pts = curve.getPoints(30);
    for (let i = 0; i < pts.length - 1; i++) {
      cablePos.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
      cableT.push(i / 30, (i + 1) / 30);
    }
  }
  const cableGeo = new THREE.BufferGeometry();
  cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePos, 3));
  cableGeo.setAttribute('aT', new THREE.Float32BufferAttribute(cableT, 1));
  const cables = new THREE.LineSegments(cableGeo, cableMat);
  scene.add(cables);

  // ---------- Beschriftungen ----------
  const L = (text: string, at: THREE.Vector3Like, cls = '') => {
    const l = ctx.label(text, at, cls);
    l.visible = false;
    return l;
  };
  const lb = {
    ego: L('Ego-Fahrzeug', { x: 1.6, y: 2.2, z: 6.2 }),
    other: L('Querverkehr', { x: -3.4, y: 2.2, z: -1.6 }),
    person: L('Person', { x: 2.9, y: 2.3, z: 3.9 }),
    conflict: L('Konfliktpunkt', { x: 1.6, y: 0.4, z: -1.6 }, 'stage-label--warn'),
    chart: L('Datenanalyse · Visualisierung (illustrativ)', { x: -8.5, y: 7.8, z: -4 }),
    scan: L('Rekonstruktion · Punktwolke', { x: 0, y: 8.6, z: 0 }, 'stage-label--big'),
    vtd: L('VTD · Szenario', { x: -3.4, y: 2.6, z: -1.6 }, 'stage-label--tech'),
    fep: L('FEP · Simulationsframework', { x: 6, y: 0.5, z: 6 }, 'stage-label--tech'),
    model: L('Sensormodell', { x: 1.6, y: 2.4, z: 6.2 }, 'stage-label--tech'),
    ah: L(formatAngle(demo.spec, 'h'), { x: 0, y: 0, z: 0 }, 'stage-label--angle'),
    av: L(formatAngle(demo.spec, 'v'), { x: 0, y: 0, z: 0 }, 'stage-label--angle'),
    detP: L('Person erfasst', { x: 2.9, y: 2.9, z: 3.9 }, 'stage-label--warn'),
    detO: L('Objekt erfasst', { x: -3.4, y: 2.2, z: -1.6 }, 'stage-label--warn'),
    schem: L('Sensorgeometrie schematisch', { x: 1.6, y: 0.05, z: 10.4 }, 'stage-label--note'),
    hil: L('HiL-Prüfstand', { x: 4.2, y: 4.2, z: 0 }, 'stage-label--big'),
    auto: L('über 90 % der HiL-Tests automatisiert', { x: 1.7, y: 3.95, z: 0.9 }, 'stage-label--accent'),
    tcNote: L('Testmatrix illustrativ', { x: 1.7, y: 1.75, z: 0.9 }, 'stage-label--note'),
    cpp: L('C/C++', { x: 3.4, y: 2.9, z: 1.2 }, 'stage-label--tech'),
    json: L('JSON', { x: 5.2, y: 2.3, z: 1.2 }, 'stage-label--tech'),
    py: L('Python', { x: 5, y: 1.2, z: 1.2 }, 'stage-label--tech'),
  };
  const show = (ids: (keyof typeof lb)[]) => {
    for (const [k, l] of Object.entries(lb)) l.visible = ids.includes(k as keyof typeof lb);
  };
  const placeAngleLabels = () => {
    demo.g.updateWorldMatrix(true, false);
    lb.ah.pos.copy(demo.g.localToWorld(dir(demo.h / 2 - 0.12, 0, rA + 0.3)));
    lb.av.pos.copy(demo.g.localToWorld(dir(0, demo.v / 2 + 0.25, rA * 0.8 + 0.35)));
    const a = demo.g.localToWorld(new THREE.Vector3());
    const ep = echoGeo.getAttribute('position') as THREE.BufferAttribute;
    const pp = tmp.copy(personParked).setY(1);
    ep.setXYZ(0, a.x, a.y, a.z).setXYZ(1, pp.x, pp.y, pp.z);
    const left = sensors.find((s) => s.spec.id === 'F1') ?? sensors[0];
    const b = left.g.localToWorld(new THREE.Vector3());
    ep.setXYZ(2, b.x, b.y, b.z).setXYZ(3, otherParked.x + 1.4, 0.7, otherParked.z + 0.9);
    ep.needsUpdate = true;
  };

  // ---------- Phasen ----------
  let step = -1;
  let tl: gsap.core.Timeline | null = null;
  const st = { scan: -16, solid: 1, chart: 0, traj: 0, sensors: 0, arcs: 0, echo: 0, sim: 0, grid: 0, hil: 0 };
  const apply = () => {
    clip.constant = -st.scan; // behält x > scan
    ptsMat.uniforms.uScan.value = st.scan;
    scanMat.uniforms.uOpacity.value = st.scan > -15.5 && st.scan < 15.5 ? 1 : 0;
    scanWall.position.x = st.scan;
    chart.scale.setScalar(Math.max(0.001, st.chart));
    bars.forEach((b) => (b.scale.y = Math.max(0.001, b.userData.v * 2.6 * st.chart)));
    trajMat.opacity = st.traj * 0.9;
    (conflict.material as THREE.MeshBasicMaterial).opacity = st.traj;
    sensors.forEach((s) => {
      s.sector.material.uniforms.uReveal.value = st.sensors;
      s.foot.material.uniforms.uReveal.value = st.sensors;
      (s.puck.material as THREE.MeshBasicMaterial).opacity = Math.min(1, st.sensors * 2);
      s.sector.material.uniforms.uAlpha.value = s === demo ? 1.25 : 0.8;
    });
    arcMat.opacity = st.arcs;
    (rays.material as THREE.LineBasicMaterial).opacity = st.arcs * 0.6;
    echoMat.uniforms.uOpacity.value = st.echo;
    simMat.opacity = st.sim * 0.85;
    simGridMat.opacity = st.grid * 0.45;
    // Phase 3: Szene schrumpft auf den Prüfstand
    const k = st.hil;
    root.scale.setScalar(THREE.MathUtils.lerp(1, 0.085, k));
    root.position.set(THREE.MathUtils.lerp(0, -1.5, k), THREE.MathUtils.lerp(0, 0.9, k), 0);
    hil.scale.setScalar(Math.max(0.001, k));
    cableMat.uniforms.uOpacity.value = Math.max(0, (k - 0.5) * 2);
    ptsMat.uniforms.uFade.value = 1 - k * 0.3;
  };
  const setEgo = (z: number) => ego.group.position.set(1.6, 0, z);
  const setOther = (x: number) => other.group.position.set(x, 0, -1.6);
  const setPerson = (x: number) => person.position.set(x, 0, 3.9);

  const VIEWS: [number, number, number, [number, number, number]][] = [
    [38, 54, mobile ? 30 : 26, [-1, 1.2, 1.5]],
    [-38, 50, mobile ? 31 : 25, [0, 0.5, 0]],
    [28, 48, mobile ? 13 : 10.5, [1.2, 0.6, 3.6]],
    [10, 66, mobile ? 12 : 10, [3.2, 1.4, 0.3]],
  ];
  const go = (s: number) => {
    tl?.kill();
    step = s;
    const v = VIEWS[s];
    orbit.set({ theta: v[0], phi: v[1], radius: v[2], target: { x: v[3][0], y: v[3][1], z: v[3][2] } }, 1.6);
    tl = gsap.timeline({ onUpdate: apply });
    // Grundzustand für Phase s (rückwärts wie vorwärts stimmig)
    Object.assign(st, { scan: s >= 2 ? 16 : -16, chart: 0, traj: 0, sensors: s >= 3 ? 1 : 0, arcs: 0, echo: 0, sim: s >= 2 ? 0.4 : 0, grid: s >= 2 ? 0.4 : 0, hil: 0 });
    setEgo(s === 0 ? 15 : egoParked.z);
    setOther(s === 0 ? -16 : otherParked.x);
    setPerson(s === 0 ? 6.5 : personParked.x);
    if (s === 0) {
      tl.to({ z: 15 }, { z: egoParked.z, duration: d(3.2), ease: 'power2.out', onUpdate() { setEgo((this.targets()[0] as { z: number }).z); } }, 0);
      tl.to({ x: -16 }, { x: otherParked.x, duration: d(3.4), ease: 'power2.out', onUpdate() { setOther((this.targets()[0] as { x: number }).x); } }, d(0.3));
      tl.to({ x: 6.5 }, { x: personParked.x, duration: d(3), ease: 'none', onUpdate() { setPerson((this.targets()[0] as { x: number }).x); } }, d(0.5));
      tl.to(st, { traj: 1, duration: d(1.2) }, d(1.6));
      tl.to(st, { chart: 1, duration: d(1.4), ease: 'back.out(1.4)' }, d(2.2));
      show(['ego', 'other', 'person', 'conflict', 'chart']);
    } else if (s === 1) {
      st.traj = 0.5;
      tl.to(st, { traj: 0, duration: d(0.6) }, 0);
      tl.to(st, { scan: 16, duration: d(3.6), ease: 'power1.inOut' }, d(0.4));
      tl.to(st, { grid: 1, duration: d(1.2) }, d(2.6));
      tl.to(st, { sim: 1, duration: d(1.2) }, d(3.2));
      show(['scan', 'vtd', 'fep']);
      tl.call(() => show(['scan', 'vtd', 'fep', 'model']), [], d(3.4));
    } else if (s === 2) {
      tl.to(st, { sensors: 1, duration: d(1.6), ease: 'power3.out' }, d(0.5));
      tl.to(st, { arcs: 1, duration: d(0.8) }, d(1.6));
      tl.to(st, { echo: 1, duration: d(0.8) }, d(2.2));
      show(['ah', 'av', 'schem']);
      tl.call(() => show(['ah', 'av', 'schem', 'detP', 'detO']), [], d(2.4));
    } else {
      st.arcs = 0;
      tcProgress.k = 0;
      applyTc();
      tl.to(st, { hil: 1, duration: d(2.2), ease: 'power3.inOut' }, 0);
      tl.to(tcProgress, { k: 1, duration: d(3.4), ease: 'none', onUpdate: applyTc }, d(1.8));
      show(['hil', 'cpp', 'json', 'py']);
      tl.call(() => show(['hil', 'cpp', 'json', 'py', 'auto', 'tcNote']), [], d(2.2));
    }
    apply();
    placeAngleLabels();
    if (ctx.reducedMotion) {
      tl.progress(1);
      apply();
    }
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
      ptsMat.uniforms.uTime.value = t;
      scanMat.uniforms.uTime.value = t;
      echoMat.uniforms.uTime.value = t;
      cableMat.uniforms.uTime.value = t;
      sensors.forEach((s, i) => (s.sector.material.uniforms.uTime.value = t + i * 0.13));
      ego.glowMat.uniforms.uTime.value = t;
      other.glowMat.uniforms.uTime.value = t;
      ledMat.opacity = 0.6 + Math.sin(t * 6) * 0.3;
      if (step === 0) (conflict.material as THREE.MeshBasicMaterial).opacity = st.traj * (0.55 + Math.sin(t * 5) * 0.45);
      if (step === 2 || step === 3) placeAngleLabels();
    },
    dispose() {
      tl?.kill();
      renderer.localClippingEnabled = false;
      clipMats.forEach((m) => (m.clippingPlanes = null));
      ego.dispose();
      other.dispose();
    },
  };
};
