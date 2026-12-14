// Kopie gegen BerichtKit (ab 2.8.0): MITTEILUNG-JE-BERICHT v1 – zuordnen() in src/mitteilung.ts und filter() in BerichtKit
// bericht-mitteilung.js müssen dieselben Proben und Prüfberichte je Mitteilung ergeben, mit und ohne Wahl von Hand.
// Daten: BerichtKits erfundene Testprojekte (tests/daten/mitteilungen.cjs, Ergebnisdateien von ResultKit 2.7.0) plus ein erfundener
// Nachanalyse-Bericht an Proben der 1. Runde. BerichtKit daneben (../berichtkit oder BERICHTKIT_DIR); in der CI Pflicht (BERICHTKIT_PFLICHT=1).
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname,resolve,join} from 'node:path';
import {createRequire,registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return {url:url.href+'.ts',shortCircuit:true};}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const bk=resolve(process.env.BERICHTKIT_DIR||join(fileURLToPath(new URL('..',import.meta.url)),'..','berichtkit')),datei=join(bk,'bericht-mitteilung.js');
if(!existsSync(datei)){
 if(process.env.BERICHTKIT_PFLICHT==='1'){console.error(`BerichtKit fehlt: ${datei} (BERICHTKIT_PFLICHT=1)`);process.exit(1);}
 console.log(`SKIP Kopie Mitteilung je Bericht: ${datei} nicht gefunden`);process.exit(0);
}
const req=createRequire(import.meta.url),BM=req(datei),D=req(join(bk,'tests','daten','mitteilungen.cjs'));
if(!BM.filter||!/MITTEILUNG-JE-BERICHT v1/.test(readFileSync(datei,'utf8'))){
 if(process.env.BERICHTKIT_PFLICHT==='1'){console.error('BerichtKit ohne MITTEILUNG-JE-BERICHT v1 (vor 1.33.0)');process.exit(1);}
 console.log('SKIP Kopie Mitteilung je Bericht: BerichtKit vor 1.33.0');process.exit(0);
}
const {mitteilungenAus,zuordnen}=await import('../src/mitteilung.ts');
const ST={fremd:'',labor:{neu:[],fehlt:[],geaendert:[]},laborAnders:false,labelkitAnders:false,uebernommen:''};
const NUMMERIERT=['proben','chloridProben','asbestProben','sonstigeProben'];
const labelVon=p=>{for(const v of [p&&p._nr,p&&p.chloridNr,p&&p.id]){const n=Number(v);if(Number.isSafeInteger(n)&&n>0)return 'P'+n;}return '';};
const sort=a=>[...a].sort((x,y)=>Number(x.slice(1))-Number(y.slice(1)));

/** Ergebnisdatei mit Nachanalyse: erfundener Bericht AR-26-0009-01 mit P3, P5 (Proben der 1. Runde) */
function mitNachanalyse(erg){
 const b=JSON.parse(JSON.stringify(erg.berichte[0]));
 b.bericht='AR-26-0009-01';b.sources={...b.sources,pdf:'AR-26-0009-01.pdf',xml:'AR-26-0009-01.xml'};b.proben=b.proben.filter(p=>['P3','P5'].includes(p.label));
 return {...erg,berichte:[...erg.berichte,b]};
}
const PROJEKTE=[
 ['A',()=>D.pj('A'),()=>D.lk('A'),()=>D.fix('ergebnisse-2.7.0-A.json')],
 ['A+Nachanalyse',()=>D.pj('A'),()=>D.lk('A'),()=>mitNachanalyse(D.fix('ergebnisse-2.7.0-A.json'))],
 ['B',()=>D.pj('B'),()=>D.lk('B'),()=>D.fix('ergebnisse-2.7.0-B.json')],
 ['E (ein Auftrag)',()=>D.pj('A'),()=>D.lk('E'),()=>D.fix('ergebnisse-2.7.0-E.json')],
];
const WAHLEN=['','m1','m2','m7'];
let n=0;
for(const [name,pjF,lkF,ergF] of PROJEKTE){
 const pj=pjF(),lk=lkF(),erg0=ergF(),ms=mitteilungenAus(pj);
 assert.equal(ms.length,2,name);
 const kennung=new Map((erg0.auftrag?.proben||[]).filter(p=>p&&p.label&&/^a\d+$/.test(p.auftrag||'')).map(p=>[String(p.label).toUpperCase(),p.auftrag]));
 const lkLabels=new Set(NUMMERIERT.flatMap(k=>(lk[k]||[]).filter(p=>p&&!p.storniert).map(labelVon)).filter(Boolean));
 // alle Kombinationen der Wahl je Bericht
 const kombi=[[]];for(const _ of erg0.berichte){const neu=[];for(const k of kombi)for(const w of WAHLEN)neu.push([...k,w]);kombi.splice(0,kombi.length,...neu);}
 for(const wahl of kombi){
  const erg=JSON.parse(JSON.stringify(erg0));erg.berichte.forEach((b,i)=>{if(wahl[i])b.mitteilung=wahl[i];});
  const z=zuordnen({ms,kennung,proben:[...lkLabels],berichte:erg.berichte.map(b=>({key:b.bericht,labels:(b.proben||[]).map(p=>p.label),hand:b.mitteilung||''}))});
  for(const m of ms){
   const mt=BM.bestimmen({pj,link:m.id,word:[],aufgaben:[]});
   const f=BM.filter({pj,lk,erg,ergStand:ST,mt});
   const wo=`${name} · Wahl [${wahl.map(w=>w||'–').join(', ')}] · ${m.nr}. Mitteilung`;
   // Ein Auftrag, weitere Mitteilung ohne eigenen Prüfbericht von Hand: BerichtKit sperrt (nur Entwurf) – Inhalt dort nicht vergleichbar
   if(!z.mehrere&&m.id!==z.erste&&!erg.berichte.some(b=>b.mitteilung===m.id)){assert.ok(f&&f.sperren.length,wo+': gesperrt');n++;continue;}
   assert.ok(f,wo+': BerichtKit filtert');
   const bkProben=sort(NUMMERIERT.flatMap(k=>(f.lk[k]||[]).map(labelVon)));
   const rkProben=sort([...z.probenVon(m.id)].filter(l=>lkLabels.has(l)));
   assert.deepEqual(rkProben,bkProben,wo+': LabelKit-Proben');
   const bkBerichte=Object.fromEntries((f.erg.berichte||[]).map(b=>[b.bericht,sort(b.proben.map(p=>p.label))]));
   const rkBerichte=Object.fromEntries(erg.berichte.map(b=>[b.bericht,sort(z.berichtProben(b.bericht,m.id))]).filter(([,l])=>l.length));
   assert.deepEqual(rkBerichte,bkBerichte,wo+': Prüfberichte mit Proben');
   n++;
  }
 }
}
console.log(`OK Kopie Mitteilung je Bericht: ResultKit zuordnen() = BerichtKit filter() in ${n} Fällen (4 Projekte, jede Wahl je Prüfbericht)`);
