# ResultKit – Laborergebnisse

Teil der Spektron-Apps (LabelKit → FotoKit → **ResultKit** → PlanKit → BelegKit). ResultKit zeigt für ein Projekt an einer Stelle:

- **was beim Labor ist** – die Laborübergabe aus LabelKit (neueste `…_Daten.json` im Ordner `Laboraufträge`),
- **was zurück ist** – die Prüfberichte im Ordner `Laborergebnisse` (Eurofins-XML, dazu die PDF zum Abgleich),
- **was noch fehlt** – Proben ohne Ergebnis, nur vorläufige Werte, Proben im Bericht, die nicht beauftragt waren.

**Eine Seite (ab 1.3), einfache Oberfläche (ab 2.0):** Kopfband wie in allen Spektron-Apps; oben **„Jetzt dran“** mit dem Stand in einem Satz, der eine nächste Schritt steht als Hauptaktion unten rechts in der Fußleiste (Berichte importieren · Ergebnisse übernehmen · erneut übernehmen · danach „Weiter“). Seltenes unter „Mehr …“ unten links.
Darunter die Ergebnisse auf einen Blick – je Probenart eine Kachel und eine einfache Tabelle (Probe · Probenahmestelle aus LabelKit · Ergebnis; PAK als Σ16 EPA-PAK mit Bewertung, Chlorid mit Wert, Asbest mit Befund). Werte mit Farbpunkt nach Skala, Legende in einer Zeile, Zwischenzeile je Geschoss. Filter „Nur auffällige“ / „Nur offene“, Sortierung nach Ort oder Probennummer; Ansicht „Nach Stelle“ / „Je Probenart“ unter „Mehr …“.
Ein Klick auf eine Probe klappt alle Parameter, Hinweise, Prüfbericht und Labor-Nr. auf. Ganz unten, zugeklappt: die Prüfberichte und die Ablage für neue Berichte.

**Übersicht drucken (ab 2.1):** Nach der Übernahme druckt „Übersicht drucken“ (Fußleiste bzw. „Mehr …“) alle Werte auf einer A4-Seite quer – eine Zeile je Probenahmestelle (P-Nr., Etage, Raum, Oberfläche, PAK Σ16 EPA, Chlorid, Asbest, Bemerkung), Kopf mit Projekt, Objekt, Auftraggeber, Druckdatum und Stand der Übernahme, „vorläufig“ bei vorläufigen Prüfberichten. Leere Spalten fallen weg, REF und Freimessung sind markiert, stornierte Proben fehlen; ab etwa 40 Zeilen weitere Seiten mit wiederholtem Tabellenkopf. Quelle ist nur die übernommene `_Ergebnisse.json`, gedruckt wird über den Browser (`window.print()`, `src/druck.ts`, `src/druck.css`) – ResultKit ändert dabei nichts und legt keine Datei ab.
Die Regeln für „Jetzt dran“ stehen in `src/jetzt.ts` (in Node getestet, `tests/jetzt.mjs`).

Neue Prüfberichte werden **nur hier** importiert: ResultKit legt eine unveränderte Kopie in `Laborergebnisse` ab (nichts wird überschrieben).
Nach der Prüfung schreibt **„Ergebnisse übernehmen“** die geltenden Werte nach `Laborergebnisse/_Ergebnisse.json`.
PlanKit, FotoKit und die Projektzentrale lesen nur diese Datei. Die vorige Übernahme bleibt als `_Ergebnisse.vorher.json` erhalten.

## Regeln

- Werte kommen ausschließlich aus der XML. Eine PDF allein liefert keine Werte (Hinweis „XML ergänzen“).
- Liegt die PDF dazu vor, werden die Hauptwerte (Σ16 EPA-PAK, Chlorid, Asbest) mit der PDF-Ergebnistabelle abgeglichen; Abweichungen erscheinen als Hinweis an der Probe, geändert wird nichts.
- Die Prüfungen am Bericht (Probenzahl laut Bericht, doppelte Probenreferenz oder P-Nummer) laufen beim Import und beim Einlesen des Ordners. Heißen XML und PDF gleich, gehören aber nicht zum selben Bericht, liest ResultKit sie getrennt und weist darauf hin – keine Datei fällt still weg.
- **Welcher Prüfbericht gilt (ab 2.2, Entscheidung 10.11.2026):**
  - Gleiche Nummer in gleicher Fassung mehrfach im Ordner → die Datei mit Messwerten, dann endgültig vor vorläufig, sonst die neuere Datei (nur hier zählt das Dateidatum).
  - Eurofins-Nummern enden auf einen Fassungsblock (`-01`, `-02` …); „gleicher Bericht“ = gleiche Nummer ohne diesen Block. Je Probe/Parameter/Einheit gilt endgültig vor vorläufig, dann die höhere Fassung. Ohne lesbaren Block (anderes Labor, keine zwei Ziffern am Ende) steht ein Bericht für sich.
  - Verschiedene Berichte ersetzen einander nie. Haben zwei einen Wert für dieselbe Probe/Parameter/Einheit, bleiben beide sichtbar und „Ergebnisse übernehmen“ ist gesperrt (ohne „Trotzdem“), bis eine Datei aus „Laborergebnisse“ genommen ist – auch bei vorläufig/endgültig mit verschiedener Grundnummer. Teilberichte für andere Proben oder Parameter gelten nebeneinander.
  - Nennt die Auftragsreferenz eine andere Projektnummer, steht der Bericht in der Liste, seine Werte zählen nicht (wie im Import-Dialog; auch bei einem Tippfehler in der Auftragsreferenz).
  - Weicht die Beschreibung bei allen vergleichbaren Proben eines Berichts von LabelKit ab, fragt „Ergebnisse übernehmen“ vorher.
  - Ein vollständig ersetzter Bericht wird als „ersetzt“ gezeigt und nicht übernommen.
- Chlorid: VdS 2357, 5–10 µg/cm² korrosionschemisch relevante Größenordnung (< 5 grün, 5 – < 10 amber, ≥ 10 rot), unabhängig von der Nutzung; in ResultKit, PlanKit und FotoKit gleich (Block KORROSION-CHLORID v1). Ältere Berichte in mg/m² werden umgerechnet (1 µg/cm² = 10 mg/m²).
- Bewertung nur aus vorhandenen Skalen: Ergebniskarten-Einstellungen aus PlanKit, sonst VdS-2357-Referenz nach der Nutzung in `_Projekt.json`,
  sonst die Büro-Skalen (`_Spektron-Skalen.json`). Ohne Skala bleibt ein Wert unbewertet – ResultKit erfindet keine Grenzwerte.
- **In LabelKit stornierte Proben** (ab LabelKit 4.49.0, Feld `storniert`) sind keine Proben mehr: Sie fehlen im Laborauftrag, zählen nicht als offen oder ausstehend und gehen nicht nach `_Ergebnisse.json`. Ihre Nummer bleibt vergeben – nennt ein Prüfbericht trotzdem einen Wert dafür, erscheint oben der Hinweis „P7 ist in LabelKit storniert – der Laborwert gehört zu keiner offenen Probe …“; der Wert wird nicht übernommen.
- Ändert sich der Ordner nach der Übernahme (neuer Bericht, neue LabelKit-Datei), zeigt ResultKit „bitte erneut übernehmen“.
- **Laboraufträge aus LabelKit (ab 2.7, Plan `resultkit-nachauftrag-plan.md`, R1–R8):** Ab dem zweiten Laborauftrag trägt LabelKit (ab 5.5.0) an jeder Probe die Kennung des Auftrags (`a1`, `a2` …). ResultKit übernimmt sie nach **derselben Regel wie LabelKit** (Merkmal gilt nur mit fester Nummer und Eintrag in der Liste des Auftrags; fehlt die Liste, wird sie aus den Merkmalen neu aufgebaut – dann ein Hinweis), vergibt und ändert nie eine Kennung und schreibt die LabelKit-Datei nie. `tests/auftrag-labelkit.mjs` vergleicht die Regel mit LabelKits echtem Code.
  - Stand je Auftrag (Karte, Fußleiste, Rückfrage): „Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 5 von 8 · 3 offen“; „A1“/„A2“ klein an der Probe; im Detail „Laborauftrag: Auftrag 2 vom 22.08.2026“. Ein Projekt mit einem Auftrag sieht aus wie bisher.
  - Neue Proben (ohne Kennung, in keinem Prüfbericht) heißen „noch nicht beim Labor“ – sie bleiben erwartet: „vollständig“ erst mit ihrem Ergebnis, `offen[]` unverändert. Keine eigene Schlussfolgerung aus fehlender fester Nummer.
  - Zwei Prüfberichte für dieselben Proben: Die Proben zählen als „strittig“, nicht als Ergebnis, „vollständig“ ist nein, die Sperre bleibt. Gehören sie zu einem früheren Auftrag als der Rest des Berichts („doppelt beim Labor“), rät ResultKit nicht zum Herausnehmen einer Datei, sondern: „Bitte mit dem Labor klären, welcher Bericht … gilt“.
  - **Versionssperre:** Stammt `_Ergebnisse.json` von einer neueren ResultKit-Fassung (`app.version`, oder ein neueres Format), kann man ansehen, aber nicht übernehmen („bitte die Seite neu laden“).

- **Prüfberichte je Mitteilung (ab 2.8, Rückmeldung 09.12.2026):** Ab zwei Mitteilungen in `_Projekt.json` (`weitereMitteilungen`, angelegt in der Projektzentrale) gliedert der Block „Prüfberichte je Mitteilung“ die geltenden Berichte nach Mitteilung – automatisch nach dem Laborauftrag ihrer Proben (ohne Aufträge: 1. Mitteilung). Je Bericht lässt sich die Mitteilung von Hand wählen; „Ergebnisse übernehmen“ speichert sie. Die Ansicht je Mitteilung filtert nur die Anzeige und verlinkt BerichtKit mit `&mitteilung=`. Regel MITTEILUNG-JE-BERICHT v1 in `src/mitteilung.ts`, gleich in BerichtKit und Projektzentrale; `tests/mitteilung-berichtkit.mjs` vergleicht mit BerichtKits echtem Code.

- **Eigene Asbest-Nummern (ab 2.9, LabelKit 5.12.0):** Mit `asbestNummern: "A"` in der LabelKit-Datei heißen Asbestproben `A1`, `A2` … (Laborreferenz „Probe A1“), Aufträge tragen sie in `asbest: […]`. Labels in `_Ergebnisse.json` sind dann `A1` statt `P…`; Leser erkennen beide Vorsilben. Ohne das Feld wie bisher.

## `_Ergebnisse.json` (Format `spektron-ergebnisse`, Version 1)

`projekt` (Nummer), `uebernommen` (ISO-Zeit), `app`, `vollstaendig`, `stand`/`dateien` (Dateistand der Übernahme), `auftrag` (Proben aus LabelKit),
`berichte` (je Bericht Herkunft wie PlanKits `LabOrigin`, `datum` des Prüfberichts, dazu `proben` wie `LabSample` mit `reportId` und `werte` `{p,r,u,loq,nwg,norm}` – `loq` Bestimmungsgrenze, `nwg` Nachweisgrenze des Verfahrens (ab 1.10, z. B. Asbest „0,001 %“), `norm` Prüfnorm, jeweils nur wenn der Bericht sie nennt),
`ersetzt`, `offen`, `hinweise`, ab 2.6 `storniertMitWert` (optional: in LabelKit stornierte Proben, für die ein geltender Prüfbericht Messwerte hat – liest BelegKit; Leser müssen ohne das Feld arbeiten, fehlt es, ist es unbekannt). Lesen: `liesErgebnisDatei` in `src/ergebnisse.ts`.

Ab 2.7 (optional, `version` bleibt 1): `auftrag.proben[].auftrag` – Kennung des Laborauftrags aus LabelKit, nur wenn sie nach LabelKits Regel gilt. Kein Feld am Bericht, keine Liste der Aufträge, kein Datum. **Lesart:** keine Kennung irgendwo → ein Auftrag (wie bisher); sonst ist eine Probe ohne Kennung neu (noch nicht beim Labor); ein Prüfbericht gehört zu den Aufträgen seiner Proben (gerechnet, nicht gespeichert). Ein Projekt mit einem Auftrag bekommt das Feld nicht – die Datei ist bis auf `uebernommen` und `app.version` gleich wie mit 2.6.1.

Ab 2.8 (optional, `version` bleibt 1): `berichte[].mitteilung` – Kennung der Mitteilung („m2“), nur wenn jemand den Bericht in ResultKit von Hand einer Mitteilung zugeordnet hat. **Lesart:** Bericht mit gültiger Wahl gehört ganz (mit allen Proben) zu dieser Mitteilung und zu keiner anderen; ohne Wahl wie ab 2.7 nach dem Auftrag. Eine Probe aus LabelKit fällt aus ihrer Mitteilung nur heraus, wenn jeder Bericht, der sie nennt, woanders hin gewählt ist. Eine Kennung, die es in `_Projekt.json` nicht gibt, zählt nicht.

## Entwicklung

```
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm build && pnpm test
```

Tests nutzen nur erfundene Daten (`tests/lab-fixtures.mjs`). Keine Kundendaten im Repository.
Die Druckseite prüft `tests/druck-browser.mjs` (Zeilen, ausgeblendete Spalten, REF, vorläufig, nichts geschrieben; als PDF: 40 Zeilen = eine Seite quer, 70 Zeilen = zwei Seiten mit Kopf). Mit `DRUCK_PDF=<Ordner>` legt der Test die PDFs und Bildschirmfotos zum Ansehen ab.

### Spektron-Kette (Integrationstest über die Apps)

`tests/suite-kette.mjs` führt ein erfundenes Projekt durch die echten Apps: **LabelKit** (Proben erfassen, speichern) → **ResultKit** (vorläufiger, dann teilweise endgültiger Prüfbericht, übernehmen) → **Projektzentrale** (Stand der Stufe Labor) → **PlanKit** (Proben und Werte übernehmen, Warnleiste „Neuerer Laborstand“, Aktualisieren) → **FotoKit** (Ergebnistabelle fürs Gutachten aus dem übernommenen Stand) → vollständiger Bericht → **BerichtKit** (Brandbericht als Word: Werte und Prüfberichte so, wie ResultKit sie übernommen hat) → **Projektzentrale** (Ans Büro übergeben, Lücken im Word erkannt) → **BüroKit** (Gegenlesen, PDF, Versand) → **BelegKit** (Zeiten, Bericht unter „Bericht & Fotos“ abrechnen, Abrechnungsstand) → Projektzentrale „Versandt und abgerechnet“. Geprüft wird, was zwischen den Apps kaputtgehen kann: gleiche Probennummern und Beschreibungen überall, Vollständigkeit, „Plan liegt hinter ResultKit“. Ein Fehler nennt die App, in der der Schritt scheiterte.

Alle Apps laufen dafür unter einem lokalen Server auf demselben Ursprung (wie auf GitHub Pages) und teilen sich einen Archivordner im privaten Browserdateisystem. In CI läuft die Kette bei jedem Pull Request und jede Nacht gegen den aktuellen Stand der anderen Apps (Job „Spektron-Kette“).

```
# LabelKit, Projektzentrale, FotoKit, BerichtKit, BüroKit, BelegKit und gebautes PlanKit daneben
# (../labelkit, ../projektzentrale, ../bildumbenenner, ../berichtkit, ../buerokit, ../aufwandkit, ../probenplan/dist)
pnpm build && pnpm test:kette
```
