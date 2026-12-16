import * as THREE from 'three';
import { gsap } from 'gsap';
import type { WorldFactory, Label } from './stage';

/**
 * NLP-Demo: Texteingabe → Tokenisierung → Vektoren → Netz mit Aufmerksamkeit → Klasse.
 * Alles läuft lokal im Browser. Klassifiziert wird mit einem offenen Stichwort-Lexikon (kein echtes Modell).
 */

const PRESETS = [
  'Die neue Toolkette spart uns jede Woche viele Stunden.',
  'Der Prüfstand ist heute leider wieder ausgefallen.',
  'Morgen um zehn findet das Sprint-Review statt.',
];
const CLASSES = ['Positiv', 'Neutral', 'Negativ'] as const;
const LEX: Record<'pos' | 'neg', string[]> = {
  pos: ['gut', 'super', 'toll', 'spart', 'schnell', 'erfolgreich', 'freue', 'gelungen', 'stabil', 'zuverlässig', 'effizient', 'hilfreich', 'perfekt', 'gelöst', 'danke', 'stark', 'great', 'good', 'fast', 'love', 'success', 'works', 'excellent', 'helpful', 'nice'],
  neg: ['schlecht', 'leider', 'ausgefallen', 'fehler', 'langsam', 'kaputt', 'problem', 'probleme', 'abgestürzt', 'ärgerlich', 'verspätet', 'defekt', 'bad', 'slow', 'fail', 'failed', 'broken', 'error', 'bug', 'crash', 'sadly'],
};

const tokenize = (s: string) =>
  (s.replace(/[\u0000-\u001f\u007f]/g, ' ').match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu) ?? []).slice(0, 12);

function fnv(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}
/** Deterministischer 16-dim Vektor aus dem Token-Hash (kein gelerntes Embedding). */
function embed(tok: string): number[] {
  let seed = fnv(tok.toLowerCase());
  return Array.from({ length: 16 }, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  });
}
const cos = (a: number[], b: number[]) => {
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    d += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return d / Math.sqrt(na * nb);
};
function classify(tokens: string[]) {
  const low = tokens.map((t) => t.toLowerCase());
  const pos = low.filter((t) => LEX.pos.includes(t));
  const neg = low.filter((t) => LEX.neg.includes(t));
  const logits = [pos.length * 1.7, 0.9, neg.length * 1.7];
  const ex = logits.map(Math.exp);
  const sum = ex.reduce((a, b) => a + b, 0);
  return { probs: ex.map((v) => v / sum), pos, neg };
}

const ARC_VS = /* glsl */ `
  attribute float aT; attribute float aW;
  varying float vT; varying float vW;
  void main(){ vT = aT; vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const ARC_FS = /* glsl */ `
  uniform float uTime, uOpacity; uniform vec3 uColor;
  varying float vT; varying float vW;
  void main(){
    float p = fract(uTime * .45 + vW * 2.);
    float pulse = exp(-abs(vT - p) * 18.);
    gl_FragColor = vec4(mix(uColor, vec3(1.), pulse * .5), (vW * .75 + pulse * vW) * uOpacity);
  }`;

export const createNlp: WorldFactory = (ctx) => {
  const { scene, orbit, mobile } = ctx;
  orbit.limits({ theta: [-60, 60], phi: [30, 100] });
  orbit.idle(2.5);
  const CYAN = new THREE.Color(0x3dd9f5);
  const fmt = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 0 });

  // Bühne: Raster am Boden
  const grid = new THREE.GridHelper(20, 40, 0x1a5f8a, 0x0f2c55);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.3;
  grid.position.y = -1.6;
  scene.add(grid);

  // ---------- Bedienung ----------
  const form = document.createElement('form');
  form.className = 'nlp-form';
  form.innerHTML = `<label for="nlp-input">Optional: eigener Satz (bleibt im Browser)</label>
    <div class="nlp-form__row"><input id="nlp-input" type="text" maxlength="80" autocomplete="off" spellcheck="false" /><button class="chip-btn" type="submit">Analysieren</button></div>
    <div class="nlp-presets" role="group" aria-label="Beispielsätze"></div>
    <div class="nlp-result" role="status"></div>`;
  const input = form.querySelector('input')!;
  const presets = form.querySelector<HTMLElement>('.nlp-presets')!;
  const result = form.querySelector<HTMLElement>('.nlp-result')!;
  PRESETS.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-btn';
    b.textContent = `Beispiel ${i + 1}`;
    b.title = p;
    b.addEventListener('click', () => {
      input.value = p;
      run(p);
    });
    presets.appendChild(b);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
  });
  ctx.ui.appendChild(form);

  // ---------- Objekte, die je Satz neu entstehen ----------
  let group = new THREE.Group();
  scene.add(group);
  let labels: Label[] = [];
  let tiles: THREE.Mesh[] = [];
  let tilePos: THREE.Vector3[] = [];
  let tokens: string[] = [];
  let atlas: THREE.CanvasTexture | null = null;
  let bars: THREE.InstancedMesh | null = null;
  let arcMat: THREE.ShaderMaterial | null = null;
  let l1: THREE.Points | null = null;
  let l2: THREE.Points | null = null;
  let netLines: THREE.LineSegments | null = null;
  let outBars: THREE.Mesh[] = [];
  let probs = [0, 1, 0];
  let hits: string[] = [];
  let sentence: THREE.Mesh | null = null;
  const tmpM = new THREE.Matrix4();
  const tmpC = new THREE.Color();

  const clear = () => {
    gsap.killTweensOf(tiles.map((t) => t.position));
    group.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | undefined;
      if (mat && mat !== sharedTileMat) mat.dispose();
    });
    scene.remove(group);
    atlas?.dispose();
    sharedTileMat?.dispose();
    sharedTileMat = null;
    labels.forEach((l) => l.remove());
    labels = [];
    group = new THREE.Group();
    scene.add(group);
  };
  let sharedTileMat: THREE.MeshBasicMaterial | null = null;

  const textCanvas = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const build = (text: string) => {
    clear();
    tokens = tokenize(text);
    if (!tokens.length) tokens = tokenize(PRESETS[0]);
    const cls = classify(tokens);
    probs = cls.probs;
    hits = [...cls.pos, ...cls.neg];
    const vecs = tokens.map(embed);

    // Satz als Eingabezeile
    const sTex = textCanvas((g, w, h) => {
      g.fillStyle = 'rgba(6,20,48,0.92)';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(61,217,245,0.8)';
      g.lineWidth = 3;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#e6f2ff';
      g.font = '500 34px "Inter Variable", system-ui, sans-serif';
      g.textBaseline = 'middle';
      const t = text.length > 60 ? text.slice(0, 58) + '…' : text;
      g.fillText(t || PRESETS[0], 24, h / 2);
      g.fillStyle = '#3dd9f5';
      g.fillRect(w - 30, h / 2 - 18, 3, 36);
    }, 1280, 96);
    sentence = new THREE.Mesh(new THREE.PlaneGeometry(mobile ? 6.4 : 8.6, mobile ? 0.48 : 0.64), new THREE.MeshBasicMaterial({ map: sTex, transparent: true }));
    sentence.position.set(0, 2.6, 0);
    group.add(sentence);

    // Token-Atlas
    const cellW = 256;
    const cellH = 64;
    const cols = 4;
    const rows = Math.ceil(tokens.length / cols);
    atlas = textCanvas((g) => {
      tokens.forEach((t, i) => {
        const x = (i % cols) * cellW;
        const y = Math.floor(i / cols) * cellH;
        const hit = hits.includes(t.toLowerCase());
        g.fillStyle = hit ? 'rgba(61,217,245,0.95)' : 'rgba(10,30,70,0.95)';
        g.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
        g.fillStyle = hit ? '#02121f' : '#e6f2ff';
        g.font = '600 30px "Space Grotesk Variable", system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(t.length > 13 ? t.slice(0, 12) + '…' : t, x + cellW / 2, y + cellH / 2 + 1);
      });
    }, cellW * cols, cellH * Math.max(1, rows));
    sharedTileMat = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, side: THREE.DoubleSide });

    // Kacheln anordnen (bei Bedarf zweizeilig)
    const maxW = mobile ? 5.6 : 9.5;
    const widths = tokens.map((t) => Math.min(1.5, 0.34 + Math.min(t.length, 13) * 0.085));
    const rowsArr: number[][] = [[]];
    let acc = 0;
    widths.forEach((w, i) => {
      if (acc + w > maxW && rowsArr[rowsArr.length - 1].length) {
        rowsArr.push([]);
        acc = 0;
      }
      rowsArr[rowsArr.length - 1].push(i);
      acc += w + 0.12;
    });
    tilePos = [];
    rowsArr.forEach((r, ri) => {
      const total = r.reduce((a, i) => a + widths[i] + 0.12, -0.12);
      let x = -total / 2;
      r.forEach((i) => {
        tilePos[i] = new THREE.Vector3(x + widths[i] / 2, 1.2 - ri * 0.62, 0);
        x += widths[i] + 0.12;
      });
    });
    const rowCount = rowsArr.length;
    tiles = tokens.map((_, i) => {
      const g = new THREE.PlaneGeometry(widths[i], 0.42);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      const u0 = (i % cols) / cols;
      const v0 = 1 - (Math.floor(i / cols) + 1) / Math.max(1, rows);
      for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / cols, v0 + uv.getY(k) / Math.max(1, rows));
      const m = new THREE.Mesh(g, sharedTileMat!);
      m.position.copy(sentence!.position);
      m.scale.setScalar(0.001);
      m.userData.i = i;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x3dd9f5, transparent: true, opacity: 0.7 }));
      m.add(e);
      group.add(m);
      return m;
    });

    // Vektor-Säulen: 16 Werte je Token
    const barGeo = new THREE.BoxGeometry(0.04, 1, 0.04);
    barGeo.translate(0, -0.5, 0);
    bars = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92 }), tokens.length * 16);
    group.add(bars);
    const placeBars = (k: number) => {
      tokens.forEach((_, i) => {
        const base = tilePos[i];
        vecs[i].forEach((v, d) => {
          const h = Math.max(0.001, Math.abs(v) * 0.9 * k);
          const x = base.x + ((d % 4) - 1.5) * 0.07;
          const z = (Math.floor(d / 4) - 1.5) * 0.07;
          tmpM.makeScale(1, h, 1).setPosition(x, base.y - 0.3 - (rowCount > 1 ? 0 : 0), z);
          bars!.setMatrixAt(i * 16 + d, tmpM);
          bars!.setColorAt(i * 16 + d, tmpC.set(v >= 0 ? 0x3dd9f5 : 0x2f6bff).multiplyScalar(0.55 + Math.abs(v) * 0.6));
        });
      });
      bars!.instanceMatrix.needsUpdate = true;
      if (bars!.instanceColor) bars!.instanceColor.needsUpdate = true;
    };
    placeBars(0);
    bars.userData.place = placeBars;

    // Aufmerksamkeit: Bögen zwischen ähnlichen Tokens (Kosinus-Ähnlichkeit der Hash-Vektoren)
    const pos: number[] = [];
    const ts: number[] = [];
    const ws: number[] = [];
    tokens.forEach((_, i) => {
      const sims = tokens.map((__, j) => (i === j ? -9 : cos(vecs[i], vecs[j])));
      const ex = sims.map((s) => Math.exp(s * 3));
      const sum = ex.reduce((a, b) => a + b, 0);
      const order = sims.map((_s, j) => j).sort((a, b) => sims[b] - sims[a]).slice(0, Math.min(2, tokens.length - 1));
      for (const j of order) {
        const w = ex[j] / sum;
        const a = tilePos[i];
        const b = tilePos[j];
        const mid = a.clone().lerp(b, 0.5);
        mid.z -= 0.6 + a.distanceTo(b) * 0.25;
        mid.y += 0.5 + a.distanceTo(b) * 0.12;
        const curve = new THREE.QuadraticBezierCurve3(a.clone().setZ(-0.05), mid, b.clone().setZ(-0.05));
        const pts = curve.getPoints(24);
        for (let k = 0; k < pts.length - 1; k++) {
          pos.push(pts[k].x, pts[k].y, pts[k].z, pts[k + 1].x, pts[k + 1].y, pts[k + 1].z);
          ts.push(k / 24, (k + 1) / 24);
          ws.push(Math.min(1, w * 2.2), Math.min(1, w * 2.2));
        }
      }
    });
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    arcGeo.setAttribute('aT', new THREE.Float32BufferAttribute(ts, 1));
    arcGeo.setAttribute('aW', new THREE.Float32BufferAttribute(ws, 1));
    arcMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: CYAN } },
      vertexShader: ARC_VS,
      fragmentShader: ARC_FS,
    });
    group.add(new THREE.LineSegments(arcGeo, arcMat));

    // Zwei Schichten in der Tiefe und Ausgabe
    const ptsMat = (size: number) =>
      new THREE.PointsMaterial({ color: 0x9ef0ff, size, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const p1 = tokens.map((_, i) => new THREE.Vector3((i - (tokens.length - 1) / 2) * 0.5, 0.2, -2.6));
    const p2 = Array.from({ length: 6 }, (_, i) => new THREE.Vector3((i - 2.5) * 0.55, 0.2, -4.6));
    l1 = new THREE.Points(new THREE.BufferGeometry().setFromPoints(p1), ptsMat(0.22));
    l2 = new THREE.Points(new THREE.BufferGeometry().setFromPoints(p2), ptsMat(0.28));
    const outP = CLASSES.map((_, i) => new THREE.Vector3((i - 1) * 1.7, -1.6, -6.6));
    const lp: number[] = [];
    tokens.forEach((_, i) => {
      const a = tilePos[i];
      lp.push(a.x, a.y - 0.3, 0, p1[i].x, p1[i].y, p1[i].z);
    });
    p1.forEach((a, i) => p2.forEach((b, j) => (i + j) % 2 === 0 && lp.push(a.x, a.y, a.z, b.x, b.y, b.z)));
    p2.forEach((a) => outP.forEach((b) => lp.push(a.x, a.y, a.z, b.x, b.y + 0.05, b.z)));
    netLines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(lp.reduce<THREE.Vector3[]>((acc2, _v, k) => (k % 3 === 0 ? [...acc2, new THREE.Vector3(lp[k], lp[k + 1], lp[k + 2])] : acc2), [])),
      new THREE.LineBasicMaterial({ color: 0x3dd9f5, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const planeMat = new THREE.LineBasicMaterial({ color: 0x3dd9f5, transparent: true, opacity: 0.25 });
    const pl1 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(Math.max(2, tokens.length * 0.5 + 0.4), 1.2)), planeMat);
    pl1.position.set(0, 0.2, -2.6);
    const pl2 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(3.6, 1.2)), planeMat.clone());
    pl2.position.set(0, 0.2, -4.6);
    group.add(l1, l2, netLines, pl1, pl2);

    const outGeo = new THREE.BoxGeometry(0.7, 1, 0.7);
    outGeo.translate(0, 0.5, 0);
    const best = probs.indexOf(Math.max(...probs));
    outBars = outP.map((p, i) => {
      const m = new THREE.Mesh(outGeo, new THREE.MeshBasicMaterial({ color: i === best ? 0x9ef0ff : 0x1f6f9a, transparent: true, opacity: 0.9 }));
      m.position.copy(p);
      m.scale.y = 0.001;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 2.4, 0.7).translate(0, 1.2, 0)), new THREE.LineBasicMaterial({ color: 0x3dd9f5, transparent: true, opacity: 0.3 }));
      e.position.copy(p);
      group.add(m, e);
      labels.push(ctx.label(`${CLASSES[i]} · ${fmt.format(probs[i])}`, { x: p.x, y: p.y + Math.max(0.2, probs[i] * 2.4) + 0.35, z: p.z }, i === best ? 'stage-label--accent' : ''));
      return m;
    });
    labels.push(ctx.label('Demo · Stichwort-Lexikon', { x: 3.4, y: -1.6, z: -6.6 }, 'stage-label--note'));
    labels.push(ctx.label('Schicht 1', { x: 0, y: 0.95, z: -2.6 }, ''));
    labels.push(ctx.label('Schicht 2', { x: 0, y: 0.95, z: -4.6 }, ''));
    labels.push(ctx.label('Hash-Vektoren · 16 Dim.', { x: 0, y: -0.9, z: 0.4 }, ''));

    // Ergebnis im Panel
    result.innerHTML = '';
    CLASSES.forEach((c, i) => {
      const row = document.createElement('div');
      row.className = 'nlp-bar';
      row.innerHTML = `<span></span><i></i><span></span>`;
      row.children[0].textContent = c;
      (row.children[1] as HTMLElement).style.transform = `scaleX(${probs[i]})`;
      row.children[2].textContent = fmt.format(probs[i]);
      result.appendChild(row);
    });
    const why = document.createElement('p');
    why.className = 'nlp-why';
    why.textContent = hits.length ? `Treffer im Lexikon: ${hits.join(', ')}` : 'Keine Lexikon-Treffer: Ergebnis neutral.';
    result.appendChild(why);
  };

  // ---------- Schritte ----------
  let step = -1;
  let tl: gsap.core.Timeline | null = null;
  const views: [number, number, number, [number, number, number]][] = [
    [0, 84, mobile ? 8 : 6.5, [0, 2.3, 0]],
    [8, 80, mobile ? 9 : 7.5, [0, 1.2, 0]],
    [-24, 66, mobile ? 9 : 7.2, [0, 0.7, 0]],
    [-38, 62, mobile ? 13 : 11, [0, 0.3, -2.8]],
    [0, 36, mobile ? 13 : 11, [0, -0.8, -5.6]],
  ];
  const go = (s: number) => {
    tl?.kill();
    step = s;
    const d = ctx.dur;
    const v = views[s];
    orbit.set({ theta: v[0], phi: v[1], radius: v[2], target: { x: v[3][0], y: v[3][1], z: v[3][2] } }, 1.3);
    tl = gsap.timeline();
    // Kacheln
    tiles.forEach((t, i) => {
      gsap.killTweensOf([t.position, t.scale]);
      if (s === 0) {
        t.position.copy(sentence!.position);
        t.scale.setScalar(0.001);
      } else if (s === 1) {
        t.position.copy(sentence!.position);
        t.scale.setScalar(0.4);
        tl!.to(t.position, { x: tilePos[i].x, y: tilePos[i].y, z: tilePos[i].z, duration: d(1), ease: 'back.out(1.4)' }, d(0.2 + i * 0.07));
        tl!.to(t.scale, { x: 1, y: 1, z: 1, duration: d(0.8) }, d(0.2 + i * 0.07));
      } else {
        t.position.copy(tilePos[i]);
        t.scale.setScalar(1);
      }
    });
    const place = bars?.userData.place as ((k: number) => void) | undefined;
    const bk = { k: s >= 3 ? 1 : 0 };
    if (s === 2) tl.to(bk, { k: 1, duration: d(1.2), ease: 'power3.out', onUpdate: () => place?.(bk.k) }, d(0.3));
    place?.(bk.k);
    if (arcMat) arcMat.uniforms.uOpacity.value = 0;
    if (s >= 3 && arcMat) tl.to(arcMat.uniforms.uOpacity, { value: 1, duration: d(1) }, d(0.2));
    const lo = s >= 3 ? 1 : 0;
    [l1, l2].forEach((p) => p && ((p.material as THREE.PointsMaterial).opacity = 0));
    if (netLines) (netLines.material as THREE.LineBasicMaterial).opacity = 0;
    if (lo) {
      tl.to([l1!.material, l2!.material], { opacity: 1, duration: d(0.8), stagger: d(0.3) }, d(0.6));
      tl.to(netLines!.material, { opacity: 0.22, duration: d(1) }, d(0.6));
    }
    outBars.forEach((b, i) => {
      b.scale.y = 0.001;
      if (s === 4) tl!.to(b.scale, { y: Math.max(0.001, probs[i] * 2.4), duration: d(1.2), ease: 'expo.out' }, d(0.5 + i * 0.12));
    });
    labels.forEach((l) => (l.visible = false));
    // Beschriftungen: [Klassen×3, Demo, Schicht1, Schicht2, Vektoren]
    labels.forEach((l, i) => {
      if (i < 4) l.visible = s === 4;
      else if (i < 6) l.visible = s >= 3;
      else l.visible = s === 2;
    });
    if (ctx.reducedMotion) tl.progress(1);
    ctx.invalidate();
  };

  let fontsReady = false;
  let disposed = false;
  const run = (text: string) => {
    const t = text.trim() || PRESETS[0];
    const doIt = () => {
      build(t);
      // Aktuelle Phase mit dem neuen Satz erneut abspielen (Scrollposition bestimmt die Phase)
      go(Math.max(1, step));
    };
    if (fontsReady) doIt();
    else
      document.fonts.ready.then(() => {
        fontsReady = true;
        if (!disposed) doIt();
      });
  };

  input.value = PRESETS[0];
  build(PRESETS[0]);
  go(0);
  document.fonts?.ready.then(() => {
    fontsReady = true;
    if (!disposed && step >= 0) {
      const s = step;
      build(input.value || PRESETS[0]);
      go(s);
    }
  });

  return {
    setStep(i) {
      if (i !== step) go(i);
    },
    replay() {
      if (step >= 0) go(step);
    },
    update(_dt, t) {
      if (arcMat) arcMat.uniforms.uTime.value = t;
    },
    tap() {
      const hit = ctx.pick(tiles);
      if (!hit) return;
      const i = (hit.object as THREE.Mesh).userData.i as number;
      const tile = tiles[i];
      gsap.fromTo(tile.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: ctx.dur(0.6), ease: 'elastic.out(1,.4)' });
      const v = embed(tokens[i]);
      const l = ctx.label(`„${tokens[i]}“ → [${v.slice(0, 3).map((x) => x.toFixed(2)).join(', ')}, …]`, { x: tilePos[i].x, y: tilePos[i].y + 0.45, z: 0 }, 'stage-label--accent');
      labels.push(l);
      window.setTimeout(() => {
        if (disposed) return;
        l.remove();
        labels = labels.filter((x) => x !== l);
      }, 2600);
    },
    hover() {
      ctx.renderer.domElement.style.cursor = ctx.pick(tiles) ? 'pointer' : '';
    },
    dispose() {
      disposed = true;
      tl?.kill();
      clear();
      sharedTileMat?.dispose();
      ctx.renderer.domElement.style.cursor = '';
    },
  };
};
