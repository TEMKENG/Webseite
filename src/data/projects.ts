interface Project {
  id: string;
  title: string;
  repoUrl: string;
  language: string;
  stack: string[];
  problem: string;
  solution: string;
}

export const GITHUB_PROJECTS: Project[] = [
  {
    id: 'net-trainer-2048', title: 'Wie lernt ein Netz 2048?', language: 'Python', stack: ['PyTorch', 'Docker', 'MCP'],
    problem: 'Welche Spielstrategie liefert die besten Trainingsdaten?',
    solution: 'Die App trainiert ein Netz mit Spielzügen von Menschen, Heuristiken oder KI-Agenten. Eine 3D-Ansicht macht Trainingsläufe mit verschiedenen Hyperparametern vergleichbar.',
  },
  {
    id: 'zuhause', title: 'Der Tag auf einem Tablet', language: 'Python', stack: ['SQLite'],
    problem: 'Wetter, Routinen und Erinnerungen verteilen sich auf mehrere Apps.',
    solution: 'Ein lokales Dashboard bündelt sie im Tagesüberblick und gibt Hinweise zum Lüften.',
  },
  {
    id: 'n8n-local', title: 'Lokale Workflows absichern', language: 'Python', stack: ['Docker Compose', 'PostgreSQL'],
    problem: 'Ein fehlgeschlagenes Update kann Automatisierungen unterbrechen.',
    solution: 'Das Windows-Setup automatisiert Updates und Backups für n8n und ermöglicht die Rückkehr zur vorherigen Version.',
  },
  {
    id: 'quickrec-app', title: 'Meetings offline transkribieren', language: 'JavaScript', stack: ['Windows'],
    problem: 'Besprechungen sollen sich ohne Cloud-Dienst dokumentieren lassen.',
    solution: 'QuickRec nimmt Bildschirm, Kamera und Ton gemeinsam auf und transkribiert die Sitzung lokal.',
  },
].map(project => ({ ...project, repoUrl: 'https://github.com/TEMKENG/' + project.id }));
