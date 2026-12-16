/**
 * Inhalte der Story-Kapitel. Einzige Quelle für Text links und Phasen der 3D-Bühne rechts.
 * Regeln: Fakten nur aus lebenslauf.yml (bzw. öffentlich sichtbaren eigenen Repositories),
 * Visualisierungen ohne Beleg tragen kind 'sim'. Keine erfundenen Ergebnisse oder Kennzahlen.
 * Aus dieser Datei erzeugt scripts/gen-story.mjs das statische HTML in index.html.
 */

export type Kind = 'real' | 'sim';

export const captions = {
  pruning: 'Pruning entfernt einzelne Verbindungen im Netz.',
  asterics: 'Die Oberfläche verbindet Bildquelle, Filter und Ausgabe.',
  embedding: 'Ähnliche Bilder bilden Gruppen im Merkmalsraum.',
  lidar: 'Messpunkte umreißen das erfasste Fahrzeug.',
  aaru: 'Die Kurven zeigen zwei beispielhafte Messverläufe.',
  hil: 'Prüfstand und Fahrzeugmodell bilden einen Testkreis.',
  portal: 'Immobilie und Partnerdaten im CRM-Portal.',
  phone: 'Zwei Abläufe für Mietverwaltung und Telefonie.',
  mentoring: 'Gemeinsam am Bildschirm Python-Code besprechen.',
};

export type SceneId = keyof typeof captions;
type Link = { label: string; href: string };
const resources: Partial<Record<SceneId, Link[]>> = {
  asterics: [
    { label: 'Quellcode auf GitHub', href: 'https://github.com/hsa-ees/asterics/blob/master/tools/as-automatics/main_gui.py' },
    { label: 'Demo auf YouTube', href: 'https://www.youtube.com/watch?v=KgFjAnue5lo' },
  ],
  portal: [
    { label: 'Partnerportal', href: 'https://dkameniimmo.zite.so/' },
  ],
  mentoring: [
    { label: 'ECM e.V.', href: 'https://ecm-initiative.com/' },
    { label: 'Kaba e.V.', href: 'https://www.kaba-ev.de/' },
  ],
};

export interface Phase {
  scene: SceneId;
  links?: Link[];
  label: string; // kurze Phasenrolle: Ausgangspunkt, Problem, Prozess, Werkzeuge, Lösung
  title: string;
  text: string;
  kind: Kind;
  tech?: string[];
  bullets?: string[];
}

export interface Chapter {
  id: 'studium' | 'industrie' | 'ki-automation';
  world: 'journey';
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
  note?: string;
}


function milestone(scene: SceneId, label: string, title: string, text: string, ...tech: string[]): Phase {
  return { scene, links: resources[scene], label, title, text, kind: 'real', tech };
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'studium', world: 'journey', no: 'A', kicker: 'Studium', title: 'Wie lernt ein Netz mit weniger Rechenleistung?',
    org: [{ name: 'Universität Augsburg', href: 'https://www.uni-augsburg.de/' }, { name: 'TH Augsburg', href: 'https://www.tha.de/' }],
    role: 'B.Sc. Informatik · M.Sc. Informatik mit Schwerpunkt Data Science',
    time: '10/2016 – 09/2022', accent: 'var(--ice)',
    intro: 'Im Bachelor untersuchte ich, wie sich Bildmodelle verkleinern lassen. Im Master ging es darum, welche Merkmale Bilder vergleichbar machen.',
    phases: [
      milestone('pruning', 'Bachelor · 2016–2020', 'Kompaktere Bildmodelle', 'Ich untersuchte zwei Wege, den Rechenaufwand von Faltungsnetzen zu senken. Pruning entfernt entbehrliche Verbindungen, Quantisierung reduziert die Genauigkeit der gespeicherten Werte.', 'CNN', 'Pruning', 'Quantisierung'),
      milestone('asterics', 'Studienprojekt · 2020–2022', 'ASTERICS-GUI für Bildverarbeitung', 'Für die Entwicklung hardwarebeschleunigter Bildverarbeitung brauchte es einen einfacheren Zugang. Ich entwickelte die grafische Oberfläche ASTERICS-GUI mit PyQt.', 'Python', 'PyQt'),
      milestone('embedding', 'Masterarbeit · 2022', 'Ähnlichkeit messbar machen', 'Für die Klassifikation industrieller Bilddaten nutzte ich Deep Metric Learning. Das Netz lernt, ähnliche Bilder als benachbarte Punkte in einem Merkmalsraum abzulegen.', 'Computer Vision', 'Deep Metric Learning'),
    ],
  },
  {
    id: 'industrie', world: 'journey', no: 'B', kicker: 'Industrie', title: 'Vom Messpunkt zum automatisierten Test',
    org: [{ name: 'e:fs TechHub GmbH', href: 'https://efs-techhub.com/' }, { name: 'VAIVA GmbH', href: 'https://vaiva.io/' }],
    role: 'Praktikum und Werkstudium · Entwickler Virtuelle Probefahrt', time: 'Seit April 2020', accent: 'var(--story-lidar)',
    intro: 'Parallel zum Studium wechselte ich von Bildern zu räumlichen Sensordaten. Bei VAIVA nutze ich Simulationen, um reale Hardware reproduzierbar zu testen.',
    phases: [
      milestone('lidar', 'e:fs · 04/2020 – 10/2021', 'LiDAR-Punktwolken aufbereiten', 'Für die Segmentierung von LiDAR-Daten entwickelte ich Pipelines zur Datenkennzeichnung. Ich segmentierte die Punktwolken mit Deep Learning und optimierte digitale Stadtmodelle mit FME.', 'Python', 'LiDAR', 'FME'),
      milestone('aaru', 'VAIVA · 02/2022 – 06/2022', 'Messdaten sichtbar machen', 'Als Werkstudent entwickelte ich für AARU ein Werkzeug zur Visualisierung von Messdaten. Über die grafische Oberfläche lassen sich Messverläufe untersuchen.', 'Qt', 'C++'),
      milestone('hil', 'VAIVA · seit 06/2022', 'Über 90 % der HiL-Tests automatisiert', 'Am Hardware-in-the-Loop-Prüfstand kosteten wiederkehrende Radar- und Ultraschalltests viel Zeit. Ich integrierte Simulationen mit FEP und VTD und automatisierte die Prüfabläufe mit C/C++, JSON und Python.', 'FEP', 'VTD', 'C/C++', 'Python'),
    ],
  },
  {
    id: 'ki-automation', world: 'journey', no: 'C', kicker: 'Praxis & Ehrenamt', title: 'Mietverwaltung und Mentoring',
    org: [{ name: 'Kameni Immo GmbH', href: 'https://www.kameni-immo.com/' }],
    role: 'Digitalisierung im Nebenerwerb · Ehrenamt', time: 'Seit über vier Jahren bei Kameni Immo', accent: 'var(--ice)',
    intro: 'Auch in der Mietverwaltung wiederholen sich viele Schritte. Ich verbinde Webseiten, Telefonie und interne Abläufe und gebe mein Wissen in Vereinen weiter.',
    phases: [
      milestone('portal', 'Kameni Immo', 'Ein Portal für Partner', 'Für die Zusammenarbeit mit Partnern entwickelte ich die Website und das CRM-Portal weiter. Die Umsetzung des Codes übernahmen Claude und Codex nach meinen Vorgaben.', 'Claude', 'Codex', 'Zite'),
      milestone('phone', 'Kameni Immo', 'Mietverwaltung und Telefonie automatisieren', 'Für wiederkehrende Aufgaben der Mietverwaltung erstellte ich n8n-Workflows, die bei Hostinger mit Docker laufen. Telefonieprozesse automatisierte ich mit Make und Sipgate.', 'n8n', 'Docker', 'Make', 'Sipgate'),
      milestone('mentoring', 'Ehrenamt', 'Python und Machine Learning vermitteln', 'Seit September 2022 unterrichte ich bei ECM e.V. Python und begleite Projekte zur Bildverarbeitung sowie Abschlussarbeiten zu Machine Learning. Seit September 2023 unterstütze ich soziale Aktivitäten bei Kaba e.V. in Ingolstadt.'),
    ],
  },
];
