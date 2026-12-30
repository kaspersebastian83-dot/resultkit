// ResultKit-Kern in Node: Laborauftrag (LabelKit) gegen Prüfberichte, Zusammenführen, _Ergebnisse.json. Synthetische Daten.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const E=await import('../src/ergebnisse.ts');
const {labelkitReport}=await import('../src/labelkit.ts');
const LR=await import('../src/labreport.ts');const {nachweisgrenze,pruefHinweise}=LR;
const UE=await import('../src/uebersicht.ts');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('OK Ergebnisse: '+name);};

const SUM='Summe 16 EPA-PAK exkl. BG',U='µg/m²';
// LabelKit: 3 PAK-Wischproben (1–3), 1 Chlorid (4), 1 Bohrkern-Rückstellprobe (5, ohne Analyse). Erfundene Orte.
const labelkit=JSON.stringify({version:'4.41.0',projekt:{nr:'99.9001'},
 proben:[1,2,3].map(i=>({_nr:i,matrix:'Wischprobe',datum:'08.10.2026',z2:`EG Testraum ${i}`,z3:'Wand',z4:'Ansicht',cm2:'400'})),
 chloridProben:[{chloridNr:4,matrix:'Wischprobe',datum:'08.10.2026',z2:'EG Testraum 1',z4:'Aufsicht'}],
 sonstigeProben:[{_nr:5,matrix:'Bohrkern',bkStatus:'R',bkId:'BK-1'}]});
// So schreibt Eurofins den Text der Laborübergabe zurück (wörtlich) – Proben außerhalb des Auftrags: frei erfunden.
const DESC={1:'EG Testraum 1, Wand, Ansicht, 400 cm²',2:'EG Testraum 2, Wand, Ansicht, 400 cm²',3:'EG Testraum 3, Wand, Ansicht, 400 cm²',4:'EG Testraum 1, Aufsicht'};
const auftrag=()=>labelkitReport(labelkit,'99.9001_08.10.2026_Daten.json','99.9001 Musterort');
const report=(bericht,proben,{vorlaeufig=false,ref='99.9001 Musterort',xml=true}={})=>({bericht,labor:'Eurofins',auftragsreferenz:ref,quelle:`${bericht}.xml`,batch:'',sources:xml?{xml:`${bericht}.xml`,pdf:`${bericht}.pdf`}:{pdf:`${bericht}.pdf`},
 rows:proben.map(([nr,werte])=>({label:`P${nr}`,ref:`Probe ${nr}`,desc:DESC[nr]??`Testbereich ${nr}`,art:'Wischprobe',labNr:`999-${nr}`,datum:'2026-10-08',...(werte?{werte}:{})})),expected:proben.length,references:[],warnings:[],results:[],...(vorlaeufig?{vorlaeufig:true}:{})});
const pak=v=>[{p:SUM,r:v,u:U,loq:'0,5'},{p:'Benzo[a]pyren',r:'< 0,5',u:U,loq:'0,5'}];

ok('Beschreibung: gleicher Text still, Abweichung als Hinweis an der Probe und in _Ergebnisse.json',()=>{
 const r=report('AR-9-01',[[1,pak('14')],[2,pak('8')]]);
 r.rows[0].desc='eg  testraum 1, Wand, Ansicht, 400 cm²';   // Leerraum/Schreibung zählen nicht
 r.rows[1].desc='EG Testraum 3, Wand, Ansicht, 400 cm²';    // vertauscht/umnummeriert
 const u=E.uebersicht('99.9001',auftrag(),[{report:r,geaendert:1}]);
 const z=Object.fromEntries(u.zeilen.map(z=>[z.label,z]));
 assert.equal(z.P1.hinweise.filter(h=>h.startsWith('Beschreibung')).length,0);
 assert.deepEqual(z.P2.hinweise,['Beschreibung: LabelKit „EG Testraum 2, Wand, Ansicht, 400 cm²“, Bericht AR-9-01 „EG Testraum 3, Wand, Ansicht, 400 cm²“ – stimmt die Zuordnung? In LabelKit oder beim Labor klären.']);
 assert.equal(z.P2.desc,'EG Testraum 2, Wand, Ansicht, 400 cm²','die Beschreibung aus LabelKit bleibt stehen');
 assert.ok(E.ergebnisDatei(u,auftrag(),[],'1.12.0').hinweise.some(h=>h.startsWith('P2: Beschreibung')));
});
ok('beschreibungWeichtAb: Striche/Anführungszeichen, Tiefe am Ende, Bohrkern und leere Texte nie',()=>{
 assert.equal(E.beschreibungWeichtAb('Zugestellte Probe vom 13.10.2026 - Kaminski','Zugestellte Probe vom 13.10.2026 – Kaminski'),false);
 assert.equal(E.beschreibungWeichtAb('Keller, „Altbau“','Keller, "Altbau"'),false);
 assert.equal(E.beschreibungWeichtAb('EG Flur, Wand, Tiefe: 0–2 cm','EG Flur, Wand'),false);
 assert.equal(E.beschreibungWeichtAb('BK-1 · Beton · 0–5 cm','BK-1 · 0–5 cm · Beton','Sonstige · Bohrkern'),false);
 assert.equal(E.beschreibungWeichtAb('EG Flur','',''),false);assert.equal(E.beschreibungWeichtAb('','EG Flur'),false);
 assert.equal(E.beschreibungWeichtAb('3. OG, Wohnzimmer, Spachtelmassel Zimmerdecke','3. OG, Wohnzimmer, Spachtelmasse Zimmerdecke'),true,'auch ein Buchstabe zählt');
});
ok('Laborauftrag: Rückstellprobe zählt nicht, Probe 4 als Chlorid',()=>{
 const a=auftrag();assert.deepEqual(a.rows.map(r=>[r.label,r.typ]),[['P1','PAK'],['P2','PAK'],['P3','PAK'],['P4','Chlorid']]);
});
ok('nichts eingegangen: alles offen, Stand nennt 0 von 4',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[]);
 assert.deepEqual(u.zeilen.map(z=>z.status),['offen','offen','offen','offen']);assert.equal(E.standText(u),'0 von 4 Proben mit Ergebnis · 4 offen');assert.equal(E.vollstaendig(u),false);
});
ok('vorläufig, dann endgültig: endgültige Werte gelten, vorläufiger Bericht ersetzt',()=>{
 const vorl=report('AR-1-01',[[1,pak('12')],[2,pak('8')]],{vorlaeufig:true}),endg=report('AR-1-02',[[1,pak('14')],[2,pak('9')],[3,pak('< 0,5')]]);
 const u=E.uebersicht('99.9001',auftrag(),[{report:vorl,geaendert:1},{report:endg,geaendert:2}]);
 const z=Object.fromEntries(u.zeilen.map(z=>[z.label,z]));
 assert.equal(z.P1.status,'ergebnis');assert.deepEqual(z.P1.werte.map(w=>w.r),['14','< 0,5']);
 assert.equal(z.P3.status,'ergebnis');assert.equal(z.P4.status,'offen');
 const b1=u.berichte.find(b=>b.bericht==='AR-1-01');assert.deepEqual(b1.ersetztDurch,['AR-1-02']);
 assert.equal(E.standText(u),'3 von 4 Proben mit Ergebnis · 1 offen');
 const datei=E.ergebnisDatei(u,auftrag(),[{name:'AR-1-02.xml',size:10,t:2}],'1.0.0',new Date('2026-10-26T10:00:00Z'));
 assert.deepEqual(datei.berichte.map(b=>b.bericht),['AR-1-02']);assert.deepEqual(datei.ersetzt,[{bericht:'AR-1-01',durch:['AR-1-02']}]);
 assert.deepEqual(datei.offen,['P4']);assert.equal(datei.vollstaendig,false);
 assert.equal(datei.berichte[0].proben[0].reportId,datei.berichte[0].id);assert.equal(datei.berichte[0].proben[0].werte[0].loq,'0,5');
});
ok('Oberflächenart und Raum aus LabelKit stehen auch an den Berichtsproben (für PlanKit)',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-7-01',[[1,pak('14')],[4,[{p:'Chlorid',r:'2',u:'µg/cm²'}]]]),geaendert:1}]);
 const d=E.ergebnisDatei(u,auftrag(),[],'1.5.0');const pr=Object.fromEntries(d.berichte[0].proben.map(p=>[p.label,p]));
 assert.equal(pr.P1.surface,'wall');assert.equal(pr.P1.raum,'EG Testraum 1');assert.equal(pr.P1.typ,'PAK');
 assert.equal(pr.P4.surface,'floor');assert.equal(pr.P4.typ,'Chlorid');
 assert.deepEqual(d.auftrag.proben.find(p=>p.label==='P4'),{label:'P4',typ:'Chlorid',ref:'Probe 4',desc:'EG Testraum 1, Aufsicht',surface:'floor',raum:'EG Testraum 1'});
});
ok('ohneLage: alte Datei ohne Oberflächenart, Auftrag mit – erneut übernehmen; neue Datei nicht',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-7-01',[[1,pak('14')]]),geaendert:1}]);const neu=E.ergebnisDatei(u,auftrag(),[],'1.5.0');
 const alt={...neu,auftrag:{...neu.auftrag,proben:neu.auftrag.proben.map(({surface,raum,...p})=>p)}};
 assert.equal(E.ohneLage(alt,auftrag()),true);assert.equal(E.ohneLage(neu,auftrag()),false);assert.equal(E.ohneLage(null,auftrag()),false);
});
ok('nur vorläufig: Status vorläufig, mit Hinweis; zählt nicht als Ergebnis',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-2-01',[[1,pak('12')]],{vorlaeufig:true}),geaendert:1}]);
 const p1=u.zeilen.find(z=>z.label==='P1');assert.equal(p1.status,'vorlaeufig');assert.match(p1.hinweise.join(' '),/endgültige Bericht fehlt/);
 assert.equal(u.zaehler.ergebnis,0);assert.equal(u.zaehler.vorlaeufig,1);
});
ok('endgültig nur für einen Teil der Werte: Probe bleibt vorläufig, Projekt nicht vollständig',()=>{
 // vorläufig: PAK und Chlorid; endgültig nur PAK → Chlorid gilt weiter vorläufig
 const vorl=report('AR-5-01',[[1,[...pak('12'),{p:'Chlorid',r:'3',u:'µg/cm²'}]],[2,pak('8')],[3,pak('1')],[4,[{p:'Chlorid',r:'2',u:'µg/cm²'}]]],{vorlaeufig:true});
 const endg=report('AR-5-02',[[1,pak('14')],[2,pak('9')],[3,pak('1')],[4,[{p:'Chlorid',r:'2',u:'µg/cm²'}]]]);
 const u=E.uebersicht('99.9001',auftrag(),[{report:vorl,geaendert:1},{report:endg,geaendert:2}]);
 const p1=u.zeilen.find(z=>z.label==='P1');
 assert.equal(p1.status,'vorlaeufig');assert.deepEqual(p1.werte.map(w=>[w.p,w.vorlaeufig]).sort(),[['Benzo[a]pyren',false],['Chlorid',true],[SUM,false]]);
 assert.match(p1.hinweise.join(' '),/^Nur vorläufige Werte für Chlorid – der endgültige Bericht fehlt dafür noch\.$/);
 assert.equal(u.zaehler.ergebnis,3);assert.equal(u.zaehler.vorlaeufig,1);assert.equal(E.vollstaendig(u),false);
 assert.equal(E.standText(u),'3 von 4 Proben mit Ergebnis · 1 nur vorläufig');
 assert.equal(E.ergebnisDatei(u,auftrag(),[],'1.3.1').vollstaendig,false,'an die Projektzentrale: nicht vollständig');
 assert.deepEqual(u.berichte.find(b=>b.bericht==='AR-5-01').ersetztDurch,undefined,'vorläufiger Bericht gilt noch für Chlorid');
});
ok('Chlorid beauftragt, nur PAK geliefert → Hinweis; nicht beauftragte Probe erkannt',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-3-01',[[4,pak('3')],[9,pak('1')]]),geaendert:1}]);
 const p4=u.zeilen.find(z=>z.label==='P4'),p9=u.zeilen.find(z=>z.label==='P9');
 assert.match(p4.hinweise.join(' '),/Chlorid beauftragt/);assert.equal(p9.status,'nichtBeauftragt');assert.equal(u.zaehler.nichtBeauftragt,1);
});
ok('nur PDF: keine Werte, Hinweis auf XML; Probe bleibt offen',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-4-01',[[1],[2]],{xml:false}),geaendert:1}]);
 assert.equal(u.zeilen.find(z=>z.label==='P1').status,'ohneWerte');assert.match(u.berichte[0].hinweise.join(' '),/Nur die PDF/);assert.equal(u.zaehler.offen,4);
});
ok('fremde Projektnummer in der Auftragsreferenz → Hinweis am Bericht',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-5-01',[[1,pak('2')]],{ref:'99.9002 Anderswo'}),geaendert:1}]);
 assert.match(u.berichte[0].hinweise.join(' '),/nennt Projekt 99\.9002/);
});
ok('Auftragsreferenz: ein Datum ist nie eine Projektnummer, bei mehreren gilt die des Projekts (Audit Lauf 2, B3)',()=>{
 const {projektnummerIn,projektnummern}=LR;
 const fall=ref=>E.uebersicht('99.9001',null,[{report:report('AR-6-01',[[1,pak('2')]],{ref}),geaendert:1}]).berichte[0].fremdProjekt??'';
 for(const ref of ['99.9001 Musterort','99.9001 vom 18.11.2026','Brandschaden 18.11.2026','Musterort, Ortstermin 18.11.2026','Ortstermin 18.11.2026 / 99.9001','1.11.2026','18.11.26','Probenahme 8.11.2026','25.0100 / 99.9001'])
  assert.equal(fall(ref),'',ref);
 assert.equal(fall('25.0100 Anderswo'),'25.0100');assert.equal(fall('Ortstermin 18.11.2026 / 25.0100'),'25.0100','Datum übersprungen, fremde Nummer zählt');
 assert.deepEqual(projektnummern('Ortstermin 18.11.2026, 26.0604 und 25.0100'),['26.0604','25.0100']);
 assert.equal(projektnummerIn('25.0100 / 26.0604','26.0604'),'26.0604');assert.equal(projektnummerIn('25.0100 / 26.0604'),'25.0100');
 assert.equal(projektnummerIn('26.0604.2 Nachtrag','26.0604'),'26.0604','Nummer mit Anhang bleibt erkannt');assert.equal(projektnummerIn('126.06045'),'','keine Ziffern davor/danach');
 // Hinweis beim Import (reportWarnings): Datum in der Referenz gibt keinen falschen Hinweis mehr
 const r=report('AR-6-01',[[1,pak('2')]],{ref:'99.9001 vom 18.11.2026'});
 assert.ok(!LR.reportWarnings(r,{report:'99.9001 Musterort'}).some(h=>/passt möglicherweise nicht/.test(h)));
 assert.ok(LR.reportWarnings({...r,auftragsreferenz:'Ortstermin 18.11.2026 / 25.0100'},{report:'99.9001 Musterort'}).some(h=>/passt möglicherweise nicht/.test(h)));
});
ok('Auftragsreferenz ganz ohne Projektnummer: ruhiger Hinweis am Bericht, Werte zählen (Audit Lauf 5, E11)',()=>{
 const u=ref=>E.uebersicht('99.9001',auftrag(),[{report:report('AR-7-01',[[1,pak('2')]],{ref}),geaendert:1}]);
 for(const ref of ['Brandschaden Musterort','Ortstermin 18.11.2026','Musterort, Wohnhaus']){
  const x=u(ref),b=x.berichte[0];
  assert.equal(b.fremdProjekt,undefined,ref);assert.equal(x.zaehler.ergebnis,1,'Wert zählt: '+ref);
  assert.ok(b.hinweise.some(h=>h===`Die Auftragsreferenz „${ref}“ nennt keine Projektnummer – bitte prüfen, ob der Bericht zu Projekt 99.9001 gehört. Die Werte zählen.`),ref);
 }
 for(const ref of ['99.9001 Musterort','Ortstermin 18.11.2026 / 99.9001','',' ']){const b=u(ref).berichte[0];assert.ok(!b.hinweise.some(h=>/keine Projektnummer/.test(h)),JSON.stringify(ref));}
 assert.ok(!u('25.0100 Anderswo').berichte[0].hinweise.some(h=>/keine Projektnummer/.test(h)),'fremdes Projekt: nur der Hinweis „nennt Projekt …“');
 // ohne Projektnummer des Ordners (Projekt unbekannt) kein Hinweis
 assert.ok(!E.uebersicht('',null,[{report:report('AR-7-01',[[1,pak('2')]],{ref:'Brandschaden'}),geaendert:1}]).berichte[0].hinweise.some(h=>/keine Projektnummer/.test(h)));
});
ok('gleicher Bericht zweimal abgelegt → neuere Datei, Hinweis',()=>{
 const alt=report('AR-6-01',[[1,pak('5')]]),neu={...report('AR-6-01',[[1,pak('6')]]),quelle:'AR-6-01 (2).xml'};
 const u=E.uebersicht('99.9001',auftrag(),[{report:alt,geaendert:1},{report:neu,geaendert:5}]);
 assert.equal(u.berichte.length,1);assert.equal(u.zeilen.find(z=>z.label==='P1').werte[0].r,'6');assert.match(u.hinweise.join(' '),/mehrfach/);
});
ok('gleicher Bericht als XML und neuere PDF mit anderem Dateinamen → Werte der XML gelten, PDF bleibt genannt',()=>{
 const xml={...report('AR-6-02',[[1,pak('7')]]),quelle:'export_123.xml',sources:{xml:'export_123.xml'}};
 const pdf={...report('AR-6-02',[[1]],{xml:false}),quelle:'AR-6-02.pdf'};
 for(const reihe of [[{report:xml,geaendert:1},{report:pdf,geaendert:5}],[{report:pdf,geaendert:5},{report:xml,geaendert:1}]]){
  const u=E.uebersicht('99.9001',auftrag(),reihe);
  assert.equal(u.berichte.length,1);const b=u.berichte[0],p1=u.zeilen.find(z=>z.label==='P1');
  assert.equal(p1.status,'ergebnis');assert.equal(p1.werte[0].r,'7');assert.equal(b.ohneWerte,false);
  assert.doesNotMatch(b.hinweise.join(' '),/Nur die PDF/);assert.deepEqual(b.sources,{xml:'export_123.xml',pdf:'AR-6-02.pdf'});
  assert.match(u.hinweise.join(' '),/mehrfach.*Es zählt die Datei mit Messwerten/);}
 // vorläufige XML: die PDF (dort ohne Vorläufig-Kennung) gehört trotzdem zum selben Bericht
 {const vx={...report('AR-6-04',[[1,pak('5')]],{vorlaeufig:true}),quelle:'export_9.xml',sources:{xml:'export_9.xml'}},vp={...report('AR-6-04',[[1]],{xml:false}),quelle:'AR-6-04.pdf'};
  const u=E.uebersicht('99.9001',auftrag(),[{report:vx,geaendert:1},{report:vp,geaendert:5}]);
  assert.deepEqual(u.berichte[0].sources,{xml:'export_9.xml',pdf:'AR-6-04.pdf'});assert.equal(u.berichte[0].vorlaeufig,true);}
 // gleiche Nummer, beide mit Werten: endgültig vor vorläufig, auch wenn der vorläufige neuer abgelegt ist
 const vorl={...report('AR-6-03',[[1,pak('3')]],{vorlaeufig:true}),quelle:'AR-6-03 vorl.xml'},endg=report('AR-6-03',[[1,pak('4')]]);
 const u=E.uebersicht('99.9001',auftrag(),[{report:endg,geaendert:1},{report:vorl,geaendert:9}]);
 assert.equal(u.zeilen.find(z=>z.label==='P1').werte[0].r,'4');assert.equal(u.berichte[0].vorlaeufig,undefined);
});
ok('ohne Laborauftrag: Werte sichtbar, Vollständigkeit nicht prüfbar',()=>{
 const u=E.uebersicht('99.9001',null,[{report:report('AR-7-01',[[1,pak('2')]]),geaendert:1}]);
 assert.equal(u.zaehler.erwartet,null);assert.equal(u.zeilen[0].status,'ergebnis');assert.match(u.hinweise.join(' '),/Kein Laborauftrag/);assert.equal(E.vollstaendig(u),false);
});
ok('vollständig: alle beauftragten Proben mit endgültigen Werten',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-8-01',[[1,pak('1')],[2,pak('1')],[3,pak('1')],[4,[{p:'Chlorid',r:'26',u:'µg/cm²'}]]]),geaendert:1}]);
 assert.equal(E.vollstaendig(u),true);assert.equal(E.standText(u),'4 von 4 Proben mit Ergebnis');
});
ok('_Ergebnisse.json: Rundweg und Ablehnung fremder/neuerer Formate',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-9-01',[[1,pak('1')]]),geaendert:1}]);
 const text=JSON.stringify(E.ergebnisDatei(u,auftrag(),[],'1.0.0'));
 assert.equal(E.liesErgebnisDatei(text).projekt,'99.9001');
 assert.throws(()=>E.liesErgebnisDatei('{"format":"x"}'),/nicht aus ResultKit/);
 assert.throws(()=>E.liesErgebnisDatei(JSON.stringify({...JSON.parse(text),version:2})),/aktualisieren/);
 assert.equal(E.standKennung([{name:'b.xml',size:1,t:2},{name:'a.pdf',size:3,t:4}]),'a.pdf|3|4\nb.xml|1|2');
});
// XML↔PDF-Abgleich der Hauptwerte (ab 1.6): PDF-Ergebnistabelle lesen, mit der XML vergleichen, Hinweis an der Probe.
const L=await import('../src/labreport.ts');const {labPages}=await import('./lab-fixtures.mjs');
const pdfMit=werte=>L.parseLabPDF(labPages({werte}),'AR.pdf');
const xmlMit=zeilen=>({...L.blankReport('AR.xml'),bericht:'AR-999-2099-000001-01',rows:zeilen.map(([nr,werte])=>({label:`P${nr}`,ref:`Probe ${nr}`,desc:'',werte}))});
ok('PDF: Hauptwerte je Probe aus der Ergebnistabelle (über mehrere Seiten, Spalten nach Lage)',()=>{
 const pdf=pdfMit([{zeile:'Summe 16 EPA-PAK exkl. BG  µg/m²',r:['14','8,5','< 0,5','','','','','','3']},{zeile:'Benzo[a]pyren  µg/m²',r:['1','1','1']}]);
 assert.deepEqual(pdf.pdfWerte['probe1'],[{zeile:'Summe 16 EPA-PAK exkl. BG µg/m²',r:'14'}]);assert.deepEqual(pdf.pdfWerte['probe3'],[{zeile:'Summe 16 EPA-PAK exkl. BG µg/m²',r:'< 0,5'}]);
 assert.deepEqual(pdf.pdfWerte['probe9'],[{zeile:'Summe 16 EPA-PAK exkl. BG µg/m²',r:'3'}],'zweite Ergebnisseite');assert.equal(pdf.pdfWerte['probe4'],undefined,'leere Zelle');
 assert.equal(Object.values(pdf.pdfWerte).flat().some(w=>/pyren/i.test(w.zeile)),false,'nur Hauptwerte');
});
ok('Abgleich: gleiche Werte ✓ (Schreibweise egal), Abweichung wird benannt',()=>{
 const xml=xmlMit([[1,[{p:SUM,r:'14,0',u:U}]],[2,[{p:SUM,r:'8,5',u:U}]],[3,[{p:SUM,r:'<0,5',u:U}]]]);
 let a=L.compareValues(xml,pdfMit([{zeile:`${SUM}  ${U}`,r:['14','8,5','< 0,5']}]));assert.equal(a.erkannt,true);assert.equal(a.geprueft,3);assert.deepEqual(a.abweichend,{});
 a=L.compareValues(xml,pdfMit([{zeile:`${SUM}  ${U}`,r:['41','8,5','< 0,5']}]));assert.equal(a.geprueft,3);assert.deepEqual(a.abweichend,{probe1:[{p:SUM,u:U,text:`${SUM} (${U}): XML „14,0“, PDF „41“`}]});
 a=L.compareValues(xml,pdfMit([{zeile:`${SUM}  ${U}`,r:['14','8,5','0,5']}]));assert.deepEqual(Object.keys(a.abweichend),['probe3'],'„<“ zählt');
});
ok('Abgleich: Chlorid je Probe und je Fläche über die Einheit getrennt; Asbest-Text; ohne Werte im PDF „nicht erkannt“',()=>{
 const xml=xmlMit([[4,[{p:'Chlorid',r:'1040',u:'µg/Probe'},{p:'Chlorid',r:'2,6',u:'µg/cm²'}]],[5,[{p:'Asbestart',r:'Chrysotil',u:''}]]]);
 const a=L.compareValues(xml,pdfMit([{zeile:'Chlorid  µg/Probe',r:['','','','1040']},{zeile:'Chlorid  µg/cm²',r:['','','','26']},{zeile:'Asbestart',r:['','','','','chrysotil']}]));
 assert.equal(a.geprueft,3);assert.deepEqual(a.abweichend,{probe4:[{p:'Chlorid',u:'µg/cm²',text:'Chlorid (µg/cm²): XML „2,6“, PDF „26“'}]});
 const leer=L.compareValues(xml,pdfMit([]));assert.equal(leer.erkannt,false);assert.equal(leer.geprueft,0);
});
ok('Übersicht: Abweichung als Hinweis an der Probe und am Bericht; ersetzter Bericht meldet nichts',()=>{
 const r=report('AR-1-02',[[1,pak('14')],[2,pak('8,5')]]);r.wertAbgleich={erkannt:true,geprueft:2,abweichend:{probe1:[{p:SUM,u:U,text:`${SUM} (${U}): XML „14“, PDF „41“`}]}};r.warnings.push(L.abgleichHinweis(['Probe 1'],1));
 const u=E.uebersicht('99.9001',auftrag(),[{report:r,geaendert:1}]);
 assert.deepEqual(u.berichte[0].wertAbgleich,{erkannt:true,geprueft:2,abweichend:1});assert.equal(u.berichte[0].hinweise.filter(h=>h.startsWith(L.ABGLEICH)).length,1,'Hinweis am Bericht genau einmal');
 assert.match(u.zeilen.find(z=>z.label==='P1').hinweise.join(' '),/PDF zeigt einen anderen Wert – Summe 16 EPA-PAK exkl\. BG \(µg\/m²\): XML „14“, PDF „41“ \(Bericht AR-1-02\)/);
 assert.equal(u.zeilen.find(z=>z.label==='P2').hinweise.some(h=>/PDF zeigt/.test(h)),false);
 const neu=report('AR-1-03',[[1,pak('14')],[2,pak('8,5')]]);const u2=E.uebersicht('99.9001',auftrag(),[{report:r,geaendert:1},{report:neu,geaendert:2}]);
 assert.equal(u2.zeilen.find(z=>z.label==='P1').hinweise.some(h=>/PDF zeigt/.test(h)),false,'Werte des ersetzten Berichts gelten nicht');
});
ok('Abgleich auch bei verschiedenen Dateinamen (XML und PDF derselben Berichtsnummer)',()=>{
 const xml={...xmlMit([[1,[{p:SUM,r:'14',u:U}]],[2,[{p:SUM,r:'8,5',u:U}]]]),auftragsreferenz:'99.9001 Musterort',sources:{xml:'Export.xml'},quelle:'Export.xml'};
 const pdf={...pdfMit([{zeile:`${SUM}  ${U}`,r:['41','8,5']}]),sources:{pdf:'Pruefbericht unterschrieben.pdf'},quelle:'Pruefbericht unterschrieben.pdf'};
 const u=E.uebersicht('99.9001',null,[{report:xml,geaendert:1},{report:pdf,geaendert:2}]);
 assert.equal(u.berichte.length,1);assert.deepEqual(u.berichte[0].sources,{xml:'Export.xml',pdf:'Pruefbericht unterschrieben.pdf'});
 assert.deepEqual(u.berichte[0].wertAbgleich,{erkannt:true,geprueft:2,abweichend:1});
 assert.match(u.zeilen.find(z=>z.label==='P1').hinweise.join(' '),/PDF zeigt einen anderen Wert.*XML „14“, PDF „41“/);
});
ok('Abgleich: einzeln ersetzter Wert meldet nichts mehr, der noch geltende schon',()=>{
 const chl={p:'Chlorid',r:'2,6',u:'µg/cm²'};
 const vorl=report('AR-1-01',[[1,[...pak('14'),chl]]],{vorlaeufig:true});
 vorl.wertAbgleich={erkannt:true,geprueft:2,abweichend:{probe1:[{p:SUM,u:U,text:`${SUM} (${U}): XML „14“, PDF „41“`},{p:'Chlorid',u:'µg/cm²',text:'Chlorid (µg/cm²): XML „2,6“, PDF „26“'}]}};vorl.warnings.push(L.abgleichHinweis(['Probe 1'],2));
 const end=report('AR-1-02',[[1,[{p:SUM,r:'15',u:U}]]]);
 const u=E.uebersicht('99.9001',null,[{report:vorl,geaendert:1},{report:end,geaendert:2}]);
 const h=u.zeilen.find(z=>z.label==='P1').hinweise.filter(x=>/PDF zeigt/.test(x));
 assert.equal(h.length,1);assert.match(h[0],/Chlorid/,'PAK ist ersetzt, Chlorid gilt noch');
 const b=u.berichte.find(x=>x.bericht==='AR-1-01');assert.equal(b.wertAbgleich.abweichend,1);assert.match(b.hinweise.find(x=>x.startsWith(L.ABGLEICH)),/1 Wert weicht ab/);
});
// Nachweisgrenze (ab 1.10): Eurofins nennt sie bei Asbest nur im Gruppen-/Test-/Methodennamen. Ergebniszeile als Mini-Element.
const zeileEl=felder=>({children:Object.entries(felder).map(([localName,textContent])=>({localName,textContent,children:[]}))});
ok('nachweisgrenze: aus Gruppe, sonst Test, sonst Methode; Schreibweise „0,001 %“',()=>{
 assert.equal(nachweisgrenze(zeileEl({GroupLevel1Name:'Asbestfasern [NWG 0,001%]',TestName:'Asbest [Einzelprobe, Nachweisgrenze 0,001 %]'})),'0,001 %');
 assert.equal(nachweisgrenze(zeileEl({GroupLevel1Name:'Asbestfasern [NWG 1%]'})),'1 %');
 assert.equal(nachweisgrenze(zeileEl({TestName:'Asbest [erweiterte Probenpräparation, NWG 0,1%]'})),'0,1 %');
 assert.equal(nachweisgrenze(zeileEl({Method:'Asbest [Einzelprobe, VDI 3866-5:2017-06 Anhang B, Nachweisgrenze 0,001 %]'})),'0,001 %');
 assert.equal(nachweisgrenze(zeileEl({GroupLevel1Name:'PAK',TestName:'PAK (16 EPA)'})),'','ohne Angabe nichts erfinden');
});
ok('ohneNwg: alte Datei ohne NWG, Berichte mit NWG – erneut übernehmen; neue Datei oder ohne Asbest nicht',()=>{
 const asb=nwg=>[{p:'Asbestgehalt',r:'-',u:'%',...(nwg?{nwg}:{})},{p:'Asbest',r:'Kein Asbest nachgewiesen',u:'',...(nwg?{nwg}:{})}];
 const u=E.uebersicht('99.9001',null,[{report:report('AR-5-01',[[6,asb('0,001 %')]]),geaendert:1}]);
 const alt=E.ergebnisDatei(E.uebersicht('99.9001',null,[{report:report('AR-5-01',[[6,asb()]]),geaendert:1}]),null,[],'1.9.0');
 const neu=E.ergebnisDatei(u,null,[],'1.10.0');
 assert.equal(neu.berichte[0].proben[0].werte[0].nwg,'0,001 %','NWG geht in _Ergebnisse.json');
 assert.equal(E.ohneNwg(alt,u),true);assert.equal(E.ohneNwg(neu,u),false);assert.equal(E.ohneNwg(null,u),false);
 const nurPak=E.uebersicht('99.9001',null,[{report:report('AR-6-01',[[1,pak('3')]]),geaendert:1}]);
 assert.equal(E.ohneNwg(E.ergebnisDatei(nurPak,null,[],'1.9.0'),nurPak),false);
 // Review PR #21: ein Asbestwert, für den der Bericht keine NWG nennt, darf den Hinweis nach frischer Übernahme nicht auslösen
 const gemischt=E.uebersicht('99.9001',null,[{report:report('AR-5-01',[[6,asb('0,001 %')],[7,asb()]]),geaendert:1}]);
 assert.equal(E.ohneNwg(E.ergebnisDatei(gemischt,null,[],'1.10.0'),gemischt),false,'frisch übernommen: kein Hinweis');
 const altGemischt=E.ergebnisDatei(E.uebersicht('99.9001',null,[{report:report('AR-5-01',[[6,asb()],[7,asb()]]),geaendert:1}]),null,[],'1.9.0');
 assert.equal(E.ohneNwg(altGemischt,gemischt),true,'alte Übernahme: Probe 6 hat jetzt eine NWG');
});

ok('Projektnummer mit Adresse im LabelKit-Feld: nur die Nummer zählt',()=>{
 const mit=nr=>labelkit.replace('"projekt":{"nr":"99.9001"}',`"projekt":{"nr":${JSON.stringify(nr)}}`);
 assert.notEqual(mit('x'),labelkit,'Testdaten enthalten das Projektfeld');
 assert.equal(labelkitReport(mit('99.9001 Stegerwaldstraße Leverkusen'),'a.json','99.9001 Musterort').rows.length>0,true);
 assert.equal(labelkitReport(mit('99.9001_Stegerwaldstraße_Leverkusen'),'a.json','99.9001 Musterort').rows.length>0,true);
 assert.throws(()=>labelkitReport(mit('99.9002 Stegerwaldstraße Leverkusen'),'a.json','99.9001 Musterort'),/Projektzuordnung blockiert/);
 assert.throws(()=>labelkitReport(mit('99.90010'),'a.json','99.9001 Musterort'),/Projektzuordnung blockiert/);
 assert.throws(()=>labelkitReport(mit('PAK'),'a.json','99.9001 Musterort'),/Projektzuordnung blockiert/,'ohne Nummer wie bisher');
});

// Storno (LabelKit 4.49.0): stornierte Proben behalten ihre Nummer, sind aber keine Proben mehr – wie gelöscht behandeln.
// P2 (PAK) und P4 (Chlorid) storniert, P3 nur mit `nrFest`. Echte Form `storniert: {am, kuerzel, grund}`; jeder wahre Wert zählt.
const STORNO={am:'2026-10-30T10:00:00.000Z',kuerzel:'Te',grund:'doppelt genommen'};
const mitStorno=(proben=[2],chlorid=true)=>{const d=JSON.parse(labelkit);d.nrSchutz=1;
 for(const p of d.proben){p.nrFest={am:'2026-10-29T08:00:00.000Z',anlass:'Etiketten'};if(proben.includes(p._nr))p.storniert=STORNO;}
 if(chlorid)d.chloridProben[0].storniert=true;return JSON.stringify(d);};
const auftragStorno=(...a)=>labelkitReport(mitStorno(...a),'99.9001_Daten.json','99.9001 Musterort');
ok('Storno: stornierte Proben fehlen im Laborauftrag, Nummern bleiben als storniert vermerkt',()=>{
 const a=auftragStorno();
 assert.deepEqual(a.rows.map(r=>r.label),['P1','P3']);assert.equal(a.expected,2);assert.deepEqual(a.storniert,['P2','P4']);
 assert.deepEqual(a.warnings,['1 Bohrkern-Rückstellprobe (nur gesägt und aufbewahrt, keine Analyse) nicht übernommen – dafür gibt es keinen Laborwert.'],'Storno selbst ist kein Hinweis');
 assert.equal(auftrag().storniert,undefined,'ohne Storno kein Feld');
 const alle=labelkitReport(mitStorno([1,2,3]),'a.json','99.9001 Musterort');
 assert.deepEqual(alle.rows,[]);assert.deepEqual(alle.warnings.at(-1),'Alle Proben der LabelKit-Datei sind storniert.');
 // gleiche Nummer aktiv und storniert (darf LabelKit nicht schreiben): die aktive Probe gilt
 const d=JSON.parse(labelkit);d.sonstigeProben.push({_nr:1,matrix:'Material',storniert:STORNO});
 const dop=labelkitReport(JSON.stringify(d),'a.json','99.9001 Musterort');assert.deepEqual(dop.rows.map(r=>r.label),['P1','P2','P3','P4']);assert.equal(dop.storniert,undefined);
});
ok('Storno: nicht offen, nicht ausstehend, nicht gezählt – Projekt ohne die stornierten Proben vollständig',()=>{
 const leer=E.uebersicht('99.9001',auftragStorno(),[]);
 assert.deepEqual(leer.zeilen.map(z=>[z.label,z.status]),[['P1','offen'],['P3','offen']]);
 assert.equal(leer.zaehler.offen,2);assert.equal(leer.zaehler.erwartet,2);assert.equal(E.standText(leer),'0 von 2 Proben mit Ergebnis · 2 offen');
 assert.deepEqual(leer.storniert,['P2','P4']);assert.deepEqual(leer.hinweise,[],'ohne Laborwert kein Hinweis');
 const leerDatei=E.ergebnisDatei(leer,auftragStorno(),[],'1.13.0');
 assert.deepEqual(leerDatei.offen,['P1','P3']);assert.deepEqual(leerDatei.auftrag.proben.map(p=>p.label),['P1','P3']);
 assert.deepEqual(UE.uebersichtGruppen(leer.zeilen).flatMap(g=>g.zeilen.filter(z=>z.ausstehend).map(z=>z.label)),['P1','P3'],'„ausstehend“ nur für nicht stornierte');
 const fertig=E.uebersicht('99.9001',auftragStorno(),[{report:report('AR-5-01',[[1,pak('3')],[3,pak('1')]]),geaendert:1}]);
 assert.equal(E.vollstaendig(fertig),true);assert.equal(E.standText(fertig),'2 von 2 Proben mit Ergebnis');
});
ok('Storno: Laborwert für eine stornierte Probe → eigener Hinweis, kein Ergebnis, nicht „nicht beauftragt“, nicht an PlanKit',()=>{
 const r=report('AR-5-02',[[1,pak('3')],[2,pak('42')],[3,pak('1')],[4,[{p:'Chlorid',r:'26',u:'µg/cm²'}]],[9,pak('1')]]);
 const u=E.uebersicht('99.9001',auftragStorno(),[{report:r,geaendert:1}]);
 assert.deepEqual(u.zeilen.map(z=>[z.label,z.status]),[['P1','ergebnis'],['P3','ergebnis'],['P9','nichtBeauftragt']]);
 assert.deepEqual(u.zaehler,{erwartet:2,ergebnis:2,vorlaeufig:0,strittig:0,offen:0,nichtBeauftragt:1},'P2/P4 weder Ergebnis noch offen noch nicht beauftragt');
 assert.deepEqual(u.hinweise,[
  'P2 ist in LabelKit storniert – der Laborwert gehört zu keiner offenen Probe (Prüfbericht AR-5-02). ResultKit übernimmt ihn nicht; gilt die Probe doch, heb das Storno in LabelKit auf.',
  'P4 ist in LabelKit storniert – der Laborwert gehört zu keiner offenen Probe (Prüfbericht AR-5-02). ResultKit übernimmt ihn nicht; gilt die Probe doch, heb das Storno in LabelKit auf.']);
 assert.equal(UE.uebersichtGruppen(u.zeilen).flatMap(g=>g.zeilen).some(z=>z.label==='P2'||z.label==='P4'),false,'nicht in der Ergebnistabelle');
 const datei=E.ergebnisDatei(u,auftragStorno(),[],'1.13.0');
 assert.deepEqual(datei.berichte[0].proben.map(p=>p.label),['P1','P3','P9'],'Wert der stornierten Probe geht nicht an PlanKit/FotoKit');
 assert.ok(datei.hinweise.some(h=>h.startsWith('P2 ist in LabelKit storniert')),'Hinweis geht mit nach _Ergebnisse.json');
 // 2.6 (Audit Lauf 2, B1): stornierte Proben mit Messwert als eigenes, optionales Feld – für BelegKit
 assert.deepEqual(u.storniertMitWert,['P2','P4']);assert.deepEqual(datei.storniertMitWert,['P2','P4']);
 assert.deepEqual(E.ergebnisDatei(E.uebersicht('99.9001',auftragStorno(),[]),auftragStorno(),[],'2.6.0').storniertMitWert,[],'kein Wert → leer, aber vorhanden');
 const ohneWert=E.uebersicht('99.9001',auftragStorno(),[{report:report('AR-5-03',[[1],[2]],{xml:false}),geaendert:1}]);
 assert.deepEqual(ohneWert.storniertMitWert,[],'im Bericht ohne Messwerte zählt nicht');
 assert.deepEqual(datei.offen,[]);
 // Bericht ohne Messwerte (nur PDF) nennt die stornierte Probe: eigener Satz; ersetzter Bericht meldet nichts
 const nurPdf=E.uebersicht('99.9001',auftragStorno(),[{report:report('AR-5-03',[[2]],{xml:false}),geaendert:1}]);
 assert.deepEqual(nurPdf.hinweise,['P2 ist in LabelKit storniert, steht aber im Prüfbericht AR-5-03 (ohne Messwerte) – gehört zu keiner offenen Probe.']);
 const ersetzt=E.uebersicht('99.9001',auftragStorno(),[{report:report('AR-5-04',[[2,pak('40')]],{vorlaeufig:true}),geaendert:1},{report:report('AR-5-05',[[2,pak('42')],[1,pak('3')]]),geaendert:2}]);
 assert.deepEqual(ersetzt.hinweise.map(h=>h.match(/Prüfberichte? [^)]*/)[0]),['Prüfbericht AR-5-05']);
});
ok('Storno: Fingerabdruck – Storno setzen oder aufheben ändert die LabelKit-Datei, damit den Stand („geändert“)',()=>{
 // ResultKit vergleicht Name|Größe|Änderungszeit der LabelKit-Datei. LabelKit schreibt beim Storno (und beim Aufheben) die feste Datei neu.
 const vorher=labelkit,nachher=mitStorno([2],false),aufgehoben=JSON.stringify({...JSON.parse(nachher),proben:JSON.parse(nachher).proben.map(({storniert,...p})=>({...p,nrFest:{am:'2026-10-31T09:00:00.000Z',anlass:'Storno aufgehoben'}}))});
 const stand=(text,t)=>E.standKennung([{name:'Laboraufträge/99.9001_Daten.json',size:Buffer.byteLength(text),t},{name:'AR-1.xml',size:10,t:1}]);
 assert.notEqual(stand(vorher,100),stand(nachher,200));assert.notEqual(stand(nachher,200),stand(aufgehoben,300));
 assert.notEqual(Buffer.byteLength(vorher),Buffer.byteLength(nachher),'auch die Größe ändert sich');
 // gleicher Dateistand, aber vor 1.13 übernommen (P2 noch offen/mit Wert in der Datei) → einmal erneut übernehmen
 const r=report('AR-5-06',[[1,pak('3')],[2,pak('42')]]);
 const alt=E.ergebnisDatei(E.uebersicht('99.9001',auftrag(),[{report:r,geaendert:1}]),auftrag(),[],'1.12.1');
 const u=E.uebersicht('99.9001',auftragStorno([2],false),[{report:r,geaendert:1}]);
 assert.equal(E.mitStorniert(alt,u),true);
 assert.equal(E.mitStorniert(E.ergebnisDatei(u,auftragStorno([2],false),[],'1.13.0'),u),false,'neu übernommen: nichts mehr zu tun');
 assert.equal(E.mitStorniert(alt,E.uebersicht('99.9001',auftrag(),[{report:r,geaendert:1}])),false,'ohne Storno nie');
 assert.equal(E.mitStorniert(null,u),false);
});


ok('Prüfhinweise am Bericht: Probenzahl, doppelte Referenz und P-Nummer (auch beim Einlesen des Ordners)',()=>{
 const r=report('AR-9-01',[[1,pak('1')],[2,pak('2')]]);
 assert.deepEqual(pruefHinweise(r),[],'unauffälliger Bericht: nichts');
 assert.deepEqual(pruefHinweise({...r,expected:3}),['2 Proben erkannt/bearbeitet; laut Bericht 3.']);
 const gleichesLabel={...r,expected:3,rows:[...r.rows,{...r.rows[0],ref:'Probe 1b'}]};
 assert.deepEqual(pruefHinweise(gleichesLabel),['Doppelte P-Nummer: P1.']);
 const gleicheRef={...r,expected:3,rows:[...r.rows,{...r.rows[0],label:'P3'}]};
 assert.deepEqual(pruefHinweise(gleicheRef),['Doppelte Probenreferenz: Probe 1.']);
});

ok('Ordner: getrennt gelesene XML und PDF gleicher Berichtsnummer (andere Auftragsreferenz) bleiben zwei Berichte',()=>{
 const xml={...report('AR-5-01',[[1,pak('7')]]),sources:{xml:'AR-5.xml'},quelle:'AR-5.xml',getrennt:true};
 const pdf={...report('AR-5-01',[[1]],{ref:'99.9002 Anderswo',xml:false}),sources:{pdf:'AR-5.pdf'},quelle:'AR-5.pdf',getrennt:true};
 const u=E.uebersicht('99.9001',auftrag(),[{report:xml,geaendert:1},{report:pdf,geaendert:2}]);
 assert.equal(u.berichte.length,2,'nicht wieder zu einem Paar zusammengeführt');
 assert.deepEqual(u.berichte.map(b=>b.sources),[{xml:'AR-5.xml'},{pdf:'AR-5.pdf'}]);
 assert.ok(!u.hinweise.some(h=>/mehrfach im Ordner/.test(h)),'kein „liegt mehrfach“');
 assert.equal(u.berichte[1].auftragsreferenz,'99.9002 Anderswo','die PDF behält ihre eigenen Angaben');
 assert.ok(u.berichte[1].hinweise.some(h=>/nennt Projekt 99\.9002/.test(h)));
 assert.ok(!u.berichte[0].wertAbgleich,'kein XML↔PDF-Abgleich über fremde Dateien');
 assert.equal(u.zeilen.find(z=>z.label==='P1').werte[0].r,'7');
 // Ohne die Markierung bleibt es beim bisherigen Verhalten (XML und PDF desselben Berichts mit anderem Dateinamen = ein Bericht)
 const {getrennt:_a,...x2}=xml,{getrennt:_b,...p2}=pdf;
 assert.equal(E.uebersicht('99.9001',auftrag(),[{report:x2,geaendert:1},{report:p2,geaendert:2}]).berichte.length,1);
});

// ---- 2.2: Welcher Prüfbericht gilt (Audit K2, M1, m6, m8; Entscheidung 10.11.2026) – erfundene Nummern und Orte ----
const fassung=(code,proben,opt={})=>report(code,proben,opt);
const werteVon=(u,label)=>u.zeilen.find(z=>z.label===label).werte.map(w=>`${w.r}@${w.bericht}`);
ok('berichtsFassung: Eurofins-Block -NN am Ende; anderes Labor oder ohne Block → eigener Bericht',()=>{
 assert.deepEqual(E.berichtsFassung('AR-999-2099-000001-01','Eurofins'),{grund:'AR-999-2099-000001',fassung:1});
 assert.deepEqual(E.berichtsFassung(' ar-999-2099-000001–02 ','Eurofins'),{grund:'AR-999-2099-000001',fassung:2},'Schreibung, Leerraum, Gedankenstrich');
 assert.deepEqual(E.berichtsFassung('AR-999-2099-000001','Eurofins'),{grund:'AR-999-2099-000001',fassung:null},'sechs Ziffern sind kein Fassungsblock');
 assert.deepEqual(E.berichtsFassung('AR-1-1','Eurofins'),{grund:'AR-1-1',fassung:null},'eine Ziffer ist kein Block');
 assert.deepEqual(E.berichtsFassung('X-1-02','Labor Muster'),{grund:'X-1-02',fassung:null},'anderes Labor: Block nicht gelesen');
});
ok('M1: -01 und -02 desselben Berichts, die ältere Fassung später gespeichert → -02 gilt',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-77-01',[[1,pak('12')]]),geaendert:9},{report:fassung('AR-77-02',[[1,pak('14')]]),geaendert:5}]);
 assert.deepEqual(werteVon(u,'P1'),['14@AR-77-02','< 0,5@AR-77-02']);
 assert.deepEqual(u.berichte.find(b=>b.bericht==='AR-77-01').ersetztDurch,['AR-77-02']);assert.deepEqual(u.konflikte,[]);
 assert.deepEqual(E.ergebnisDatei(u,auftrag(),[],'2.2.0').berichte.map(b=>b.bericht),['AR-77-02']);
 // nur gleiche Nummer und Fassung zweimal: dann (und nur dann) die neuere Datei
 const zwei=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-77-02',[[1,pak('14')]]),geaendert:5},{report:{...fassung('AR-77-02',[[1,pak('15')]]),quelle:'AR-77-02 (2).xml'},geaendert:9}]);
 assert.equal(werteVon(zwei,'P1')[0],'15@AR-77-02');
});
ok('M1: vorläufige -02 schlägt endgültige -01 nicht; endgültige -02 ersetzt vorläufige -01 (wie bisher)',()=>{
 const a=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-78-01',[[1,pak('12')]]),geaendert:1},{report:fassung('AR-78-02',[[1,pak('20')]],{vorlaeufig:true}),geaendert:2}]);
 assert.equal(werteVon(a,'P1')[0],'12@AR-78-01');
 const b=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-78-02',[[1,pak('20')]]),geaendert:1},{report:fassung('AR-78-01',[[1,pak('12')]],{vorlaeufig:true}),geaendert:2}]);
 assert.equal(werteVon(b,'P1')[0],'20@AR-78-02');
});
// K2-Nachstellung aus dem Audit: Projekt mit 3 PAK-Proben und eigenem Bericht, dazu ein fremder Bericht (andere Nummer, „Probe 1–3“), Datei neuer.
const auftrag3=()=>labelkitReport(JSON.stringify({version:'5.0.0',projekt:{nr:'99.9001'},proben:[1,2,3].map(i=>({_nr:i,matrix:'Wischprobe',datum:'08.10.2026',z2:`EG Testraum ${i}`,z3:'Wand',z4:'Ansicht',cm2:'400'}))}),'99.9001_Daten.json','99.9001 Musterort');
const eigen=()=>fassung('AR-100-2026-000001-01',[[1,pak('14')],[2,pak('8')],[3,pak('2')]]);
const anderswo=ref=>{const r=fassung('AR-200-2026-000009-01',[[1,pak('900')],[2,pak('700')],[3,pak('500')]],{ref});r.rows.forEach((x,i)=>x.desc=`OG Anderswo Raum ${i+1}, Decke, 400 cm²`);return r;};
ok('K2 mit Projektnummer in der Auftragsreferenz: fremde Werte zählen nicht, eigener Bericht bleibt, Hinweis nennt Tippfehler',()=>{
 const u=E.uebersicht('99.9001',auftrag3(),[{report:eigen(),geaendert:1},{report:anderswo('99.9002 Anderswo Hauptstr. 3'),geaendert:9}]);
 assert.deepEqual(['P1','P2','P3'].map(l=>werteVon(u,l)[0]),['14@AR-100-2026-000001-01','8@AR-100-2026-000001-01','2@AR-100-2026-000001-01']);
 const f=u.berichte.find(b=>b.bericht.startsWith('AR-200'));assert.equal(f.fremdProjekt,'99.9002');assert.equal(f.ersetztDurch,undefined);
 assert.match(f.hinweise[0],/nennt Projekt 99\.9002 – dieses Projekt ist 99\.9001\. ResultKit übernimmt die Werte dieses Berichts nicht\. Das gilt auch, wenn nur die Auftragsreferenz einen Tippfehler hat/);
 assert.equal(u.berichte.find(b=>b.bericht.startsWith('AR-100')).ersetztDurch,undefined);assert.deepEqual(u.konflikte,[]);
 assert.ok(u.zeilen.every(z=>!z.hinweise.some(h=>/Beschreibung/.test(h))),'fremde Proben erzeugen keine Hinweise an den eigenen');
 assert.equal(E.standText(u),'3 von 3 Proben mit Ergebnis');
 const d=E.ergebnisDatei(u,auftrag3(),[],'2.2.0');
 assert.deepEqual(d.berichte.map(b=>b.bericht),['AR-100-2026-000001-01']);assert.deepEqual(d.ersetzt,[]);
 assert.ok(d.hinweise.some(h=>/AR-200-2026-000009-01 nennt Projekt 99\.9002/.test(h)));
});
ok('K2 ohne Projektnummer in der Auftragsreferenz: Konflikt, beide Werte sichtbar, nichts übernehmbar; Beschreibung weicht überall ab',()=>{
 const u=E.uebersicht('99.9001',auftrag3(),[{report:eigen(),geaendert:1},{report:anderswo('Anderswo Hauptstr. 3'),geaendert:9}]);
 assert.deepEqual(u.konflikte,[{berichte:['AR-100-2026-000001-01','AR-200-2026-000009-01'],proben:['P1','P2','P3']}]);
 const p1=u.zeilen.find(z=>z.label==='P1');
 assert.deepEqual(p1.werte.filter(w=>w.p===SUM).map(w=>`${w.r}@${w.bericht}`).sort(),['14@AR-100-2026-000001-01','900@AR-200-2026-000009-01']);
 assert.deepEqual(p1.konflikt.map(k=>k.p),[SUM,'Benzo[a]pyren']);
 assert.match(p1.hinweise[0],/^Zwei Prüfberichte: .*„14“.*„900“.*es gilt keiner, bis eine der Dateien aus „Laborergebnisse“ genommen ist\.$/);
 assert.ok(u.berichte.every(b=>!b.ersetztDurch),'keiner ist „ersetzt“');
 assert.ok(u.berichte.every(b=>b.konfliktMit?.length===1));
 assert.throws(()=>E.ergebnisDatei(u,auftrag3(),[],'2.2.0'),/Nicht übernommen: AR-100-2026-000001-01 und AR-200-2026-000009-01 haben Werte für P1, P2, P3/);
 assert.deepEqual(u.fremdVerdacht,[{bericht:'AR-200-2026-000009-01',proben:3}]);
 const g=UE.uebersichtGruppen(u.zeilen)[0].zeilen[0];assert.deepEqual(g.konflikt.werte.map(w=>w.r).sort(),['14','900']);assert.equal(g.bewertet,null,'nicht bewertet');
 assert.match(UE.zelleText('PAK',g,U),/14 \(AR-100-2026-000001-01\) \/ 900 \(AR-200-2026-000009-01\) – 2 Berichte, ungeklärt|900 \(AR-200-2026-000009-01\) \/ 14/);
});
ok('Beschreibung weicht bei allen Proben eines Berichts ab (ohne Überschneidung) → fremdVerdacht; bei einem Teil nicht',()=>{
 const r=anderswo('Anderswo');const u=E.uebersicht('99.9001',auftrag3(),[{report:r,geaendert:1}]);
 assert.deepEqual(u.fremdVerdacht,[{bericht:'AR-200-2026-000009-01',proben:3}]);assert.deepEqual(u.konflikte,[]);
 const teil=anderswo('Anderswo');teil.rows[0].desc='EG Testraum 1, Wand, Ansicht, 400 cm²';
 assert.deepEqual(E.uebersicht('99.9001',auftrag3(),[{report:teil,geaendert:1}]).fremdVerdacht,[]);
});
ok('Zwei verschiedene Berichte, gleiche Probe: Konflikt – auch vorläufig gegen endgültig (Entscheidung a)',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-31-01',[[1,pak('12')]],{vorlaeufig:true}),geaendert:1},{report:fassung('AR-32-01',[[1,pak('14')]]),geaendert:2}]);
 assert.deepEqual(u.konflikte.map(k=>k.proben),[['P1']]);assert.equal(u.berichte.find(b=>b.bericht==='AR-31-01').ersetztDurch,undefined);
 // anderes Labor: „-01“/„-02“ ist dort keine Fassung → zwei Berichte
 const lab=c=>({...fassung(c,[[1,pak(c.endsWith('1')?'3':'4')]]),labor:'Labor Muster'});
 assert.equal(E.uebersicht('99.9001',auftrag(),[{report:lab('X-5-01'),geaendert:1},{report:lab('X-5-02'),geaendert:2}]).konflikte.length,1);
 // Eurofins-Nummer ohne Block ist nicht dieselbe wie eine mit Block, auch wenn der Rest gleich ist
 assert.equal(E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-6',[[1,pak('3')]]),geaendert:1},{report:fassung('AR-6-01',[[1,pak('4')]]),geaendert:2}]).konflikte.length,1);
});
ok('Teilberichte ohne Überschneidung (andere Proben oder andere Parameter) gelten nebeneinander',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-41-01',[[1,pak('5')],[2,pak('6')]]),geaendert:1},{report:fassung('AR-42-01',[[3,pak('7')],[4,[{p:'Chlorid',r:'3',u:'µg/cm²'}]]]),geaendert:2},
  {report:fassung('AR-43-01',[[1,[{p:'Chlorid',r:'2',u:'µg/cm²'}]]]),geaendert:3}]);
 assert.deepEqual(u.konflikte,[]);assert.equal(E.vollstaendig(u),true);
 assert.deepEqual(werteVon(u,'P1').sort(),['2@AR-43-01','5@AR-41-01','< 0,5@AR-41-01'].sort());
 assert.deepEqual(E.ergebnisDatei(u,auftrag(),[],'2.2.0').berichte.map(b=>b.bericht),['AR-41-01','AR-42-01','AR-43-01']);
});
ok('regelGeaendert: alte Übernahme mit der älteren Fassung (Dateidatum) oder fremden Werten → erneut übernehmen; frisch nicht',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-77-01',[[1,pak('12')]]),geaendert:9},{report:fassung('AR-77-02',[[1,pak('14')]]),geaendert:5}]);
 const frisch=E.ergebnisDatei(u,auftrag(),[],'2.2.0');
 const alt={...frisch,berichte:[{...frisch.berichte[0],bericht:'AR-77-01',proben:frisch.berichte[0].proben.map(p=>({...p,werte:[{p:SUM,r:'12',u:U}]}))}]};
 assert.equal(E.regelGeaendert(alt,u),true);assert.equal(E.regelGeaendert(frisch,u),false);assert.equal(E.regelGeaendert(null,u),false);
});
ok('m6: Leerzeichen am Ende oder doppelt in einem LabelKit-Feld ist keine Abweichung',()=>{
 assert.equal(E.beschreibungWeichtAb('EG Küche, Wand, Ansicht, 400 cm²','EG Küche , Wand, Ansicht, 400 cm²'),false,'LabelKit übergibt „EG Küche “ ungetrimmt');
 assert.equal(E.beschreibungWeichtAb('EG Küche, Wand','EG  Küche ,  Wand '),false);
 assert.equal(E.beschreibungWeichtAb('EG Küche, Wand',' EG Küche, , Wand'),false,'Feld nur aus Leerzeichen');
 assert.equal(E.beschreibungWeichtAb('EG Küche, Wand','EG Küchen, Wand'),true,'ein echter Unterschied bleibt einer');
 const d=JSON.parse(labelkit);d.proben[0].z2='EG Testraum 1 ';const a=labelkitReport(JSON.stringify(d),'a.json','99.9001 Musterort');
 const r=report('AR-9-02',[[1,pak('3')]]);r.rows[0].desc='EG Testraum 1 , Wand, Ansicht, 400 cm²';   // so kommt es von Eurofins zurück
 assert.equal(E.uebersicht('99.9001',a,[{report:r,geaendert:1}]).zeilen[0].hinweise.some(h=>/Beschreibung/.test(h)),false);
});
ok('m8: Vinylchlorid zählt nicht als beauftragtes Chlorid',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-3-02',[[4,[{p:'Vinylchlorid',r:'< 1',u:'µg/m³'}]]]),geaendert:1}]);
 assert.match(u.zeilen.find(z=>z.label==='P4').hinweise.join(' '),/Chlorid beauftragt – der Bericht enthält dazu keinen Wert/);
});
ok('Zwei Berichte mit Wert nur für eine in LabelKit stornierte Probe sperren nichts (Codex, PR #33)',()=>{
 const u=E.uebersicht('99.9001',auftragStorno([2],false),[{report:fassung('AR-51-01',[[1,pak('3')],[2,pak('40')]]),geaendert:1},{report:fassung('AR-52-01',[[2,pak('41')],[3,pak('1')]]),geaendert:2}]);
 assert.deepEqual(u.konflikte,[]);assert.ok(u.berichte.every(b=>!b.konfliktMit));
 assert.deepEqual(E.ergebnisDatei(u,auftragStorno([2],false),[],'2.2.0').berichte.map(b=>[b.bericht,b.proben.map(p=>p.label)]),[['AR-51-01',['P1']],['AR-52-01',['P3']]]);
});

// ===== 2.7.0: Laboraufträge aus LabelKit (Plan resultkit-nachauftrag-plan.md, R1–R8). Erfundene Proben wie LabelKit 5.5.0 sie schreibt:
// Runde 1 (14.08.): P1–P8 PAK, P9–P13 Chlorid → a1; Runde 2 (22.08.): P14–P17 PAK, P18–P21 Asbest → a2.
const DRUCK=await import('../src/druck.ts');
const r2=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const fest=tag=>({am:`${tag}T10:00:00.000Z`,anlass:'Abschluss'});
const lkProbe=(n,a,extra={})=>({id:n,_nr:n,matrix:'Wischprobe',datum:'2026-08-12',z2:`EG Raum ${n}`,z3:'verrußt',z4:'Untersicht',cm2:'100',nrFest:fest(a==='a1'?'2026-08-14':'2026-08-22'),...(a?{auftrag:a}:{}),...extra});
const lk55=({ohneListe=false,neu=[],extra=()=>({})}={})=>{
 const d={version:'5.5.0',nrSchutz:1,projekt:{nr:'99.9001'},
  proben:[...r2(1,8).map(n=>lkProbe(n,'a1',extra(n))),...r2(14,17).map(n=>lkProbe(n,'a2',extra(n))),...neu.map(n=>({...lkProbe(n,''),nrFest:undefined,...extra(n)}))],
  chloridProben:r2(9,13).map(n=>lkProbe(n,'a1',{chloridNr:n,z4:'Ansicht',...extra(n)})),asbestProben:r2(18,21).map(n=>lkProbe(n,'a2',{matrix:'Material (mineralisch)',z3:'Putz',z4:'',...extra(n)})),sonstigeProben:[]};
 if(!ohneListe)Object.assign(d,{weitereAuftraege:[{id:'a2',am:'2026-08-22',von:'Ka',proben:r2(14,21)}],auftragZaehler:2,auftrag1:{am:'2026-08-14',quelle:'Laborübergabe vom 14.08.2026',proben:r2(1,13)}});
 return d;};
const lkA=(d,name='99.9001_Daten.json')=>labelkitReport(JSON.stringify(d),name,'99.9001 Musterort');
const typ55=n=>n<=8||(n>=14&&n<=17)?'PAK':n<=13?'Chlorid':'Asbest';
const wert55=n=>({PAK:pak(String(n)),Chlorid:[{p:'Chlorid',r:'4',u:'µg/cm²'}],Asbest:[{p:'Asbestart',r:'Kein Asbest nachgewiesen',u:''}]})[typ55(n)];
const ar=(code,nrs)=>({report:fassung(code,nrs.map(n=>[n,wert55(n)])),geaendert:1});
const kennungen=d=>(d.auftrag?.proben||[]).map(p=>`${p.label}:${p.auftrag||''}`);

ok('2.7 R2: Kennung nur bei gültigem Merkmal (feste Nummer und in der Liste); sonst neue Probe mit Hinweis',()=>{
 const d=lk55({neu:[22]});
 d.proben.push({...lkProbe(23,'a2'),nrFest:undefined});   // Kopie aus 5.4.0: Merkmal ohne feste Nummer
 d.proben.push(lkProbe(24,'a2'));                          // feste Nummer, aber nicht in der Liste von Auftrag 2
 const a=lkA(d),k=Object.fromEntries(a.rows.map(r=>[r.label,r.auftrag||'']));
 assert.equal(k.P1,'a1');assert.equal(k.P13,'a1');assert.equal(k.P14,'a2');assert.equal(k.P21,'a2');
 assert.equal(k.P22,'');assert.equal(k.P23,'');assert.equal(k.P24,'');
 assert.deepEqual(a.auftraege,[{id:'a1',nr:1,am:'2026-08-14'},{id:'a2',nr:2,am:'2026-08-22'}]);
 assert.ok(a.warnings.includes('P23: Merkmal „Auftrag 2“ aus LabelKit gilt nicht (Nummer nicht fest) – zählt als neue Probe; in LabelKit prüfen.'));
 assert.ok(a.warnings.includes('P24: Merkmal „Auftrag 2“ aus LabelKit gilt nicht (Nummer nicht in der Liste dieses Auftrags) – zählt als neue Probe; in LabelKit prüfen.'));
 assert.ok(!a.warnings.some(w=>/Liste der Laboraufträge fehlt/.test(w)));
 const datei=E.ergebnisDatei(E.uebersicht('99.9001',a,[]),a,[],'2.7.0');
 assert.deepEqual(kennungen(datei).filter(x=>/P2[2-4]:/.test(x)),['P22:','P23:','P24:'],'ungültig → ohne Kennung in der Datei');
 assert.equal(datei.auftrag.proben.find(p=>p.label==='P14').auftrag,'a2');assert.equal(datei.version,1,'Version bleibt 1');
 assert.ok(datei.berichte.every(b=>!('auftrag' in b)&&!('auftraege' in b))&&!('auftraege' in datei),'kein Feld am Bericht, keine Liste der Aufträge');
});
ok('2.7 R2: Liste/Zähler fehlen (5.4.0 hat gespeichert) → wie LabelKit aus den Merkmalen neu aufgebaut, Hinweis, keine Sperre',()=>{
 const a=lkA(lk55({ohneListe:true}));
 assert.deepEqual(a.rows.filter(r=>r.auftrag==='a2').map(r=>r.label),r2(14,21).map(n=>`P${n}`));
 assert.equal(a.rows.filter(r=>r.auftrag==='a1').length,13);
 assert.deepEqual(a.auftraege.map(x=>[x.id,x.am]),[['a1','2026-08-14'],['a2','2026-08-22']],'Tag aus den festen Nummern');
 assert.ok(a.warnings.some(w=>w.startsWith('Liste der Laboraufträge fehlt in der LabelKit-Datei')&&/einmal öffnen und speichern/.test(w)));
 const u=E.uebersicht('99.9001',a,[ar('AR-61-01',r2(1,13))]);assert.doesNotThrow(()=>E.ergebnisDatei(u,a,[],'2.7.0'));
});
ok('2.7 R1: ein Auftrag (keine Kennung) → Datei ohne neues Feld, Felder und Reihenfolge wie 2.6.1',()=>{
 const d=lk55();for(const l of ['proben','chloridProben','asbestProben'])for(const p of d[l])delete p.auftrag;
 for(const k of ['weitereAuftraege','auftragZaehler','auftrag1'])delete d[k];   // so schreibt LabelKit 5.5.0 ein Projekt mit einem Auftrag
 const a=lkA(d);assert.equal(a.auftraege,undefined);assert.ok(a.rows.every(r=>!('auftrag' in r)));
 const u=E.uebersicht('99.9001',a,[ar('AR-62-01',r2(1,21))]);assert.deepEqual(u.auftraege,[]);
 assert.equal(E.standText(u),'21 von 21 Proben mit Ergebnis','Stand-Satz wie bisher');
 const datei=E.ergebnisDatei(u,a,[],'2.7.0');
 assert.deepEqual(Object.keys(datei),['format','version','projekt','uebernommen','app','vollstaendig','stand','dateien','auftrag','berichte','ersetzt','storniertMitWert','offen','hinweise'],'Felder wie 2.6.1');
 assert.deepEqual(Object.keys(datei.auftrag.proben[0]),['label','typ','ref','desc','surface','raum'],'Probe des Laborauftrags wie 2.6.1');
 assert.ok(!JSON.stringify(datei).includes('"auftrag":"a'),'keine Kennung');
 assert.ok(u.zeilen.every(z=>!z.neu&&!z.auftrag));
});
ok('2.7 F4: Fälle A–G – Stand je Auftrag, neue Proben, „doppelt beim Labor“ strittig und neutral',()=>{
 const a=lkA(lk55()),U=bs=>E.uebersicht('99.9001',a,bs);
 // C: Auftrag 2 fest, nur AR-0001 → je Auftrag; P14–P21 offen (beim Labor), nicht „neu“
 let u=U([ar('AR-71-01',r2(1,13))]);
 assert.equal(E.standText(u),'Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 0 von 8 · 8 offen');assert.equal(E.vollstaendig(u),false);
 assert.ok(u.zeilen.every(z=>!z.neu));let datei=E.ergebnisDatei(u,a,[],'2.7.0');
 assert.deepEqual(datei.offen,r2(14,21).map(n=>`P${n}`));assert.equal(kennungen(datei).filter(x=>x.endsWith(':a1')).length,13);assert.equal(kennungen(datei).filter(x=>x.endsWith(':a2')).length,8);
 // D: beide Berichte → vollständig
 u=U([ar('AR-71-01',r2(1,13)),ar('AR-72-01',r2(14,21))]);
 assert.equal(E.standText(u),'Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 8 von 8 ✓');assert.equal(E.vollstaendig(u),true);
 // teilweise zurück: 5 von 8, 3 offen
 u=U([ar('AR-71-01',r2(1,13)),ar('AR-72-01',r2(14,18))]);
 assert.equal(E.standText(u),'Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 5 von 8 · 3 offen');
 // E: doppelt beim Labor – strittig statt Ergebnis, vollständig nein, Sperre bleibt, neutraler Text
 u=U([ar('AR-71-01',r2(1,13)),ar('AR-72-01',r2(1,21))]);
 assert.equal(u.zaehler.ergebnis,8);assert.equal(u.zaehler.strittig,13);assert.equal(E.vollstaendig(u),false);
 assert.equal(E.standText(u),'Auftrag 1 (14.08.): 0 von 13 · 13 strittig · Auftrag 2 (22.08.): 8 von 8 ✓');
 const satz='P1–P13 (Auftrag 1) stehen in AR-71-01 und in AR-72-01 – vermutlich gingen sie doppelt ans Labor. AR-72-01 enthält auch P14–P21 aus Auftrag 2; eine Datei herauszunehmen würde Werte verlieren. Bitte mit dem Labor klären, welcher Bericht für P1–P13 gilt; bis dahin übernimmt ResultKit nichts.';
 assert.equal(u.konflikte.length,1);assert.equal(u.konflikte[0].satz,satz);
 assert.throws(()=>E.ergebnisDatei(u,a,[],'2.7.0'),e=>e.message==='Nicht übernommen: '+satz&&!/Nimm die falsche Datei|berichtigte Fassung/.test(e.message));
 assert.ok(u.berichte.every(b=>!b.hinweise.some(h=>/aus „Laborergebnisse“ genommen/.test(h))),'kein Rat „Datei herausnehmen“ am Bericht');
 assert.match(u.zeilen.find(z=>z.label==='P1').hinweise[0],/es gilt keiner, bis mit dem Labor geklärt ist, welcher Bericht gilt/);
 const gE=UE.uebersichtGruppen(u.zeilen);assert.equal(gE.find(x=>x.gruppe==='PAK').mitErgebnis,4,'Kachel: strittig zählt nicht als Ergebnis');assert.equal(gE.find(x=>x.gruppe==='Chlorid').mitErgebnis,0);
 // F: ein Bericht für beide Runden → vollständig, kein Konflikt
 u=U([ar('AR-73-01',r2(1,21))]);assert.equal(E.vollstaendig(u),true);assert.deepEqual(u.konflikte,[]);
 // G: Liste von 5.4.0 entfernt → gleiche Kennungen und Sätze wie C
 const g=lkA(lk55({ohneListe:true}));u=E.uebersicht('99.9001',g,[ar('AR-71-01',r2(1,13))]);
 assert.equal(E.standText(u),'Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 0 von 8 · 8 offen');
 assert.deepEqual(kennungen(E.ergebnisDatei(u,g,[],'2.7.0')),kennungen(datei));
});
ok('2.7 R5: Konflikt ohne Aufträge (oder alles derselbe Auftrag) → strittig, vollständig nein, Text wie bisher',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-81-01',[[1,pak('3')],[2,pak('4')]]),geaendert:1},{report:fassung('AR-82-01',[[1,pak('5')]]),geaendert:2}]);
 assert.equal(u.zaehler.strittig,1);assert.equal(u.zaehler.ergebnis,1);assert.equal(E.vollstaendig(u),false);
 assert.equal(E.standText(u),'1 von 4 Proben mit Ergebnis · 1 strittig · 2 offen');assert.equal(u.konflikte[0].satz,undefined);
 assert.throws(()=>E.ergebnisDatei(u,auftrag(),[],'2.7.0'),/^Error: Nicht übernommen: AR-81-01 und AR-82-01 haben Werte für P1 – verschiedene Berichte, keine neue Fassung\. Nimm die falsche Datei aus „Laborergebnisse“, dann erneut übernehmen\.$/);
 // zwei Aufträge, strittige Proben aus Auftrag 2 und kein späterer Auftrag im Bericht → Text wie bisher
 const a=lkA(lk55());const w=E.uebersicht('99.9001',a,[ar('AR-83-01',r2(14,21)),ar('AR-84-01',r2(14,15))]);
 assert.equal(w.konflikte[0].satz,undefined);assert.match(E.konfliktText(w.konflikte),/Nimm die falsche Datei/);
});
ok('2.7 R5 (Review): Konflikt mit einem Bericht, der auch „doppelt beim Labor“ ist → ebenfalls neutral; eine Probe → Einzahl',()=>{
 const a=lkA(lk55());
 const u=E.uebersicht('99.9001',a,[ar('AR-74-01',r2(1,13)),ar('AR-75-01',[...r2(5,7),...r2(14,21)]),ar('AR-76-01',r2(14,15))]);
 assert.equal(u.konflikte.length,2);assert.ok(u.konflikte.every(k=>k.satz),'beide neutral');
 const t=E.konfliktText(u.konflikte);assert.doesNotMatch(t,/Nimm die falsche Datei/);
 assert.match(t,/P14–P15 stehen in AR-75-01 und in AR-76-01\. AR-75-01 enthält auch Proben, die doppelt ans Labor gingen; eine Datei herauszunehmen würde Werte verlieren\./);
 assert.ok(u.berichte.every(b=>!b.hinweise.some(h=>/aus „Laborergebnisse“ genommen/.test(h))));
 assert.ok(u.zeilen.filter(z=>z.konflikt).every(z=>/mit dem Labor geklärt/.test(z.hinweise[0])));
 const e=E.uebersicht('99.9001',a,[ar('AR-77-01',r2(1,13)),ar('AR-78-01',[5,14])]);
 assert.match(e.konflikte[0].satz,/^P5 \(Auftrag 1\) steht in AR-77-01 und in AR-78-01 – vermutlich ging sie doppelt ans Labor\. AR-78-01 enthält auch P14 aus Auftrag 2;/);
 const d=E.ergebnisDatei(E.uebersicht('99.9001',auftrag(),[]),auftrag(),[],'2.7.0');
 assert.equal(E.neuereFassung(JSON.stringify({...d,app:{name:'ResultKit',version:'2.8.0-rc1'}}),'2.7.0'),'ResultKit 2.8.0-rc1','Vorabfassung sperrt auch');
});
ok('2.7 R4: neue Proben „noch nicht beim Labor“ – bleiben erwartet und offen, nicht vollständig; Übersicht, Kopie und Druck',()=>{
 const a=lkA(lk55({neu:[22,23]}));
 const u=E.uebersicht('99.9001',a,[ar('AR-91-01',r2(1,13)),ar('AR-92-01',r2(14,21))]);
 assert.deepEqual(u.zeilen.filter(z=>z.neu).map(z=>z.label),['P22','P23']);assert.ok(u.zeilen.filter(z=>z.neu).every(z=>z.erwartet&&z.status==='offen'));
 assert.equal(E.vollstaendig(u),false);
 assert.equal(E.standText(u),'Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 8 von 8 ✓ · 2 neue Proben noch nicht beim Labor');
 const datei=E.ergebnisDatei(u,a,[],'2.7.0');assert.deepEqual(datei.offen,['P22','P23'],'offen[] unverändert');assert.equal(datei.vollstaendig,false);
 const g=UE.uebersichtGruppen(u.zeilen),z22=g.find(x=>x.gruppe==='PAK').zeilen.find(z=>z.label==='P22');
 assert.equal(z22.neu,true);assert.equal(UE.zelleText('PAK',z22,'µg/m²'),'noch nicht beim Labor');
 assert.equal(UE.zelleText('PAK',g.find(x=>x.gruppe==='PAK').zeilen.find(z=>z.label==='P14'),'µg/m²'),'14');
 // Druckseite aus der Datei: Lesart „Kennung irgendwo → ohne Kennung = neu“
 const html=DRUCK.druckHtml(DRUCK.druckModell(datei),{nr:'99.9001',ort:'Musterort',objekt:'',auftraggeber:'',gedruckt:'',stand:'',veraltet:false,version:'2.7.0',legende:''},()=>null);
 assert.match(html,/<td class="dr-w dr-aus">noch nicht beim Labor/);assert.doesNotMatch(html,/>ausstehend</);
 // eine neue Probe, die schon in einem Prüfbericht steht, ist nicht „neu“
 const v=E.uebersicht('99.9001',a,[ar('AR-91-01',r2(1,13)),ar('AR-93-01',[22])]);assert.deepEqual(v.zeilen.filter(z=>z.neu).map(z=>z.label),['P23']);
 assert.match(E.standText(v),/Ohne Laborauftrag in LabelKit: 1 von 1 ✓ · 1 neue Probe noch nicht beim Labor$/);
 // ein Auftrag: offene Proben bleiben „ausstehend“ (keine Kennung irgendwo)
 const e=E.uebersicht('99.9001',auftrag(),[]);assert.ok(e.zeilen.every(z=>!z.neu));
 const h1=DRUCK.druckHtml(DRUCK.druckModell(E.ergebnisDatei(e,auftrag(),[],'2.7.0')),{nr:'',ort:'',objekt:'',auftraggeber:'',gedruckt:'',stand:'',veraltet:false,version:'',legende:''},()=>null);
 assert.match(h1,/>ausstehend</);assert.doesNotMatch(h1,/noch nicht beim Labor/);
});
ok('2.7: ältere Übernahme ohne Kennung → ohneAuftrag; frisch nicht; ein Auftrag nie',()=>{
 const a=lkA(lk55()),u=E.uebersicht('99.9001',a,[ar('AR-71-01',r2(1,13))]),frisch=E.ergebnisDatei(u,a,[],'2.7.0');
 const alt={...frisch,app:{name:'ResultKit',version:'2.6.1'},auftrag:{...frisch.auftrag,proben:frisch.auftrag.proben.map(({auftrag,...p})=>p)}};
 assert.equal(E.ohneAuftrag(alt,a),true);assert.equal(E.ohneAuftrag(frisch,a),false);assert.equal(E.ohneAuftrag(null,a),false);
 assert.equal(E.ohneAuftrag(E.ergebnisDatei(E.uebersicht('99.9001',auftrag(),[]),auftrag(),[],'2.6.1'),auftrag()),false);
 assert.equal(E.regelGeaendert(alt,u),false,'Werte gleich – nur die Kennung fehlt');
});
ok('2.7 R6: Versionsvergleich und Versionssperre (neuere app.version oder neueres Format)',()=>{
 assert.equal(E.versionVergleich('2.10.0','2.9.9'),1);assert.equal(E.versionVergleich('2.7.0','2.7'),0);assert.equal(E.versionVergleich('2.6.1','2.7.0'),-1);
 const d=E.ergebnisDatei(E.uebersicht('99.9001',auftrag(),[]),auftrag(),[],'2.7.0'),t=v=>JSON.stringify({...d,app:{name:'ResultKit',version:v}});
 assert.equal(E.neuereFassung(t('2.8.0'),'2.7.0'),'ResultKit 2.8.0');assert.equal(E.neuereFassung(t('2.7.0'),'2.7.0'),'');assert.equal(E.neuereFassung(t('2.6.1'),'2.7.0'),'');
 assert.equal(E.neuereFassung(JSON.stringify({...d,version:2}),'2.7.0'),'einer neueren ResultKit-Fassung (Format 2)');
 assert.equal(E.neuereFassung(null,'2.7.0'),'');assert.equal(E.neuereFassung('{kaputt','2.7.0'),'');assert.equal(E.neuereFassung(JSON.stringify({format:'anders',app:{version:'9'}}),'2.7.0'),'');
});
ok('2.7.1: „1.790“ / „1,790“ an einem Hauptwert → Hinweis „Zahl nicht eindeutig“; eindeutige Zahlen und Nebenwerte ohne Hinweis',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-91-01',[[1,pak('1.790')],[2,pak('1.790,5')],[3,[{p:'Benzo[a]pyren',r:'1.200',u:U}]]]),geaendert:1}]);
 const h=l=>u.zeilen.find(z=>z.label===l).hinweise.filter(x=>/nicht eindeutig/.test(x));
 assert.deepEqual(h('P1'),[`${SUM} „1.790“ (Bericht AR-91-01): Zahl nicht eindeutig (Tausenderpunkt oder Komma?) – nicht bewertet, bitte im PDF prüfen.`]);
 assert.ok(E.ZAHL_HINWEIS.test(h('P1')[0]));assert.equal(E.mehrdeutig('< 1.790'),true);for(const r of ['0.790','1790','1,79','1.790.000','n. n.','(1.790)'])assert.equal(E.mehrdeutig(r),false,r);
 assert.deepEqual(h('P2'),[],'1.790,5 ist eindeutig');assert.deepEqual(h('P3'),[],'nur Hauptwerte');
});
ok('2.10: „1.790“ → „unklar“ in Übersicht und Druck, ohne Bewertung; Konflikt geht vor',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-91-01',[[1,pak('1.790')],[2,pak('1790')]]),geaendert:1}]);
 const g=UE.uebersichtGruppen(u.zeilen)[0].zeilen;assert.equal(g.find(z=>z.label==='P1').unklar,true);assert.equal(g.find(z=>z.label==='P1').haupt.r,'1.790','Wert wie im Bericht');assert.equal(g.find(z=>z.label==='P2').unklar,undefined);
 const m=DRUCK.druckModell(E.ergebnisDatei(u,auftrag(),[],'2.10.0')),b=l=>m.zeilen.find(z=>z.labels.includes(l)).bemerkung.join('; ');
 assert.match(b('P1'),/Zahl nicht eindeutig \(Tausenderpunkt oder Komma\?\) – im PDF prüfen/);assert.doesNotMatch(b('P2'),/eindeutig/);
});
ok('2.10: alte Werte zurücknehmen – Datei ohne Berichte, entfallene in „ersetzt“; nicht, solange Werte im Ordner sind',()=>{
 const mit=E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-91-01',[[1,pak('5')]]),geaendert:1}]),alt=E.ergebnisDatei(mit,auftrag(),[],'2.10.0'),ohne=E.uebersicht('99.9001',auftrag(),[]);
 const d=E.liesErgebnisDatei(JSON.stringify(E.zuruecknahme(alt,ohne,auftrag(),[],[],'2.10.0')));
 assert.deepEqual(d.berichte,[]);assert.deepEqual(d.ersetzt,[{bericht:'AR-91-01',durch:[]}]);assert.equal(d.vollstaendig,false);assert.ok(d.offen.includes('P1'));
 assert.equal(E.hatWerte(alt),true);assert.equal(E.hatWerte(d),false);assert.equal(E.hatWerte(null),false);
 assert.throws(()=>E.zuruecknahme(alt,mit,auftrag(),[],[],'2.10.0'),/wieder Prüfberichte mit Messwerten/);
});
ok('2.10.1: XML noch da, aber nicht lesbar oder jetzt ohne Werte → keine Rücknahme; nur PDF oder anderer Bericht ohne Werte sperrt nicht',()=>{
 const alt=E.ergebnisDatei(E.uebersicht('99.9001',auftrag(),[{report:fassung('AR-91-01',[[1,pak('5')]]),geaendert:1}]),auftrag(),[],'2.10.0'),ohne=E.uebersicht('99.9001',auftrag(),[]);
 assert.deepEqual(E.ruecknahmeSperre(alt,[],['AR-91-01.xml']),['AR-91-01.xml']);
 assert.throws(()=>E.zuruecknahme(alt,ohne,auftrag(),[],['AR-91-01.xml'],'2.10.1'),/^Error: Nicht zurückgenommen: „AR-91-01\.xml“ liegt noch in „Laborergebnisse“, aber ResultKit kann daraus keine Messwerte lesen\. Die übernommenen Werte bleiben\.$/);
 const leer=(code,sources,geaendert=1)=>({report:{...fassung(code,[[1,[]]]),sources,quelle:sources.xml||sources.pdf},geaendert});
 assert.deepEqual(E.ruecknahmeSperre(alt,[leer('AR-91-01',{xml:'AR-91-01.xml'})],[]),['AR-91-01.xml'],'gleicher Bericht, jetzt ohne Messwerte');
 const beide=[leer('AR-91-01',{xml:'AR-91-01.xml'}),leer('AR-91-01',{pdf:'Kopie.pdf'},2)];
 assert.equal(E.uebersicht('99.9001',auftrag(),beide).berichte[0].sources.xml,undefined,'die neuere PDF verdrängt die XML in der Übersicht');
 assert.deepEqual(E.ruecknahmeSperre(alt,beide,[]),['AR-91-01.xml'],'die XML sperrt trotzdem');
 assert.deepEqual(E.ruecknahmeSperre(alt,[leer('AR-91-01',{pdf:'AR-91-01.pdf'})],[]),[],'nur die PDF liegt noch da: XML entfernt');
 assert.deepEqual(E.ruecknahmeSperre(alt,[leer('AR-92-01',{xml:'AR-92-01.xml'})],[]),[],'anderer Bericht ohne Werte');
});
console.log(`${n} Prüfungen ResultKit-Kern bestanden`);
