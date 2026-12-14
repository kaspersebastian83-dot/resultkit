// ResultKit 2.8.0: Prüfberichte je Mitteilung (MITTEILUNG-JE-BERICHT v1, src/mitteilung.ts) – Regel, Datei, „Jetzt dran“. Erfundene Daten.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const {mitteilungenAus,zuordnen,autoText}=await import('../src/mitteilung.ts');
const E=await import('../src/ergebnisse.ts');
const {jetztDran}=await import('../src/jetzt.ts');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('OK Mitteilung: '+name);};
const r=(a,b)=>Array.from({length:b-a+1},(_,i)=>`P${a+i}`);
const sortiert=s=>[...s].sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));

const MS=[{id:'m1',nr:1,auftraege:['a1']},{id:'m2',nr:2,auftraege:['a2']}];
const kennung=new Map([...r(1,13).map(l=>[l,'a1']),...r(14,21).map(l=>[l,'a2'])]);
const proben=r(1,21);
const AR1={key:'g:AR-1',labels:r(1,13)},AR2={key:'g:AR-2',labels:r(14,17)},AR3={key:'g:AR-3',labels:r(18,21)},AR4={key:'g:AR-4',labels:['P3','P5']};

ok('mitteilungenAus: erst ab zwei gültigen Einträgen, nach Nummer, ungültige und doppelte Nummern fallen weg',()=>{
 assert.deepEqual(mitteilungenAus({}),[]);
 assert.deepEqual(mitteilungenAus({weitereMitteilungen:[{id:'m1',nr:1}]}),[]);
 assert.deepEqual(mitteilungenAus({weitereMitteilungen:[{id:'m2',nr:2,auftraege:['a2',' a2 ','']},{id:'x',nr:3},{id:'m3',nr:2},{id:'m1',nr:1,auftraege:'a1'}]}),
  [{id:'m1',nr:1,auftraege:[]},{id:'m2',nr:2,auftraege:['a2']}]);
});
ok('ohne Wahl: wie bis 2.7 nach dem Laborauftrag – Nachanalyse an Proben der 1. Runde gehört zur 1. Mitteilung',()=>{
 const z=zuordnen({ms:MS,kennung,proben,berichte:[AR1,AR2,AR3,AR4]});
 assert.deepEqual(z.berichte.get('g:AR-4').ziele,['m1']);assert.deepEqual(z.berichte.get('g:AR-2').ziele,['m2']);
 assert.deepEqual(sortiert(z.probenVon('m1')),r(1,13));assert.deepEqual(sortiert(z.probenVon('m2')),r(14,21));
 assert.equal(autoText(z.berichte.get('g:AR-4'),MS,[{id:'a1',nr:1,am:''},{id:'a2',nr:2,am:''}],kennung,true),'nach Auftrag 1 → 1. Mitteilung');
});
ok('Wahl von Hand: Nachanalyse ganz in die 2. Mitteilung, ihre Proben dort dazu; in der 1. bleiben sie mit dem ersten Bericht',()=>{
 const z=zuordnen({ms:MS,kennung,proben,berichte:[AR1,AR2,AR3,{...AR4,hand:'m2'}]});
 assert.deepEqual(z.berichte.get('g:AR-4').ziele,['m2']);assert.deepEqual(z.berichtProben('g:AR-4','m2'),['P3','P5']);assert.deepEqual(z.berichtProben('g:AR-4','m1'),[]);
 assert.deepEqual(sortiert(z.probenVon('m2')),['P3','P5',...r(14,21)]);
 assert.deepEqual(sortiert(z.probenVon('m1')),r(1,13));
});
ok('Wahl von Hand: einziger Bericht einer Probe woanders hin → die Probe fällt in ihrer Mitteilung weg (nie ohne Wert stehen lassen)',()=>{
 const z=zuordnen({ms:MS,kennung,proben,berichte:[AR1,{...AR2,hand:'m1'},AR3]});
 assert.deepEqual(sortiert(z.probenVon('m1')),[...r(1,13),...r(14,17)]);
 assert.deepEqual(sortiert(z.probenVon('m2')),r(18,21));
});
ok('ein Laborauftrag (keine Kennung): alles in die 1. Mitteilung; von Hand gewählt kommt nur dieser Bericht in die 2.',()=>{
 const z0=zuordnen({ms:MS,kennung:new Map(),proben,berichte:[AR1,AR4]});
 assert.equal(z0.mehrere,false);assert.deepEqual(z0.berichte.get('g:AR-4').ziele,['m1']);assert.deepEqual(z0.probenVon('m2').size,0);
 const z=zuordnen({ms:MS,kennung:new Map(),proben,berichte:[AR1,{...AR4,hand:'m2'}]});
 assert.deepEqual(sortiert(z.probenVon('m2')),['P3','P5']);assert.deepEqual(sortiert(z.probenVon('m1')),proben);
});
ok('Bericht über beide Runden ohne Wahl: je Probe nach dem Auftrag; mit Wahl ganz in eine Mitteilung',()=>{
 const misch={key:'g:AR-5',labels:['P1','P2','P14']};
 const z=zuordnen({ms:MS,kennung,proben,berichte:[misch]});
 assert.deepEqual(z.berichte.get('g:AR-5').ziele,['m1','m2']);assert.deepEqual(z.berichtProben('g:AR-5','m2'),['P14']);
 const h=zuordnen({ms:MS,kennung,proben,berichte:[{...misch,hand:'m2'}]});
 assert.deepEqual(h.berichtProben('g:AR-5','m2'),['P1','P2','P14']);
 assert.deepEqual(sortiert(h.probenVon('m1')),r(3,13),'P1, P2 stehen nur in diesem Bericht – in der 1. Mitteilung ohne Wert fallen sie weg');
});
ok('Wahl einer Mitteilung, die es nicht gibt: zählt nicht (wie ohne Wahl), wird genannt',()=>{
 const z=zuordnen({ms:MS,kennung,proben,berichte:[{...AR4,hand:'m9'}]});
 assert.equal(z.berichte.get('g:AR-4').hand,'');assert.equal(z.berichte.get('g:AR-4').handUngueltig,'m9');assert.deepEqual(z.berichte.get('g:AR-4').ziele,['m1']);
});
ok('Auftrag keiner Mitteilung zugeordnet: Bericht „keiner Mitteilung“, Proben in keiner',()=>{
 const z=zuordnen({ms:[{id:'m1',nr:1,auftraege:['a1']},{id:'m2',nr:2,auftraege:[]}],kennung,proben,berichte:[AR2]});
 assert.deepEqual(z.berichte.get('g:AR-2').ziele,[]);assert.deepEqual(z.berichte.get('g:AR-2').ohne,r(14,17));assert.equal(z.probenVon('m2').size,0);
});

// _Ergebnisse.json: Feld nur bei Wahl; ohne Wahl byte-gleich wie 2.7
const report=(bericht,nrs)=>({bericht,labor:'Eurofins',auftragsreferenz:'99.9001 Musterort',quelle:`${bericht}.xml`,batch:'',sources:{xml:`${bericht}.xml`,pdf:`${bericht}.pdf`},
 rows:nrs.map(i=>({label:`P${i}`,ref:`Probe ${i}`,desc:`Testbereich ${i}`,art:'Wischprobe',werte:[{p:'Summe 16 EPA-PAK exkl. BG',r:String(i),u:'µg/m²'}]})),expected:nrs.length,references:[],warnings:[],results:[]});
ok('_Ergebnisse.json: berichte[].mitteilung nur, wo von Hand gewählt; ohne Wahl gleich wie bisher',()=>{
 const u=E.uebersicht('99.9001',null,[{report:report('AR-500-2099-000001-01',[1,2]),geaendert:1},{report:report('AR-500-2099-000004-01',[3]),geaendert:2}]);
 const t=new Date('2026-12-14T10:00:00Z');
 const ohne=JSON.stringify(E.ergebnisDatei(u,null,[],'2.8.0',t)),leer=JSON.stringify(E.ergebnisDatei(u,null,[],'2.8.0',t,()=>''));
 assert.equal(leer,ohne);assert.doesNotMatch(ohne,/"mitteilung"/);
 const mit=E.ergebnisDatei(u,null,[],'2.8.0',t,b=>b.bericht.includes('000004')?'m2':'');
 assert.deepEqual(mit.berichte.map(b=>b.mitteilung),[undefined,'m2']);
 assert.equal(E.liesErgebnisDatei(JSON.stringify(mit)).berichte[1].mitteilung,'m2','liest sich wieder');
});
ok('Jetzt dran: Zuordnung geändert (gleicher Ordnerstand) → „Zuordnung geändert – bitte übernehmen“',()=>{
 const basis={proben:3,berichte:2,gueltig:2,auftrag:true,stand:'S',vorhandenFehler:'',hinweise:0,importiert:null};
 const v={stand:'S',uebernommen:'2026-12-14T10:00:00Z',vollstaendig:true};
 assert.equal(jetztDran({...basis,vorhanden:v}).art,'fertig');
 const j=jetztDran({...basis,vorhanden:{...v,zuordnung:true}});
 assert.equal(j.art,'geaendert');assert.equal(j.titel,'Zuordnung geändert – bitte übernehmen');assert.equal(j.haupt.aktion,'uebernehmen');
});
console.log(`${n} Prüfungen „Prüfberichte je Mitteilung“ bestanden`);
