import * as THREE from 'three';

/** Geometrie und Shader für Ultraschall-Erfassungssektoren (genutzt von der VAIVA-Szene). */
export const D2R = Math.PI / 180;
/** Richtung im lokalen Sensorsystem (Blick nach -z): a = Azimut (positiv = links), e = Elevation. */
export const dir = (a: number, e: number, r = 1) =>
  new THREE.Vector3(-Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r);

/** Räumlicher Sektor: gekrümmte Außenfläche plus Seitenwände zum Sensor (Spitze im Ursprung). */
export function sectorGeometry(h: number, v: number, R: number, az: number, el: number) {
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
export function footprintGeometry(h: number, R: number, seg: number) {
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

export const SECTOR_VS = /* glsl */ `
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
export const SECTOR_FS = /* glsl */ `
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
export const FOOT_FS = /* glsl */ `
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
export const FOOT_VS = /* glsl */ `
  attribute float aRad; varying float vRad; varying vec3 vLocal;
  void main(){ vRad = aRad; vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

