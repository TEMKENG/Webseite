import * as THREE from 'three';
import { CHAPTERS } from '../story/chapters';
import type { WorldFactory } from './stage';

type Point = [number, number, number];
const count = 4200;
const scenes = CHAPTERS.flatMap(chapter => chapter.phases.map(phase => phase.scene));

// Sample every shape into the same buffer so a scroll reversal can start mid-transition.
function shape(step: number) {
  const edges: [Point, Point][] = [];
  const path = (...points: Point[]) => {
    for (let i = 1; i < points.length; i++) edges.push([points[i - 1], points[i]]);
  };
  const ring = (x: number, y: number, z: number, r: number) => {
    const points: Point[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = Math.PI * i / 12;
      points.push([x + r * Math.cos(t), y + r * Math.sin(t), z]);
    }
    path(...points);
  };
  const scene = scenes[step];
  const rect = (x: number, y: number, width: number, height: number, z = 0) =>
    path([x,y,z], [x+width,y,z], [x+width,y+height,z], [x,y+height,z], [x,y,z]);
  const screen = () => {
    rect(-2,-1.05,4,2.4);
    rect(-2,-1.05,4,2.4,-.18);
    for (const x of [-2,2]) for (const y of [-1.05,1.35]) path([x,y,0],[x,y,-.18]);
    rect(-.38,-1.36,.76,.31);
    path([-.88,-1.36,0],[.88,-1.36,0]);
    path([-2,1.02,0],[2,1.02,0]);
    for (const x of [-1.8,-1.62,-1.44]) ring(x,1.18,0,.03);
  };
  const person = (x: number, y: number, z: number, r: number) => {
    ring(x,y,z,r);
    path([x-r*1.6,y-2.7*r,z], [x-r*1.6,y-1.8*r,z], [x-r,y-1.3*r,z],
      [x+r,y-1.3*r,z], [x+r*1.6,y-1.8*r,z], [x+r*1.6,y-2.7*r,z]);
  };
  if (scene === 'pruning') {
    for (let layer = 0; layer < 4; layer++) {
      const x = layer * 1.4 - 2.1;
      for (let row = -2; row <= 2; row++) {
        const y = row * .62;
        ring(x,y,0,.12);
        if (layer === 3) continue;
        for (let other = -2; other <= 2; other++) {
          const end: Point = [x+1.28,other*.62,0];
          if (layer === 0 || row === other || (layer === 1 && Math.abs(row-other) === 1))
            path([x+.12,y,0], end);
        }
      }
    }
  } else if (scene === 'asterics') {
    screen();
    for (const x of [-1.32,0,1.32]) rect(x-.46,-.44,.92,.92,.12);
    for (const x of [-.86,.46]) path([x,0,.12],[x+.4,0,.12]);
    for (const x of [-1.32,1.32]) {
      path([x-.36,-.24,.15],[x-.1,.16,.15],[x+.08,-.1,.15],[x+.2,.04,.15],[x+.38,-.24,.15]);
      ring(x+.2,.23,.15,.07);
    }
    for (const x of [-.22,0,.22]) for (const y of [-.22,0,.22]) rect(x-.08,y-.08,.16,.16,.15);
  } else if (scene === 'embedding') {
    for (const [x,y,z] of [[-1.45,.52,.45],[.16,-.7,-.6],[1.45,.7,.1]]) {
      for (let i=0; i<18; i++) {
        const r = .15 * Math.sqrt(i);
        ring(x+r*Math.cos(i*2.4), y+r*Math.sin(i*2.4), z+Math.sin(i)*.45, .064);
      }
    }
  } else if (scene === 'aaru') {
    screen();
    path([-1.72,.8,.1],[-1.72,-.78,.1],[1.8,-.78,.1]);
    for (const sign of [-1,1]) {
      const curve: Point[] = [];
      for (let i=0; i<=100; i++) {
        const x = (i-50)/30;
        const y = sign*(.14 + .54*Math.exp(-6*x*x)) + .07*Math.sin(10*x);
        curve.push([x,y,.15]);
      }
      path(...curve);
    }
  } else if (scene === 'lidar' || scene === 'hil') {
    for (const z of [-.85, .85]) {
      const outline: Point[] = [[-2,-.48,z],[-2,.25,z],[-1.4,.36,z],[-.85,.94,z],[.6,.94,z],[1.24,.32,z],[2,.14,z],[2,-.48,z],[-2,-.48,z]];
      path(...outline);
      if (z > 0) for (const [x,y] of outline) path([x,y,-z],[x,y,z]);
      for (const x of [-1.25, 1.25]) ring(x,-.48,z,.37);
    }
    if (scene === 'hil') {
      path([2,0,0],[2.5,0,0],[2.5,-1.32,0],[.5,-1.32,0]);
      rect(-.5,-1.54,1,.44);
      path([-.5,-1.32,0],[-2.5,-1.32,0],[-2.5,0,0],[-2,0,0]);
      for (const x of [-.28,0,.28]) ring(x,-1.32,0,.06);
    }
  } else if (scene === 'portal') {
    screen();
    path([-1.84,.12,.15],[-1,.82,.15],[-.16,.12,.15]);
    rect(-1.64,-.77,1.28, .99,.15);
    rect(-1.2,-.77,.4,.59,.15);
    for (const y of [.52,-.22]) {
      person(.38,y,.15,.14);
      for (const offset of [0,-.22]) path([.8,y+offset,.15],[1.76,y+offset,.15]);
    }
  } else if (scene === 'phone') {
    // Separate lanes for rental workflows and automated telephony.
    rect(-1.96,.28,.84,.96);
    for (const y of [.56,.78,1]) path([-1.8,y,0],[-1.28,y,0]);
    rect(-1.88,-1.29,.68,1.12);
    ring(-1.54,-1.12,0,.055);
    path([-1.68,-.32,0],[-1.4,-.32,0]);
    for (const y of [-.73,.76]) {
      path([-1.12,y,0],[-.33,y,0]);
      rect(-.33,y-.33,.66,.66);
      path([.33,y,0],[1.16,y,0]);
      ring(1.58,y,0,.42);
      path([1.37,y,0],[1.52,y-.14,0],[1.8,y+.16,0]);
    }
  } else if (scene === 'mentoring') {
    screen();
    // Python REPL prompt followed by input and output.
    for (const x of [-1.58,-1.22,-.86]) path([x,.72,.1],[x+.22,.52,.1],[x,.32,.1]);
    path([-.34,.52,.1],[1.32,.52,.1]);
    path([-1.58,.04,.1],[.48,.04,.1]);
    rect(.64,-.04,.14,.18,.1);
    for (const x of [-1.16,1.16]) person(x,-.48,1.14,.36);
  }
  const positions = new Float32Array(count * 3);
  // Long connections need more samples than short segments around a node.
  const lengths = edges.map(([a, b]) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]));
  const spacing = lengths.reduce((sum, length) => sum + length, 0) / count;
  let edge = 0;
  let start = 0;
  for (let i = 0; i < count; i++) {
    const distance = i * spacing;
    while (distance >= start + lengths[edge]) start += lengths[edge++];
    const [a, b] = edges[edge];
    const t = (distance - start) / lengths[edge];
    const spread = scene === 'lidar' ? .24 : .012;
    for (let j = 0; j < 3; j++) positions[i*3+j] = a[j] + (b[j]-a[j])*t + spread*Math.sin(i*37+j*71);
  }
  return positions;
}

export const createJourneyWorld: WorldFactory = ({ scene, orbit, dur, camera }) => {
  orbit.set({ theta: 12, phi: 82, radius: 9, target: new THREE.Vector3() }, 0);
  orbit.idle(0);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(shape(0), 3);
  geometry.setAttribute('position', position);
  const material = new THREE.PointsMaterial({ size: .037, color: 0x93b4ff });
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  let index = 0;
  let from = position.array.slice();
  let target = shape(0);
  let progress = 1;
  function setStep(step: number) {
    index = step;
    from = position.array.slice();
    target = shape(step);
    material.color.setHex(['lidar', 'aaru', 'hil'].includes(scenes[step]) ? 0x84c9ba : 0x93b4ff);
    progress = 0;
  }
  return {
    setStep,
    replay() {
      position.array.set(shape(index ? index - 1 : 1));
      setStep(index);
    },
    update(dt, time) {
      points.scale.setScalar(Math.min(1.16, camera.aspect * 1.1));
      points.rotation.y = dur(.08) * Math.sin(time * .52);
      if (progress === 1) return;
      const duration = dur(.45);
      progress = duration ? Math.min(1, progress + dt / duration) : 1;
      const t = progress * progress * (3 - 2 * progress);
      for (let i = 0; i < target.length; i++) position.array[i] = from[i] + (target[i] - from[i]) * t;
      position.needsUpdate = true;
    },
  };
};
