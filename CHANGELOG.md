# Changelog

## 2.10.1 · 30.12.2026 – Rücknahme nur bei wirklich entfernten Prüfberichten
Anlass: Sicherheitscheck von Dr. S (30.12.2026). „Alte Werte zurücknehmen …“ erschien auch, wenn die XML noch in „Laborergebnisse“ lag, sich aber nicht lesen ließ. Kein Datenverlust bekannt.
- **Gesperrt**, solange eine XML direkt in „Laborergebnisse“ liegt, aus der sich keine Werte lesen lassen: beschädigt oder gesperrt (auch wenn die PDF daneben lesbar ist), oder ein übernommener Prüfbericht, der darin jetzt ohne Messwerte steht. „Jetzt dran“ nennt die Datei und bittet, sie zu ersetzen.
- **Geprüft an drei Stellen:** beim Anzeigen, beim Klick und mit einem frischen Einlesen unmittelbar vor dem Schreiben. Bei einer Sperre bleibt auch `_Ergebnisse.vorher.json` unberührt.
- Eine nicht lesbare XML wird bei jedem Einlesen neu versucht (vorher bis zur nächsten Änderung der Datei gemerkt).
- Absichtlich entfernte Prüfberichte: Rücknahme wie bisher.

## 2.10.0 · 29.12.2026 – „Zahl prüfen“, alte Werte zurücknehmen, Hinweis auf Unterordner
- **Nicht eindeutige Zahl** („1.790“ – 1790 oder 1,79?): Der Hauptwert (Σ16 EPA-PAK, Chlorid) trägt „⚠ Zahl prüfen“, zählt in der Kachel („1 Zahl prüfen“), erscheint unter „Nur auffällige“ und bekommt auf der Druckseite eine Bemerkung. Der Wert bleibt wie im Bericht und ohne Bewertung. Vorher nur ein allgemeines „⚠ Hinweis“ an der Probe (2.7.1). Gilt auch für „< 1.790“.
- **Alte Werte zurücknehmen:** Liegt nach der Übernahme kein Prüfbericht mit Messwerten mehr im Ordner, schreibt der Knopf nach Rückfrage `_Ergebnisse.json` mit leerer `berichte`-Liste (gleiche Sperren und Prüfungen wie beim Übernehmen; voriger Stand als `_Ergebnisse.vorher.json`). Die entfallenen Berichte stehen in `ersetzt` mit `durch: []` – PlanKit meldet damit alte Werte in einem Plan. Format unverändert (`version` 1). Nicht bei einer Übernahme aus einer neueren Fassung.
- **Unterordner:** XML/PDF in Unterordnern von „Laborergebnisse“ (bis drei Ebenen) werden genannt, nicht gelesen; Kopien (gleicher Name, gleiche Größe) zählen nicht. Kein Einfluss auf den Dateistand.

## 2.9.2 · 29.12.2026 – Fehlersuche (Sweep), kleine Korrekturen
- **Chlorid-Legende:** Berichte in mg/m² stehen in der Spalte umgerechnet in µg/cm²; die Legende (Übersicht und Druckseite) nannte die Grenzen weiter in mg/m². Jetzt dieselbe Einheit. Bewertung unverändert.
- **Projektwechsel:** Gibt es das Projekt aus der Projektzentrale nicht oder fehlt der Zugriff, schließt ResultKit das bisherige Projekt und zeigt Hinweis bzw. „Zugriff erlauben“ – vorher blieb das alte Projekt stehen.
- **Bewertung:** Nutzung (`_Projekt.json`) und Skalen aus PlanKit werden bei jedem Einlesen geprüft, nicht nur beim Öffnen.
- **Alle Prüfberichte entfernt nach der Übernahme:** „Jetzt dran“ nennt, dass PlanKit, FotoKit und BerichtKit noch die übernommenen Werte zeigen.
- **Meldungen:** Ordner umbenannt, Datei gesperrt, Zugriff entzogen … auf Deutsch; ein fehlender Projektordner fällt auch beim Zurückkehren ins Fenster auf.
- Asbestprobe ohne Asbestwert im Bericht: „kein Asbest-Befund im Bericht“ statt leerer Zelle; Kachel „0 Asbest nachgewiesen“ erst, wenn ein Ergebnis da ist; nicht beauftragte Probe ohne Werte zählt nicht als Ergebnis („ohne Messwerte“); „1 Probe“ statt „1 Proben“.
- Datei ohne offenes Projekt ins Fenster gezogen: Hinweis statt Verlassen der Seite. Enter auf einem Spaltenkopf sortiert. Projektwechsel während einer Übernahme lässt die Knöpfe nicht gesperrt. Kein Import während einer laufenden Übernahme. „Projektordner öffnen“ steht auf der Startseite unten rechts.

## 2.9.1 · 28.12.2026 – Asbestgehalt „0 %“ ist kein Nachweis
- Entscheidung Dr. S (28.12.2026): Steht im Prüfbericht als Asbestgehalt „0 %“, gilt die Probe als „kein Asbest nachgewiesen“ – jetzt in allen Spektron-Apps gleich. Nennt der Prüfbericht eine Asbestart (z. B. Chrysotil), bleibt es „nachgewiesen“.
- `asbestBefund` gleich in PlanKit 2.14.1, GlasKit 1.6.6, BerichtKit 1.38.3 und LagerKit 0.5.2. Werte und Texte aus dem Prüfbericht bleiben unverändert.

## 2.9.0 · 15.12.2026 – eigene Asbest-Nummern A1, A2 … (LabelKit 5.12.0)
- **LabelKit-Auftrag:** Steht `asbestNummern: "A"` oben in der LabelKit-Datei, heißen Asbestproben `A<n>` (Laborreferenz „Probe A<n>“), PAK/Chlorid/Sonstige bleiben `P<n>`. Gleiche Zahl in beiden Kreisen ist kein „doppelt vergeben“. Sortierung P vor A; stornierte als `A3`.
- **Laboraufträge:** `auftraegeAusLabelKit` liest `asbest: [1, 2]` je Auftrag (neben `proben`) wie LabelKit 5.12.0 (`nrSchl`, `auftragListe`); `von(p, liste)` nimmt optional die Liste mit. `tests/auftrag-labelkit.mjs` vergleicht fünf A-Fälle mit den echten LabelKit-Funktionen, sobald LabelKit `nrSchl` kennt.
- **Prüfberichte:** `referenceLabel` erkennt „Probe A5“, „A5“ und „99.9001-A5“ als `A5`. Listen in Hinweisen und „Prüfberichte je Mitteilung“: „P1–P8, A1–A3“.
- Ohne das Feld alles wie bisher. Neuer Test `tests/asbest-nummern.mjs` (in `pnpm test`).

## 2.8.0 · 14.12.2026 – Prüfberichte je Mitteilung (Rückmeldung 09.12.2026, Variante B)
- **Gliederung:** Hat die Projektzentrale mindestens zwei Mitteilungen angelegt (`_Projekt.json` → `weitereMitteilungen`), zeigt der neue Block „Prüfberichte je Mitteilung“ (`#mt-block`) die geltenden Berichte nach Mitteilung gegliedert, je mit Proben und „Gehört zu“. „Jetzt dran“ nennt eine Zeile „1. Mitteilung: … · 2. Mitteilung: …“. Ohne Mitteilungen bleibt alles wie bis 2.7.
- **Ansicht je Mitteilung:** Knöpfe „Alle / 1. Mitteilung / 2. Mitteilung …“ filtern die Übersicht (Kacheln, Tabellen) auf die Proben dieser Mitteilung (nur Anzeige); dazu der Link „In BerichtKit: n. Mitteilung öffnen →“ (`../berichtkit/#projekt=…&mitteilung=…`, Fenster `berichtkit`).
- **Zuordnung von Hand:** Je Prüfbericht „automatisch: nach Auftrag 1 → 1. Mitteilung“ oder eine Mitteilung wählen (z. B. Nachanalyse an Proben einer früheren Runde, Projekt ohne Nachauftrag in LabelKit). Gespeichert wird die Wahl erst mit „Ergebnisse übernehmen“ als `berichte[].mitteilung` („m2“) – nur an Berichten mit Wahl, `version` bleibt 1. Geänderte, noch nicht übernommene Wahl → „Zuordnung geändert – bitte übernehmen“. Werte ändern sich dadurch nie.
- **Regel MITTEILUNG-JE-BERICHT v1** (`src/mitteilung.ts`), gleich in BerichtKit 1.33.0 (`bericht-mitteilung.js`) und Projektzentrale 1.67.0 (`mitteilungen.js`). Neuer Test `tests/mitteilung-berichtkit.mjs` vergleicht `zuordnen()` mit BerichtKits echtem `filter()` für jede Wahl je Prüfbericht (CI klont `berichtkit` daneben, Pflicht).
- Tests: `tests/mitteilung.mjs` (Regel, Datei, „Jetzt dran“), `tests/mitteilung-browser.mjs` (Gliederung, Ansicht, Link, Wahl → Datei, neu einlesen, eine Mitteilung); Version in `tests/auftrag-browser.mjs`.
- Vereinfachung: Die Mitteilungen-Aufträge kommen nur aus `weitereMitteilungen[].auftraege` (nicht aus den festen Listen übergebener Mitteilungen wie in der Projektzentrale); der Zustand einer Mitteilung (übergeben, versandt) wird nicht gezeigt.

## 2.7.1 · 30.11.2026 – Kleinigkeiten aus dem Durchklicken (Spektron-Sweep)
- **„⚠ … Hinweise“ in „Nach Stelle“:** `hinweiseZeigen` klappte nur die Schlüssel der Ansicht „Je Probenart“ auf; in der Standardansicht „Nach Stelle“ (Schlüssel `M|…`) passierte beim Klick nichts. Jetzt werden beide gesetzt.
- **Projekt aus der Projektzentrale fehlt im Archivordner:** deutscher Satz („gibt es … nicht (mehr) – vielleicht umbenannt oder verschoben“) statt der englischen Browsermeldung „A requested file or directory could not be found …“.
- **Import-Dialog:** „1 Probe“ statt „1 Proben“; nennt die Auftragsreferenz ein anderes Projekt, entfällt der doppelte Hinweis „… passt möglicherweise nicht zur Gutachtennummer“.
- **Nicht lesbare XML:** „Bitte die XML-Datei des Prüfberichts erneut herunterladen – eine PDF allein liefert keine Werte.“ statt „… PDF-Bericht importieren oder Proben manuell eingeben“ (beides liefert in ResultKit keine Werte).
- **Hinweis „Probenahmedatum“:** Daten deutsch („LabelKit 24.11.2026, Bericht … 08.10.2026“) statt „2026-11-24“.
- **Detail einer offenen Probe:** Zeile „Probenahme“ statt „Labor-Nr. · Probenahme“, solange es keine Labor-Nr. gibt.
- **„1.790“ an einem Hauptwert** (Σ16 EPA-PAK, Chlorid, Asbest): ResultKit bewertet solche Zahlen weiter nicht (Tausenderpunkt oder Komma?), sagt es jetzt aber als Hinweis an der Probe: „… Zahl nicht eindeutig (Tausenderpunkt oder Komma?) – nicht bewertet, bitte im PDF prüfen.“ Die Zahlenregel (`labNumber`, wie PlanKit) bleibt unverändert.
- **Druckseite:** Fuß „… keine gutachterliche Bewertung“ statt „keine Bewertung“ (die Zellen sind nach Skala eingefärbt).
- **Vorläufiger Bericht beim Import:** Hinweis kürzer, ohne „Ergebniskarte, Raumbuch und Anlagen“.
- Version 2.7.1 (`APP_VERSION`, `package.json`); Tests: Versionszeile in `tests/browser.mjs` und `tests/auftrag-browser.mjs`, Fußtext in `tests/druck-browser.mjs`, neuer Fall „mehrdeutige Zahl“ in `tests/ergebnisse.mjs`.
- **Spektron-Kette:** BerichtKit 1.29.1 fragt „Trotzdem speichern?“ im eigenen Dialog statt mit `confirm()` – `tests/suite-kette.mjs` klickt den Knopf jetzt (sonst Zeitüberschreitung, auch auf main).

## 2.7.0 · 27.11.2026 – Laboraufträge aus LabelKit übernehmen (Plan resultkit-nachauftrag-plan.md, R1–R8)
- **R1/R7 – Datenformat:** einziges neues Feld `auftrag.proben[].auftrag` in `_Ergebnisse.json` (Kennung „a1“, „a2“ … aus LabelKit 5.5.0), nur wenn sie gilt. `version` bleibt 1 (alle Leser prüfen `version === 1`); kein Feld am Bericht, keine Liste der Aufträge, kein Datum. Aufträge je Prüfbericht werden aus seinen Proben gerechnet. Lesart als Kommentar an `ErgebnisDatei`. Ein Projekt mit einem Auftrag: Datei bis auf `uebernommen`/`app.version` gleich wie mit 2.6.1 (Test).
- **R2 – Regel nachgerechnet:** `auftraegeAusLabelKit` (`src/labelkit.ts`, Block LABORAUFTRAG) rechnet wie LabelKit `auftraegeAnwenden`/`auftraegePruefen`/`auftragMerkmalGilt`/`auftragVon`: Merkmal nur mit fester Nummer (`nrFest`/`storniert`) und Nummer in der Liste; fehlt die Liste, aus den Merkmalen neu aufgebaut (Hinweis „Liste der Laboraufträge fehlt … einmal öffnen und speichern“, keine Sperre). Ungültiges Merkmal → Probe ist neu, Hinweis „P22: Merkmal „Auftrag 2“ aus LabelKit gilt nicht …“. Neuer Test `tests/auftrag-labelkit.mjs` gegen LabelKits echte Funktionen (CI klont `labelkit` daneben, Pflicht).
- **R3 – Stand je Auftrag** in „Jetzt dran“, Fußleiste und Rückfrage vor dem Übernehmen; „A1/A2“ an der Probe; Detailzeile „Laborauftrag: Auftrag 2 vom 22.08.2026“ (Datum aus der LabelKit-Datei, nur im Speicher). Ohne Kennung alles wie bisher.
- **R4 – „noch nicht beim Labor“** statt „ausstehend“/„offen beim Labor“ für neue Proben (Übersicht, Detail, Stand-Satz, Kopie für Excel, Druckseite). Sie bleiben erwartet: `vollstaendig` nein, `offen[]` unverändert. R8 (nein): keine Schlussfolgerung aus fehlender fester Nummer.
- **R5 – Konflikt:** strittige Proben zählen als „strittig“ (`zaehler.strittig`), nicht als Ergebnis; `vollstaendig()` bei Konflikt falsch. Sperre K2 unverändert. „Doppelt beim Labor“ (strittige Proben aus einem früheren Auftrag, der Bericht enthält auch spätere): neutraler Text „… vermutlich gingen sie doppelt ans Labor … eine Datei herauszunehmen würde Werte verlieren. Bitte mit dem Labor klären, welcher Bericht … gilt“ – in „Jetzt dran“, der Sperrmeldung, an Bericht und Probe – auch für einen weiteren Konflikt, an dem ein solcher Bericht beteiligt ist (Review). Sonst Text wie bisher.
- **Ältere Übernahme ohne Kennung** (`ohneAuftrag`, Muster `ohneLage`): „Bitte einmal erneut übernehmen – neu: zu jeder Probe steht der Laborauftrag … Werte ändern sich dadurch nicht.“
- **R6 – Versionssperre:** `app.version` der vorhandenen `_Ergebnisse.json` neuer als dieses ResultKit (oder ein neueres Format) → ansehen ja, „Übernehmen“ gesperrt (auch unmittelbar vor dem Schreiben), „bitte die Seite neu laden (Strg+F5)“. Schützt ab 2.7.0; gegen 2.6.1 nicht → ResultKit nach dem Update zweimal neu laden (Offline-Speicher).
- Unverändert: `spektron-ordner.js` (byte-gleich), Wahl der LabelKit-Datei, Dateistand, Ort und Name von `_Ergebnisse.json`/`.vorher.json`, `format`/`version`, alle bisherigen Felder, Fassungs- und Konfliktregel (K2/M1/o41), Storno, Skalen, Import, Druckseite (bis auf das Wort), `#projekt=`, Kopfband, Kette. Änderungen an vorhandenen Tests: `zaehler` hat das Feld `strittig` (`tests/ergebnisse.mjs`), Versionsnummer in `tests/browser.mjs`.

## 2.6.1 · 21.11.2026 – Hinweis ohne Projektnummer, Kopfband kompakt, Tests vor dem Veröffentlichen (Audit Lauf 5: E11, E7, E3, E4 #12)
- **E11:** Nennt die Auftragsreferenz eines Prüfberichts **gar keine** Projektnummer (nicht leer), bekommt der Bericht in der Übersicht den Hinweis „Die Auftragsreferenz „…“ nennt keine Projektnummer – bitte prüfen, ob der Bericht zu Projekt … gehört. Die Werte zählen.“ (`ohneNummerHinweis`). Keine Sperre, K2 unverändert (nur eine **fremde** Nummer sperrt). PlanKit lässt seinen Hinweis danach weg (PlanKit-PR, nach diesem). Der Import-Dialog warnt wie bisher.
- **E7:** Kopfband kompakt (56 statt 84 px) – Option `kompakt` beim Aufruf in `src/suite-bar.ts` nach dem Block, MOSAIK-LEISTE unverändert.
- **E3:** `tests.yml` läuft auch bei `push` auf `main`. `pages.yml` veröffentlicht erst, wenn „Automated tests“ für diesen Stand grün ist (`workflow_run`, Checkout genau dieses Stands); von Hand weiter jederzeit. Die Spektron-Kette steht in eigener Datei `spektron-kette.yml` (gleicher Jobname) – wird sie wegen einer anderen App rot, hält das ResultKit nicht vom Veröffentlichen ab.
- **E4 #12:** `tests/kopien-pz.mjs` vergleicht `rolleAuto` (`src/druck.ts`, ROLLE v1) mit der Projektzentrale (`archiv/auswertung.js`), 416 Fälle; in der CI Pflicht (`ROLLE_PFLICHT`).

## 2.6.0 · 20.11.2026 – Datum in der Auftragsreferenz, Spalten „Nach Stelle“, stornierte Proben mit Wert (Audit Lauf 2: B3, B7, B1)
- **B3 – ein Datum ist nie eine Projektnummer** (Entscheidung 20.11.2026): Aus „Ortstermin 18.11.2026“ wurde „11.2026“ gelesen; der Bericht galt als „anderes Projekt“, seine Werte zählten nicht, ohne „Trotzdem“ – auch wenn die richtige Nummer dahinter stand. Neue Regel `PROJEKTNUMMER v1` (`src/labreport.ts`, gleich in Projektzentrale `archiv/auswertung.js` und PlanKit `src/labreport.ts`): eine Nummer direkt hinter „Ziffer + Punkt“ zählt nicht; stehen mehrere Nummern da, gilt die des Projekts, sonst die erste. Gilt für „anderes Projekt“ beim Einlesen, den Import-Dialog und den Hinweis „Auftragsreferenz … passt möglicherweise nicht“. Ein Monat mit Jahr ohne Tag („11.2026“) bleibt eine Nummer (sicherere Seite: anderes Projekt). Unverändert: das Feld „Projektnummer“ der LabelKit-Datei (`labelkit.ts`, gleich mit LabelKit und BerichtKit).
- **B7:** „Nach Stelle“ übernimmt die festen Kopfbreiten der Ansicht „Je Probenart“ nicht mehr – die Probenahmestelle bricht bei 1190 px nicht mehr um, während die Wertespalten leer blieben.
- **B1 (für BelegKit):** `_Ergebnisse.json` bekommt das optionale Feld `storniertMitWert` – in LabelKit stornierte Proben, für die ein geltender Prüfbericht dieses Projekts Messwerte hat (dieselbe Grundlage wie der Hinweis „… der Laborwert gehört zu keiner offenen Probe“). Immer geschrieben (leer, wenn keine); fehlt es (Übernahme vor 2.6), ist es unbekannt. Die Werte selbst gehen weiter nicht in `berichte`. Format und Version 1 unverändert; PlanKit, FotoKit, BerichtKit und das Datenarchiv prüfen nur `format`/`version`/`berichte` und lesen das Feld nicht. Eine ältere Übernahme wird dadurch nicht „veraltet“ (`regelGeaendert` vergleicht nur Werte).

## 2.5.0 · 11.11.2026 – Einheit im Wertschlüssel (Audit o41, Entscheidung 11.11.2026: Variante A)
- **Fassungsregel ohne Einheit:** welcher Wert gilt, entscheiden Probe + Parameter. Eine neuere Fassung (-02) ersetzt die ältere (-01) für diese Probe und diesen Parameter, auch wenn sie eine andere Einheit nennt (mg/m² → µg/cm², `μg / m2` → `µg/m²`) – bisher blieben beide stehen, die Übersicht zeigte den älteren Wert und `_Ergebnisse.json` enthielt beide. Innerhalb eines Berichts bleiben alle Einheiten eines Parameters (Chlorid „µg/Probe“ und „µg/cm²“); aus einer ersetzten Fassung bleibt nichts, auch kein Wert in einer Einheit, die die neue Fassung nicht mehr nennt.
- **Konfliktregel ohne Einheit:** zwei verschiedene Grundnummern mit Werten für dieselbe Probe und denselben Parameter sind ein Konflikt, auch in verschiedenen Einheiten – beide Werte sichtbar, „Ergebnisse übernehmen“ gesperrt. Hinweis bei verschiedenen Einheiten je Wert mit Einheit: „Zwei Prüfberichte: AR-1-01 „120 mg/m²“, AR-2-01 „14 µg/cm²“ (Chlorid) – es gilt keiner, …“.
- **Schreibweise:** wo Einheiten noch verglichen werden (Abgleich XML↔PDF), angeglichen wie im Datenarchiv (`einheitKey` = `einheit` in `archiv/auswertung.js`: µ/μ, Leerraum um „/“, m2/cm2). Nichts umgerechnet, gezeigt und gespeichert wird die Einheit wie im Bericht.
- Übernahme mit beiden Werten (ResultKit ≤ 2.4): wird nie von selbst geändert; bei unverändertem Ordner „Bitte einmal erneut übernehmen“ (`regelGeaendert`). `_Ergebnisse.json` unverändert im Format.

## 2.4.0 · 11.11.2026 – Chlorid genau 10 µg/cm² „im Bereich“ (Audit m7, Entscheidung 4)
- `KORROSION-CHLORID v2` (gleich in ResultKit, PlanKit, FotoKit, BerichtKit): die Stufe „oberhalb“ trägt `ueber: true` und zählt erst über 10 µg/cm² (100 mg/m² usw.); genau 10 liegt „im Bereich“, genau 5 bleibt „im Bereich“. Keine neue Zahl, keine Rundung.
- `rate` und `rangeText` nutzen `stufeErreicht`: Farben und Titel der Werte, Übersicht, Filter „auffällig“, Druckseite, Legende „5 – 10 µg/cm²“ · „> 10 µg/cm²“.
- In PlanKit angepasste Chlorid-Skala (`.probenplan`, `results.vds`): gleiche Stufen und Grenzen wie die Referenz → gleiche Regel (`vdsRegel`, nur im Speicher); andere Grenzen → ab dem „ab“-Wert wie bisher. Dateiformat unverändert, `ueber` steht in keiner Datei.

## 2.3.0 · 11.11.2026 – Nur die LabelKit-Datei dieses Projekts (Audit m1, o13, o16)
- **Laborauftrag:** statt der neuesten beliebigen `…_Daten.json` die Datei dieses Projekts nach der Regel von LabelKit 5.1 (`labelkitWahl` in `spektron-ordner.js`): Name beginnt mit der Projektnummer, danach keine Ziffer; `<Nr>_Daten.json` gilt, eine andere eigene nur mit späterem `gespeichertAm`; ohne feste Datei die neueste eigene. Fremde Dateien werden nie gelesen.
- Keine eigene Datei → kein Laborauftrag geladen, eine gelbe Zeile („… liegt keine LabelKit-Datei von Projekt … – nur „…“ … ResultKit lädt sie nicht.“); eigene und fremde → Zeile „… liegt auch …“.
- **Stand:** dieselbe Datei geht in den Stand (`Laboraufträge/<Name>|Größe|Zeit`) – Projektzentrale, PlanKit und FotoKit rechnen ihn gleich nach. Einmalig „Geändert seit der Übernahme“, wo bisher eine fremde oder eine nur nach Änderungsdatum neuere datierte Datei zählte → einmal „Erneut übernehmen“.
- `spektron-ordner.js`: LabelKit-Hauptdatei nach Projektnummer (Audit o7). `_Ergebnisse.json` unverändert.

## 2.2.0 · 10.11.2026 – Welcher Prüfbericht gilt (Audit K2, M1, m6, m8)
- **Fassungen statt Dateidatum (M1):** Eurofins-Berichtsnummern enden auf einen Fassungsblock (`-01`, `-02` …), eine Änderung am Bericht gibt die nächste Fassung (Entscheidung 10.11.2026). „Gleicher Bericht“ = gleiche Nummer ohne den letzten Block; je Probe/Parameter/Einheit gilt endgültig vor vorläufig, dann die **höhere Fassung**. Das Dateidatum zählt nur noch, wenn dieselbe Nummer in derselben Fassung zweimal im Ordner liegt. Gelesen wird der Block nur bei Eurofins und nur als genau zwei Ziffern am Ende (`berichtsFassung`); ohne lesbaren Block steht der Bericht für sich.
- **Verschiedene Berichte ersetzen einander nie (K2):** Haben zwei Berichte mit verschiedener Grundnummer einen Wert für dieselbe Probe, denselben Parameter und dieselbe Einheit, bleiben beide sichtbar (Zelle mit beiden Werten und Berichtsnummer, „⚠ 2 Berichte“, Hinweis an der Probe und an beiden Berichtskarten). „Jetzt dran“ zeigt „Zwei Prüfberichte für dieselben Proben – erst klären“ (auch vor „Übernommen ✓“), „Ergebnisse übernehmen“ ist gesperrt, ohne „Trotzdem übernehmen“, bis eine Datei aus „Laborergebnisse“ genommen ist. Das gilt auch für vorläufig/endgültig mit verschiedener Grundnummer. Teilberichte für verschiedene Proben oder Parameter gelten weiter nebeneinander.
- **Anderes Projekt (K2):** Nennt die Auftragsreferenz eine andere Projektnummer, steht der Bericht in der Liste („anderes Projekt“), seine Werte zählen nicht und gehen nicht nach `_Ergebnisse.json` – wie im Import-Dialog, ohne Ausnahme. Der Hinweis sagt, dass ein Tippfehler in der Auftragsreferenz dieselbe Wirkung hat.
- **Fremder Bericht ohne Projektnummer (K2):** Weicht die Beschreibung bei allen vergleichbaren Proben eines Berichts von LabelKit ab, fragt „Ergebnisse übernehmen“ vorher und nennt den Bericht.
- Alte Übernahme nach der früheren Regel (gleicher Dateistand, andere Werte): „Bitte einmal erneut übernehmen“.
- **m6:** Leerzeichen am Ende oder doppelt in einem LabelKit-Feld ergeben keinen Hinweis „Beschreibung weicht ab“ mehr (verglichen werden die Kommaabschnitte getrimmt; gespeichert wird nichts anders).
- **m8:** „Vinylchlorid“ erscheint nicht mehr als Chlorid (Muster `/^Chlorid\b/` wie in BerichtKit, auch in der Prüfung „Chlorid beauftragt – kein Wert“).
- `_Ergebnisse.json`: kein Feld neu, umbenannt oder entfernt (Leser: PlanKit, FotoKit, BerichtKit, Projektzentrale).

## 2.1.1 · 10.11.2026 – Dateien an zwei Orten (Audit K1)
- `src/spektron-ordner.js` byte-gleich mit Projektzentrale 1.43.0: liegen `_Ergebnisse.json`, die LabelKit-Datei, der Plan oder `_Projekt.json` in `_Spektron`, gilt `_Spektron` – eine Datei am früheren Ort (z. B. eine kopierte `_Ergebnisse.json` in „Laborergebnisse“) schaltet das Projekt nicht mehr zurück. Lesen und „Ergebnisse übernehmen“ gehen nach `_Spektron`.
- Skalen und Nutzung aus PlanKit: fehlt in „_Spektron/PlanKit“ der Plan unter dem genauen Namen (Projektordner umbenannt), liest ResultKit den neuesten Plan, der als PlanKit-Hauptdatei dieses Projekts zählt (gleiche Projektnummer, kein Sicherungs-Zusatz – dieselbe Regel wie `spektron-ordner.js`, `planDatei` in `src/so.ts`). Vorher fiel die Bewertung dann still auf die Nutzung aus `_Projekt.json` und die Standardskalen zurück, auch auf der Druckseite.
- Neue Zeile oben in den Hinweisen (`.zwei-orte`, eigener Block, nicht aufklappbar): beide Dateien mit Datum, welche gilt (`zweiOrteZeilen` in `src/so.ts`). Gelöscht wird nichts.

## 2.1.0 · 06.11.2026 – Übersicht drucken
- **Neu: „Übersicht drucken“** (Fußleiste links neben „Mehr …“, sobald die Ergebnisübersicht übernommen ist, und unter „Mehr …“): alle Werte auf **einer A4-Seite quer** – statt des Stapels ausgedruckter Eurofins-Prüfberichte beim Schreiben der Sanierungsmaßnahmen.
- Kopf: Projektnummer und Ort, Objekt und Auftraggeber aus `_Projekt.json`, Druckdatum, „Stand der Laborergebnisse: übernommen am …“, die Prüfberichte; „vorläufig“, wenn ein Prüfbericht vorläufig ist; ein Hinweis, wenn sich der Ordner seit der Übernahme geändert hat.
- Eine Zeile je Probenahmestelle, sortiert Gebäude → Etage → Raum (wie die Übersicht): P-Nr. · Etage · Raum (mit Zusatz wie „Brandraum“) · Oberfläche/-art · PAK Σ16 EPA · Chlorid · Asbest (Befund) · Bemerkung (vorläufig, nicht beauftragt, Chlorid laut Bericht in mg/m²). Leere Spalten fallen weg, Proben weiterer Art bekommen eine Spalte „Weitere“. Die Werte stehen direkt neben dem Raum, die Zeilen sind abwechselnd hinterlegt; Oberfläche und Bemerkung stehen grau am rechten Rand (fürs Nachschlagen, nicht fürs Lesen).
- Bewertung in ruhigen Pastellfarben nach derselben Skala wie in der App, Asbest nachgewiesen nur leicht rot. **REF** und **Freimessung** klein markiert (Regel wie Projektzentrale/BerichtKit: „REF“, „Referenz“, „unbelastet“ … bzw. „F-“ vorn, „Freimessung“, „nach Sanierung“). In LabelKit stornierte Proben stehen nicht drauf.
- Werte und Bezeichnungen kommen unverändert aus der übernommenen `_Ergebnisse.json` – nichts wird bearbeitet, keine Datei wird geschrieben (Druck über den Browser, Spektron-Look). Ab etwa 40 Zeilen bricht die Tabelle auf weitere Seiten um, der Tabellenkopf und die Fußzeile „Spektron ResultKit … · Werte aus den Eurofins-Prüfberichten, keine Bewertung“ stehen auf jeder Seite.
- Strg+P auf der normalen Seite druckt wie bisher die App.

## 2.0.0 · 05.11.2026 – einfache Oberfläche (Spektron Schritt 3)
- **Kopfband** wie in LabelKit, FotoKit und PlanKit (Spektron-Leiste v3, byte-gleich): Projekt groß, sechs Kacheln, „Weiter“ mit Grund. Die eigene lila Kopfzeile entfällt; Version, Projektwechsel, Neu einlesen und Hilfe stehen unter „Mehr …“.
- **Fußleiste:** „Mehr …“ links, rechts **eine Hauptaktion** als Satz aus „Jetzt dran“ („Ergebnisse übernehmen →“, „Erneut übernehmen →“, „Prüfberichte importieren →“), daneben höchstens eine Nebenaktion („Berichte importieren“, „Erst ansehen“). Nach der Übernahme führt die Hauptaktion zum „Weiter“ des Kopfbands. In der Mitte der Stand der Übernahme („Noch nicht übernommen“ / „✓ Übernommen am …“).
- „Jetzt dran“ bleibt die Karte oben (Titel, Stand, Hinweis-Chip); darüber eine kleine Ablauf-Zeile „Berichte importiert · Geprüft · Übernommen“.
- **Ruhigere Ergebnistabelle:** Werte mit kleinem Farbpunkt statt farbiger Pille, auffällige Werte fett; Legende in einer Zeile (Kategorienamen im Tooltip); „vorläufig“, „ausstehend“, „nicht beauftragt“ grau; Zwischenzeile je Geschoss bei Sortierung nach Ort; „Je Probenart“ zeigt die Stelle ohne Fläche (die steht in den Details).
- **Nach Stelle:** die Probenahmestelle steht vorn, die Probennummer klein am Wert („12 · P1“, „3,2 · P7“) statt „P1 · P7“ als Zeilenkopf. Kopieren für Excel liefert dieselben Spalten wie bisher (mit „Probe“).
- **Aufgeklappte Probe kompakt:** Hinweise oben als Satz, links alle Parameter als kleine Tabelle, rechts Stand, Prüfbericht, Labor-Nr., Probenahme, Beschreibung.
- Ansicht „Nach Stelle / Je Probenart“ unter „Mehr …“ (gilt weiter je Browser); Kurzanleitung mit „Neu in 2.0.0“. Spektron-Look v1 (Segoe UI), Leistenfarbe Labor.
- Unverändert: Import, Prüfungen, XML↔PDF-Abgleich, Bewertung, Storno-Regel, Übernahme und `_Ergebnisse.json`.
- Spektron-Kette auf die neuen Wege von FotoKit 2.0 und PlanKit 2.0 umgestellt (lief seit FotoKit 2.0 nachts rot).

## 1.15.0 · 01.11.2026
- Spektron-Leiste v2: Schritt „BerichtKit · Brandbericht“ bzw. „· Asbestbericht“, wenn BerichtKit sich die Berichtsart des Projekts gemerkt hat (der Link öffnet genau diese); Haken bei BerichtKit nur für einen gespeicherten Bericht dieser Art, dessen Datei noch in „Mitteilungen“ liegt (Projekte ohne BerichtKit-Angaben wie bisher nach dem Dateinamen). Nach dem gespeicherten Bericht heißt der Knopf „Weiter: Ans Büro übergeben →“ (Projektzentrale, eigenes Fenster). „Weiter“ nennt im Tooltip Ziel und Grund. Keine Nummern mehr an den Schritten (✓ reicht), die eigene App ist deutlicher markiert, „Aktuelles Projekt“ im Projektmenü lädt nicht mehr neu.

## 1.14.0 · 31.10.2026
- **Prüfungen auch beim Einlesen des Ordners:** Bisher liefen die Hinweise zum Bericht („3 Proben erkannt, laut Bericht 4“, doppelte Probenreferenz, doppelte P-Nummer) nur beim Import über den Dialog. Berichte, die du direkt im Ordner `Laborergebnisse` ablegst, werden jetzt genauso geprüft – der Hinweis steht am Prüfbericht und zählt bei den Hinweisen mit.
- **Gleichnamige XML und PDF aus verschiedenen Berichten:** Heißen `AR-123.xml` und `AR-123.pdf` gleich, gehören aber nicht zum selben Bericht (andere Berichtsnummer, Auftragsreferenz oder Batchkennung), hat ResultKit beim Einlesen des Ordners beide Dateien verworfen. Jetzt werden sie getrennt gelesen und erscheinen als zwei Prüfberichte, jeweils mit dem Hinweis „… heißen gleich, gehören aber nicht zum selben Bericht … – ResultKit liest sie getrennt. Bitte prüfen, ob beide Dateien hierher gehören.“ Die beiden bleiben auch dann zwei Prüfberichte, wenn sie dieselbe Berichtsnummer tragen (nur Auftragsreferenz oder Batch weichen ab) – sie werden nicht wieder zu einem Paar zusammengelegt und nicht gegeneinander abgeglichen. Der Import-Dialog fragt weiter wie bisher nach getrenntem Import.
- ResultKit ändert dabei nichts an den Werten: Es sind reine Hinweise.

## 1.13.0 · 31.10.2026
- **Stornierte Proben aus LabelKit** (Folge zu LabelKit 4.49.0 „Proben stornieren“): Eine in LabelKit stornierte Probe ist keine Probe mehr. ResultKit lässt sie im Laborauftrag weg – sie zählt nicht als offen oder ausstehend, nicht im Stand („3 von 3 Proben mit Ergebnis“) und nicht für „vollständig“. Ihre Nummer bleibt vergeben und wird keiner anderen Probe zugeordnet.
- **Laborwert für eine stornierte Probe:** Steht sie trotzdem im Prüfbericht, erscheint oben der Hinweis „P7 ist in LabelKit storniert – der Laborwert gehört zu keiner offenen Probe (Prüfbericht …). ResultKit übernimmt ihn nicht; gilt die Probe doch, heb das Storno in LabelKit auf.“ – statt „nicht beauftragt“. Der Wert steht nicht in der Ergebnistabelle und geht nicht nach `_Ergebnisse.json` (PlanKit, FotoKit); der Hinweis geht mit. In der Prüfberichtskarte ist die Probe als „storniert“ gekennzeichnet.
- Storno setzen und aufheben schreibt die LabelKit-Datei neu – ResultKit zeigt dann „Geändert seit der Übernahme“. Wurde schon vorher (mit ResultKit vor 1.13) übernommen und führt `_Ergebnisse.json` noch eine stornierte Probe, zeigt „Jetzt dran“ einmal „Bitte einmal erneut übernehmen“.

## 1.12.1 · 30.10.2026
- **Projektzuordnung beim LabelKit-Auftrag:** Steht im LabelKit-Feld „Projektnummer“ zusätzlich die Adresse (ältere Projekte, z. B. „26.0512 Stegerwaldstraße Leverkusen“), wurde der Auftrag fälschlich als „gehört zu einem anderen Projekt“ blockiert – dann fehlten Probenliste und Beschreibungsabgleich. Jetzt zählt nur die Projektnummer; eine andere Nummer blockiert weiter. Bitte bei betroffenen Projekten einmal erneut übernehmen.

## 1.12.0 · 30.10.2026
- **Beschreibung LabelKit ↔ Prüfbericht:** Eurofins schreibt den Text der Laborübergabe wörtlich zurück (geprüft an 15 echten Asbestproben, sogar Tippfehler bleiben stehen). Weicht er bei einer Probe von LabelKit ab, steht an der Probe jetzt „Beschreibung: LabelKit „…“, Bericht … „…“ – stimmt die Zuordnung?“. Das fängt umnummerierte oder nachträglich geänderte Proben ab, bevor ein Wert der falschen Stelle zugeordnet wird – für PAK, Chlorid, Asbest und Sonstige. Nur Hinweis, nichts wird geändert; der Hinweis geht mit nach `_Ergebnisse.json`.
- Angeglichen werden nur Leerraum, Groß-/Kleinschreibung, Striche und Anführungszeichen; Bohrkerne (andere Reihenfolge in der Übergabe) und Proben ohne Beschreibung werden nicht verglichen, „Tiefe: …“ am Ende zählt nicht.

## 1.11.0 · 30.10.2026
- Spektron-Leiste: neuer Schritt „BerichtKit“ (Asbest-Untersuchungsbericht) zwischen PlanKit und BelegKit – Haken, sobald ein Bericht in „Mitteilungen“ liegt. Gemeinsames Modul spektron-ordner.js: neuer Bereich „BerichtKit“ (Angaben zum Bericht in „_Spektron/BerichtKit“).

## 1.10.0 · 30.10.2026
- **Nachweisgrenze an jedem Asbestwert:** Eurofins nennt die Nachweisgrenze (VDI 3866-5) nicht im Feld BG, sondern im Gruppen-/Testnamen („Asbestfasern [NWG 0,001%]“). ResultKit liest sie jetzt mit und schreibt sie als `nwg` („0,001 %“, „0,1 %“, „1 %“) an den Wert in `_Ergebnisse.json`, dazu die Prüfnorm als `norm` („VDI 3866-5:2017-06 Anhang B“). Grundlage für den Asbest-Bericht: „Kein Asbest nachgewiesen“ heißt je nach Verfahren unter 0,001 % oder unter 1 %.
- Aufgeklappte Probe: hinter dem Asbestwert steht „(NWG 0,001 %)“; der Tooltip jedes Werts nennt BG, NWG und Norm, soweit der Bericht sie hat.
- Wurden Asbestergebnisse vor 1.10 übernommen, zeigt „Jetzt dran“ einmal „Bitte einmal erneut übernehmen“ – Werte ändern sich dadurch nicht.
- Neue Felder sind optional, Format `spektron-ergebnisse` bleibt Version 1; PlanKit und FotoKit lesen die Datei unverändert.

## 1.9.0 · 29.10.2026
- **Übernehmen überschreibt keinen neueren Stand mehr** (Prüfbericht 29.10.): Hat jemand anderes (anderes Fenster, anderer Rechner) die Ergebnisse inzwischen übernommen, oder ändert sich ein Bericht im Ordner, während die Rückfrage „Trotzdem übernehmen?“ offen ist, schreibt ResultKit nichts und meldet es.
- Gelesene Berichte werden je geöffnetem Projekt zwischengespeichert – ein verspätet fertiges Einlesen eines vorher geöffneten Projekts kann nicht mehr in ein anderes Projekt geraten.
- Gemeinsame Skalen: Hat ein Kollege die Datei inzwischen geändert, wird nichts überschrieben; die eigene Skala bleibt „noch nicht geteilt“ und geht beim nächsten Mal mit. Änderungen während des Teilens bleiben erhalten (gleich wie FotoKit und PlanKit).

## 1.8.1 · 29.10.2026
- Gemeinsames Modul spektron-ordner.js: Beim Umzug und bei der Ortswahl zählen in „Abrechnung“ nur noch die Dateien, die BelegKit selbst schreibt (Aufwand_<Kürzel>.json, _Abrechnung.json, <Nr>_Aufwand_<Datum>.json, _BelegKit_Sicherungen) – andere JSON dort bleiben liegen. Für ResultKit ändert sich nichts.

## 1.8.0 · 28.10.2026
- **Spektron-Ordner ist da:** Neue Projekte (ab 26.0560) und per Projektzentrale umgezogene Projekte haben `_Ergebnisse.json` jetzt unter `_Spektron/ResultKit`; noch nicht umgezogene Projekte werden weiter am bisherigen Ort gelesen und geschrieben (`spektron-ordner.js`, Umstellung aktiv). Prüfberichte bleiben in „Laborergebnisse“.

## 1.7.1 · 28.10.2026
- Leiste oben: die Haken für Proben, Fotos, Ergebnisse, Plan und Abrechnung finden die App-Daten auch im künftigen Ordner „_Spektron“ (spektron-ordner.js). Keine sichtbare Änderung.

## 1.7.0 · 28.10.2026
- **Vorbereitung „Spektron-Ordner“:** Die App-Daten eines Projekts ziehen später in den Unterordner `_Spektron` (Prüfberichte bleiben in „Laborergebnisse“). ResultKit liest und schreibt `_Ergebnisse.json`, die LabelKit-Datei, den Probenplan und die Projektdaten jetzt über `spektron-ordner.js` – bis zum Umzug am bisherigen Ort, es ändert sich nichts.
- Der Dateistand nennt die LabelKit-Datei weiter „Laboraufträge/…“, auch wenn sie später in `_Spektron` liegt – übernommene Ergebnisse bleiben gültig.

## 1.6.0 · 28.10.2026
- **Hauptwerte XML↔PDF abgleichen:** Liegen XML und PDF eines Prüfberichts vor, liest ResultKit aus der Ergebnistabelle der PDF die Hauptwerte (Σ16 EPA-PAK, Chlorid, Asbest) und vergleicht sie mit der XML. Zuordnung über Probenreferenz und Parameter (bei Chlorid je Probe/je Fläche zusätzlich über die Einheit); Schreibweisen wie „<0,5“ / „< 0,5“ oder „14“ / „14,0“ zählen als gleich.
- Weicht ein Wert ab: Hinweis beim Import und in „Jetzt dran“ (auch wenn XML und PDF verschieden benannt sind), an der Probe „⚠ Hinweis – PDF zeigt einen anderen Wert … Bitte mit dem unterschriebenen PDF prüfen; berichtigen kann nur das Labor.“ Die Prüfberichtskarte nennt das Ergebnis („Hauptwerte XML↔PDF: 12 geprüft ✓“, „⚠ 1 von 12 … weicht ab“ oder „Werte im PDF nicht erkannt – nicht abgeglichen“).
- Es wird nichts automatisch geändert: Messwerte kommen weiter ausschließlich aus der XML. Werte, die ein neuerer Bericht ersetzt hat (ganz oder je Parameter), melden nichts mehr.

## 1.5.0 · 28.10.2026
- **Oberflächenart und Raum gehen mit an PlanKit:** `_Ergebnisse.json` trägt an jeder Probe Oberflächenart (Aufsicht/Ansicht/Untersicht) und Raum aus dem LabelKit-Auftrag, dazu die Probenart, wenn der Prüfbericht keine nennt. PlanKit (ab 1.42) zeigt damit den Oberflächen-Balken und füllt das Raumbuch auch bei Proben aus dem Prüfbericht. Werte ändern sich nicht.
- Wurde ein Projekt vor 1.5 übernommen und hat der Laborauftrag Oberflächenart oder Raum, zeigt „Jetzt dran“ einmal „Bitte einmal erneut übernehmen“.

## 1.4.0 · 28.10.2026
- **Ergebnisse „Nach Stelle“** (neuer Standard, Umschalter „Nach Stelle / Je Probenart“ über der Übersicht, gilt je Browser): eine Zeile je Probenahmestelle, eine Spalte je Probenart – PAK und Chlorid derselben Stelle stehen nebeneinander, Asbest und Weitere ebenso. Gleiche Stelle heißt gleiche Bezeichnung aus LabelKit; Fläche (cm²), Oberflächenart und Attribute wie „verrußt“ zählen dafür nicht. Spalten ohne Proben gibt es nicht – ein reines PAK-Projekt sieht aus wie bisher, nur nach Ort sortiert.
- **Lesen wie in Excel, nichts bearbeitbar:** Spaltenkopf anklicken sortiert (Werte zuerst absteigend, erneut klicken dreht um; < BG unter jedem Messwert, leere Zellen immer zuletzt). Zeilen markieren mit Klick, Umschalt, Strg, Ziehen oder Pfeiltasten (Strg+A alle); Doppelklick oder Enter zeigt alle Parameter, Hinweise und Prüfbericht jeder Probe der Zeile, Esc schließt. **Strg+C** bzw. „⧉ Für Excel kopieren“ kopiert die markierten Zeilen (sonst alle) als Tabelle: in Excel landen die Werte in Zellen, in Word als Tabelle – Werte wie im Prüfbericht, Einheit im Spaltenkopf, ohne Farben. Der Spaltenkopf bleibt beim Blättern stehen.
- Werte und Bezeichnungen lassen sich in ResultKit nicht ändern: Grundlage ist der Prüfbericht des Labors. Ein falscher Wert wird vom Labor mit einem neuen Bericht berichtigt.

## 1.3.1 · 27.10.2026
- **Vollständigkeit richtig:** Eine Probe gilt erst als „✓ Ergebnis“, wenn keiner ihrer Werte mehr nur vorläufig ist. Bisher reichte ein endgültiger Wert – kam z. B. PAK endgültig, Chlorid aber nur vorläufig, stand die Probe als fertig da, und das Projekt konnte als „vollständig“ an die Projektzentrale gehen. Jetzt bleibt sie „vorläufig“ mit dem Hinweis, welcher Parameter fehlt („Nur vorläufige Werte für Chlorid …“); `_Ergebnisse.json` meldet dann `vollstaendig: false`.

## 1.3.0 · 27.10.2026
- **Eine Seite statt zwei Reitern.** „Übersicht“ und „Prüfung und Import“ sind zusammengelegt: oben „Jetzt dran“, darunter die Ergebnisse, ganz unten die Prüfberichte (zugeklappt).
- **„Jetzt dran“** zeigt den einen nächsten Schritt mit einem Hauptknopf: Berichte importieren → Ergebnisse übernehmen → grün „Übernommen ✓“ (nichts zu tun) → nach Änderungen im Ordner „Erneut übernehmen“. Darunter der Stand in einem Satz; Hinweise als Chip „⚠ n Hinweise“, der die betroffenen Proben und Berichte aufklappt.
- **Nach dem Import ohne Hinweise:** „AR-… eingelesen – Jetzt übernehmen?“ mit „Ergebnisse übernehmen“ oder „Erst ansehen“.
- **Proben aufklappen:** Klick auf eine Zeile zeigt alle Parameter (in der Bewertungsfarbe), Hinweise, Stand, Prüfbericht (vorläufig/endgültig, XML/PDF), Labor-Nr., Probenahmedatum und Art. Proben mit Hinweis tragen „⚠ Hinweis“ in der Zeile.
- Prüfberichte (Karten mit Kernwerten und „Alle Parameter“, ersetzte Berichte) und die Ablage für neue Berichte stehen im aufklappbaren Bereich „Prüfberichte“; ohne Bericht ist er offen.
- Unverändert: Import-Dialog, Ziehen überall, Regeln zum Zusammenführen, Bewertung und `_Ergebnisse.json`.

## 1.2.3 · 26.10.2026
- Liegt ein Prüfbericht als XML und als PDF mit anderem Dateinamen im Ordner, gelten die Werte der XML – auch wenn die PDF neuer ist. Vorher zeigte ResultKit dann „ohne Messwerte“ und den falschen Hinweis „Nur die PDF liegt vor“. Bei gleicher Berichtsnummer zählt die Datei mit Messwerten, dann der endgültige Bericht, sonst die neuere Datei; die PDF bleibt beim Bericht genannt.
- Chlorid in mg/m²: Nur Zahlen, „< …“, „> …“ und Texte wie „unter BG“, „n. n.“ werden in µg/cm² umgerechnet. Werte wie „(3)“ oder „1.250“ bleiben wie im Bericht mit dessen Einheit, statt ohne Umrechnung mit „µg/cm²“ beschriftet zu werden.
- Prüfbericht-Karte: Bei Asbest nach VDI 3866-5 (Asbestgehalt und Asbestart je Nachweisgrenze) erscheint der Befund auch, wenn er erst bei einer späteren Nachweisgrenze steht – vorher „-“.
- Sortierung nach Ort: Proben ohne Geschoss stehen am Ende, auch nach Gebäuden mit Geschoss (z. B. „Treppenhaus“ nach „Haus A 1.OG“).
- Skalen aus dem Probenplan werden wie in PlanKit geprüft; ungültige Skalen entfallen, Farben gelangen nur als „#rrggbb“ in die Anzeige.
- Schneller Projektwechsel: Nutzung und Skalen des vorigen Projekts überschreiben das neu geöffnete nicht mehr.

## 1.2.2 · 26.10.2026
- Asbest nach VDI 3866-5 wie bei Eurofins (je Nachweisgrenze „Asbestgehalt“ in % und „Asbestart“, nicht untersuchte Stufen „-“): Befund kurz als „Chrysotil · 5 - 20 %“ bzw. „Kein Asbest nachgewiesen“ – Art vor Gehalt, mit Einheit, gleiche Texte nur einmal. Ein Gehalt mit Zahl (z. B. „5 - 20“ oder „>1“ %) gilt als nachgewiesen, auch ohne Asbestart.

## 1.2.1 · 26.10.2026
- Liefert das Labor denselben Parameter zweimal – je Probe und je Fläche (Eurofins: „Chlorid (Cl)“ in µg/Probe und berechnet in mg/m² bzw. µg/cm²) –, zeigt und bewertet die Übersicht immer den Wert je Fläche. Vorher konnte je nach Reihenfolge in der XML der Wert je Probe erscheinen (z. B. „2800 µg/Probe“ ohne Bewertung).
- Asbest: leere Zeilen wie „Asbestgehalt: -“ erscheinen nicht mehr im Befund.

## 1.2.0 · 26.10.2026
- Übersicht mit drei Spalten: Probe · Probenahmestelle · Ergebnis. Die Bewertung ist die Farbe des Werts (ruhiges Pastell), die Ergebnisse stehen in allen Tabellen untereinander. Über jeder Tabelle eine kleine Legende mit den Kategorien und Bereichen.
- Über jeder Tabelle die Prüfberichte, aus denen die Werte stammen, mit Datum (vorläufige gekennzeichnet).
- **Chlorid wird bewertet:** VdS 2357, 5–10 µg/cm² als korrosionschemisch relevante Größenordnung – grün unterhalb (< 5), amber im Bereich (5 – < 10), rot oberhalb (≥ 10), unabhängig von der Nutzung. Gleiche Regel in PlanKit und FotoKit.
- Chlorid wird in µg/cm² gezeigt; ältere Berichte in mg/m² werden umgerechnet (1 µg/cm² = 10 mg/m²), der Wert laut Bericht steht im Tooltip.

## 1.1.0 · 26.10.2026
- Neue Startansicht **„Übersicht“**: die Ergebnisse auf einen Blick. Oben je Probenart eine Kachel (z. B. „34 / 40 · 12 auffällig · 6 offen“), darunter je Probenart eine einfache Tabelle: Probe · Probenahmestelle (Bezeichnung aus LabelKit) · Ergebnis.
  PAK nur mit Σ16 EPA-PAK und Bewertung in ruhigen Pastellfarben; Chlorid mit Wert (Bewertung nur mit hinterlegter Skala); Asbest mit dem Befund wie im Prüfbericht, nachgewiesener Asbest zart rot.
- Offene Proben bleiben als „ausstehend“ in ihrer Zeile; vorläufige Werte sind markiert. Filter „Nur auffällige“ und „Nur offene“, Sortierung nach Ort (Gebäude, Geschoss von unten nach oben, Raum) oder Probennummer – beides wird gemerkt.
- Was bisher die Seite war, steht unter **„Prüfung und Import“** (Stand je Probe, Prüfberichte, Import, „Ergebnisse übernehmen“). Ein Punkt am Reiter zeigt, wenn dort etwas zu tun ist.

## 1.0.0 · 26.10.2026
- Erste Version: Laborauftrag aus LabelKit gegen Prüfberichte in „Laborergebnisse“, Stand je Probe (Ergebnis, nur vorläufig, offen, nicht beauftragt).
- Prüfberichte (Eurofins-XML und PDF) importieren – per Dateiwahl oder Ziehen; fremde Projektnummer wird nicht vorgewählt, nichts wird überschrieben.
- Berichtskarten mit Kernwerten (Σ16 EPA-PAK, BaP, Chlorid, Asbest) und „Alle Parameter“; vorläufige Berichte werden durch endgültige ersetzt.
- „Ergebnisse übernehmen“ schreibt `Laborergebnisse/_Ergebnisse.json` für PlanKit, FotoKit und die Projektzentrale.
- Neuer Schritt „ResultKit“ in der Spektron-Leiste.
