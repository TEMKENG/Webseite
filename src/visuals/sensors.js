/* MA35 sensor rig, built with hairline-create. The engine is unmodified. */
const {
  Cam, facing, fit, proj, rrect, rings, prism, ringAt, hull, poly, open, run,
  mk, solid, put, tween, tset, tval, tdone, register, pointer, disposer,
} = HL;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.7);
  fit(C, [[-112, -46, 0], [99, 46, 0], [-50, 22, 56], [50, -22, 56]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk('g', {}, svg);
  let intensity = value, active = -1;
  const labels = ['Radar', 'LiDAR', 'Ultraschall'];
  const centres = [P(-75, 0, 5), P(0, 0, 49), P(74, 0, 5)];
  const arc = (cx, cy, z, r, sign) => Array.from({ length: 49 }, (_, k) => {
    const a = -.7 + k / 48 * 1.4;
    return P(cx + sign * r * Math.cos(a), cy + r * Math.sin(a), z);
  });
  // The road guides are behind the car, not visible through its solids.
  for (const y of [-36, 36]) mk('path', { d: open([P(-107, y, 0), P(100, y, 0)]), class: 'nf lo' }, g);
  for (let x = -106; x < 100; x += 22) mk('path', { d: open([P(x, 0, 0), P(x + 10, 0, 0)]), class: 'nf dash lo' }, g);

  function wheel(x, y) {
    const ring = rrect(-9, -9, 9, 9, 8, 8);
    const side = (dy, r) => r.map((q) => P(x + q.u, y + dy, 10 + q.v));
    const outer = side(0, ring), back = side(-4, ring);
    mk('path', { d: poly(hull(outer.concat(back))), class: 'sil' }, g);
    mk('path', { d: poly(side(.1, rrect(-4, -4, 4, 4, 3.8, 8))), class: 'nf lo' }, g);
  }
  wheel(-31, -23); wheel(32, -23);
  const [body, bodyInner] = rings(-51, -22, 51, 22, 9, 1.6);
  put(solid(g), prism(P, front, body, bodyInner, 9, 21));
  const foot = rrect(-23, -19, 30, 19, 5, 7);
  const top = rrect(-12, -15, 20, 15, 5, 7);
  const inner = rrect(-10.6, -13.6, 18.6, 13.6, 3.6, 7);
  put(solid(g), {
    sil: poly(hull(ringAt(P, foot, 21).concat(ringAt(P, top, 39)))),
    crease: open(ringAt(P, run(inner, front), 39)),
  });
  // A windscreen seam identifies the cabin without a twelve-edge wire box.
  mk('path', { d: open([P(-21, -16, 22), P(-11, -13, 37), P(-11, 13, 37), P(-21, 16, 22)]), class: 'nf lo' }, g);
  wheel(-31, 24); wheel(32, 24);
  const [lidar, lidarIn] = rings(-4, -4, 4, 4, 3.8, 1);
  put(solid(g), prism(P, front, lidar, lidarIn, 39, 45));
  // Three sensor fields. Only the chosen field gets the bright stroke.
  const fields = labels.map((_, i) => ({
    node: mk('g', {}, g), lift: tween([0, 3, 1][i]), paths: [], last: null,
  }));
  fields.forEach((f, i) => {
    for (let k = 0; k < (i === 1 ? 3 : 4); k++) f.paths.push(mk('path', { class: 'nf ' + (i === 1 ? 'hi' : 'lo') }, f.node));
  });
  function draw(i, z) {
    const f = fields[i];
    if (f.last === z) return;
    f.last = z;
    f.paths.forEach((p, k) => {
      let points;
      if (i === 1) points = Array.from({ length: 65 }, (_, n) => {
        const a = n / 64 * Math.PI * 2, r = 11 + k * 9;
        return P(Math.cos(a) * r, Math.sin(a) * r, 45 + z);
      });
      else points = arc(i === 0 ? -52 : 52, 0, 5 + z, 10 + k * 11, i === 0 ? -1 : 1);
      p.setAttribute('d', open(points));
    });
  }
  const loop = register(stage, (_dt, now) => {
    let moving = false;
    fields.forEach((f, i) => { draw(i, tval(f.lift, now)); moving = moving || !tdone(f.lift, now); });
    return moving;
  });
  bag.add(loop.unregister);
  function choose(a) {
    if (a === active) return;
    const origin = a >= 0 ? a : active;
    active = a;
    fields.forEach((f, i) => {
      tset(f.lift, i === a ? intensity : [0, 3, 1][i], performance.now(), Math.abs(i - origin) * 40);
      f.paths.forEach((p) => { p.classList.toggle('hi', i === (a < 0 ? 1 : a)); p.classList.toggle('lo', i !== (a < 0 ? 1 : a)); });
    });
    read.textContent = a < 0 ? 'rest' : labels[a];
    loop.wake();
  }
  bag.add(pointer(stage, {
    move: ([x, y]) => {
      let best = -1, distance = 64;
      centres.forEach(([cx, cy], i) => { const d = Math.hypot(x - cx, y - cy); if (d < distance) { distance = d; best = i; } });
      choose(best);
    },
    leave: () => choose(-1),
  }));
  read.textContent = 'rest';
  bag.add(() => svg.replaceChildren());
  return {
    set(v) { intensity = v; const previous = active; active = -2; choose(previous); },
    destroy: bag.dispose,
  };
}

hairline({
  name: 'sensors',
  means: 'Ein virtuelles Fahrzeug mit Radar-, LiDAR- und Ultraschallsensoren. Der Zeiger hebt das gewählte Sensorfeld an.',
  rules: [1, 4, 7, 9],
  range: [4, 12, 20],
  tour: [[120, 110], [200, 110], [280, 200], null],
  mount,
});
