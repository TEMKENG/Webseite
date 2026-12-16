import * as THREE from 'three';
import { gsap } from 'gsap';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import type { WorldFactory } from './stage';

/**
 * e:fs TechHub: LiDAR-Punktwolke → Data-Labeling-Pipeline → Segmentierung mit Deep Learning → Stadtmodell (FME).
 * Szene prozedural und illustrativ; die Tätigkeiten sind belegt (lebenslauf.yml).
 */

const CLASS_COLORS = [0x2f6bff, 0x8b9bff, 0x5eead4, 0xffb4c2, 0xf5d76e].map((c) => new THREE.Color(c));
const CLASS_NAMES = ['Boden', 'Gebäude', 'Vegetation', 'Fahrzeug', 'Mast'];

const VS = /* glsl */ `
  uniform float uRange, uLabelX, uLift, uModel, uPixelRatio, uSize, uTime;
  uniform vec3 uClass[5];
  attribute vec3 aNet; attribute float aClass; attribute float aRand; attribute float aDist;
  varying vec3 vColor; varying float vA;
  void main(){
    float t = clamp(uLift * 1.7 - aRand * .7, 0., 1.);
    float up = sin(t * 3.14159);
    vec3 p = mix(position, aNet, up);
    p.y += sin(uTime * 2. + aRand * 30.) * .03 * up;
    float shown = step(aDist, uRange);
    float edge = exp(-abs(aDist - uRange) * 1.5) * step(uRange, 60.);
    vec3 raw = vec3(.62, .72, .9) * (.55 + aRand * .45);
    int ci = int(aClass + .5);
    vec3 cls = uClass[ci];
    float labeled = step(position.x, uLabelX);
    vColor = mix(raw, cls, labeled);
    vColor = mix(vColor, vec3(.95), edge * .6);
    float isBuilding = 1. - step(.5, abs(aClass - 1.));
    float keep = mix(1., .18 + isBuilding * .25, uModel);
    vA = shown * (.55 + aRand * .45 + edge) * keep;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (.6 + aRand * .6 + edge) * uPixelRatio / -mv.z * shown;
  }`;
const FS = /* glsl */ `
  varying vec3 vColor; varying float vA;
  void main(){
    float d = length(gl_PointCoord - .5);
    float m = smoothstep(.5, .1, d);
    if (m < .01 || vA < .01) discard;
    gl_FragColor = vec4(vColor, m * vA);
  }`;

export const createLidar: WorldFactory = (ctx) => {
  const { scene, orbit, mobile, dpr } = ctx;
  orbit.limits({ theta: [-180, 180], phi: [22, 80] });
  orbit.idle(3);
  const d = ctx.dur;

  // ---------- Prozedurale Straßenszene → Punkte ----------
  type Obj = { geo: THREE.BufferGeometry; at: THREE.Matrix4; cls: number; share: number };
  const objs: Obj[] = [];
  const M = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const ground = new THREE.PlaneGeometry(26, 18).rotateX(-Math.PI / 2);
  objs.push({ geo: ground, at: M(0, 0, 0), cls: 0, share: 0.3 });
  const houses: [number, number, number, number, number][] = [
    [-8, -5.5, 5, 4.6, 4],
    [-2, -6, 4, 6.2, 3.6],
    [4, -5.8, 5.5, 3.8, 4.2],
    [9.5, -5, 3.5, 5.4, 4.5],
    [-7, 6, 6, 3.4, 3.8],
    [6.5, 6.2, 5, 4.4, 3.5],
  ];
  const houseBoxes: { size: THREE.Vector3; at: THREE.Vector3 }[] = [];
  houses.forEach(([x, z, w, h, dd]) => {
    objs.push({ geo: new THREE.BoxGeometry(w, h, dd), at: M(x, h / 2, z), cls: 1, share: 0.065 });
    houseBoxes.push({ size: new THREE.Vector3(w, h, dd), at: new THREE.Vector3(x, h / 2, z) });
  });
  [[-11, 1.6], [-3.5, 2.2], [2.5, -2.4], [11, 2]].forEach(([x, z]) => {
    objs.push({ geo: new THREE.CylinderGeometry(0.12, 0.16, 1.6, 8), at: M(x, 0.8, z), cls: 2, share: 0.008 });
    objs.push({ geo: new THREE.IcosahedronGeometry(1.1, 1), at: M(x, 2.3, z), cls: 2, share: 0.03 });
  });
  [[-5, 0.8, 0], [4.5, -0.6, Math.PI], [9, 1, 0]].forEach(([x, z, r]) => {
    objs.push({ geo: new THREE.BoxGeometry(1.8, 1.1, 4), at: M(x, 0.55, z, Math.PI / 2 + r), cls: 3, share: 0.03 });
  });
  [[-1, 3.4], [7.5, -2.8], [-9, -2.6]].forEach(([x, z]) => objs.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, 4, 6), at: M(x, 2, z), cls: 4, share: 0.008 }));

  const N = mobile ? 6000 : 14000;
  const pos: number[] = [];
  const net: number[] = [];
  const cls: number[] = [];
  const rnd: number[] = [];
  const dist: number[] = [];
  const scanner = new THREE.Vector3(0, 1.8, 0.6);
  const layers = [-2.2, 0, 2.2].map((x) => x);
  const p = new THREE.Vector3();
  for (const o of objs) {
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(o.geo)).build();
    const count = Math.round(N * o.share);
    for (let i = 0; i < count; i++) {
      sampler.sample(p);
      p.applyMatrix4(o.at);
      pos.push(p.x, p.y, p.z);
      // Ziel im Netz: eine der drei Schichten über der Szene, Höhe nach Klasse
      const lx = layers[Math.floor(Math.random() * 3)];
      net.push(lx + (Math.random() - 0.5) * 0.25, 7 + (o.cls - 2) * 0.7 + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 2.4);
      cls.push(o.cls);
      rnd.push(Math.random());
      dist.push(p.distanceTo(scanner) * (0.9 + Math.random() * 0.2));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aNet', new THREE.Float32BufferAttribute(net, 3));
  geo.setAttribute('aClass', new THREE.Float32BufferAttribute(cls, 1));
  geo.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 1));
  geo.setAttribute('aDist', new THREE.Float32BufferAttribute(dist, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uRange: { value: 0 },
      uLabelX: { value: -20 },
      uLift: { value: 0 },
      uModel: { value: 0 },
      uPixelRatio: { value: dpr },
      uSize: { value: mobile ? 120 : 105 },
      uTime: { value: 0 },
      uClass: { value: CLASS_COLORS },
    },
    vertexShader: VS,
    fragmentShader: FS,
  });
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  scene.add(cloud);

  // LiDAR-Sensor mit rotierendem Strahl
  const sensor = new THREE.Group();
  sensor.position.copy(scanner);
  const sensorBody = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 16)), new THREE.LineBasicMaterial({ color: 0xe6f2ff }));
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x9ff3e3, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.x = 7;
  const beamPivot = new THREE.Group();
  beamPivot.add(beam);
  sensor.add(sensorBody, beamPivot);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 96), new THREE.MeshBasicMaterial({ color: 0x9ff3e3, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(scanner.x, 0.02, scanner.z);
  scene.add(sensor, ring);

  // Labeling-Box, die durch die Szene fährt
  const labelBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 8, 18)), new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0 }));
  labelBox.position.y = 4;
  scene.add(labelBox);

  // Netzwerk über der Szene
  const netGroup = new THREE.Group();
  const nodePts: THREE.Vector3[] = [];
  layers.forEach((x, li) => {
    for (let k = 0; k < (li === 1 ? 7 : 5); k++) nodePts.push(new THREE.Vector3(x, 7 + (k - (li === 1 ? 3 : 2)) * 0.62, 0));
  });
  const nodes = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(nodePts),
    new THREE.PointsMaterial({ color: 0xc8fbf0, size: 0.32, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  const links: THREE.Vector3[] = [];
  nodePts.forEach((a) => nodePts.forEach((b) => b.x - a.x > 2 && b.x - a.x < 2.5 && links.push(a, b)));
  const linkLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(links), new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0, depthWrite: false }));
  layers.forEach((x) => {
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.8, 4.8).rotateY(Math.PI / 2)), new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0 }));
    frame.position.set(x, 7, 0);
    netGroup.add(frame);
  });
  netGroup.add(nodes, linkLines);
  scene.add(netGroup);

  // Stadtmodell (FME): saubere Gebäudekörper
  const cityFill = new THREE.MeshBasicMaterial({ color: 0x1a2a6a, transparent: true, opacity: 0, depthWrite: false });
  const cityEdge = new THREE.LineBasicMaterial({ color: 0xc9d4ff, transparent: true, opacity: 0 });
  const city = new THREE.Group();
  houseBoxes.forEach(({ size, at }) => {
    const g = new THREE.BoxGeometry(size.x, size.y, size.z);
    const m = new THREE.Mesh(g, cityFill);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), cityEdge);
    m.position.copy(at);
    e.position.copy(at);
    // Dachkante als Detail
    const roof = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(size.x * 0.7, size.z * 0.7).rotateX(-Math.PI / 2)), cityEdge);
    roof.position.copy(at).setY(size.y + 0.01);
    city.add(m, e, roof);
  });
  city.scale.set(1, 0.001, 1);
  scene.add(city);
  const cityGrid = new THREE.GridHelper(26, 26, 0x5eead4, 0x1d4a5a);
  const cityGridMat = cityGrid.material as THREE.LineBasicMaterial;
  cityGridMat.transparent = true;
  cityGridMat.opacity = 0;
  scene.add(cityGrid);

  // ---------- Beschriftungen ----------
  const L = (t: string, at: THREE.Vector3Like, c = '') => {
    const l = ctx.label(t, at, c);
    l.visible = false;
    return l;
  };
  const lb = {
    scanner: L('LiDAR-Sensor', { x: scanner.x, y: 2.6, z: scanner.z }),
    raw: L('Rohdaten · unklassifiziert', { x: 0, y: 6.8, z: -6 }, 'stage-label--big'),
    pipe: L('Data-Labeling-Pipeline', { x: 0, y: 8.6, z: 0 }, 'stage-label--tech'),
    dl: L('Deep Learning · Segmentierung', { x: 0, y: 10.2, z: 0 }, 'stage-label--tech'),
    fme: L('FME Software Suite · Stadtmodell', { x: 0, y: 7.4, z: -6 }, 'stage-label--tech'),
    legend: CLASS_NAMES.map((n, i) => L(n, [{ x: -11, y: 0.3, z: 7 }, { x: -2, y: 6.9, z: -6 }, { x: -11, y: 3.6, z: 1.6 }, { x: 4.5, y: 1.6, z: -0.6 }, { x: 7.5, y: 4.4, z: -2.8 }][i], `stage-label--cls stage-label--cls${i}`)),
  };
  const all = () => [lb.scanner, lb.raw, lb.pipe, lb.dl, lb.fme, ...lb.legend];
  const showL = (list: typeof lb.scanner[]) => all().forEach((l) => (l.visible = list.includes(l)));

  // ---------- Phasen ----------
  let step = -1;
  let tl: gsap.core.Timeline | null = null;
  const u = mat.uniforms;
  const st = { box: 0, net: 0, city: 0 };
  const apply = () => {
    labelBox.position.x = u.uLabelX.value;
    (labelBox.material as THREE.LineBasicMaterial).opacity = st.box;
    (nodes.material as THREE.PointsMaterial).opacity = st.net;
    (linkLines.material as THREE.LineBasicMaterial).opacity = st.net * 0.25;
    netGroup.children.forEach((c) => c instanceof THREE.LineSegments && c !== linkLines && ((c.material as THREE.LineBasicMaterial).opacity = st.net * 0.4));
    cityFill.opacity = st.city * 0.55;
    cityEdge.opacity = st.city;
    city.scale.y = Math.max(0.001, st.city);
    cityGridMat.opacity = st.city * 0.5;
    sensor.visible = ring.visible = u.uModel.value < 0.5;
  };
  const VIEWS: [number, number, number, [number, number, number]][] = [
    [26, 50, mobile ? 26 : 19, [-1, 0.8, 0]],
    [-30, 48, mobile ? 26 : 19, [-1, 1, 0]],
    [12, 66, mobile ? 27 : 21, [-1, 3.6, 0]],
    [38, 48, mobile ? 28 : 24, [-1, 1.5, 0]],
  ];
  const go = (s: number) => {
    tl?.kill();
    step = s;
    const v = VIEWS[s];
    orbit.set({ theta: v[0], phi: v[1], radius: v[2], target: { x: v[3][0], y: v[3][1], z: v[3][2] } }, 1.6);
    tl = gsap.timeline({ onUpdate: apply });
    u.uRange.value = s === 0 ? 3 : 99;
    u.uLabelX.value = s >= 2 ? 20 : -20;
    u.uLift.value = 0;
    u.uModel.value = s === 3 ? 0 : 0;
    Object.assign(st, { box: 0, net: 0, city: 0 });
    if (s === 0) {
      tl.to(u.uRange, { value: 30, duration: d(3.6), ease: 'power1.in' }, d(0.1));
      tl.set(u.uRange, { value: 99 });
      showL([lb.scanner, lb.raw]);
    } else if (s === 1) {
      st.box = 1;
      tl.fromTo(u.uLabelX, { value: -14 }, { value: 14, duration: d(3.6), ease: 'power1.inOut' }, d(0.3));
      tl.to(st, { box: 0, duration: d(0.5) }, d(3.8));
      showL([lb.pipe, ...lb.legend]);
    } else if (s === 2) {
      tl.to(st, { net: 1, duration: d(0.8) }, 0);
      tl.to(u.uLift, { value: 1, duration: d(4.2), ease: 'power1.inOut' }, d(0.4));
      showL([lb.dl, ...lb.legend]);
    } else {
      tl.to(u.uModel, { value: 1, duration: d(1.2) }, 0);
      tl.to(st, { city: 1, duration: d(1.8), ease: 'power3.out' }, d(0.5));
      showL([lb.fme]);
    }
    apply();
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
      u.uTime.value = t;
      beamPivot.rotation.y = t * (ctx.reducedMotion ? 0 : 4);
      const r = Math.min(30, u.uRange.value);
      ring.scale.setScalar(Math.max(0.01, r));
      (ring.material as THREE.MeshBasicMaterial).opacity = step === 0 && r < 29 ? 0.6 * (1 - r / 30) : 0;
    },
    dispose() {
      tl?.kill();
    },
  };
};
