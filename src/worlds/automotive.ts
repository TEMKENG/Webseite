import * as THREE from 'three';
import { gsap } from 'gsap';
import type { WorldFactory, Label } from './stage';
import { COLORS } from './stage';
import { createCar } from '../three/car';
import { SENSOR_CONFIG, formatAngle, formatRange, isDocumented, isoToThree, sourceOf, type SensorSpec } from '../data/sensors';

const D2R = Math.PI / 180;
/** Richtung im lokalen Sensorsystem (Blick nach -z): a = Azimut (positiv = links), e = Elevation. */
const dir = (a: number, e: number, r = 1) =>
  new THREE.Vector3(-Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r);

/** Räumlicher Sektor: gekrümmte Außenfläche plus Seitenwände zum Sensor (Spitze im Ursprung). */
function sectorGeometry(h: number, v: number, R: number, az: number, el: number) {
  const pos: number[] = [];
  const rad: number[] = [];
  const push = (p: THREE.Vector3, r: number) => {
    pos.push(p.x, p.y, p.z);
    rad.push(r);
  };
  const A = (i: number) => -h / 2 + (h * i) / az;
  const E = (j: number) => -v / 2 + (v * j) / el;
  for (let i = 0; i < az; i++)
    for (let j = 0; j < el; j++) {
      const p00 = dir(A(i), E(j), R), p10 = dir(A(i + 1), E(j), R), p01 = dir(A(i), E(j + 1), R), p11 = dir(A(i + 1), E(j + 1), R);
      push(p00, 1); push(p10, 1); push(p11, 1);
      push(p00, 1); push(p11, 1); push(p01, 1);
    }
  const loop: THREE.Vector3[] = [];
  for (let i = 0; i <= az; i++) loop.push(dir(A(i), -v / 2, R));
  for (let j = 1; j <= el; j++) loop.push(dir(h / 2, E(j), R));
  for (let i = az - 1; i >= 0; i--) loop.push(dir(A(i), v / 2, R));
  for (let j = el - 1; j >= 0; j--) loop.push(dir(-h / 2, E(j), R));
  const o = new THREE.Vector3();
  for (let k = 0; k < loop.length - 1; k++) {
    push(o, 0); push(loop[k], 1); push(loop[k + 1], 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 1));
  g.computeVertexNormals();
  return g;
}

/** Bodenprojektion des Sektors als Fächer. */
function footprintGeometry(h: number, R: number, seg: number) {
  const pos: number[] = [];
  const rad: number[] = [];
  for (let i = 0; i < seg; i++) {
    const a0 = -h / 2 + (h * i) / seg;
    const a1 = -h / 2 + (h * (i + 1)) / seg;
    const p0 = dir(a0, 0, R), p1 = dir(a1, 0, R);
    pos.push(0, 0, 0, p0.x, 0, p0.z, p1.x, 0, p1.z);
    rad.push(0, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 1));
  return g;
}

const SECTOR_VS = /* glsl */ `
  attribute float aRad;
  varying float vRad; varying vec3 vN; varying vec3 vView; varying vec3 vWorld; varying vec3 vLocal;
  void main(){
    vRad = aRad; vLocal = position;
    vec4 wp = modelMatrix * vec4(position, 1.);
    vWorld = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vView = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const SECTOR_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uSel, uDim, uHatch, uReveal, uTime, uPulse, uAlpha;
  varying float vRad; varying vec3 vN; varying vec3 vView; varying vec3 vWorld; varying vec3 vLocal;
  void main(){
    if (vWorld.y < 0.) discard;
    if (vRad > uReveal + .001) discard;
    float fres = pow(1. - abs(dot(normalize(vN), normalize(vView))), 2.2);
    float ring = smoothstep(.92, 1., fract(vRad * 4.)) * step(.05, vRad);
    float ping = uPulse * exp(-abs(vRad - fract(uTime * .5)) * 16.);
    float hatch = uHatch * step(.55, fract((vLocal.x - vLocal.y + vLocal.z) * 7.)) * .45;
    float a = (.035 + fres * .3 + ring * .16 + ping * .45) * (1. + hatch);
    a *= mix(1., .18, uDim) * (1. + uSel * 1.3) * uAlpha;
    vec3 col = mix(uColor, vec3(.92, .97, 1.), clamp(uSel * .45 + ping * .5, 0., 1.));
    gl_FragColor = vec4(col, a);
  }`;
const FOOT_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uSel, uDim, uReveal, uFoot, uHatch;
  varying float vRad; varying vec3 vLocal;
  void main(){
    if (vRad > uReveal + .001) discard;
    float edge = smoothstep(.9, 1., vRad);
    float hatch = uHatch * step(.5, fract((vLocal.x + vLocal.z) * 8.)) * .5;
    float a = (.05 + edge * .12) * (1. + hatch) * uFoot;
    a *= mix(1., .2, uDim) * (1. + uSel);
    gl_FragColor = vec4(uColor, a);
  }`;
const FOOT_VS = /* glsl */ `
  attribute float aRad; varying float vRad; varying vec3 vLocal;
  void main(){ vRad = aRad; vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

interface SensorView {
  spec: SensorSpec;
  group: THREE.Group;
  sector: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  foot: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  arcs: THREE.Group;
  puck: THREE.Mesh;
  proxy: THREE.Mesh;
  idLabel: Label;
  hLabel: Label;
  vLabel: Label;
  button?: HTMLButtonElement;
}

export const createAutomotive: WorldFactory = (ctx) => {
  const { scene, orbit, mobile } = ctx;
  orbit.set({ theta: 38, phi: 58, radius: mobile ? 12.5 : 10.5, target: { x: 0, y: 0.35, z: 0 } });
  orbit.limits({ theta: [-180, 180], phi: [18, 82] });
  orbit.idle(5);

  // ---------- Boden ----------
  const grid = new THREE.GridHelper(16, 32, 0x2f6bff, 0x13306f);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.28;
  scene.add(grid);
  const floorGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv-.5)*2.; gl_FragColor = vec4(.1,.25,.75, smoothstep(1.,0.,d)*.22); }`,
    }),
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = -0.01;
  scene.add(floorGlow);

  const car = createCar(ctx.dpr);
  car.group.renderOrder = 1;
  scene.add(car.group);

  // ---------- Sensoren ----------
  const seg = mobile ? { az: 14, el: 5, foot: 18 } : { az: 24, el: 8, foot: 32 };
  const views: SensorView[] = [];
  const puckGeo = new THREE.SphereGeometry(0.055, 12, 8);
  const proxyGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const proxyMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const arrowMat = new THREE.LineBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.9 });
  const tmp = new THREE.Vector3();

  for (const spec of SENSOR_CONFIG.sensors) {
    const schematic = !isDocumented(spec);
    const h = spec.hFovDeg * D2R;
    const v = spec.vFovDeg * D2R;
    const R = spec.rangeM;
    const group = new THREE.Group();
    group.position.set(...isoToThree(spec.pos));
    group.rotation.y = spec.yawDeg * D2R;
    const color = spec.group === 'front' ? COLORS.ice.clone() : COLORS.blue.clone().lerp(COLORS.violet, 0.35);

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
          uPulse: { value: 0 },
          uAlpha: { value: 1 },
        },
        vertexShader: SECTOR_VS,
        fragmentShader: SECTOR_FS,
      }),
    );
    sector.renderOrder = 2;
    const foot = new THREE.Mesh(
      footprintGeometry(h, R, seg.foot),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: color },
          uSel: { value: 0 },
          uDim: { value: 0 },
          uReveal: { value: 0 },
          uFoot: { value: 1 },
          uHatch: { value: schematic ? 1 : 0 },
        },
        vertexShader: FOOT_VS,
        fragmentShader: FOOT_FS,
      }),
    );
    foot.position.y = -spec.pos[2] + 0.012; // auf den Boden legen
    foot.renderOrder = 0;

    // Winkelbögen (gestrichelt, solange schematisch) und Randstrahlen
    const arcs = new THREE.Group();
    const rA = Math.min(0.9, R * 0.4);
    const arcMat = schematic
      ? new THREE.LineDashedMaterial({ color: 0xe6f2ff, dashSize: 0.06, gapSize: 0.045, transparent: true, opacity: 0.95 })
      : new THREE.LineBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.95 });
    const arcPts = (fn: (t: number) => THREE.Vector3, n = 40) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const hArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts((t) => dir(-h / 2 + h * t, 0, rA))), arcMat);
    const vArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts((t) => dir(0, -v / 2 + v * t, rA * 0.8))), arcMat);
    hArc.computeLineDistances();
    vArc.computeLineDistances();
    const rays = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(), dir(-h / 2, 0, R),
        new THREE.Vector3(), dir(h / 2, 0, R),
        new THREE.Vector3(), dir(0, v / 2, R),
        new THREE.Vector3(), dir(0, -v / 2, R),
      ]),
      new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.55 }),
    );
    arcs.add(hArc, vArc, rays);
    arcs.visible = false;

    const puck = new THREE.Mesh(puckGeo, new THREE.MeshBasicMaterial({ color: 0xe6f2ff }));
    const arrow = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), dir(0, 0, 0.42)]), arrowMat);
    const proxy = new THREE.Mesh(proxyGeo, proxyMat);
    group.add(foot, sector, arcs, puck, arrow, proxy);
    scene.add(group);
    group.updateMatrixWorld(true);

    const at = (p: THREE.Vector3) => group.localToWorld(p.clone());
    const idLabel = ctx.label(spec.id, at(dir(0, 0, 0.62)).add(tmp.set(0, 0.16, 0)), 'stage-label--id');
    const hLabel = ctx.label(`${formatAngle(spec, 'h')}`, at(dir(h / 2 - 0.12, 0, rA + 0.22)), 'stage-label--angle');
    const vLabel = ctx.label(`${formatAngle(spec, 'v')}`, at(dir(0, v / 2 + 0.25, rA * 0.8 + 0.3)), 'stage-label--angle');
    hLabel.visible = vLabel.visible = false;
    views.push({ spec, group, sector, foot, arcs, puck, proxy, idLabel, hLabel, vLabel });
  }


  // ---------- Bedienung im Panel ----------
  const list = document.createElement('div');
  list.className = 'sensor-list';
  const info = document.createElement('dl');
  info.className = 'sensor-info';
  info.setAttribute('aria-live', 'polite');
  for (const grp of ['front', 'rear'] as const) {
    const head = document.createElement('p');
    head.className = 'sensor-list__head';
    head.textContent = grp === 'front' ? 'Front' : 'Heck';
    const rowEl = document.createElement('div');
    rowEl.className = 'sensor-list__row';
    for (const view of views.filter((x) => x.spec.group === grp)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sensor-chip';
      b.textContent = view.spec.id;
      b.title = view.spec.label;
      b.setAttribute('aria-label', `Sensor ${view.spec.label}`);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => select(selected === view ? null : view));
      view.button = b;
      rowEl.appendChild(b);
    }
    list.append(head, rowEl);
  }
  ctx.ui.append(list, info);

  // ---------- Zustand ----------
  let step = 0;
  let selected: SensorView | null = null;
  let hovered: SensorView | null = null;

  const renderInfo = () => {
    const s = selected?.spec;
    const row = (k: string, v: string) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    if (!s) {
      info.innerHTML = row('Sensor', 'keiner gewählt') + row('Quelle', 'schematische Darstellung');
      return;
    }
    const doc = isDocumented(s);
    const src = sourceOf(s);
    info.innerHTML =
      row('Sensor', `${s.id} · ${s.label}`) +
      row('Öffnungswinkel horizontal', doc ? formatAngle(s, 'h') : 'α_h · nicht dokumentiert') +
      row('Öffnungswinkel vertikal', doc ? formatAngle(s, 'v') : 'α_v · nicht dokumentiert') +
      row('Reichweite', doc ? formatRange(s) : 'nicht dokumentiert') +
      row('Quelle', src.kind === 'documented' ? src.ref : 'schematisch, Zeichenparameter');
  };

  const apply = () => {
    const showSectors = step >= 1;
    const anySel = !!selected;
    for (const v of views) {
      const isSel = v === selected;
      const u = v.sector.material.uniforms;
      const fu = v.foot.material.uniforms;
      gsap.to(u.uReveal, { value: showSectors ? 1 : 0, duration: ctx.dur(showSectors ? 1.1 : 0.4), ease: 'power3.out', delay: showSectors ? ctx.dur(views.indexOf(v) * 0.05) : 0 });
      gsap.to(fu.uReveal, { value: showSectors ? 1 : 0, duration: ctx.dur(1.1), ease: 'power3.out', delay: ctx.dur(views.indexOf(v) * 0.05) });
      gsap.to([u.uSel, fu.uSel], { value: isSel ? 1 : 0, duration: ctx.dur(0.4) });
      gsap.to([u.uDim, fu.uDim], { value: anySel && !isSel ? 1 : 0, duration: ctx.dur(0.4) });
      gsap.to(fu.uFoot, { value: step === 3 ? 3.2 : 1, duration: ctx.dur(0.6) });
      gsap.to(u.uAlpha, { value: step === 3 ? 0.55 : 1, duration: ctx.dur(0.6) });
      u.uPulse.value = ctx.reducedMotion ? 0 : step === 1 || step === 3 ? 1 : isSel ? 1 : 0;
      v.arcs.visible = step >= 2 && (isSel || (!anySel && step === 2));
      v.hLabel.visible = v.vLabel.visible = step >= 2 && isSel;
      v.idLabel.visible = (step === 0 || step === 4 || isSel || v === hovered) && (!mobile || isSel || step === 0);
      v.button?.setAttribute('aria-pressed', String(isSel));
      v.button?.classList.toggle('is-active', isSel);
    }
    renderInfo();
  };

  function select(v: SensorView | null) {
    selected = v;
    if (v) {
      const wp = v.group.getWorldPosition(new THREE.Vector3());
      // Kamera seitlich über den Sektor: Ziel ist die Sektormitte, Blick quer zur Sensorachse
      const yawR = v.group.rotation.y;
      const dirW = new THREE.Vector3(-Math.sin(yawR), 0, -Math.cos(yawR));
      const tgt = wp.clone().addScaledVector(dirW, v.spec.rangeM * 0.42);
      const side = v.spec.group === 'front' ? 1 : -1;
      let theta = v.spec.yawDeg + 180 + 68 * side * (Math.sign(v.spec.pos[1]) || 1);
      theta = ((((theta + 180) % 360) + 360) % 360) - 180;
      orbit.set({ theta, phi: 50, radius: mobile ? 8.2 : 6.6, target: { x: tgt.x, y: 0.5, z: tgt.z } }, 1.2);
      if (step !== 2) step = 4;
      setStepUi?.(step);
    }
    apply();
  }

  let setStepUi: ((i: number) => void) | undefined;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && selected) {
      e.stopImmediatePropagation();
      select(null);
    }
  };
  document.addEventListener('keydown', onKey, true);
  apply();

  return {
    setStep(i) {
      step = i;
      if (i === 2 && !selected) {
        // Winkel an einem Beispielsensor zeigen
        select(views[1]);
        return;
      }
      if (i === 4 && !selected) select(views[0]);
      if ((i < 2 || i === 3) && selected) selected = null;
      if (i === 3) {
        // Überschneidungen: alle Sektoren, Blick von schräg oben auf die Bodenflächen
        orbit.set({ theta: 24, phi: 30, radius: mobile ? 14 : 11.5, target: { x: 0, y: 0, z: 0 } }, 1.4);
        apply();
        return;
      }
      if (!selected) orbit.set({ theta: 38, phi: 58, radius: mobile ? 12.5 : 10.5, target: { x: 0, y: 0.35, z: 0 } }, 1.2);
      apply();
    },
    bindStepUi(fn: (i: number) => void) {
      setStepUi = fn;
    },
    update(dt, t) {
      for (const v of views) v.sector.material.uniforms.uTime.value = t + views.indexOf(v) * 0.13;
      car.glowMat.uniforms.uTime.value = t;
    },
    tap() {
      const hit = ctx.pick(views.map((v) => v.proxy)) ?? ctx.pick(views.map((v) => v.sector));
      if (!hit) return select(null);
      const v = views.find((x) => x.proxy === hit.object || x.sector === hit.object) ?? null;
      select(v && v === selected ? null : v);
    },
    hover() {
      const hit = ctx.pick(views.map((v) => v.proxy));
      const v = hit ? views.find((x) => x.proxy === hit.object) ?? null : null;
      if (v !== hovered) {
        hovered = v;
        ctx.renderer.domElement.style.cursor = v ? 'pointer' : '';
        apply();
      }
    },
    dispose() {
      document.removeEventListener('keydown', onKey, true);
      ctx.renderer.domElement.style.cursor = '';
      gsap.killTweensOf(views.flatMap((v) => [v.sector.material.uniforms, v.foot.material.uniforms].flatMap((u) => Object.values(u))));
      car.dispose();
    },
  };
};
