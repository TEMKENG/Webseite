/**
 * Ultraschallsensoren für die Automotive-Welt.
 *
 * WICHTIG: In den Unterlagen sind keine Öffnungswinkel, Reichweiten oder Einbaupositionen dokumentiert.
 * Alle Werte unten sind daher reine Zeichenparameter (source.kind = 'schematic').
 * Zahlen werden auf der Seite nur angezeigt, wenn source.kind = 'documented' und eine Quelle (ref) angegeben ist.
 * Formatierung ausschließlich über formatAngle()/formatRange().
 */

export type Source = { kind: 'documented'; ref: string; date?: string } | { kind: 'schematic'; note: string };

export interface SensorSpec {
  id: string;
  label: string;
  group: 'front' | 'rear';
  /** Position im Fahrzeugsystem nach ISO 8855: x vorwärts, y links, z oben (m), Ursprung Fahrzeugmitte am Boden. */
  pos: [number, number, number];
  /** Ausrichtung um die Hochachse, positiv = nach links (Grad). */
  yawDeg: number;
  hFovDeg: number;
  vFovDeg: number;
  rangeM: number;
  source?: Source;
}

export interface SensorConfig {
  source: Source;
  sensors: SensorSpec[];
}

// Zeichenparameter (keine technischen Werte): sechs Sensoren je Stoßfänger, typische Anordnung als Prinzipskizze.
const DRAW = { hFov: 70, vFov: 34, range: 2.6 };
const FRONT_X = 2.22;
const REAR_X = -2.22;
const Z = 0.55;
const row = (group: 'front' | 'rear'): SensorSpec[] => {
  const sign = group === 'front' ? 1 : -1;
  const x = group === 'front' ? FRONT_X : REAR_X;
  const layout: [string, number, number, number][] = [
    // Name, y (links +), Δx (Rundung der Ecke), Yaw relativ zur Fahrtrichtung
    ['Außen links', 0.92, -0.22, 62],
    ['Mitte links', 0.58, -0.04, 20],
    ['Innen links', 0.2, 0, 4],
    ['Innen rechts', -0.2, 0, -4],
    ['Mitte rechts', -0.58, -0.04, -20],
    ['Außen rechts', -0.92, -0.22, -62],
  ];
  return layout.map(([name, y, dx, yaw], i) => ({
    id: `${group === 'front' ? 'F' : 'R'}${i + 1}`,
    label: `${group === 'front' ? 'Front' : 'Heck'} ${name}`,
    group,
    pos: [x + sign * dx, group === 'front' ? y : -y, Z],
    yawDeg: group === 'front' ? yaw : 180 + yaw,
    hFovDeg: DRAW.hFov,
    vFovDeg: DRAW.vFov,
    rangeM: DRAW.range,
  }));
};

export const SENSOR_CONFIG: SensorConfig = {
  source: {
    kind: 'schematic',
    note: 'Anzahl, Lage, Öffnungswinkel und Reichweite sind Zeichenparameter, keine Projekt- oder Herstellerwerte.',
  },
  sensors: [...row('front'), ...row('rear')],
};

export function sourceOf(s: SensorSpec, cfg: SensorConfig = SENSOR_CONFIG): Source {
  const src = s.source ?? cfg.source;
  if (src.kind === 'documented' && !src.ref.trim()) throw new Error(`Sensor ${s.id}: dokumentierte Quelle ohne ref`);
  return src;
}

const deg = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

/** Einzige Stelle, an der Winkelzahlen entstehen dürfen. */
export function formatAngle(s: SensorSpec, which: 'h' | 'v'): string {
  if (sourceOf(s).kind !== 'documented') return which === 'h' ? 'α_h' : 'α_v';
  return `${deg.format(which === 'h' ? s.hFovDeg : s.vFovDeg)} °`;
}

export function formatRange(s: SensorSpec): string {
  if (sourceOf(s).kind !== 'documented') return 'r';
  return `${deg.format(s.rangeM)} m`;
}

export function isDocumented(s: SensorSpec): boolean {
  return sourceOf(s).kind === 'documented';
}

/** ISO 8855 (x vor, y links, z oben) → Three.js-Szene (Front zeigt nach -z, y oben). */
export function isoToThree(p: [number, number, number]): [number, number, number] {
  return [-p[1], p[2], -p[0]];
}
