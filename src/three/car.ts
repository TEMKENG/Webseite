import * as THREE from 'three';

/** Fahrzeug aus Linien, gemeinsam genutzt vom Hintergrund und der Automotive-Welt. Front zeigt nach -z. */
export interface CarModel {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  glowMat: THREE.ShaderMaterial;
  /** Setzt die Deckkraft aller Teile (0 = unsichtbar). */
  setOpacity(o: number): void;
  dispose(): void;
}

export const CAR = { width: 1.9, length: 4.4, frontZ: -2.2, rearZ: 2.2, bumperY: 0.55 } as const;

export function createCar(dpr: number, opts: { glow?: boolean } = {}): CarModel {
  const car = new THREE.Group();
  const lineMat = new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.95 });
  const faintMat = new THREE.LineBasicMaterial({ color: 0x2f6bff, transparent: true, opacity: 0.55 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x0a1a3f, transparent: true, opacity: 0.55, depthWrite: false });
  const geos: THREE.BufferGeometry[] = [];
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const eg = new THREE.EdgesGeometry(g);
    geos.push(g, eg);
    const fill = new THREE.Mesh(g, glassMat);
    fill.position.set(x, y, z);
    const edges = new THREE.LineSegments(eg, lineMat);
    edges.position.set(x, y, z);
    car.add(fill, edges);
  };
  // Karosserie mit abgeschrägter Kabine
  addBox(CAR.width, 0.55, CAR.length, 0, 0.62, 0);
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.2, 0);
  cabinShape.lineTo(-0.55, 0.55);
  cabinShape.lineTo(0.9, 0.55);
  cabinShape.lineTo(1.5, 0);
  cabinShape.lineTo(-1.2, 0);
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, { depth: 1.62, bevelEnabled: false });
  cabinGeo.translate(0, 0, -0.81);
  cabinGeo.rotateY(Math.PI / 2);
  const cabinEdges = new THREE.EdgesGeometry(cabinGeo);
  geos.push(cabinGeo, cabinEdges);
  const cabin = new THREE.LineSegments(cabinEdges, lineMat);
  const cabinFill = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.y = cabinFill.position.y = 0.895;
  car.add(cabinFill, cabin);
  const wheels: THREE.Object3D[] = [];
  for (const [x, z] of [[-0.95, -1.35], [0.95, -1.35], [-0.95, 1.4], [0.95, 1.4]] as const) {
    const wg = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
    wg.rotateZ(Math.PI / 2);
    const we = new THREE.EdgesGeometry(wg, 1);
    geos.push(wg, we);
    const w = new THREE.LineSegments(we, faintMat);
    w.position.set(x, 0.38, z);
    wheels.push(w);
    car.add(w);
  }
  // Scheinwerfer, Rückleuchten und Dachsensor
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.65, 0.68, -2.22, 0.65, 0.68, -2.22, 0, 0.75, -2.22, -0.7, 0.7, 2.22, 0.7, 0.7, 2.22, 0, 1.47, 0.1], 3),
  );
  geos.push(glowGeo);
  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: dpr }, uTime: { value: 0 }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `uniform float uPixelRatio, uTime; varying float vI;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
      vI = float(gl_VertexID);
      gl_PointSize = 260. * uPixelRatio / -mv.z * (vI > 4.5 ? .6 + .4*sin(uTime*6.) : 1.); }`,
    fragmentShader: /* glsl */ `uniform float uOpacity; varying float vI;
      void main(){ float d = length(gl_PointCoord-.5); float m = pow(smoothstep(.5,0.,d), 2.2);
      vec3 c = vI > 2.5 && vI < 4.5 ? vec3(1.,.25,.35) : vec3(.6,.82,1.);
      gl_FragColor = vec4(c, m * uOpacity); }`,
  });
  if (opts.glow !== false) car.add(new THREE.Points(glowGeo, glowMat));

  return {
    group: car,
    wheels,
    glowMat,
    setOpacity(o) {
      lineMat.opacity = 0.95 * o;
      faintMat.opacity = 0.55 * o;
      glassMat.opacity = 0.55 * o;
      glowMat.uniforms.uOpacity.value = o;
      car.visible = o > 0.01;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      [lineMat, faintMat, glassMat, glowMat].forEach((m) => m.dispose());
    },
  };
}
