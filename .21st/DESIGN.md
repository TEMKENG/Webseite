# MA35 — Engineering editorial

Das persönliche Portfolio führt von der Person über den Lebenslauf zum Kontakt. Die Sensorfigur ist der produktbezogene visuelle Schwerpunkt; die erhaltene Three.js-Szene ist optional.

## Verbindliche Grundlage

- Tokens: `public/design-tokens.css`; Hauptseite und Markenübersicht teilen dieselben Werte.
- Bestehendes Signalblau und originale SVG-Marken bleiben erhalten. Buttons nutzen aus Kontrastgründen eine dunklere Blauvariante.
- Space Grotesk für Überschriften, Inter für Text, beide selbst gehostet.
- 4px-Raster, maximal 1248px breite Außenfläche, offene Listen und Haarlinien statt Kartenverschachtelung.
- Links navigieren, native Buttons wechseln Zustand; Fokus sofort sichtbar. Keine CSS-Glows, Verlaufsschrift oder Hover-Lifts auf Inhaltsblöcken.
- SVG-Fallback ohne JavaScript; ohne WebGL bleibt die Sensoransicht nutzbar. Reduced Motion stoppt Bewegungen.

## Nicht verändern

Alle beruflichen Fakten, bestehenden Linkziele, Abschnitts-IDs, Mail-Bindings, HUD-Daten und SceneApi-Schnittstellen. Kein Frameworkwechsel, keine Formulare, kein Backend, kein externer Laufzeitdienst.

Prüfprotokoll und Bildvergleich: `docs/UI-REDESIGN.md`.
