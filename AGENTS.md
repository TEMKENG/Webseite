# Hinweise für alle Coding-Agenten

Gilt für das gesamte Repository.

1. **Zuerst [`agent.md`](agent.md) lesen.** Sie ist die kompakte Repository-Landkarte und der Architektur-Einstieg. Nicht routinemäßig die gesamte Codebasis erneut ausgeben oder analysieren.
2. Aktualität mit Git-Status und den seit der letzten Pflege geänderten Dateien prüfen. Danach nur die für den Auftrag relevanten Quelldateien und direkten Schnittstellen lesen. Bei Widersprüchen gilt der tatsächliche Code; die Zusammenfassung korrigieren. Eine ausdrücklich verlangte neue Tiefenprüfung nicht als bereits erledigt behaupten.
3. **Bei jeder Änderung an Code, Markup/Inhalten, Styles, Konfiguration, Build oder Tests `agent.md` im selben Änderungssatz aktualisieren.** Betroffene Zuständigkeiten, Datenflüsse, Verträge und Prüfbefehle nachführen. Wenn die Architektur gleich bleibt, den kurzen Abschnitt „Letzte Pflege“ aktualisieren. Kein Code-Commit ohne diese Pflege.
4. Die Abschluss-Checkliste in `agent.md` ist verbindlich. Keine bestehenden Nutzeränderungen verwerfen oder ungefragt mitcommitten; auf einem Arbeitsbranch arbeiten.

Details gehören nur in `agent.md` bzw. die dort verlinkten Dokumente, nicht als zweite vollständige Zusammenfassung in diese Datei. Die Landkarte knapp halten; kein wachsendes Sitzungsprotokoll.
