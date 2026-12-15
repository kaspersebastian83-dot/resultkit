// Eigene Asbest-Nummern A1, A2 … (ab ResultKit 2.9.0; LabelKit 5.12.0: asbestNummern "A", Laborreferenz „Probe A1“).
// Ohne das Feld bleibt alles wie bisher (tests/ergebnisse.mjs). Nur erfundene Daten (99.9001).
// node tests/asbest-nummern.mjs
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
const {referenceLabel}=await import('../src/labreport.ts');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('OK Asbest-Nummern: '+name);};
const fest={am:'2026-10-08T10:00:00.000Z',anlass:'Abschluss'};
// LabelKit: PAK P1–P2, Asbest A1–A2 (eigener Kreis), A3 storniert
const lk=(o={})=>JSON.stringify({version:'5.12.0',projekt:{nr:'99.9001'},asbestNummern:'A',
 proben:[1,2].map(i=>({_nr:i,matrix:'Wischprobe',datum:'08.10.2026',z2:`EG Testraum ${i}`,z3:'Wand',z4:'Ansicht',cm2:'400',nrFest:fest})),
 asbestProben:[1,2,3].map(i=>({_nr:i,matrix:'Material (mineralisch)',datum:'08.10.2026',z2:`Keller ${i}`,z3:'Putz',nrFest:fest,...(i===3?{storniert:{am:'2026-10-09',kuerzel:'Tst',grund:'doppelt'}}:{})})),
 chloridProben:[],sonstigeProben:[],...o});
const auftrag=(o)=>labelkitReport(lk(o),'99.9001_08.10.2026_Daten.json','99.9001 Musterort');
const asb=r=>[{p:'Asbestart',r,u:''}];
const report=(bericht,proben)=>({bericht,labor:'Eurofins',auftragsreferenz:'99.9001 Musterort',quelle:`${bericht}.xml`,batch:'',sources:{xml:`${bericht}.xml`},
 rows:proben.map(([ref,werte])=>({label:referenceLabel(ref),ref,desc:'',art:'Material',labNr:`999-${ref}`,datum:'2026-10-08',werte})),expected:proben.length,references:[],warnings:[],results:[]});

ok('Laborreferenz: „Probe A5“, „A5“, „99.9001-A5“ → A5; P-Formen unverändert',()=>{
 assert.equal(referenceLabel('Probe A5'),'A5');assert.equal(referenceLabel('A 5'),'A5');assert.equal(referenceLabel('99.9001-A5'),'A5');assert.equal(referenceLabel('probe a12'),'A12');
 assert.equal(referenceLabel('Probe 5'),'P5');assert.equal(referenceLabel('P5'),'P5');assert.equal(referenceLabel('99.9001-5'),'P5');
 assert.equal(referenceLabel('Probe A0'),'');assert.equal(referenceLabel('Asbest'),'');
});
ok('LabelKit-Auftrag: Asbest heißt A1/A2 („Probe A1“), PAK P1/P2; storniert A3; P vor A',()=>{
 const a=auftrag();
 assert.deepEqual(a.rows.map(r=>[r.label,r.ref,r.typ]),[['P1','Probe 1','PAK'],['P2','Probe 2','PAK'],['A1','Probe A1','Asbest'],['A2','Probe A2','Asbest']]);
 assert.deepEqual(a.storniert,['A3']);
 // gleiche Zahl in beiden Kreisen ist kein „doppelt vergeben“
 assert.ok(!a.warnings.some(w=>/doppelt/.test(w)));
});
ok('ohne asbestNummern: wie bisher fortlaufend – gleiche Zahl ist doppelt vergeben',()=>{
 const a=auftrag({asbestNummern:undefined});
 assert.deepEqual(a.rows.map(r=>r.label),['P1','P2']);
 assert.ok(a.warnings.some(w=>/Probe 1 ist in LabelKit doppelt vergeben/.test(w)));
});
ok('Prüfbericht „Probe A1“ füllt A1, nicht P1; stornierte A3 nur als Hinweis',()=>{
 const u=E.uebersicht('99.9001',auftrag(),[{report:report('AR-9-01',[['Probe A1',asb('Chrysotil')],['Probe A3',asb('Kein Asbest nachgewiesen')]]),geaendert:1}]);
 const z=Object.fromEntries(u.zeilen.map(z=>[z.label,z]));
 assert.equal(z.A1.status,'ergebnis');assert.equal(z.P1.status,'offen');assert.equal(z.A2.status,'offen');
 assert.ok(!z.A3,'stornierte Probe hat keine Zeile');assert.deepEqual(u.storniert,['A3']);
 assert.deepEqual(u.zeilen.map(z=>z.label),['P1','P2','A1','A2'],'Reihenfolge P vor A');
 const d=E.ergebnisDatei(u,auftrag(),[],'2.9.0',new Date('2026-10-26T10:00:00Z'));
 assert.deepEqual(d.offen,['P1','P2','A2']);
 assert.deepEqual(d.berichte[0].proben.map(p=>p.label),['A1']);
 assert.deepEqual(d.auftrag.proben.map(p=>p.label),['P1','P2','A1','A2']);
});
ok('Nachauftrag mit A-Nummern: Kennung a2 an A1/A2 (Liste asbest)',()=>{
 const d=JSON.parse(lk());for(const p of d.asbestProben)p.auftrag='a2';for(const p of d.proben)p.auftrag='a1';
 d.auftrag1={am:'2026-10-08',proben:[1,2]};d.weitereAuftraege=[{id:'a2',am:'2026-10-20',proben:[],asbest:[1,2,3]}];d.auftragZaehler=2;
 const a=labelkitReport(JSON.stringify(d),'x.json','99.9001 Musterort');
 assert.deepEqual(a.rows.map(r=>[r.label,r.auftrag]),[['P1','a1'],['P2','a1'],['A1','a2'],['A2','a2']]);
 assert.deepEqual(a.auftraege.map(x=>x.id),['a1','a2']);
 d.weitereAuftraege[0].asbest=[2];
 const b=labelkitReport(JSON.stringify(d),'x.json','99.9001 Musterort');
 assert.equal(b.rows.find(r=>r.label==='A1').auftrag,undefined);assert.ok(b.warnings.some(w=>w.startsWith('A1: Merkmal „Auftrag 2“')));
});
ok('Probenliste in Hinweisen: „P1–P2, A1–A2“',()=>{
 assert.equal(E.nrListeText([1,2]),'P1–P2');assert.equal(E.nrListeText([1,2,4],'A'),'A1–A2, A4');
});
console.log(`${n} Prüfungen eigene Asbest-Nummern bestanden`);
