# Hinweise für alle Coding-Agenten

Gilt für das gesamte Repository.

1. **Zuerst [`agent.md`](agent.md) lesen.** Sie ist die kompakte Repository-Landkarte und der Architektur-Einstieg. Nicht routinemäßig die gesamte Codebasis erneut ausgeben oder analysieren.
2. Aktualität mit Git-Status und den seit der letzten Pflege geänderten Dateien prüfen. Danach nur die für den Auftrag relevanten Quelldateien und direkten Schnittstellen lesen. Bei Widersprüchen gilt der tatsächliche Code; die Zusammenfassung korrigieren. Eine ausdrücklich verlangte neue Tiefenprüfung nicht als bereits erledigt behaupten.
3. **Bei jeder Änderung an Code, Markup/Inhalten, Styles, Konfiguration, Build oder Tests `agent.md` im selben Änderungssatz aktualisieren.** Betroffene Zuständigkeiten, Datenflüsse, Verträge und Prüfbefehle nachführen. Wenn die Architektur gleich bleibt, den kurzen Abschnitt „Letzte Pflege“ aktualisieren. Kein Code-Commit ohne diese Pflege.
4. **Develop-first-Workflow:** Neue `feature/*`, `fix/*` und `docs/*`-Branches vom aktuellen `origin/develop` abzweigen. Änderungen per Pull Request zurück nach `develop`; erst danach erfolgt die Veröffentlichung über einen separaten PR **`develop → main`**. Kein Feature-PR direkt nach `main`, keine direkten Entwicklungscommits auf `develop`/`main`, außer der Nutzer verlangt ausdrücklich eine Ausnahme. Bestehende Feature-Branches dürfen `develop` per Merge nachziehen; keine unnötigen Rebases/Force-Pushes.
5. Die Abschluss-Checkliste in `agent.md` ist verbindlich. Keine bestehenden Nutzeränderungen verwerfen oder ungefragt mitcommitten. Push, PR, Merge und Release nur im beauftragten Umfang; die Erstellung eines PR ist keine Freigabe für dessen automatischen Merge.

Details gehören nur in `agent.md` bzw. die dort verlinkten Dokumente, nicht als zweite vollständige Zusammenfassung in diese Datei. Die Landkarte knapp halten; kein wachsendes Sitzungsprotokoll.
