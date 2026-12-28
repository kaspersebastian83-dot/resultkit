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
// Ergebnisübersicht: Gruppen je Probenart, Hauptwert, Asbest-Befund, Sortierung nach Ort. Synthetische Daten.
const U=await import('../src/uebersicht.ts');
const B=await import('../src/bewertung.ts');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('OK Übersicht: '+name);};
const z=(label,desc,werte,{typ,status='ergebnis'}={})=>({label,nr:Number(label.slice(1)),ref:`Probe ${label.slice(1)}`,desc,...(typ?{typ}:{}),erwartet:true,status,werte:werte.map(([p,r,u])=>({p,r,u,bericht:'AR',vorlaeufig:status==='vorlaeufig'})),berichte:['AR'],hinweise:[]});
const SUM='Summe 16 EPA-PAK exkl. BG';
ok('Gruppen je Probenart; PAK nur Σ16, Chlorid-Wert, offene bleiben stehen',()=>{
 const g=U.uebersichtGruppen([z('P1','EG Küche Decke',[[SUM,'48','µg/m²'],['Benzo[a]pyren','1,2','µg/m²']],{typ:'PAK'}),z('P2','EG Flur Wand',[],{typ:'PAK',status:'offen'}),
  z('P3','EG Küche Aufsicht',[['Chlorid','26','µg/cm²']],{typ:'Chlorid'}),z('P4','KG Heizung Rohrisolierung',[['Asbest','Chrysotil nachgewiesen','']],{typ:'Asbest'}),z('P5','Bohrkern 1',[['MKW C10-C40','120','mg/kg TS']],{typ:'Sonstige'})]);
 assert.deepEqual(g.map(x=>x.gruppe),['PAK','Chlorid','Asbest','Weitere']);
 const pak=g[0];assert.equal(pak.einheit,'µg/m²');assert.equal(pak.mitErgebnis,1);assert.equal(pak.zeilen[0].haupt.r,'48');assert.deepEqual(pak.zeilen[0].weitere,[]);
 assert.equal(pak.zeilen[1].ausstehend,true);assert.equal(pak.zeilen[1].haupt,null);
 assert.equal(g[1].zeilen[0].haupt.r,'26');assert.equal(g[2].zeilen[0].befund.gefunden,true);assert.equal(g[3].zeilen[0].weitere[0].r,'120');
});
ok('ohne Laborauftrag: Probenart aus den Parametern',()=>{
 const g=U.uebersichtGruppen([z('P1','x',[[SUM,'3','µg/m²']]),z('P2','y',[['Chlorid','2','µg/cm²']]),z('P3','w',[['Asbest','nicht nachgewiesen','']])]);
 assert.deepEqual(g.map(x=>x.gruppe),['PAK','Chlorid','Asbest']);
});
ok('Asbest: nur eindeutig positiver Befund ist rot; Text bleibt wie im Bericht',()=>{
 for(const [r,gef] of [['nicht nachgewiesen',false],['nachgewiesen',true],['Chrysotil',true],['kein Asbest',false],['n. n.',false],['< 0,1 %',false],['negativ',false],['positiv',true]])
  assert.equal(U.asbestBefund([{p:'Asbest',r,u:''}]).gefunden,gef,r);
 const b=U.asbestBefund([{p:'Chrysotil',r:'nachgewiesen',u:''},{p:'Amphibol-Asbest',r:'nicht nachgewiesen',u:''}]);
 assert.equal(b.text,'Chrysotil: nachgewiesen · Amphibol-Asbest: nicht nachgewiesen');assert.equal(b.gefunden,true);
 assert.equal(U.asbestBefund([{p:'PAK',r:'1',u:''}]),null);
});
ok('PAK ohne Σ16: keine Einzelstoffe als Ersatz in der Σ16-Spalte',()=>{
 const g=U.uebersichtGruppen([z('P1','EG Küche',[['Benzo[a]pyren','1,2','µg/m²']],{typ:'PAK'})]);
 assert.equal(g[0].zeilen[0].haupt,null);assert.deepEqual(g[0].zeilen[0].weitere,[]);
});
ok('Geschoss mit Leerzeichen: „1. OG“ und „OG 2“',()=>{
 const zeilen=['P1 Haus A DG Bad','P2 Haus A 1. OG Flur','P3 Haus A EG Küche','P4 Haus A OG 2 Bad','P5 Haus A KG Lager'].map(s=>{const [l,...r]=s.split(' ');return {label:l,nr:Number(l.slice(1)),stelle:r.join(' ')};});
 assert.deepEqual(U.sortiere(zeilen,'ort').map(z=>z.label),['P5','P3','P2','P4','P1']);
});
ok('Chlorid in µg/cm²: ältere Berichte in mg/m² umgerechnet (1 µg/cm² = 10 mg/m²), Bericht der Werte bekannt',()=>{
 const g=U.uebersichtGruppen([z('P1','EG',[['Chlorid','45','mg/m²']],{typ:'Chlorid'}),z('P2','EG',[['Chlorid','< 0,5','mg/m²']],{typ:'Chlorid'}),z('P3','EG',[['Chlorid','7,2','µg/cm²']],{typ:'Chlorid'})]);
 const r=g[0].zeilen.map(x=>[x.haupt.r,x.haupt.u,x.original||'']);
 assert.deepEqual(r,[['4,5','µg/cm²','45 mg/m²'],['< 0,05','µg/cm²','< 0,5 mg/m²'],['7,2','µg/cm²','']]);
 assert.equal(g[0].einheit,'µg/cm²');assert.deepEqual(g[0].zeilen[0].berichte,['AR']);
 assert.deepEqual(g[0].zeilen[0].bewertet,{p:'Chlorid',r:'45',u:'mg/m²'},'bewertet wird wie im Bericht (angepasste Skala je Einheit)');
 assert.deepEqual(U.chloridInUgCm2({p:'Chlorid',r:'unter BG',u:'mg/m²',loq:'5'}),{p:'Chlorid',r:'unter BG',u:'µg/cm²',loq:'0,5'});
 assert.deepEqual(U.chloridInUgCm2({p:'Chlorid',r:'n. n.',u:'mg/m²'}),{p:'Chlorid',r:'n. n.',u:'µg/cm²'});
});
ok('Gleicher Parameter je Probe und je Fläche (Eurofins: Chlorid µg/Probe und µg/cm² berechnet): der Flächenwert gilt',()=>{
 for(const reihe of [[['Chlorid (Cl)','2800','µg/ Probe'],['Chlorid (Cl)','20','µg/cm²']],[['Chlorid (Cl)','20','µg/cm²'],['Chlorid (Cl)','2800','µg/ Probe']]]){
  const g=U.uebersichtGruppen([z('P6','EG',[['Größe der Probenfläche','140','cm²'],...reihe],{typ:'Chlorid'})]);
  assert.deepEqual([g[0].zeilen[0].haupt.r,g[0].zeilen[0].haupt.u],['20','µg/cm²']);}
 const pak=U.uebersichtGruppen([z('P1','EG',[['Summe 16 EPA-PAK exkl. BG','1700','ng/Probe'],['Summe 16 EPA-PAK exkl. BG','28','µg/m²']],{typ:'PAK'})]);
 assert.equal(pak[0].zeilen[0].haupt.u,'µg/m²');
 assert.equal(U.uebersichtGruppen([z('P2','EG',[['Chlorid','2800','µg/ Probe']],{typ:'Chlorid'})])[0].zeilen[0].haupt.u,'µg/ Probe','nur je Probe: wie im Bericht');
});
ok('Asbest: leere Zeilen wie „Asbestgehalt: -“ fallen weg',()=>{
 assert.deepEqual(U.asbestBefund([{p:'Asbestgehalt',r:'-',u:''},{p:'Asbest',r:'Kein Asbest nachgewiesen',u:''}]),{text:'Kein Asbest nachgewiesen',gefunden:false});
 assert.deepEqual(U.asbestBefund([{p:'Asbestgehalt',r:'-',u:''},{p:'Chrysotil',r:'nachgewiesen',u:''}]),{text:'Chrysotil: nachgewiesen',gefunden:true},'Mineral bleibt genannt');
});
ok('Asbest nach VDI 3866-5 (Eurofins): Asbestgehalt % und Asbestart je Nachweisgrenze, nicht untersuchte Stufen „-“',()=>{
 const roh=(g1,a1,g2,a2,g3,a3)=>[['Asbestgehalt',g1,'%'],['Asbestart',a1,''],['Asbestgehalt',g2,'%'],['Asbestart',a2,''],['Asbestgehalt',g3,'%'],['Asbestart',a3,'']];
 const stufen=(...x)=>roh(...x).map(([p,r,u])=>({p,r,u}));
 assert.deepEqual(U.asbestBefund(stufen('5 - 20','Chrysotil','-','-','-','-')),{text:'Chrysotil · 5 - 20 %',gefunden:true},'positiv bei NWG 1 %');
 assert.deepEqual(U.asbestBefund(stufen('-','-','-','Kein Asbest nachgewiesen','-','-')),{text:'Kein Asbest nachgewiesen',gefunden:false},'negativ bei NWG 0,1 %');
 assert.deepEqual(U.asbestBefund(stufen('-','-','-','-','-','Kein Asbest nachgewiesen')),{text:'Kein Asbest nachgewiesen',gefunden:false},'negativ bei NWG 0,001 %');
 assert.deepEqual(U.asbestBefund(stufen('-','-','-','-','>1','Chrysotil')),{text:'Chrysotil · >1 %',gefunden:true},'positiv bei NWG 0,001 %');
 assert.equal(U.asbestBefund([{p:'Asbestgehalt',r:'>1',u:'%'}]).gefunden,true,'Gehalt allein reicht');
 for(const r of ['0,01','> 0','0 - 1'])assert.equal(U.asbestBefund([{p:'Asbestgehalt',r,u:'%'}]).gefunden,true,r);
 assert.equal(U.asbestBefund([{p:'Asbestgehalt',r:'0',u:'%'},{p:'Asbestart',r:'Chrysotil',u:''}]).gefunden,true,'„0 %“ mit genannter Asbestart bleibt nachgewiesen');
 for(const r of ['< 0,1','n. n.','nicht nachweisbar','0','0 %','0,00'])assert.equal(U.asbestBefund([{p:'Asbestgehalt',r,u:'%'}]).gefunden,false,r);
 assert.deepEqual(U.asbestBefund(stufen('-','Kein Asbest nachgewiesen','-','Kein Asbest nachgewiesen','-','-')).text,'Kein Asbest nachgewiesen','gleicher Text nur einmal');
 const g=U.uebersichtGruppen([z('P11','Garage, Faserzementplatte Dach',roh('5 - 20','Chrysotil','-','-','-','-'),{typ:'Asbest'}),z('P12','Garage, Wandputz',roh('-','-','-','-','-','Kein Asbest nachgewiesen'),{typ:'Asbest'})]);
 assert.deepEqual(g[0].zeilen.map(x=>[x.befund.text,x.befund.gefunden]),[['Chrysotil · 5 - 20 %',true],['Kein Asbest nachgewiesen',false]]);
});
ok('Sortierung nach Ort: Gebäude, Geschoss von unten nach oben, dann Raum; sonst nach Nummer',()=>{
 const zeilen=['P1 DG Bad Decke','P2 EG Küche Wand','P3 KG Heizung Decke','P4 1OG Flur Wand','P5 EG Flur Decke','P6 Haus B EG Lager Wand','P7 2.OG Bad Wand','P8 Garage Decke'].map(s=>{const [l,...r]=s.split(' ');return {label:l,nr:Number(l.slice(1)),stelle:r.join(' ')};});
 assert.deepEqual(U.sortiere(zeilen,'ort').map(z=>z.label),['P3','P5','P2','P4','P7','P1','P6','P8'],'ohne Geschoss (P8) ans Ende, auch nach „Haus B“');
 assert.deepEqual(U.sortiere(zeilen,'nr').map(z=>z.label),['P1','P2','P3','P4','P5','P6','P7','P8']);
});
ok('Geschoss als Zwischenzeile (2.0): wie geschrieben, „1OG“/„2.OG“/„1. OG“ als „n. OG“, Gebäude davor, ohne Geschoss leer',()=>{
 assert.deepEqual(['EG Küche Wand','KG Heizung','1OG Flur','2.OG Bad','1. OG Schlafzimmer, Boden','OG 3 Flur','Haus B EG Lager','DG Bad','Garage Decke'].map(U.geschossKopf),
  ['EG','KG','1. OG','2. OG','1. OG','3. OG','Haus B · EG','DG','']);
});
ok('Sortierung nach Ort: ohne Geschoss nach allen Proben mit Geschoss, auch mit Gebäude davor',()=>{
 const zeilen=['P1 Haus A EG Küche','P2 Treppenhaus Wand','P3 Haus A 1.OG Bad','P4 Außenwand Nord'].map(s=>{const [l,...r]=s.split(' ');return {label:l,nr:Number(l.slice(1)),stelle:r.join(' ')};});
 assert.deepEqual(U.sortiere(zeilen,'ort').map(z=>z.label),['P1','P3','P4','P2']);
});
ok('Chlorid in mg/m²: nur Sicheres wird umgerechnet, sonst bleibt Wert und Einheit wie im Bericht',()=>{
 const c=(r,loq)=>U.chloridInUgCm2({p:'Chlorid',r,u:'mg/m²',...(loq?{loq}:{})});
 assert.deepEqual(c('> 500','5'),{p:'Chlorid',r:'> 50',u:'µg/cm²',loq:'0,5'});
 assert.deepEqual(c('< 0,5'),{p:'Chlorid',r:'< 0,05',u:'µg/cm²'});
 assert.deepEqual(c('n. b.'),{p:'Chlorid',r:'n. b.',u:'µg/cm²'});
 for(const r of ['(3)','1.250','(< 0,5)','< 1.250','ca. 30'])assert.equal(c(r),null,r);
 const g=U.uebersichtGruppen([z('P1','EG',[['Chlorid','(3)','mg/m²']],{typ:'Chlorid'}),z('P2','EG',[['Chlorid','1.250','mg/m²']],{typ:'Chlorid'})]);
 assert.deepEqual(g[0].zeilen.map(x=>[x.haupt.r,x.haupt.u,x.original]),[['(3)','mg/m²',undefined],['1.250','mg/m²',undefined]]);
});
ok('Wiederholte Parameter (Asbest je Nachweisgrenze): Wert mit Inhalt vor „-“',()=>{
 const w=[['Asbestgehalt','-','%'],['Asbestart','-',''],['Asbestgehalt','-','%'],['Asbestart','–',''],['Asbestgehalt','>1','%'],['Asbestart','Chrysotil','']].map(([p,r,u])=>({p,r,u}));
 assert.equal(U.wertFuer(w,'Asbestgehalt','%').r,'>1');assert.equal(U.wertFuer(w,'Asbestart','').r,'Chrysotil');
 assert.equal(U.wertFuer([{p:'Asbestart',r:'-',u:''}],'Asbestart','').r,'-');assert.equal(U.wertFuer(w,'Chlorid',''),undefined);
});
ok('Skalen aus der Projektdatei: nur gültige wie in PlanKit, Farben nur „#rrggbb“',()=>{
 const gut={name:'Büro',cats:[{name:'niedrig',from:0,color:'#4CAF50'},{name:'hoch',from:10,color:'#e0453a'}]};
 const boese={name:'X',cats:[{name:'a',from:0,color:'red;background:url(x)"><img src=x onerror=alert(1)>'}]};
 assert.deepEqual(B.gueltigeSkalen({'A|µg/m²':gut,'B|µg/m²':boese,'C|µg/m²':{name:'ohne Farbe',cats:[{name:'a',from:0}]},'D|µg/m²':null,'E|µg/m²':{name:'Y',cats:[{name:'a',from:5,color:'#ffffff'},{name:'b',from:1,color:'#000000'}]}}),
  {'A|µg/m²':{name:'Büro',cats:[{name:'niedrig',from:0,color:'#4caf50'},{name:'hoch',from:10,color:'#e0453a'}]}});
 for(const v of [undefined,null,[],'x'])assert.equal(B.gueltigeSkalen(v),undefined);
 assert.equal(B.farbeSicher('#AbC123'),'#AbC123');assert.equal(B.farbeSicher('red;x:"'),B.UNRATED);assert.equal(B.farbeSicher(undefined,'#000000'),'#000000');
});
ok('Nach Stelle: PAK und Chlorid derselben Stelle in einer Zeile; Fläche, Ansicht, verrußt zählen nicht',()=>{
 const g=U.uebersichtGruppen([z('P1','EG Küche Brandraum Decke, verrußt, Untersicht, 400 cm²',[[SUM,'412','µg/m²']],{typ:'PAK'}),z('P2','EG Flur Wand, Ansicht, 400 cm²',[[SUM,'36','µg/m²']],{typ:'PAK'}),
  z('P3','EG Küche Brandraum Decke, Untersicht',[['Chlorid','14,2','µg/cm²']],{typ:'Chlorid'}),z('P4','EG Wohnzimmer Decke',[['Chlorid','< 0,5','µg/cm²']],{typ:'Chlorid'}),
  z('P5','KG Heizraum Rohrisolierung',[['Asbest','Chrysotil nachgewiesen','']],{typ:'Asbest'})]);
 const m=U.matrix(g);
 assert.deepEqual(m.map(r=>[r.stelle,r.labels.join(' ')]),[['EG Küche Brandraum Decke, verrußt, Untersicht','P1 P3'],['EG Flur Wand, Ansicht','P2'],['EG Wohnzimmer Decke','P4'],['KG Heizraum Rohrisolierung','P5']]);
 assert.equal(m[0].zellen.PAK.haupt.r,'412');assert.equal(m[0].zellen.Chlorid.haupt.r,'14,2');assert.equal(m[0].zellen.Asbest,undefined);
 assert.equal(U.stelleKey('EG Küche Decke, mit Belag, Aufsicht'),U.stelleKey('eg küche decke'));assert.notEqual(U.stelleKey('EG Küche Decke'),U.stelleKey('EG Küche Wand'));
});
ok('Nach Stelle: zweite Probe derselben Art an derselben Stelle bleibt eine eigene Zeile',()=>{
 const m=U.matrix(U.uebersichtGruppen([z('P1','EG Bad Wand',[[SUM,'5','µg/m²']],{typ:'PAK'}),z('P2','EG Bad Wand',[[SUM,'7','µg/m²']],{typ:'PAK'}),z('P3','EG Bad Wand',[['Chlorid','2','µg/cm²']],{typ:'Chlorid'})]));
 assert.deepEqual(m.map(r=>r.labels),[['P1','P3'],['P2']]);
});
ok('Nach Stelle sortieren wie Excel: Werte auf/ab, < BG unter jedem Messwert, leere Zellen immer zuletzt',()=>{
 const m=U.matrix(U.uebersichtGruppen([z('P1','OG Bad',[[SUM,'8,5','µg/m²']],{typ:'PAK'}),z('P2','EG Flur',[[SUM,'< 0,5','µg/m²']],{typ:'PAK'}),z('P3','EG Küche',[[SUM,'1.280','µg/m²']],{typ:'PAK'}),
  z('P4','KG Keller',[],{typ:'PAK',status:'offen'}),z('P5','DG Speicher',[['Chlorid','3','µg/cm²']],{typ:'Chlorid'})]));
 const ls=r=>r.map(x=>x.labels[0]);
 assert.deepEqual(ls(U.sortiereMatrix(m,'PAK',false)).slice(0,3),['P3','P1','P2'],'absteigend: höchster zuerst');
 const ab=ls(U.sortiereMatrix(m,'PAK',false));assert.deepEqual(ab.slice(3).sort(),['P4','P5'],'leer und offen zuletzt');
 const auf=ls(U.sortiereMatrix(m,'PAK',true));assert.equal(auf[0],'P2');assert.deepEqual(auf.slice(3).sort(),['P4','P5'],'leer auch aufsteigend zuletzt');
 assert.deepEqual(ls(U.sortiereMatrix(m,'stelle',true)),['P4','P2','P3','P1','P5'],'KG, EG, OG, DG');
 assert.deepEqual(ls(U.sortiereMatrix(m,'probe',false)),['P5','P4','P3','P2','P1']);
});
ok('Kopieren für Excel: Werte wie im Bericht, Einheit im Kopf, Tabulatoren, keine Farben',()=>{
 const g=U.uebersichtGruppen([z('P1','EG Küche Decke, 400 cm²',[[SUM,'412','µg/m²']],{typ:'PAK'}),z('P2','EG Küche Decke',[['Chlorid','14,2','µg/cm²']],{typ:'Chlorid'}),z('P3','EG Flur\tWand',[],{typ:'PAK',status:'offen'})]);
 const d=U.tabelleDaten(U.sortiereMatrix(U.matrix(g),'stelle',true),g);
 assert.deepEqual(d.kopf,['Probe','Probenahmestelle','Σ16 EPA-PAK (µg/m²)','Chlorid (µg/cm²)']);
 assert.deepEqual(d.zeilen,[['P3','EG Flur\tWand','ausstehend',''],['P1, P2','EG Küche Decke','412','14,2']]);
 const t=U.alsTSV(d).split('\r\n');assert.equal(t.length,3);assert.equal(t[1],'P3\tEG Flur Wand\tausstehend\t','Tabulator in Text wird Leerzeichen');
});
{const D=await import('../src/druck.ts');
 ok('Druckseite (2.1): Ort in Etage und Raum, REF/Freimessung wie Projektzentrale',()=>{
  assert.deepEqual(U.ortTeile('EG Küche Brandraum'),{etage:'EG',raum:'Küche Brandraum'});
  assert.deepEqual(U.ortTeile('Haus A 1OG Bad'),{etage:'Haus A · 1. OG',raum:'Bad'});
  assert.deepEqual(U.ortTeile('Treppenhaus'),{etage:'',raum:'Treppenhaus'});
  assert.equal(D.rolleAuto('','EG REF Flur, Wand'),'referenz');assert.equal(D.rolleAuto('','F-EG Küche, Wand'),'frei');assert.equal(D.rolleAuto('','EG Küche F-1 Wand'),'');
 });
 ok('Druckseite (2.1): Modell aus _Ergebnisse.json – leere Spalten weg, Raum aus LabelKit, nicht beauftragt',()=>{
  const datei={format:'spektron-ergebnisse',version:1,projekt:'99.9001',uebernommen:'2026-11-06T10:00:00.000Z',stand:'',dateien:[],vollstaendig:false,ersetzt:[],offen:['P2'],hinweise:[],
   auftrag:{quelle:'x',proben:[{label:'P1',typ:'PAK',ref:'Probe 1',desc:'EG Küche, links, Decke, Untersicht, 400 cm²',raum:'EG Küche, links'},{label:'P2',typ:'PAK',ref:'Probe 2',desc:'EG Flur, Wand, Ansicht, 400 cm²',raum:'EG Flur'}]},
   berichte:[{id:'b1',bericht:'AR-1',labor:'E',auftragsreferenz:'',sources:{xml:'AR-1.xml'},proben:[{label:'P1',ref:'Probe 1',desc:'EG Küche, links, Decke, Untersicht, 400 cm²',werte:[{p:SUM,r:'48',u:'µg/m²'}]},{label:'P9',ref:'Probe 9',desc:'KG Lager',werte:[{p:SUM,r:'3',u:'µg/m²'}]}]}]};
  const m=D.druckModell(datei);
  assert.deepEqual(m.gruppen.map(g=>g.gruppe),['PAK']);
  assert.deepEqual(m.zeilen.map(r=>[r.labels.join(' '),r.etage,r.raum,r.oberflaeche,r.bemerkung.join('; ')]),[['P9','KG','Lager','','nicht beauftragt'],['P2','EG','Flur','Wand, Ansicht',''],['P1','EG','Küche, links','Decke, Untersicht','']]);
  assert.deepEqual(m.spalten,{etage:true,oberflaeche:true,bemerkung:true});
  assert.equal(m.zeilen[1].zellen.PAK.ausstehend,true,'P2 offen → ausstehend');
 });
 ok('Druckseite (2.1): REF/Freimessung auch, wenn nur die Probenreferenz sie nennt (Codex #30)',()=>{
  const pr=(label,ref,desc)=>({label,ref,desc,werte:[{p:SUM,r:'5',u:'µg/m²'}]});
  const datei={format:'spektron-ergebnisse',version:1,projekt:'99.9001',uebernommen:'2026-11-06T10:00:00.000Z',stand:'',dateien:[],vollstaendig:true,ersetzt:[],offen:[],hinweise:[],auftrag:null,
   berichte:[{id:'b1',bericht:'AR-1',labor:'E',auftragsreferenz:'',sources:{xml:'AR-1.xml'},proben:[pr('P1','REF 1','EG Flur, Wand'),pr('P2','F-EG-WZ-B-7','EG Wohnzimmer, Wand'),pr('P3','Probe 3','EG Küche, Wand')]}]};
  const rolle=Object.fromEntries(D.druckModell(datei).zeilen.map(r=>[r.labels.join(' '),r.rolle]));
  assert.deepEqual(rolle,{P1:'referenz',P2:'frei',P3:''});
 });}
ok('m8: Vinylchlorid ohne Probenart steht nicht in der Spalte Chlorid',()=>{
 const g=U.uebersichtGruppen([z('P9','EG Lager',[['Vinylchlorid','3','µg/m³']]),z('P8','EG Flur',[['Chlorid','2','µg/cm²']])]);
 assert.deepEqual(g.map(x=>[x.gruppe,x.zeilen.map(r=>r.label)]),[['Chlorid',['P8']],['Weitere',['P9']]]);
});
ok('Konflikt bei Asbest: beide Befunde mit Bericht, nicht als „nachgewiesen“ zusammengefasst (Codex, PR #33)',()=>{
 const zeile={...z('P6','KG Flur Putz',[],{typ:'Asbest'}),werte:[{p:'Asbestgehalt',r:'-',u:'%',bericht:'AR-A-01',vorlaeufig:false},{p:'Asbestgehalt',r:'-',u:'%',bericht:'AR-B-01',vorlaeufig:false},
  {p:'Asbestart',r:'Kein Asbest nachgewiesen',u:'',bericht:'AR-A-01',vorlaeufig:false},{p:'Asbestart',r:'Chrysotil',u:'',bericht:'AR-B-01',vorlaeufig:false}],
  konflikt:[{p:'Asbestgehalt',u:'%',berichte:['AR-A-01','AR-B-01']},{p:'Asbestart',u:'',berichte:['AR-A-01','AR-B-01']}]};
 const r=U.uebersichtGruppen([zeile])[0].zeilen[0];
 assert.deepEqual(r.konflikt.werte,[{p:'Asbestart',r:'Kein Asbest nachgewiesen',u:'',bericht:'AR-A-01'},{p:'Asbestart',r:'Chrysotil',u:'',bericht:'AR-B-01'}]);
 assert.equal(r.befund.gefunden,false);
 assert.equal(U.zelleText('Asbest',r,''),'Asbestart: Kein Asbest nachgewiesen (AR-A-01) / Asbestart: Chrysotil (AR-B-01) – 2 Berichte, ungeklärt');
});
console.log(`${n} Prüfungen Übersicht bestanden`);
