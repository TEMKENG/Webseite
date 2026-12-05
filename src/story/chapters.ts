/**
 * Inhalte der Story-Kapitel. Einzige Quelle für Text links und Phasen der 3D-Bühne rechts.
 * Regeln: Fakten nur aus lebenslauf.yml (bzw. öffentlich sichtbaren eigenen Repositories),
 * Visualisierungen ohne Beleg tragen kind 'sim'. Keine erfundenen Ergebnisse oder Kennzahlen.
 * Aus dieser Datei erzeugt scripts/gen-story.mjs das statische HTML in index.html.
 */

export type Kind = 'real' | 'sim';

export interface Phase {
  label: string; // kurze Phasenrolle: Ausgangspunkt, Problem, Prozess, Werkzeuge, Lösung
  title: string;
  text: string;
  kind: Kind;
  tech?: string[];
  bullets?: string[];
}

export interface Chapter {
  id: 'studium' | 'efs' | 'vaiva' | 'kameni' | 'nlp';
  world: 'vision' | 'lidar' | 'vaiva' | 'automation' | 'nlp';
  no: string;
  kicker: string;
  title: string;
  org: { name: string; href?: string }[];
  role: string;
  time: string;
  place?: string;
  accent: string;
  intro: string;
  phases: Phase[];
  extra?: { title: string; items: string[] };
  links?: { label: string; href: string }[];
  note?: string;
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'studium',
    world: 'vision',
    no: '01',
    kicker: 'Studium · Bildverarbeitung',
    title: 'Vom Pixel zur Entscheidung',
    org: [
      { name: 'Universität Augsburg', href: 'https://www.uni-augsburg.de/' },
      { name: 'Technische Hochschule Augsburg', href: 'https://www.tha.de/' },
    ],
    role: 'B.Sc. Informatik (Nebenfach Mathematik) · M.Sc. Informatik (Vertiefung Data Science)',
    time: '10/2016 bis 09/2022',
    place: 'Augsburg',
    accent: 'var(--story-vision)',
    intro:
      'Abschlussarbeiten und Studienprojekte rund um Bildverarbeitung und neuronale Netze: Bilddaten aufbereiten, Architekturen bewerten, mit weniger Trainingsdaten auskommen und Netze für den Einsatz verkleinern.',
    phases: [
      {
        label: 'Ausgangspunkt',
        title: 'Industrielle Bilddaten',
        text: 'Masterarbeit: Klassifikation industrieller Bilddaten. Die Bilder werden zuerst für das Training neuronaler Netze aufbereitet. Rechts ein prozedural erzeugtes Beispielbauteil.',
        kind: 'real',
        tech: ['Computer Vision', 'Bildverarbeitung'],
      },
      {
        label: 'Prozess',
        title: 'Merkmale extrahieren',
        text: 'Ein 3×3-Kernel wandert über das Bild. Die Kantenkarte rechts wird tatsächlich im Browser berechnet (Sobel-Filter). Im Studienprojekt entstanden Werkzeuge für hardwarebeschleunigte Bild- und Videoverarbeitung.',
        kind: 'sim',
        tech: ['Python', 'PyQt (ASTERICS-GUI)'],
      },
      {
        label: 'Prozess',
        title: 'Netzwerkschichten',
        text: 'Faltung und Pooling verdichten das Bild zu immer kleineren, tieferen Merkmalskarten. In der Masterarbeit wurden verschiedene Netzarchitekturen bewertet.',
        kind: 'real',
        tech: ['CNNs', 'Deep Learning'],
      },
      {
        label: 'Problem',
        title: 'Weniger Trainingsdaten',
        text: 'Kernfrage der Masterarbeit: Wie lässt sich der Bedarf an Trainingsdaten reduzieren? Ansatz: Deep Metric Learning. Rechts die Klassifikation mit Beispielwerten.',
        kind: 'real',
        tech: ['Deep Metric Learning'],
      },
      {
        label: 'Prozess',
        title: 'Bewerten',
        text: 'Vorhersage gegen Wahrheit: Eine Konfusionsmatrix zeigt, wo das Modell verwechselt. Matrix und Werte sind illustrativ, keine Messergebnisse.',
        kind: 'sim',
      },
      {
        label: 'Lösung',
        title: 'Klein und schnell für den Einsatz',
        text: 'Bachelorarbeit: ein ressourceneffizientes CNN für große Bildmengen. Pruning reduziert den Speicherbedarf, Quantisierung beschleunigt die Inferenz.',
        kind: 'real',
        tech: ['Pruning', 'Quantisierung'],
      },
    ],
    links: [
      { label: 'ASTERICS-GUI auf GitHub', href: 'https://github.com/hsa-ees/asterics/blob/master/tools/as-automatics/main_gui.py' },
      { label: 'ASTERICS-GUI im Video', href: 'https://www.youtube.com/watch?v=KgFjAnue5lo' },
    ],
  },
  {
    id: 'efs',
    world: 'lidar',
    no: '02',
    kicker: 'Werkstudent | Praktikum',
    title: 'Punktwolken verstehen',
    org: [{ name: 'e:fs TechHub GmbH', href: 'https://efs-techhub.com/' }],
    role: 'Werkstudent | Praktikum',
    time: '04/2020 bis 10/2021',
    place: 'Gaimersheim',
    accent: 'var(--story-lidar)',
    intro: 'LiDAR-Punktwolken vom Rohdatensatz bis zum segmentierten Ergebnis, dazu die Optimierung digitaler Stadtmodelle.',
    phases: [
      {
        label: 'Ausgangspunkt',
        title: 'Rohe Punktwolke',
        text: 'Ein LiDAR-Scan liefert Millionen unsortierter 3D-Punkte, noch ohne Bedeutung. Rechts eine prozedural erzeugte Straßenszene.',
        kind: 'sim',
        tech: ['LiDAR'],
      },
      {
        label: 'Prozess',
        title: 'Data-Labeling-Pipeline',
        text: 'Aufbau von Data-Labeling-Pipelines für die Verarbeitung von LiDAR-Punktwolken: Punkte erhalten Klassen, aus Rohdaten werden Trainingsdaten.',
        kind: 'real',
        tech: ['Data-Labeling-Pipelines'],
      },
      {
        label: 'Werkzeuge',
        title: 'Segmentierung mit Deep Learning',
        text: 'Segmentierung von LiDAR-Punktwolken mit Deep-Learning-Verfahren: Das Netz ordnet jedem Punkt eine Klasse zu.',
        kind: 'real',
        tech: ['Deep Learning', 'Segmentierung'],
      },
      {
        label: 'Lösung',
        title: 'Digitales Stadtmodell',
        text: 'Optimierung digitaler Stadtmodelle mit der FME Software Suite: aus Punkten werden saubere Gebäudekörper.',
        kind: 'real',
        tech: ['FME Software Suite'],
      },
    ],
  },
  {
    id: 'vaiva',
    world: 'vaiva',
    no: '03',
    kicker: 'Werkstudent → Entwickler Virtuelle Probefahrt',
    title: 'Vom Unfall zur virtuellen Probefahrt',
    org: [{ name: 'VAIVA GmbH', href: 'https://vaiva.io/' }],
    role: 'Werkstudent (02/2022 bis 06/2022) · Entwickler Virtuelle Probefahrt (seit 06/2022)',
    time: '02/2022 bis heute',
    place: 'Gaimersheim',
    accent: 'var(--ice)',
    intro:
      'Ein Problem wird schrittweise analysiert, in eine virtuelle Testumgebung übertragen und am Hardware-in-the-Loop-Prüfstand automatisiert getestet. Die Szenen sind illustrativ, die Tätigkeiten belegt.',
    phases: [
      {
        label: 'Ausgangspunkt',
        title: 'Unfall- und Normalfahrdaten',
        text: 'Als Werkstudent: Analyse nationaler und internationaler Unfall- und Normalfahrdaten und grafische Aufbereitung der Ergebnisse. Für das AARU-Projekt (Audi Accident Research Unit) entstanden Qt-Tools zur Visualisierung.',
        kind: 'real',
        tech: ['Python', 'Qt C++', 'Datenanalyse'],
        bullets: ['Entwicklung und Wartung von Python-Skripten und -Bibliotheken.'],
      },
      {
        label: 'Prozess',
        title: 'Rekonstruktion als Simulation',
        text: 'Aus dem Szenario wird eine technische 3D-Repräsentation und daraus eine virtuelle Testumgebung. Simulationskomponenten wie Sensormodelle, Sensoranbindungen und Simulationsframeworks entstehen in C++ und Python auf Basis von FEP und VTD.',
        kind: 'real',
        tech: ['C++', 'Python', 'Virtual Test Drive (VTD)', 'Functional Engineering Platform (FEP)'],
      },
      {
        label: 'Werkzeuge',
        title: 'Ultraschallsensorik',
        text: 'Ultraschallsensoren erfassen Objekte und Personen im Umfeld. Sichtbar: Positionen, Erfassungsrichtungen, räumliche Sektoren und Öffnungswinkel. Entwickelt wurde eine Toolkette, die den Testprozess für Radar- und Ultraschallsensoren am HiL-Prüfstand beschleunigt.',
        kind: 'real',
        tech: ['Hardware-in-the-Loop', 'Radar', 'Ultraschall'],
      },
      {
        label: 'Lösung',
        title: 'Automatisiert am Prüfstand',
        text: 'Automatisierungslösungen auf Basis von C/C++ und JSON: über 90 % der HiL-Tests laufen automatisiert. Dazu kommen Integration und Test der Simulationen am HiL sowie Wartung der Toolketten für Sensoreinspeisung und virtuelle Testumgebung.',
        kind: 'real',
        tech: ['C/C++', 'JSON', 'Testautomatisierung'],
        bullets: [
          'Automatisierung von Tests und wiederkehrenden Prüfabläufen am HiL mit Python und C/C++.',
          'Analyse und Optimierung bestehender HiL-Prozesse, Aufnahme und Bewertung technischer und funktionaler Anforderungen.',
        ],
      },
    ],
    extra: {
      title: 'Zusammenarbeit',
      items: [
        'Abstimmung mit Tier-1-Zulieferern zu Testschnittstellen für Sensoren.',
        'Koordination, fachliche Unterstützung und Review der Arbeitsergebnisse von Kolleginnen und Kollegen zur Sicherstellung von Qualität und Prozesskonformität.',
        'Abstimmung, Priorisierung und Koordination von Aktivitäten und Sprint-Tickets mit den Product Ownern.',
      ],
    },
    note: 'Anzahl, Lage, Öffnungswinkel und Reichweite der Sensoren sind schematisch, keine Projekt- oder Herstellerwerte.',
  },
  {
    id: 'kameni',
    world: 'automation',
    no: '04',
    kicker: 'Nebenberufliche Tätigkeit',
    title: 'Abläufe, die sich selbst erledigen',
    org: [{ name: 'Kameni Immo GmbH', href: 'https://www.kameni-immo.com/' }],
    role: 'Automatisierung & Digitalisierung (Nebentätigkeit)',
    time: 'seit mehr als 4 Jahren',
    accent: 'var(--ice)',
    intro: 'Parallel zur Hauptbeschäftigung: Telefonie, Formulare und Daten werden über Workflow-Plattformen verbunden, Webseiten und Portale entstehen mit KI-Unterstützung.',
    phases: [
      {
        label: 'Ausgangspunkt',
        title: 'Viele Kanäle',
        text: 'Anrufe, Formulare und Datensätze kommen aus unterschiedlichen Quellen. Die Telefonanlage wurde mit Make und Sipgate automatisiert.',
        kind: 'real',
        tech: ['Make', 'Sipgate', 'Fillout'],
      },
      {
        label: 'Prozess',
        title: 'Workflows verbinden',
        text: 'Prozessautomatisierung mit n8n, Make und Zite, Betrieb von n8n mit Docker. Kleine Skripte und digitale Workflows beschleunigen Arbeitsabläufe. No-Code- und Low-Code-Plattformen wie Fillout und Airtable werden verknüpft, ClickUp ist im Arbeitsalltag im Einsatz.',
        kind: 'real',
        tech: ['n8n', 'Docker', 'Zite', 'Airtable', 'ClickUp'],
      },
      {
        label: 'Lösung',
        title: 'Webseiten und CRM-Portal',
        text: 'Webseiten entstehen mit KI-Unterstützung durch Claude und Codex, ohne manuelle Code-Implementierung. Die Webseite für Partner und das CRM-Portal werden weiterentwickelt.',
        kind: 'real',
        tech: ['Claude', 'Codex', 'CRM'],
      },
    ],
    links: [
      { label: 'Beispiel: dkameniimmo.zite.so', href: 'https://dkameniimmo.zite.so/' },
      { label: 'Eigenes Projekt: n8n-local (Docker Compose, PostgreSQL)', href: 'https://github.com/temkeng/n8n-local' },
    ],
  },
  {
    id: 'nlp',
    world: 'nlp',
    no: '05',
    kicker: 'Kenntnisse · illustrative Demo',
    title: 'Vom Satz zur Klasse',
    org: [],
    role: 'Textklassifikation mit LLMs',
    time: '',
    accent: 'var(--ice)',
    intro: 'Wie aus einem Satz eine Klassenentscheidung wird. Die Szene ist eine Demo mit transparentem Stichwort-Lexikon, kein echtes Modell und keine Projektdaten.',
    phases: [
      { label: 'Ausgangspunkt', title: 'Texteingabe', text: 'Ein Satz kommt herein. Optional können Sie unten einen eigenen eingeben, er bleibt im Browser.', kind: 'sim' },
      { label: 'Prozess', title: 'Tokenisierung', text: 'Der Satz zerfällt in Tokens: Wörter, Zahlen und Satzzeichen.', kind: 'sim' },
      { label: 'Prozess', title: 'Repräsentation', text: 'Jedes Token wird zu einem Zahlenvektor, hier deterministisch aus einem Hash statt gelernt.', kind: 'sim' },
      { label: 'Werkzeuge', title: 'Neuronales Netz', text: 'Aufmerksamkeitslinien verbinden Tokens, Schichten verdichten die Information.', kind: 'sim', tech: ['LLMs', 'Python', 'Jupyter Notebook'] },
      { label: 'Lösung', title: 'Klassifikation', text: 'Wahrscheinlichkeiten je Klasse. Entschieden wird per Stichwort-Lexikon, nachvollziehbar statt Black Box.', kind: 'sim' },
    ],
  },
];
