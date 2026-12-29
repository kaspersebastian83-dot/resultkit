// ResultKit 2.8.0 im echten Browser: Prüfberichte je Mitteilung (Rückmeldung 09.12.2026, Variante B). Rein erfundene Daten.
// Zwei Mitteilungen in _Projekt.json (m1 = Auftrag 1, m2 = Auftrag 2), vier Prüfberichte – einer davon eine Nachanalyse an Proben der
// 1. Runde. Gliederung nach Mitteilung, Ansicht je Mitteilung mit Link zu BerichtKit, Wahl von Hand → „_Ergebnisse.json“
// berichte[].mitteilung nur bei diesem Bericht, „Zuordnung geändert – bitte übernehmen“, Wahl nach dem Neuladen aus der Datei.
// pnpm build && node tests/mitteilung-browser.mjs   (lokal: LANG=C.UTF-8)
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import {labXML} from './lab-fixtures.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'@playwright/test');

const PROJEKT='99.9001 Musterort',SUM='Summe 16 EPA-PAK exkl. BG',U='µg/m²';
const r=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const fest=tag=>({am:`${tag}T10:00:00.000Z`,anlass:'Abschluss'});
const lkProbe=(n,a,x={})=>({id:n,_nr:n,matrix:'Wischprobe',datum:'2026-08-12',z2:`EG Raum ${n}`,z3:'verrußt',z4:'Untersicht',cm2:'100',...(a?{nrFest:fest(a==='a1'?'2026-08-14':'2026-08-22'),auftrag:a}:{}),...x});
const lkDatei=JSON.stringify({version:'5.5.0',nrSchutz:1,projekt:{nr:'99.9001'},
 proben:r(1,8).map(n=>lkProbe(n,'a1')).concat(r(14,21).map(n=>lkProbe(n,'a2'))),chloridProben:r(9,13).map(n=>lkProbe(n,'a1',{chloridNr:n})),asbestProben:[],sonstigeProben:[],
 weitereAuftraege:[{id:'a2',am:'2026-08-22',von:'Ka',proben:r(14,21)}],auftragZaehler:2,auftrag1:{am:'2026-08-14',quelle:'Laborübergabe vom 14.08.2026',proben:r(1,13)}});
const desc=n=>`EG Raum ${n}, verrußt, Untersicht, 100 cm²`;
const probe=n=>({label:`P${n}`,ref:`Probe ${n}`,desc:desc(n),art:'Wischprobe',labNr:`999-2099-${String(n).padStart(8,'0')}`,
 lines:n<=8||n>=14?[{p:SUM,r:String(n+2),u:U}]:[{p:'Chlorid',r:'4',u:'µg/cm²'}]});
const AR1='AR-500-2026-000001-01',AR2='AR-500-2026-000002-01',AR3='AR-500-2026-000003-01',AR4='AR-500-2026-000004-01';
const ERG='_Spektron/ResultKit/_Ergebnisse.json';
const PJ=n=>JSON.stringify({weitereMitteilungen:[{id:'m1',nr:1,termine:['t1'],auftraege:['a1']},{id:'m2',nr:2,termine:['t2'],auftraege:['a2']}].slice(0,n),mitteilungZaehler:n});

const server=await preview({preview:{host:'127.0.0.1',port:0,open:false},logLevel:'silent'});
const base=`http://127.0.0.1:${server.httpServer.address().port}/`;
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
let n=0;const check=async(name,fn)=>{await fn();n++;console.log('OK ResultKit 2.8: '+name);};
const until=async(fn,what)=>{for(let i=0;i<100;i++){const v=await fn();if(v)return v;await new Promise(r=>setTimeout(r,100));}throw Error(`Zeitüberschreitung: ${what}`);};
const pause=(ms=30)=>new Promise(r=>setTimeout(r,ms));

try{
 const context=await browser.newContext({viewport:{width:1366,height:900},timezoneId:'Europe/Berlin'});
 await context.addInitScript(projekt=>{window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle(projekt);},PROJEKT);
 await context.addInitScript(()=>{try{if(localStorage.getItem('resultkit-ansicht')===null)localStorage.setItem('resultkit-ansicht','art');}catch{}});
 const page=await context.newPage();page.setDefaultTimeout(15000);
 const fehler=[];page.on('pageerror',e=>fehler.push(e.message));page.on('console',m=>{if(m.type()==='error')fehler.push(m.text());});
 await page.goto(base);
 const jetzt=page.locator('#jetzt'),haupt=page.locator('#rk-haupt'),block=page.locator('#mt-block');
 const schreibe=(pfad,text)=>page.evaluate(async ([projekt,pfad,text])=>{let d=await (await navigator.storage.getDirectory()).getDirectoryHandle(projekt,{create:true});const teile=pfad.split('/');
  for(const t of teile.slice(0,-1))d=await d.getDirectoryHandle(t,{create:true});const w=await (await d.getFileHandle(teile.at(-1),{create:true})).createWritable();await w.write(text);await w.close();},[PROJEKT,pfad,text]);
 const lies=pfad=>page.evaluate(async ([projekt,pfad])=>{let d=await (await navigator.storage.getDirectory()).getDirectoryHandle(projekt);const teile=pfad.split('/');
  try{for(const t of teile.slice(0,-1))d=await d.getDirectoryHandle(t);return await (await (await d.getFileHandle(teile.at(-1))).getFile()).text();}catch{return null;}},[PROJEKT,pfad]);
 let offen=false;
 const einlesen=async bis=>{
  await page.evaluate(()=>{document.getElementById('berichte').innerHTML='';});
  if(!offen){await haupt.click();offen=true;}
  else{await page.locator('#rk-mehr').click();await page.locator('#mosaikMehrPop').waitFor();await page.locator('#rk-m-neu').click();}
  await until(async()=>(await page.locator('#berichte').textContent().catch(()=>''))?.includes(bis),`eingelesen: ${bis}`);await pause(200);};
 const gruppen=()=>block.locator('tbody').evaluateAll(tb=>tb.map(b=>[b.querySelector('.mt-gruppe').textContent.trim(),...[...b.querySelectorAll('tr:not(.mt-gruppe) th')].map(t=>t.firstChild.textContent.trim())]));
 const wahl=key=>block.locator(`select[data-mtwahl="g:${key}"]`);
 const uebernehmen=async()=>{
  await haupt.click();
  for(let i=0;i<30;i++){if(await page.locator('#frage-dialog[open]').count()){await page.locator('#frage-aktionen button.primary').click();break;}if((await jetzt.getAttribute('data-art'))==='fertig')break;await pause(100);}
  await until(async()=>(await jetzt.getAttribute('data-art'))==='fertig','übernommen');};
 for(const [pfad,text] of [['Laboraufträge/99.9001_Daten.json',lkDatei],['_Projekt.json',PJ(2)],
  [`Laborergebnisse/${AR1}.xml`,labXML(r(1,13).map(probe),{code:AR1})],[`Laborergebnisse/${AR2}.xml`,labXML(r(14,17).map(probe),{code:AR2})],
  [`Laborergebnisse/${AR3}.xml`,labXML(r(18,21).map(probe),{code:AR3})],
  [`Laborergebnisse/${AR4}.xml`,labXML([3,5].map(x=>({...probe(x),lines:[{p:'PCB gesamt',r:'0,2',u:'mg/kg'}]})),{code:AR4})]]){await schreibe(pfad,text);await pause();}

 await check('zwei Mitteilungen: Prüfberichte nach Mitteilung gegliedert, Nachanalyse automatisch nach Auftrag 1 → 1. Mitteilung',async()=>{
  await einlesen(AR4);
  assert.equal(await block.isHidden(),false);
  assert.deepEqual(await gruppen(),[['1. Mitteilung',AR1,AR4],['2. Mitteilung',AR2,AR3]]);
  assert.match(await wahl('AR-500-2026-000004').locator('option:checked').textContent(),/^automatisch: nach Auftrag 1 → 1\. Mitteilung$/);
  assert.equal(await jetzt.locator('.jetzt-mt').textContent(),`1. Mitteilung: ${AR1}, ${AR4} · 2. Mitteilung: ${AR2}, ${AR3}`);
 });
 await check('Ansicht „2. Mitteilung“: Übersicht nur mit ihren Proben, Link öffnet BerichtKit mit genau dieser Mitteilung',async()=>{
  await block.locator('[data-mtsicht="m2"]').click();await pause(100);
  assert.equal(await block.locator('[data-mtsicht="m2"]').getAttribute('aria-pressed'),'true');
  const a=block.locator('a.mt-bk');
  assert.equal(await a.textContent(),'In BerichtKit: 2. Mitteilung öffnen →');
  assert.equal(await a.getAttribute('href'),`../berichtkit/#projekt=${encodeURIComponent(PROJEKT)}&mitteilung=m2`);
  assert.equal(await a.getAttribute('target'),'berichtkit');
  const t=await page.locator('#u-tabellen').textContent();
  assert.ok(t.includes('P14')&&t.includes('P21'),'Proben der 2. Mitteilung');
  assert.equal(await page.locator('#u-tabellen').getByRole('button',{name:'P1',exact:true}).count(),0,'P1 gehört zur 1. Mitteilung');
  await block.locator('[data-mtsicht=""]').click();await pause(100);
  assert.equal(await block.locator('a.mt-bk').count(),0,'„Alle“ ohne Link');
  assert.ok(await page.locator('#u-tabellen').getByRole('button',{name:'P1',exact:true}).count()>0);
 });
 await check('Nachanalyse von Hand der 2. Mitteilung zugeordnet → Gliederung folgt, Übernehmen schreibt mitteilung nur an diesem Bericht',async()=>{
  await wahl('AR-500-2026-000004').selectOption('m2');await pause(150);
  assert.deepEqual(await gruppen(),[['1. Mitteilung',AR1],['2. Mitteilung',AR2,AR3,AR4]]);
  assert.match(await block.locator('tr',{has:page.locator('select[data-mtwahl="g:AR-500-2026-000004"]')}).textContent(),/von Hand.*noch nicht übernommen/);
  await uebernehmen();
  const d=JSON.parse(await lies(ERG));
  assert.deepEqual(d.berichte.map(b=>[b.bericht,b.mitteilung??null]),[[AR1,null],[AR2,null],[AR3,null],[AR4,'m2']]);
  assert.ok(d.berichte.slice(0,3).every(b=>!('mitteilung' in b)),'ohne Wahl kein Feld');
  assert.equal(d.version,1);assert.equal(d.app.version,'2.10.0');
  assert.doesNotMatch(await block.textContent(),/noch nicht übernommen/);
  assert.match(await block.textContent(),/von Hand/);
 });
 await check('Wahl nach dem Übernehmen geändert → „Zuordnung geändert – bitte übernehmen“; zurück auf automatisch → wieder übernommen',async()=>{
  await wahl('AR-500-2026-000002').selectOption('m1');await pause(150);
  assert.equal(await jetzt.locator('h1').textContent(),'Zuordnung geändert – bitte übernehmen');
  assert.equal(await jetzt.getAttribute('data-art'),'geaendert');
  await wahl('AR-500-2026-000002').selectOption('');await pause(150);
  assert.equal(await jetzt.getAttribute('data-art'),'fertig');
 });
 await check('neu einlesen: Wahl kommt aus „_Ergebnisse.json“',async()=>{
  await einlesen(AR4);
  assert.equal(await wahl('AR-500-2026-000004').inputValue(),'m2');
  assert.equal(await wahl('AR-500-2026-000001').inputValue(),'');
  assert.deepEqual(await gruppen(),[['1. Mitteilung',AR1],['2. Mitteilung',AR2,AR3,AR4]]);
 });
 await check('zwei Fassungen gelten nebeneinander (-01 mit eigenen Werten, -02 nur P17) → beide in der Mitteilung, Ansicht behält P14–P16 (Codex #44)',async()=>{
  const AR2b='AR-500-2026-000002-02';
  await schreibe(`Laborergebnisse/${AR2b}.xml`,labXML([{...probe(17),lines:[{p:SUM,r:'25',u:U}]}],{code:AR2b}));await pause();
  await einlesen(AR2b);
  assert.deepEqual(await gruppen(),[['1. Mitteilung',AR1],['2. Mitteilung',AR2,AR2b,AR3,AR4]]);
  await block.locator('[data-mtsicht="m2"]').click();await pause(100);
  // Wert aus -01 (P14: 16, P16: 18) und aus -02 (P17: 25) – nicht nur die Zeile der LabelKit-Probe ohne Wert
  const zeile=nr=>page.locator('#u-tabellen tr.u-zeile',{has:page.getByRole('button',{name:nr,exact:true})}).first().textContent();
  assert.match(await zeile('P14'),/(?<!\d)16(?!\d)/);assert.match(await zeile('P16'),/(?<!\d)18(?!\d)/);assert.match(await zeile('P17'),/(?<!\d)25(?!\d)/);
  await block.locator('[data-mtsicht=""]').click();await pause(100);
 });
 await check('eine Mitteilung in _Projekt.json: kein Block, keine Zeile in „Jetzt dran“ – wie bis 2.7',async()=>{
  await schreibe('_Projekt.json',PJ(1));await pause();
  await einlesen(AR4);
  assert.equal(await block.isHidden(),true);
  assert.equal(await jetzt.locator('.jetzt-mt').count(),0);
 });
 await check('ein Laborauftrag (keine Kennung): alles in der 1. Mitteilung, auch eine Labor-Probe ohne Probennummer (Codex #44)',async()=>{
  const AR5='AR-500-2026-000005-01',ohne=JSON.parse(lkDatei);
  for(const k of ['proben','chloridProben'])for(const x of ohne[k]){delete x.auftrag;}
  delete ohne.weitereAuftraege;delete ohne.auftragZaehler;delete ohne.auftrag1;
  await schreibe('Laboraufträge/99.9001_Daten.json',JSON.stringify(ohne));await schreibe('_Projekt.json',PJ(2));
  await schreibe(`Laborergebnisse/${AR5}.xml`,labXML([{...probe(2),label:'',ref:'Rückstellprobe Keller',labNr:'999-2099-00000099'}],{code:AR5}));await pause();
  await einlesen(AR5);
  const g=await gruppen();
  // die Nachanalyse bleibt von Hand in der 2. Mitteilung; alles andere ohne Kennung in der 1. – auch der Bericht nur mit einer Probe ohne Nummer
  assert.deepEqual(g,[['1. Mitteilung',AR1,AR2,'AR-500-2026-000002-02',AR3,AR5],['2. Mitteilung',AR4]]);
  assert.match(await block.locator('tr',{has:page.locator('select[data-mtwahl="g:AR-500-2026-000005"]')}).textContent(),/Rückstellprobe Keller/);
  await block.locator('[data-mtsicht="m1"]').click();await pause(100);
  assert.match(await page.locator('#u-tabellen').textContent(),/Rückstellprobe Keller/,'Ansicht 1. Mitteilung zeigt sie');
  await block.locator('[data-mtsicht=""]').click();await pause(100);
 });
 assert.deepEqual(fehler,[],'keine Fehler in der Konsole');
}finally{await browser.close();await server.close();}
console.log(`${n} Prüfungen bestanden.`);
