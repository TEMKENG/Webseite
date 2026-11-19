/**
 * Texte der Kompetenz-Welten. Regel: "real" nur mit Beleg aus dem Lebenslauf,
 * alles andere ist "sim" (illustrative Darstellung). Keine erfundenen Kennzahlen.
 */

export type Kind = 'real' | 'sim';

export interface StepMeta {
  title: string;
  text: string;
  kind: Kind;
}

export interface Evidence {
  label: string;
  href: string;
}

export interface WorldMeta {
  id: 'automotive' | 'vision' | 'nlp' | 'lifecycle';
  letter: string;
  name: string;
  short: string;
  kicker: string;
  title: string;
  lead: string;
  badge: string;
  hint: string;
  ariaLabel: string;
  steps: StepMeta[];
  evidence: Evidence[];
  evidenceNote: string;
}

export const WORLDS: WorldMeta[] = [
  {
    id: 'automotive',
    letter: 'A',
    name: 'Automotive Engineering',
    short: 'Ultraschall · HiL',
    kicker: 'Praxis · VAIVA GmbH',
    title: 'Ultraschall-Sensorik am Fahrzeug',
    lead: 'Erfassungsbereiche von Ultraschallsensoren als transparente 3D-Sektoren: Position, Ausrichtung, Öffnungswinkel und Überschneidungen.',
    badge: 'Schematisch · keine Herstellerwerte',
    hint: 'Ziehen zum Drehen · Sensor antippen',
    ariaLabel: 'Fahrzeug mit Ultraschallsensoren und ihren Erfassungssektoren, schematisch',
    steps: [
      { title: 'Sensorpositionen', text: 'In dieser Skizze beispielhaft je sechs Sensoren in Front- und Heckstoßfänger. Die Pfeile zeigen die Ausrichtung jedes Sensors.', kind: 'sim' },
      { title: 'Erfassungssektoren', text: 'Jeder Sensor erfasst einen räumlichen Sektor vor sich. Hier als transparentes Volumen mit Entfernungsringen.', kind: 'sim' },
      { title: 'Öffnungswinkel', text: 'Winkelbögen markieren den horizontalen (α_h) und vertikalen (α_v) Öffnungswinkel. Konkrete Gradzahlen sind nicht dokumentiert und werden deshalb nicht angezeigt.', kind: 'sim' },
      { title: 'Überschneidungen', text: 'Wo sich Sektoren benachbarter Sensoren überlagern, leuchtet die Fläche heller. Das zeigt das Prinzip der Überlappung, keine reale Abdeckung.', kind: 'sim' },
      { title: 'Einzelsensor', text: 'Einen Sensor in der Szene oder in der Liste wählen: Sein Sektor wird hervorgehoben, die übrigen treten zurück.', kind: 'sim' },
    ],
    evidence: [
      { label: 'Toolkette für Radar- und Ultraschallsensoren am HiL-Prüfstand (VAIVA)', href: '#erfahrung' },
      { label: 'Sensormodelle und Sensoranbindungen in C++/Python (FEP, VTD)', href: '#erfahrung' },
    ],
    evidenceNote:
      'Anzahl, Lage, Öffnungswinkel und Reichweite der Sensoren sind Zeichenparameter, keine Projekt- oder Herstellerwerte. Gradangaben erscheinen erst mit dokumentierten Werten.',
  },
  {
    id: 'vision',
    letter: 'B',
    name: 'Computer Vision',
    short: 'Bildklassifikation',
    kicker: 'Studium · Master- und Bachelorarbeit',
    title: 'Der Weg eines Bildes durch ein CNN',
    lead: 'Ein Bauteilbild wird gefiltert, zu Merkmalskarten verdichtet, klassifiziert, bewertet und für den Einsatz komprimiert.',
    badge: 'Beispielbild und Werte illustrativ',
    hint: 'Ziehen zum Drehen · Pixel antippen',
    ariaLabel: 'Bildklassifikation als 3D-Pipeline vom Eingangsbild bis zum komprimierten Modell',
    steps: [
      { title: 'Bild als Input', text: 'Ein prozedural erzeugtes Bauteil (Flansch mit Kratzer) als Pixelraster. Höhe und Helligkeit entsprechen dem Grauwert.', kind: 'sim' },
      { title: 'Feature Extraction', text: 'Ein 3×3-Kernel wandert über das Bild. Die erste Merkmalskarte wird hier tatsächlich im Browser berechnet (Sobel-Kantenfilter).', kind: 'sim' },
      { title: 'Netzwerkschichten', text: 'Faltung und Pooling verdichten das Bild schrittweise zu immer kleineren, tieferen Merkmalskarten.', kind: 'sim' },
      { title: 'Klassifikation', text: 'Die Merkmale fließen in eine vollständig verbundene Schicht, Softmax liefert Klassenwahrscheinlichkeiten. Beispielwerte.', kind: 'sim' },
      { title: 'Model Evaluation', text: 'Eine Konfusionsmatrix vergleicht Vorhersage und Wahrheit. Praxisbezug: Bewertung verschiedener Netzarchitekturen in der Masterarbeit. Matrix und Werte illustrativ.', kind: 'sim' },
      { title: 'Deployment', text: 'Pruning entfernt schwache Verbindungen, Quantisierung speichert Gewichte mit weniger Bit. Beides war Thema der Bachelorarbeit, die Darstellung ist schematisch.', kind: 'real' },
    ],
    evidence: [
      { label: 'Masterarbeit: Klassifikation industrieller Bilddaten, Deep Metric Learning', href: '#projekte' },
      { label: 'Bachelorarbeit: ressourceneffizientes CNN mit Pruning und Quantisierung', href: '#projekte' },
      { label: 'Studienprojekt ASTERICS: Systemgenerator und GUI für hardwarebeschleunigte Bildverarbeitung', href: '#projekte' },
    ],
    evidenceNote: 'Bild, Klassen und alle Zahlenwerte sind Beispiele zur Veranschaulichung, keine Projektdaten oder Messergebnisse.',
  },
  {
    id: 'nlp',
    letter: 'C',
    name: 'NLP',
    short: 'Textklassifikation',
    kicker: 'Kenntnisse · Darstellung illustrativ',
    title: 'Vom Satz zur Klasse',
    lead: 'Eigener Satz rein, Tokens raus: Repräsentation, Verarbeitung im Netz und Klassenergebnis, Schritt für Schritt im Raum.',
    badge: 'Demo: Stichwort-Lexikon, kein echtes Modell',
    hint: 'Satz eingeben · Token antippen',
    ariaLabel: 'Textklassifikation als 3D-Ablauf von der Eingabe über Tokens und Vektoren bis zur Klasse',
    steps: [
      { title: 'Texteingabe', text: 'Ein Satz wird eingegeben. Alles läuft im Browser, nichts wird gesendet.', kind: 'sim' },
      { title: 'Tokenisierung', text: 'Der Satz zerfällt in Tokens: Wörter, Zahlen und Satzzeichen.', kind: 'sim' },
      { title: 'Textrepräsentation', text: 'Jedes Token wird zu einem Zahlenvektor. Hier deterministisch aus einem Hash erzeugt, nicht gelernt.', kind: 'sim' },
      { title: 'Neuronales Netz', text: 'Aufmerksamkeitslinien verbinden Tokens miteinander, Schichten verdichten die Information.', kind: 'sim' },
      { title: 'Klassifikation', text: 'Ergebnis als Wahrscheinlichkeiten je Klasse. Entschieden wird hier per Stichwort-Lexikon, transparent nachvollziehbar.', kind: 'sim' },
    ],
    evidence: [{ label: 'Kompetenz: Textklassifikation mit LLMs', href: '#kompetenzen' }],
    evidenceNote: 'Kenntnisse in Textklassifikation mit LLMs. Die Szene ist eine illustrative Demo ohne echtes Modell und ohne Projektdaten.',
  },
  {
    id: 'lifecycle',
    letter: 'D',
    name: 'ML-Lifecycle',
    short: 'Entwicklung bis Einsatz',
    kicker: 'Studium & Praxis',
    title: 'Development → Training → Evaluation → Deployment',
    lead: 'Daten zirkulieren durch alle vier Phasen. Jede Station zeigt, wo dafür praktische Erfahrung besteht.',
    badge: 'Prinzipdarstellung',
    hint: 'Ziehen zum Drehen · Station antippen',
    ariaLabel: 'Kreislauf des Machine-Learning-Lebenszyklus mit vier Stationen',
    steps: [
      { title: 'Überblick', text: 'Ein geschlossener Kreislauf: Erkenntnisse aus dem Einsatz fließen zurück in die Entwicklung.', kind: 'sim' },
      { title: 'Development', text: 'Daten aufbereiten und labeln: Data-Labeling-Pipelines für LiDAR-Punktwolken (e:fs TechHub) und Aufbereitung industrieller Bilddaten (Masterarbeit).', kind: 'real' },
      { title: 'Training', text: 'Deep Metric Learning zur Reduzierung des Trainingsdatenbedarfs (Masterarbeit), Segmentierung von LiDAR-Punktwolken mit Deep Learning (e:fs TechHub), CNN (Bachelorarbeit).', kind: 'real' },
      { title: 'Evaluation', text: 'Bewertung verschiedener neuronaler Netzarchitekturen (Masterarbeit).', kind: 'real' },
      { title: 'Deployment', text: 'Modelle für den Einsatz verkleinern und beschleunigen: Pruning und Quantisierung (Bachelorarbeit). Verwandt: hardwarebeschleunigte Bildverarbeitung mit einem Systemgenerator (Studienprojekt ASTERICS).', kind: 'real' },
    ],
    evidence: [
      { label: 'e:fs TechHub: Data-Labeling-Pipelines, LiDAR-Segmentierung', href: '#erfahrung' },
      { label: 'Master- und Bachelorarbeit, Studienprojekt ASTERICS', href: '#projekte' },
    ],
    evidenceNote: 'Der Kreislauf ist eine Prinzipdarstellung. Die Stationstexte nennen nur belegte Erfahrungen, keine Kennzahlen.',
  },
];
