// ResultKit – Laborergebnisse eines Projekts an einer Stelle: was LabelKit ans Labor übergeben hat („Laboraufträge“),
// was an Prüfberichten im Ordner „Laborergebnisse“ liegt, was noch fehlt. „Ergebnisse übernehmen“ schreibt die geprüften
// Werte nach „Laborergebnisse/_Ergebnisse.json“ – PlanKit, FotoKit und die Projektzentrale lesen nur noch diese Datei.
// Alles bleibt lokal: ResultKit liest und schreibt nur im gewählten Projektordner.
import './style.css';
import './spektron-look.css';
import './einfach.css';
import './druck.css';
import './suite-bar';
import {Oberflaeche} from './oberflaeche';
import {skalenAbgleich} from './skalen-archiv.js';
import {readLabFiles,readLabGroup,reportWarnings,projektnummerIn,type LabReport} from './labreport';
import {labelkitReport} from './labelkit';
import {uebersicht,standText,vollstaendig,ergebnisDatei,zuruecknahme,ruecknahmeSperre,sperreSatz,hatWerte,ZAHL_HINWEIS,berichtsFassung,liesErgebnisDatei,ohneLage,ohneNwg,mitStorniert,regelGeaendert,ohneAuftrag,neuereFassung,konfliktText,standKennung,DATEI,type Uebersicht,type Eingang,type DateiStand,type ErgebnisDatei,type Zeile,type Bericht,type Status} from './ergebnisse';
import {archiv,permission,findSubdir,fileInfo,listFiles,writeFile,readProjectData,openFolder,projectDirOf,pickFolder,supported,LABOR,AUFTRAEGE,PLAENE,type Dir,type ProjectFolder} from './ordner';
import {ort,ortZumSchreiben,zweiOrteZeilen,planDatei,labelkitDatei} from './so';
import {labQualifier,labNumber,rate,scaleFor,scaleKey,fromShared,shortParameter,setNutzung,getNutzung,usageFromNutzung,autoColors,rangeText,chloridEinheit,ink,farbeSicher,gueltigeSkalen,BELOW_LIMIT,NOT_DETECTED,NOT_DETERMINED,UNRATED} from './bewertung';
import type {ResultSettings,Scale,Wert} from './model';
import {uebersichtGruppen,sortiere,wertFuer,matrix,sortiereMatrix,tabelleDaten,alsTSV,stelleText,geschossKopf,SPALTE_TITEL,type UGruppe,type UZeile,type Gruppe,type MZeile,type MSpalte} from './uebersicht';
import {jetztDran,type Aktion,type Chip,type Knopf} from './jetzt';
import {druckModell,druckHtml,type DruckKopf,type Bewerte} from './druck';
import {mitteilungenAus,zuordnen,mtName,autoText,type MtEintrag,type Zuordnung} from './mitteilung';

export const APP_VERSION='2.10.1';
const VORHER='_Ergebnisse.vorher.json';

// ---- Projektübergabe: #projekt=<Ordnername> (Spektron-Leiste, Projektzentrale); alte ?projekt-Links werden bereinigt ----
const PROJEKT_URL=(()=>{
 const start=new URL(location.href);
 const projekt=new URLSearchParams(start.hash.slice(1)).get('projekt')??start.searchParams.get('projekt');
 function setzen(name:string|null){
  const url=new URL(location.href);
  const teile=url.hash.slice(1).split('&').filter(t=>t&&!new URLSearchParams(t).has('projekt'));
  if(name!==null)teile.push('projekt='+encodeURIComponent(name));
  url.searchParams.delete('projekt');url.hash=teile.join('&');
  if(url.href!==location.href)try{history.replaceState(history.state,'',url);}catch{/* file:// o. Ä. */}
 }
 if(start.searchParams.has('projekt'))setzen(projekt);
 return {projekt,setzen,lesen:()=>new URLSearchParams(location.hash.slice(1)).get('projekt')};
})();

const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const datum=(iso?:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');return m?`${m[3]}.${m[2]}.${m[1]}`:(iso||'');};
const uhr=(t:number|string)=>new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
/** Meldungen des Browsers (englisch) auf Deutsch (2.9.2): Ordner umbenannt, Datei gesperrt, Zugriff entzogen … */
const BROWSERFEHLER:Record<string,string>={
 NotFoundError:'Der Projektordner oder eine Datei darin ist nicht mehr da – vielleicht umbenannt, verschoben oder gelöscht. Bitte das Projekt neu öffnen.',
 NotAllowedError:'Kein Zugriff auf den Projektordner. Bitte das Projekt neu öffnen und den Zugriff erlauben.',
 NoModificationAllowedError:'Die Datei ist gerade gesperrt, vielleicht in einem anderen Programm geöffnet. Bitte dort schließen und erneut versuchen.',
 NotReadableError:'Eine Datei ließ sich nicht lesen, vielleicht ist sie gerade in einem anderen Programm geöffnet. Bitte erneut versuchen.',
 InvalidStateError:'Eine Datei hat sich gerade geändert. Bitte erneut versuchen.',
 QuotaExceededError:'Der Speicherplatz reicht nicht – die Datei wurde nicht geschrieben.'};
const meldung=(e:unknown)=>e instanceof DOMException&&BROWSERFEHLER[e.name]||(e instanceof Error?e.message:String(e));

document.querySelector<HTMLDivElement>('#app')!.innerHTML=`
<header class="kopf">
 <a class="marke" href="./" aria-label="ResultKit Start"><span class="marke-icon" aria-hidden="true">◧</span><span>ResultKit</span><small>Laborergebnisse</small></a>
 <span id="app-version" class="version">v${APP_VERSION}</span>
 <span id="projekt-badge" class="projekt-badge" hidden></span>
 <span class="kopf-aktionen">
  <button id="btn-projekt" type="button" title="Projektordner wählen (z. B. „26.0123 Köln“)">📁 Projekt</button>
  <button id="btn-import" type="button" disabled title="Prüfberichte (Eurofins-XML und PDF) in „${LABOR}“ ablegen">📥 Berichte importieren</button>
  <button id="btn-neu" type="button" disabled title="Ordner neu einlesen">⟳ Neu einlesen</button>
  <a class="hilfe-link" href="../aidkit/#app-resultkit" target="aidkit" rel="noopener" title="Kapitel ResultKit – öffnet das Handbuch (AidKit) in einem eigenen Fenster">📘 Hilfe</a>
 </span>
</header>
<main id="inhalt">
 <section id="start" class="start">
  <span class="eyebrow">LABORERGEBNISSE IM PROJEKT</span>
  <h1>Was ist beim Labor, was ist zurück, was fehlt?</h1>
  <p>ResultKit vergleicht die Laborübergabe aus LabelKit (Ordner „${AUFTRAEGE}“) mit den Prüfberichten im Ordner „${LABOR}“.
   Neue Berichte (Eurofins-XML und PDF) importierst du hier; nach der Prüfung übernimmt „Ergebnisse übernehmen“ die Werte für PlanKit, FotoKit und die Projektzentrale.</p>
  <div id="ordner-frage" class="ordner-frage" hidden><p id="ordner-frage-text"></p><button id="ordner-erlauben" type="button" class="primary">Zugriff erlauben und Projekt öffnen</button></div>
  <p id="start-hinweis" class="hinweis" hidden></p>
  <button id="start-projekt" type="button" class="primary">Projektordner öffnen</button>
  <p class="muted klein">Projektordner öffnen: unten rechts. Aus der Projektzentrale oder über das Kopfband öffnet ResultKit das Projekt direkt. Alles bleibt auf diesem Rechner.</p>
 </section>
 <div id="projekt" hidden>
  <section id="jetzt" class="jetzt" aria-live="polite" aria-label="Jetzt dran"></section>
  <div id="hinweise"></div>
  <section id="mt-block" class="mt-block" hidden aria-labelledby="mt-titel"></section>
  <div id="u-kacheln" class="u-kacheln"></div>
  <div id="u-filter" class="u-filter"><span class="u-ansicht" role="group" aria-label="Ansicht"><button type="button" data-ansicht="stelle" title="Eine Zeile je Probenahmestelle – PAK, Chlorid und Asbest derselben Stelle nebeneinander">Nach Stelle</button><button type="button" data-ansicht="art" title="Eine Tabelle je Probenart (wie bisher)">Je Probenart</button></span><span class="u-chips" role="group" aria-label="Filter"><button type="button" data-filter="alle">Alle</button><button type="button" data-filter="auff">Nur auffällige</button><button type="button" data-filter="offen">Nur offene</button></span>
   <span class="u-tipp muted klein" id="u-tipp">Zeile anklicken: alle Parameter, Hinweise und Prüfbericht</span>
   <button type="button" id="u-kopieren" class="u-kopieren" title="Markierte Zeilen (sonst alle) als Tabelle kopieren – in Excel oder Word einfügen">Für Excel kopieren</button>
   <label class="u-sort">Sortiert nach <select id="u-sort"><option value="ort">Ort (Geschoss, Raum)</option><option value="nr">Probennummer</option><option value="wert" hidden disabled>Wert (Spaltenkopf)</option></select></label></div>
  <div id="u-tabellen"></div>
  <details id="berichte-block" class="berichte-block"><summary><h2 id="h-berichte">Prüfberichte</h2><span id="berichte-zahl" class="zahl"></span><span id="berichte-kurz" class="berichte-kurz"></span></summary>
   <div class="berichte-inhalt"><div id="berichte"></div>
    <div id="ablage" class="ablage"><p><b>Neue Prüfberichte:</b> XML und PDF hierher ziehen oder <button id="ablage-wahl" type="button" class="link">Dateien wählen …</button></p><p class="muted klein">ResultKit legt sie in „${LABOR}“ ab – nichts wird überschrieben. Die Messwerte kommen aus der XML, die PDF dient dem Abgleich.</p></div></div>
  </details>
 </div>
</main>
<input id="datei-wahl" type="file" accept=".xml,.pdf,application/xml,text/xml,application/pdf" multiple hidden>
<dialog id="import-dialog" aria-labelledby="import-titel"><form method="dialog"><button class="schliessen" aria-label="Schließen">×</button></form>
 <span class="eyebrow">BERICHTE IMPORTIEREN</span><h2 id="import-titel">In „${LABOR}“ ablegen?</h2><p class="muted">Bitte prüf: Gehören die Berichte zu diesem Projekt? Abgelegt wird eine unveränderte Kopie.</p>
 <div id="import-liste"></div><div class="dialog-aktionen"><button id="import-abbrechen" type="button">Abbrechen</button><button id="import-ok" type="button" class="primary">Ablegen</button></div></dialog>
<dialog id="frage-dialog" aria-labelledby="frage-titel"><h2 id="frage-titel"></h2><p id="frage-text"></p><div class="dialog-aktionen" id="frage-aktionen"></div></dialog>
<div id="ziehen" class="ziehen" hidden><p>Prüfberichte loslassen zum Importieren</p></div>
<div id="toast" role="status" hidden></div>`;
// Druckseite „Ergebnisübersicht“ (2.1.0): direkt im body, damit beim Drucken alles andere wegfallen kann (druck.css)
{const d=document.createElement('div');d.id='rk-druck';d.hidden=true;document.body.append(d);}

let toastTimer=0;
function toast(text:string,fehler=false){const t=$('toast');const d=[...document.querySelectorAll('dialog[open]')].filter(x=>x.matches(':modal')).pop();if(d){if(t.parentElement!==d){d.append(t);d.addEventListener('close',()=>{if(t.parentElement===d)document.body.append(t);},{once:true});}}else if(t.parentElement!==document.body)document.body.append(t);   // 2.0: Meldung nicht hinter einem offenen Dialog
 t.textContent=text;t.className=fehler?'fehler':'';t.hidden=false;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>{t.hidden=true;},fehler?9000:5000);}
function fail(e:unknown){toast(meldung(e),true);}
function frage(titel:string,text:string,wahl:string[]):Promise<string>{return new Promise(resolve=>{const d=$<HTMLDialogElement>('frage-dialog');$('frage-titel').textContent=titel;$('frage-text').textContent=text;
 $('frage-aktionen').replaceChildren(...wahl.map((w,i)=>{const b=document.createElement('button');b.type='button';b.textContent=w;if(i===wahl.length-1)b.className='primary';b.onclick=()=>{d.close();resolve(w);};return b;}));
 d.onclose=()=>resolve(wahl[0]);d.showModal();});}

// ---- Zustand ----
/** ms (ab 2.8.0): Mitteilungen aus _Projekt.json (Projektzentrale) – leer bei nur einer Mitteilung oder nicht lesbaren Projektdaten. */
interface Scan {auftrag:LabReport|null;auftragDatei:DateiStand|null;auftragFehler:string;eingaenge:Eingang[];fehler:{name:string;text:string}[];/** XML im Ordner, die sich nicht lesen ließen (auch wenn die PDF daneben lesbar ist) */xmlUnlesbar:string[];dateien:DateiStand[];stand:string;u:Uebersicht;vorhanden:ErgebnisDatei|null;vorhandenText:string|null;vorhandenFehler:string;ohneOrdner:boolean;zweiOrte:string[];/** Hinweis auf Dateien in Unterordnern von „Laborergebnisse“ ('' = keine) */unterordner:string;ms:MtEintrag[];/** Nutzung aus _Projekt.json; undefined = Projektdaten gerade nicht lesbar */nutzung?:unknown}
let folder:ProjectFolder|null=null,scan:Scan|null=null,einstellungen:ResultSettings|null=null,laeuft=0,beschaeftigt=false;
/** Gelesene Berichte je Dateistand – PDFs werden nicht bei jedem Einlesen neu ausgewertet. */
/** Eine gelesene Gruppe kann (bei XML und PDF gleichen Namens aus verschiedenen Berichten) zwei Berichte ergeben. */
interface Gelesen {report?:LabReport;fehler?:string;namen:string[]}
const cache=new WeakMap<ProjectFolder,Map<string,Gelesen[]>>();   // je geöffnetem Projekt – ein spät fertiges Einlesen von A landet nie im Cache von B (F07)

/** Prüfberichte in Unterordnern von „Laborergebnisse“ (2.10.0): ResultKit liest nur den Ordner selbst (wie die anderen Apps) – sagen
 *  statt still übergehen. Nur Namen; eine Kopie (gleicher Name, gleiche Größe) der Datei darüber zählt nicht. Bis zu drei Ebenen. */
async function unterordnerZeile(labor:Dir,oben:DateiStand[]):Promise<string>{
 const groesse=new Map(oben.map(d=>[d.name.normalize('NFC').toLowerCase(),d.size])),je:{pfad:string;n:number}[]=[];
 const lesen=async(d:Dir,pfad:string,tiefe:number):Promise<void>=>{let n=0;
  for await(const h of d.values()){
   if(h.kind==='directory'){if(tiefe<3)await lesen(h as Dir,`${pfad}/${h.name}`,tiefe+1);continue;}
   if(!/\.(xml|pdf)$/i.test(h.name))continue;
   const da=groesse.get(h.name.normalize('NFC').toLowerCase());if(da!==undefined&&(await (h as FileSystemFileHandle).getFile()).size===da)continue;
   n++;}
  if(n)je.push({pfad,n});};
 try{for await(const h of labor.values())if(h.kind==='directory')await lesen(h as Dir,h.name,1);}catch{/* nur ein Hinweis – das Einlesen läuft weiter */}
 if(!je.length)return '';
 je.sort((a,b)=>a.pfad.localeCompare(b.pfad,'de',{numeric:true}));const n=je.reduce((s,x)=>s+x.n,0);
 return `In „${LABOR}“ ${n===1?'liegt 1 Datei':`liegen ${n} Dateien`} (XML/PDF) in ${je.length===1?'einem Unterordner':'Unterordnern'}: ${je.slice(0,4).map(x=>`„${x.pfad}“ (${x.n})`).join(', ')}${je.length>4?` und ${je.length-4} weitere`:''}. ResultKit liest nur Dateien direkt in „${LABOR}“. Soll ein Prüfbericht davon gelten, verschiebe ihn dorthin oder importiere ihn hier.`;
}
async function einlesen(f:ProjectFolder):Promise<Scan>{
 let berichteCache=cache.get(f);if(!berichteCache){berichteCache=new Map();cache.set(f,berichteCache);}
 const labor=await findSubdir(f.dir,LABOR),lk=await ort(f.dir,'labelkit'),auftraege=lk.dir;   // LabelKit-Datei: „Laboraufträge“ oder „_Spektron/LabelKit“
 let auftrag:LabReport|null=null,auftragDatei:DateiStand|null=null,auftragFehler='',lkZeile='';
 // Audit m1 (2.3.0): nur die LabelKit-Datei dieses Projekts (Regel wie LabelKit 5.1) – nie die neueste beliebige …_Daten.json.
 // Dieselbe Datei geht in den Stand (wie Projektzentrale, PlanKit und FotoKit ihn nachrechnen).
 if(auftraege){const w=await labelkitDatei(auftraege,f.name),pfad=lk.wo==='neu'?lk.pfad:AUFTRAEGE;
  const fremd=w.fremd.length?`„${w.fremd[0]}“${w.fremd.length>1?` und ${w.fremd.length-1} weitere`:''}`:'';
  if(!w.datei&&fremd)lkZeile=`⚠ In „${pfad}“ liegt keine LabelKit-Datei von Projekt ${f.nr} – nur ${fremd} (nach dem Namen nicht von diesem Projekt). ResultKit lädt sie nicht.`;
  else if(fremd)lkZeile=`⚠ In „${pfad}“ liegt auch ${fremd} – nach dem Namen nicht von Projekt ${f.nr}. ResultKit nimmt sie nicht.`;
  if(w.datei){const file=w.datei.file;auftragDatei={name:`${AUFTRAEGE}/${w.datei.name}`,size:file.size,t:file.lastModified};   // feste Kennung, auch nach dem Umzug (wie Projektzentrale/FotoKit/PlanKit)
   try{let ohneNummer=false;auftrag=labelkitReport(w.datei.text,w.datei.name,f.name,()=>{ohneNummer=true;return true;});
    if(ohneNummer)auftrag.warnings.push(`„${w.datei.name}“ enthält keine Projektnummer (ältere LabelKit-Datei) – sie liegt im Projektordner und wird daher diesem Projekt zugeordnet.`);}
   catch(e){auftragFehler=meldung(e);}}}
 const dateien:DateiStand[]=[],gruppen=new Map<string,{file:File;name:string}[]>();
 if(labor)for await(const h of labor.values()){
  if(h.kind!=='file'||!/\.(xml|pdf)$/i.test(h.name))continue;
  const file=await (h as FileSystemFileHandle).getFile();dateien.push({name:h.name,size:file.size,t:file.lastModified});
  const key=h.name.replace(/\.(xml|pdf)$/i,'').normalize('NFC').toLowerCase();gruppen.set(key,[...(gruppen.get(key)||[]),{file,name:h.name}]);}
 const unterordner=labor?await unterordnerZeile(labor,dateien):'';
 const eingaenge:Eingang[]=[],fehler:{name:string;text:string}[]=[],xmlUnlesbar:string[]=[];
 for(const gruppe of [...gruppen.values()].sort((a,b)=>a[0].name.localeCompare(b[0].name,'de',{numeric:true}))){
  const key=gruppe.map(g=>`${g.name}|${g.file.size}|${g.file.lastModified}`).sort().join('\n');let r=berichteCache.get(key);
  if(!r){try{r=(await readLabGroup(gruppe.map(g=>g.file))).map(({report,dateien})=>{const namen=dateien.map(d=>d.name);return !report.rows.length&&!report.bericht?{fehler:report.warnings.join(' ')||'Kein Prüfbericht erkannt.',namen}:{report,namen};});}catch(e){r=[{fehler:meldung(e),namen:gruppe.map(g=>g.name)}];}}
  // 2.10.1: Eine nicht lesbare XML nicht merken – war sie nur kurz gesperrt, gelingt das nächste Einlesen bei gleichem Dateistand.
  const xml=gruppe.filter(g=>/\.xml$/i.test(g.name)).map(g=>g.name);if(xml.length&&!r.some(x=>x.report?.sources.xml)){xmlUnlesbar.push(...xml);berichteCache.delete(key);}else berichteCache.set(key,r);
  for(const x of r){
   if(x.report)eingaenge.push({report:x.report,geaendert:Math.max(...gruppe.filter(g=>x.namen.includes(g.name)).map(g=>g.file.lastModified))});
   else fehler.push({name:x.namen.join(' + '),text:x.fehler||''});}}
 const alle=[...dateien,...(auftragDatei?[auftragDatei]:[])];
 let vorhanden:ErgebnisDatei|null=null,vorhandenText:string|null=null,vorhandenFehler='';
 const ablage=(await ort(f.dir,'resultkit')).dir;   // _Ergebnisse.json: „Laborergebnisse“ oder künftig „_Spektron/ResultKit“
 if(ablage){try{const file=await fileInfo(ablage,DATEI);if(file){vorhandenText=await file.text();vorhanden=liesErgebnisDatei(vorhandenText);}}catch(e){vorhandenFehler=meldung(e);}}
 const zweiOrte=[...await zweiOrteZeilen(f.dir,['resultkit','labelkit','plankit','projekt']),...(lkZeile?[lkZeile]:[])];   // K1: Dateien an zwei Orten; Audit m1: fremde LabelKit-Datei
 let ms:MtEintrag[]=[],nutzung:unknown;try{const pj=await readProjectData(f);nutzung=pj.nutzung??'';ms=mitteilungenAus(pj);}catch{/* Projektdaten nicht lesbar: ohne Trennung wie bis 2.7 */}
 return {auftrag,auftragDatei,auftragFehler,eingaenge,fehler,xmlUnlesbar,dateien:alle,stand:standKennung(alle),u:uebersicht(f.nr,auftrag,eingaenge),vorhanden,vorhandenText,vorhandenFehler,ohneOrdner:!labor,zweiOrte,unterordner,ms,nutzung};
}

/** Bewertungsregel wie in PlanKit/FotoKit: Einstellungen der Ergebniskarte aus dem Probenplan, sonst Nutzung aus _Projekt.json. */
let planStand:{f:ProjectFolder;key:string;e:ResultSettings|null}|null=null;   // 2.9.2: bei jedem Einlesen geprüft, der Plan aber nur nach einer Änderung neu gelesen
async function planEinstellungen(f:ProjectFolder):Promise<ResultSettings|null>{
 try{const d=(await ort(f.dir,'plankit')).dir,file=d?await planDatei(d,f.name):null;if(!file)return null;   // K1: auch nach umbenanntem Ordner
  const key=`${file.name}|${file.size}|${file.lastModified}`;if(planStand?.f===f&&planStand.key===key)return planStand.e;
  const e=await planLesen(file);planStand={f,key,e};return e;
 }catch{return planStand?.f===f?planStand.e:null;}   // gerade nicht lesbar: zuletzt gelesene Skalen, sonst Nutzung aus den Projektdaten
}
async function planLesen(file:File):Promise<ResultSettings|null>{
 const r=JSON.parse(await file.text())?.results;   // Skalen wie in PlanKit geprüft: Farben gelangen ins HTML
 if(r&&typeof r==='object')return {usage:r.usage==='residential'||r.usage==='industrial'?r.usage:undefined,vds:gueltigeSkalen(r.vds),scales:gueltigeSkalen(r.scales)};
 return null;
}
function skala(p:string,u:string):{scale?:Scale;quelle:string}{
 const settings=einstellungen??{usage:usageFromNutzung()},r=scaleFor(settings,p,u);
 if(r.scale&&Array.isArray(r.scale.cats)&&r.scale.cats.length){const farben=autoColors(r.scale.cats.length);
  return {scale:{name:r.scale.name,cats:r.scale.cats.map((c,i)=>({...c,color:farbeSicher(c.color,farben[i])}))},quelle:r.vds?(r.angepasst?'VdS 2357, in PlanKit angepasst':/^Chlorid/i.test(p)?'VdS 2357, Chlorid':einstellungen?'VdS 2357 (Nutzung aus PlanKit)':`VdS 2357 (Nutzung „${getNutzung()}“)`):'Skala aus PlanKit'};}
 const s=fromShared(scaleKey(p,u));return s?{scale:s,quelle:'Büro-Skala'}:{quelle:''};
}
function wertZelle(w:Wert,kurz=false){
 const q=labQualifier(w.r),einheit=w.u?` ${esc(w.u)}`:'',name=kurz?`<span class="wp">${esc(shortParameter(w.p))}</span> `:'';
 // Einordnung (unter BG, n. n., Skala) vorn, danach immer NWG und Norm aus dem Bericht – die Einordnung ersetzt sie nicht.
 let farbe='',titel=w.loq?`BG ${w.loq}${w.u?` ${w.u}`:''}`:'';
 if(q==='below'){farbe=BELOW_LIMIT;titel=`unter der Bestimmungsgrenze${w.loq?` (BG ${w.loq} ${w.u})`:''}`;}
 else if(q==='notDetected'){farbe=NOT_DETECTED;titel='nicht nachweisbar';}
 else if(q==='notDetermined'){farbe=NOT_DETERMINED;titel='nicht bestimmt';}
 else if(q==='measured'){const s=skala(w.p,w.u);if(s.scale){const i=rate(s.scale,labNumber(w.r));if(i>=0){farbe=s.scale.cats[i].color||UNRATED;titel=`${s.scale.cats[i].name} – ${s.scale.name} (${s.quelle})`;}}}
 titel=[titel,w.nwg?`NWG ${w.nwg}`:'',w.norm||''].filter(Boolean).join(' · ');
 if(farbe)farbe=farbeSicher(farbe);const stil=farbe?` style="--c:${farbe}"`:'';   // 2.0: Farbpunkt statt farbiger Fläche
 const nwg=kurz&&w.nwg?` <span class="wp">(NWG ${esc(w.nwg)})</span>`:'';
 return `<span class="wert${farbe?' bewertet':''}"${stil}${titel?` title="${esc(titel)}"`:''}>${farbe?'<i class="rk-punkt" aria-hidden="true"></i>':''}${name}<b>${esc(w.r)}</b>${kurz?einheit:''}${nwg}</span>`;
}
/** Kernwerte einer Probe: Σ16 EPA-PAK, BaP, Chlorid, Asbest – sonst die ersten beiden Parameter. */
const KERN=[/^Summe\s*16\s*EPA[-– ]PAK/i,/^Benzo\[a\]pyren$/i,/chlorid/i,/asbest/i];
function kernwerte<T extends Wert>(werte:T[]):T[]{const k=KERN.flatMap(re=>werte.filter(w=>re.test(w.p)));return k.length?k:werte.slice(0,2);}

const STATUS:Record<Status,string>={ergebnis:'✓ Ergebnis',vorlaeufig:'nur vorläufig',ohneWerte:'Bericht ohne Messwerte',offen:'offen beim Labor',nichtBeauftragt:'nicht beauftragt'};
/** R4 (2.7.0): Projekt mit Laboraufträgen, Probe ohne Kennung und in keinem Prüfbericht – bleibt erwartet und offen, heißt nur anders. */
const NEU='noch nicht beim Labor';
/** „Auftrag 2 vom 22.08.2026“ (Datum aus der LabelKit-Datei, nur im Speicher) bzw. „neu – noch nicht beim Labor“. */
function auftragZeile(s:Scan,z:{auftrag?:string;neu?:boolean}){
 if(!z.auftrag)return z.neu?`neu – ${NEU}`:'ohne Laborauftrag in LabelKit';
 const a=s.u.auftraege.find(x=>x.id===z.auftrag);return a?`Auftrag ${a.nr}${a.am?` vom ${datum(a.am)}`:''}`:z.auftrag;
}
/** „A1“, „A2“ klein an der Probe – nur in einem Projekt mit Laboraufträgen. */
function auftragMarke(s:Scan,z:{auftrag?:string}){
 if(!s.u.auftraege.length||!z.auftrag)return '';const a=s.u.auftraege.find(x=>x.id===z.auftrag);
 return a?` <small class="rk-a" title="${esc(auftragZeile(s,z))}"><span aria-hidden="true">A${a.nr}</span><span class="rk-sr">Laborauftrag ${a.nr}</span></small>`:'';
}
/** Hinweise, die schon als eigener Stand gezeigt werden (Chip „vorläufig“, „nicht beauftragt“) – zählen nicht als „Hinweis“. */
const STANDARD=/^(Nur vorläufige Werte|Nicht im Laborauftrag aus LabelKit|Teilweise ersetzt durch)/;
const zeilenHinweise=(z:Zeile)=>z.hinweise.filter(h=>!STANDARD.test(h));
const berichtHinweise=(b:Bericht)=>b.ersetztDurch?[]:b.hinweise.filter(h=>!STANDARD.test(h));
function ordnerHinweise(s:Scan){return [...(s.auftragFehler?[`Laborauftrag: ${s.auftragFehler}`]:[]),...(s.auftrag?.warnings||[]).map(w=>`Laborauftrag: ${w}`),...s.u.hinweise,...s.fehler.map(f=>`„${f.name}“ nicht lesbar: ${f.text}`)];}
const hinweisZahl=(s:Scan)=>ordnerHinweise(s).length+s.u.zeilen.reduce((n,z)=>n+zeilenHinweise(z).length,0)+s.u.berichte.reduce((n,b)=>n+berichtHinweise(b).length,0);

/** Gerade importierte Berichte – bis „Ergebnisse übernehmen“ oder „Erst ansehen“ (nur in dieser Sitzung). */
let nachImport:string[]|null=null;
/** Zuletzt gezeigtes „Jetzt dran“ – die Fußleiste (2.0) bildet daraus Haupt- und Nebenaktion. */
let letzteJetzt:ReturnType<typeof jetztDran>|null=null;
let rk:Oberflaeche|null=null;
/** Aufgeklappte Proben der Übersicht (Gruppe|Probe). */
const aufgeklappt=new Set<string>();

// ---- Prüfberichte je Mitteilung (ab 2.8.0, Rückmeldung 09.12.2026) ----
// Nur bei mindestens zwei Mitteilungen in der Projektzentrale. Jeder geltende Prüfbericht zeigt, zu welcher Mitteilung er gehört
// (automatisch nach dem Laborauftrag) – und lässt sich von Hand einer Mitteilung zuordnen. Die Wahl gilt erst nach „Übernehmen“
// (dann in „_Ergebnisse.json“ berichte[].mitteilung); bis dahin merkt sie sich nur dieses Fenster.
/** Wahl von Hand in diesem Fenster, noch nicht übernommen: Schlüssel des Berichts → Kennung ('' = automatisch). */
const wahlLokal=new Map<string,string>();
/** Übersicht für eine Mitteilung ('' = alle). */
let mtSicht='';
/** Schlüssel eines Berichts über seine Fassungen (AR-…-01 und -02 gleich), ohne Nummer die Datei. */
const berichtKey=(b:{bericht:string;labor:string;sources:{xml?:string;pdf?:string}})=>b.bericht?`g:${berichtsFassung(b.bericht,b.labor).grund}`:`d:${(b.sources.xml||b.sources.pdf||'').normalize('NFC').toLowerCase()}`;
/** Ein geltender Bericht in der Rechnung: je Fassung getrennt (AR-…-01 und -02 können beide gelten, wenn -01 noch eigene Werte hat –
 *  Codex-Review #44); die Wahl von Hand gilt für alle Fassungen (berichtKey). */
const eintragKey=(b:{bericht:string;labor:string;sources:{xml?:string;pdf?:string}})=>`${berichtKey(b)}|${(b.sources.xml||b.sources.pdf||'').normalize('NFC').toLowerCase()}`;
/** Kennung einer Probe in der Rechnung: Probennummer, ohne sie (Labor-Probe, die keiner LabelKit-Probe zugeordnet ist) die Referenz –
 *  so zählt sie wie in BerichtKit mit (ein Auftrag: 1. Mitteilung; mit Aufträgen ohne Mitteilung; von Hand mit dem Bericht). Codex-Review #44 */
const probeId=(p:{label:string;ref?:string;labNr?:string})=>p.label?p.label.toUpperCase():`#${String(p.ref||p.labNr||'?').trim().toUpperCase()}`;
function dateiWahl(s:Scan){const m=new Map<string,string>();for(const b of s.vorhanden?.berichte||[])if(b&&typeof b.mitteilung==='string'&&b.mitteilung.trim())m.set(berichtKey(b),b.mitteilung.trim());return m;}
const wahlVon=(s:Scan,key:string,datei=dateiWahl(s))=>wahlLokal.has(key)?wahlLokal.get(key)!:datei.get(key)||'';
const geltend=(s:Scan)=>s.u.berichte.filter(b=>!b.ersetztDurch&&!b.fremdProjekt);
/** Proben eines Berichts wie in „_Ergebnisse.json“: mit Werten (Bericht ohne Messwerte: alle), ohne in LabelKit stornierte. */
function berichtProben(s:Scan,b:Bericht){const st=new Set(s.u.storniert.map(x=>x.toUpperCase()));return b.proben.filter(p=>(b.ohneWerte||p.werte?.length)&&!(p.label&&st.has(p.label.toUpperCase())));}
const berichtLabels=(s:Scan,b:Bericht)=>berichtProben(s,b).map(probeId);
/** Zum Zeigen: Probennummer, ohne sie die Referenz des Labors */
const berichtAnzeige=(s:Scan,b:Bericht)=>berichtProben(s,b).map(p=>p.label||p.ref||p.labNr||'?');
const kennungVon=(s:Scan)=>new Map(s.u.auftraege.length?(s.auftrag?.rows||[]).filter(r=>r.label&&r.auftrag).map(r=>[r.label.toUpperCase(),r.auftrag!]):[]);
function zuordnungVon(s:Scan,ohneHand=false):Zuordnung{
 const datei=dateiWahl(s);
 return zuordnen({ms:s.ms,kennung:kennungVon(s),proben:(s.auftrag?.rows||[]).map(r=>r.label).filter(Boolean),
  berichte:geltend(s).map(b=>({key:eintragKey(b),labels:berichtLabels(s,b),hand:ohneHand?'':wahlVon(s,berichtKey(b),datei)}))});
}
/** Von Hand geändert seit der Übernahme (nur Berichte, die es gibt). */
function zuordnungGeaendert(s:Scan){const d=dateiWahl(s);return s.ms.length>0&&geltend(s).some(b=>{const k=berichtKey(b);return wahlLokal.has(k)&&wahlLokal.get(k)!==(d.get(k)||'');});}
/** Mitteilung je Bericht zum Schreiben: die Wahl (auch eine aus der Datei, wenn die Mitteilungen gerade nicht lesbar sind – nie still verlieren). */
const wahlZumSchreiben=(s:Scan)=>{const d=dateiWahl(s);return (b:Bericht)=>wahlVon(s,berichtKey(b),d);};
/** Übersicht nur für die gewählte Mitteilung: dieselbe Prüfung (uebersicht) mit ihren Proben und Berichten – so, wie BerichtKit sie sieht. */
let sichtCache:{s:Scan;sicht:string;wahl:string;v:Scan}|null=null;
function sichtScan(s:Scan):Scan{
 if(!mtSicht||!folder||!s.ms.some(m=>m.id===mtSicht))return s;
 const wahl=JSON.stringify([...wahlLokal]);if(sichtCache&&sichtCache.s===s&&sichtCache.sicht===mtSicht&&sichtCache.wahl===wahl)return sichtCache.v;
 const z=zuordnungVon(s),proben=z.probenVon(mtSicht);
 const auftrag=s.auftrag?{...s.auftrag,rows:s.auftrag.rows.filter(r=>proben.has(r.label.toUpperCase()))}:null;
 const eingaenge=s.eingaenge.flatMap(e=>{const g=berichtKey(e.report)+'|';let key=eintragKey(e.report);if(!z.berichte.has(key))key=[...z.berichte.keys()].find(k=>k.startsWith(g))||key;
  const ziel=z.berichte.get(key);if(!ziel)return [];
  if(ziel.hand)return ziel.hand===mtSicht?[e]:[];
  const nur=new Set(z.berichtProben(key,mtSicht));if(!nur.size)return [];
  const rows=e.report.rows.filter(r=>nur.has(probeId(r)));return rows.length?[{...e,report:{...e.report,rows}}]:[];});
 const v={...s,auftrag,eingaenge,u:uebersicht(folder.nr,auftrag,eingaenge)};sichtCache={s,sicht:mtSicht,wahl,v};return v;
}
/** „P1–P8, P14“ – ab 2.9.0 eigene Asbest-Nummern dahinter: „P1–P8, A1–A3“ */
function probenKurz(labels:string[]){
 const teile:string[]=[],rest=labels.filter(l=>!/^[PA]\d+$/i.test(l));
 for(const v of ['P','A']){const re=new RegExp(`^${v}(\\d+)$`,'i'),nrs=labels.map(l=>re.exec(l)?.[1]).filter(Boolean).map(Number).sort((a,b)=>a-b);
  for(let i=0;i<nrs.length;){let j=i;while(j+1<nrs.length&&nrs[j+1]===nrs[j]+1)j++;teile.push(j>i?`${v}${nrs[i]}–${v}${nrs[j]}`:`${v}${nrs[i]}`);i=j+1;}}
 return [...teile,...rest].join(', ');
}
/** Satz für „Jetzt dran“: „1. Mitteilung: AR-…-01 · 2. Mitteilung: AR-…-02, AR-…-03“ */
function mtStandText(s:Scan){
 if(!s.ms.length)return '';const z=zuordnungVon(s),je=new Map<string,string[]>(),ohne:string[]=[];
 for(const b of geltend(s)){const ziel=z.berichte.get(eintragKey(b));const name=b.bericht||b.sources.xml||b.sources.pdf||'';if(!ziel?.ziele.length){ohne.push(name);continue;}for(const id of ziel.ziele){if(!je.has(id))je.set(id,[]);je.get(id)!.push(name);}}
 return [...s.ms.filter(m=>je.has(m.id)).map(m=>`${m.nr}. Mitteilung: ${je.get(m.id)!.join(', ')}`),...(ohne.length?[`keiner Mitteilung zugeordnet: ${ohne.join(', ')}`]:[])].join(' · ');
}
function renderMitteilungen(s:Scan){
 const el=$('mt-block'),b=geltend(s);
 // ohne Block auch keine gefilterte Ansicht – sonst blieben Proben versteckt, ohne Knopf zurück zu „Alle“ (Codex-Review #44)
 if(!s.ms.length||!b.length){el.hidden=true;el.innerHTML='';mtSicht='';return;}
 if(mtSicht&&!s.ms.some(m=>m.id===mtSicht))mtSicht='';
 const z=zuordnungVon(s),za=zuordnungVon(s,true),kennung=kennungVon(s),datei=dateiWahl(s),ids=new Set(s.ms.map(m=>m.id));
 const gruppen=new Map<string,{titel:string;rang:number;zeilen:string[]}>();
 const rang=(ziele:string[])=>ziele.length?Math.min(...ziele.map(id=>s.ms.find(m=>m.id===id)?.nr??999))+(ziele.length>1?0.5:0):1e6;
 for(const x of [...b].sort((p,q)=>(p.bericht||'').localeCompare(q.bericht||'','de',{numeric:true}))){
  const key=berichtKey(x),ziel=z.berichte.get(eintragKey(x))!,auto=za.berichte.get(eintragKey(x))!,w=wahlVon(s,key,datei),name=x.bericht||x.sources.xml||x.sources.pdf||'ohne Nummer';
  const gk=ziel.ziele.join('+'),titel=!ziel.ziele.length?'Keiner Mitteilung zugeordnet':ziel.ziele.length>1?`${ziel.ziele.map(id=>mtName(s.ms,id)).join(' und ')} (je nach Probe)`:mtName(s.ms,ziel.ziele[0]);
  if(!gruppen.has(gk))gruppen.set(gk,{titel,rang:rang(ziel.ziele),zeilen:[]});
  const ungueltig=w&&!ids.has(w);
  const optionen=`<option value=""${!w?' selected':''}>automatisch: ${esc(autoText(auto,s.ms,s.u.auftraege,kennung,z.mehrere))}</option>${s.ms.map(m=>`<option value="${esc(m.id)}"${w===m.id?' selected':''}>${m.nr}. Mitteilung</option>`).join('')}${ungueltig?`<option value="${esc(w)}" selected>Mitteilung „${esc(w)}“ (gibt es nicht mehr)</option>`:''}`;
  const marke=[w&&!ungueltig?'<small class="mt-marke">von Hand</small>':'',ungueltig?'<small class="mt-marke warn">Mitteilung gibt es nicht mehr – zählt nicht</small>':'',wahlLokal.has(key)&&wahlLokal.get(key)!==(datei.get(key)||'')?'<small class="mt-marke neu">noch nicht übernommen</small>':''].join('');
  gruppen.get(gk)!.zeilen.push(`<tr><th scope="row">${esc(name)}${x.datum?` <small class="muted">${esc(datum(x.datum))}</small>`:''}</th><td>${esc(probenKurz(berichtAnzeige(s,x)))}</td>
   <td><select data-mtwahl="${esc(key)}" aria-label="${esc(`Prüfbericht ${name} gehört zu`)}"${beschaeftigt?' disabled':''}>${optionen}</select>${marke}</td></tr>`);
 }
 const knopf=(id:string,text:string)=>`<button type="button" data-mtsicht="${esc(id)}" aria-pressed="${mtSicht===id}">${esc(text)}</button>`;
 const m=s.ms.find(x=>x.id===mtSicht);
 const bk=m&&folder?`<a class="mt-bk" href="../berichtkit/#projekt=${encodeURIComponent(folder.name)}&mitteilung=${encodeURIComponent(m.id)}" target="berichtkit" title="BerichtKit mit genau dieser Mitteilung öffnen (eigenes Fenster)">In BerichtKit: ${m.nr}. Mitteilung öffnen →</a>`:'';
 el.hidden=false;
 el.innerHTML=`<div class="mt-kopf"><h2 id="mt-titel">Prüfberichte je Mitteilung</h2><span class="mt-sicht" role="group" aria-label="Übersicht zeigen für">${knopf('','Alle')}${s.ms.map(x=>knopf(x.id,`${x.nr}. Mitteilung`)).join('')}</span>${bk}</div>
  <p class="muted klein">Automatisch nach dem Laborauftrag aus LabelKit und der Zuordnung in der Projektzentrale. Gehört ein Bericht woanders hin (z. B. eine Nachanalyse an Proben einer früheren Runde), hier wählen und übernehmen – BerichtKit und die Projektzentrale folgen der Wahl.</p>
  <table class="mt-tabelle"><thead><tr><th scope="col">Prüfbericht</th><th scope="col">Proben</th><th scope="col">Gehört zu</th></tr></thead>
  ${[...gruppen.values()].sort((p,q)=>p.rang-q.rang).map(g=>`<tbody><tr class="mt-gruppe"><th colspan="3" scope="rowgroup">${esc(g.titel)}</th></tr>${g.zeilen.join('')}</tbody>`).join('')}</table>`;
}

function render(){renderInnen();rk?.nachRender();}
function renderInnen(){
 const da=!!folder;$('start').hidden=da;$('projekt').hidden=!da;
 for(const id of ['btn-import','btn-neu'])($(id) as HTMLButtonElement).disabled=!da||beschaeftigt;
 const badge=$('projekt-badge');badge.hidden=!folder;if(folder){badge.innerHTML=`<b>${esc(folder.nr)}</b> ${esc(folder.ort)}`;badge.title=`Projektordner „${folder.name}“`;document.title=`${folder.name} · ResultKit`;}else document.title='ResultKit · Laborergebnisse';
 if(!folder)return;
 if(!scan){letzteJetzt=null;$('jetzt').className='jetzt';$('jetzt').innerHTML=`<p class="muted">Projektordner wird eingelesen …</p>`;for(const id of ['hinweise','u-kacheln','u-tabellen','berichte','berichte-kurz','berichte-zahl','mt-block'])$(id).innerHTML='';$('u-filter').hidden=true;$('mt-block').hidden=true;return;}
 renderJetzt(scan);renderHinweise(scan);renderMitteilungen(scan);renderUebersicht(scan);renderBerichte(scan);
}

// ---- Jetzt dran: der eine nächste Schritt ----
function renderJetzt(s:Scan){
 const gueltig=s.u.berichte.filter(b=>!b.ersetztDurch&&!b.ohneWerte&&!b.fremdProjekt).length;
 // Berichte anderer Projekte zählen für „Jetzt dran“ nicht (nur solche im Ordner: wie „noch keine Berichte“)
 const j=jetztDran({proben:s.u.zeilen.length,berichte:s.u.berichte.filter(b=>!b.fremdProjekt).length,gueltig,auftrag:!!s.auftrag,stand:s.stand,
  vorhanden:s.vorhanden?{stand:s.vorhanden.stand,uebernommen:s.vorhanden.uebernommen,vollstaendig:s.vorhanden.vollstaendig,ohneLage:ohneLage(s.vorhanden,s.auftrag),ohneNwg:ohneNwg(s.vorhanden,s.u),mitStorniert:mitStorniert(s.vorhanden,s.u),regel:regelGeaendert(s.vorhanden,s.u),ohneAuftrag:ohneAuftrag(s.vorhanden,s.auftrag),zuordnung:zuordnungGeaendert(s),ohneWerte:!hatWerte(s.vorhanden)}:null,vorhandenFehler:s.vorhandenFehler,konflikte:s.u.konflikte,
  neuer:neuereFassung(s.vorhandenText,APP_VERSION),version:APP_VERSION,sperre:sperreVon(s),
  hinweise:hinweisZahl(s),importiert:nachImport});
 letzteJetzt=j;
 const knopf=(k:Knopf|undefined,haupt:boolean)=>k?`<button type="button"${haupt&&k.aktion==='uebernehmen'?' id="btn-uebernehmen"':''} class="${haupt?'primary':''}" data-aktion="${k.aktion}"${beschaeftigt&&k.aktion!=='ansehen'?' disabled':''}>${esc(k.text)}</button>`:'';
 const chip=(c:Chip)=>`<button type="button" class="chip ${c.art}" data-aktion="${c.aktion}" title="Proben und Berichte mit Hinweisen aufklappen">${esc(c.text)}</button>`;
 const el=$('jetzt');el.className=`jetzt ${j.art}${j.ok?' ok':''}`;el.dataset.art=j.art;
 el.innerHTML=`<div class="jetzt-text"><span class="eyebrow">${esc(j.eyebrow)} · ${esc(folder!.nr)}</span><h1>${esc(j.titel)}</h1>
  ${j.stand?`<p class="jetzt-stand">${esc(standText(s.u))}</p>`:''}${j.stand&&s.ms.length?`<p class="jetzt-mt">${esc(mtStandText(s))}</p>`:''}<p class="muted">${esc(j.text)}</p>${j.chips.length?`<div class="chips">${j.chips.map(chip).join('')}</div>`:''}</div>
  <div class="jetzt-knoepfe">${knopf(j.haupt,true)}${knopf(j.neben,false)}</div>`;
 rk?.nachRender();
}
function renderHinweise(s:Scan){
 const liste=ordnerHinweise(s);
 // K1: eigene, immer sichtbare Zeile (nicht in den aufklappbaren Hinweisen der Proben)
 $('hinweise').innerHTML=(s.zweiOrte.length?`<div class="hinweis-liste zwei-orte" role="status">${s.zweiOrte.map(h=>`<p>${esc(h)}</p>`).join('')}</div>`:'')+
  (s.unterordner?`<div class="hinweis-liste unterordner" role="note"><p>${esc(s.unterordner)}</p></div>`:'')+
  (liste.length?`<div class="hinweis-liste" role="note">${liste.map(h=>`<p>${esc(h)}</p>`).join('')}</div>`:'');
}
/** „⚠ Hinweise“: Proben und Berichte mit Hinweisen aufklappen und zum ersten springen. */
function hinweiseZeigen(){
 if(!scan)return;const s=scan;
 const mitHinweis=(z:UZeile)=>{const q=quelleVon(s,z);return !!q&&zeilenHinweise(q).length>0;},gruppen=uebersichtGruppen(s.u.zeilen);
 for(const g of gruppen)for(const z of g.zeilen)if(mitHinweis(z))aufgeklappt.add(`${g.gruppe}|${z.label}`);
 for(const r of matrix(gruppen))if(Object.values(r.zellen).some(z=>z&&mitHinweis(z)))aufgeklappt.add(`M|${r.key}`);   // „Nach Stelle“ (Standardansicht) hat eigene Schlüssel
 if(s.u.berichte.some(b=>berichtHinweise(b).length))($('berichte-block') as HTMLDetailsElement).open=true;
 if(filter!=='alle'){filter='alle';merke('filter',filter);}
 renderUebersicht(s);
 const ziel=document.querySelector('#hinweise .hinweis-liste:not(.unterordner)')||document.querySelector('.u-detail .u-hinweise')||document.querySelector('#berichte .bericht-hinweise');
 ziel?.scrollIntoView({behavior:'smooth',block:'center'});
}

// ---- Übersicht: Ergebnisse auf einen Blick, Zeile aufklappen für alles Weitere ----
type Filter='alle'|'auff'|'offen';
const merke=(k:string,v?:string)=>{try{if(v===undefined)return localStorage.getItem('resultkit-'+k)||'';localStorage.setItem('resultkit-'+k,v);}catch{/* ohne Speicher */}return v||'';};
let filter:Filter=(['auff','offen'].includes(merke('filter'))?merke('filter'):'alle') as Filter;
/** Bewertung eines Messwerts für die Übersicht: Kategorie der Skala, BG/n. n. neutral. */
function bewertung(w:Wert):{text:string;farbe:string;index:number;titel:string}|null{
 const q=labQualifier(w.r);
 if(q==='below')return {text:'< BG',farbe:BELOW_LIMIT,index:-1,titel:`unter der Bestimmungsgrenze${w.loq?` (BG ${w.loq} ${w.u})`:''}`};
 if(q==='notDetected')return {text:'n. n.',farbe:NOT_DETECTED,index:-1,titel:'nicht nachweisbar'};
 if(q!=='measured')return null;
 const s=skala(w.p,w.u);if(!s.scale)return null;const i=rate(s.scale,labNumber(w.r));if(i<0)return null;
 return {text:s.scale.cats[i].name,farbe:s.scale.cats[i].color||UNRATED,index:i,titel:`${s.scale.name} (${s.quelle})`};
}
/** Ruhige Pastellfarben statt Vollfarbe: helle Fläche, dunkle Schrift aus derselben Farbe. */
const pastell=(farbe:string,inhalt:string,titel='')=>`<span class="u-chip" style="--c:${farbeSicher(farbe)}"${titel?` title="${esc(titel)}"`:''}>${inhalt}</span>`;
const ASBEST_ROT='#d0453a';
/** 2.0 (E13): Wert mit kleinem Farbpunkt statt farbiger Pille; auffällig fett, < BG / n. n. als leerer Punkt. */
const punktWert=(farbe:string,inhalt:string,titel='',auff=false,leer=false)=>`<span class="rk-w${auff?' auff':''}" style="--c:${farbeSicher(farbe)}"${titel?` title="${esc(titel)}"`:''}><i class="rk-punkt${leer?' leer':''}" aria-hidden="true"></i>${inhalt}</span>`;
const auffaellig=(z:UZeile)=>!!(z.befund?.gefunden||(z.bewertet&&(bewertung(z.bewertet)?.index??0)>0));
/** Filter „Nur auffällige“ (2.10.0): auch eine nicht eindeutige Zahl – sie könnte auffällig sein. */
const zuPruefen=(z:UZeile)=>auffaellig(z)||!!z.unklar;
const GTITEL:Record<Gruppe,string>={PAK:'PAK',Chlorid:'Chlorid',Asbest:'Asbest',Weitere:'Weitere Proben'};
/** Zeile der Prüfung zu einer Zeile der Übersicht (gleiche Bezeichnung). */
function quelleVon(s:Scan,z:UZeile):Zeile|undefined{return s.u.zeilen.find(x=>(x.label||x.ref)===z.label);}
function renderUebersicht(s:Scan){
 s=sichtScan(s);   // ab 2.8.0: nur die gewählte Mitteilung
 const gruppen=uebersichtGruppen(s.u.zeilen),nach:'ort'|'nr'=merke('sortierung')==='nr'?'nr':'ort';
 $('u-filter').hidden=!gruppen.length;
 if(!gruppen.length){$('u-kacheln').innerHTML='';$('u-tabellen').innerHTML='';return;}
 $('u-kacheln').innerHTML=gruppen.map(g=>{const n=g.zeilen.length,offen=n-g.mitErgebnis,auff=g.zeilen.filter(auffaellig).length;
  const vorl=g.zeilen.filter(z=>z.vorlaeufig&&!z.konflikt).length,strittig=g.zeilen.filter(z=>z.konflikt&&!z.nichtBeauftragt).length;   // wie zaehler.strittig
  const ausst=g.zeilen.filter(z=>z.ausstehend).length,unklar=g.zeilen.filter(z=>z.unklar).length;
  const teile=[g.gruppe==='Asbest'&&(auff||g.mitErgebnis)?`${auff} Asbest nachgewiesen`:auff?`${auff} auffällig`:'',unklar?`${unklar} Zahl${unklar===1?'':'en'} prüfen`:'',strittig?`${strittig} strittig`:'',vorl?`${vorl} vorläufig`:'',ausst?`${ausst} offen`:'',!offen&&!auff&&!vorl&&!unklar?'alle mit Ergebnis':''].filter(Boolean);
  return `<div class="u-kachel"><span class="u-k-name">${esc(GTITEL[g.gruppe])}</span><span class="u-k-zahl">${g.mitErgebnis} / ${n}</span><span class="u-k-text">${esc(teile.join(' · '))}</span></div>`;}).join('');
 const fokusDrin=!!document.activeElement?.closest('#m-tabelle');
 const stelle=ansicht==='stelle';$('u-kopieren').hidden=!stelle;
 // „Sortiert nach“ in beiden Ansichten (2.0): in „Nach Stelle“ steht die Probennummer am Wert – sortieren nach ihr geht hier; nach einem Wert sortiert der Spaltenkopf
 ($('u-sort') as HTMLSelectElement).value=stelle?(msort.s==='probe'?'nr':msort.s==='stelle'?'ort':'wert'):nach;
 $('u-tipp').textContent=stelle?'Klick markiert (Umschalt/Strg für mehrere) · Doppelklick oder Enter: Details · Strg+C kopiert für Excel':'Zeile anklicken: alle Parameter, Hinweise und Prüfbericht';
 document.querySelectorAll<HTMLButtonElement>('[data-ansicht]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ansicht===ansicht)));
 $('u-tabellen').innerHTML=stelle?mTabelle(s,gruppen):gruppen.map(g=>uTabelle(s,g,nach)).join('');
 if(stelle){markierungZeigen();if(fokusDrin)$('m-tabelle')?.focus({preventScroll:true});}
 document.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
}
/** Prüfberichte einer Tabelle mit Datum, z. B. „Prüfbericht AR-1-01 vom 12.10.2026“ oder „Prüfberichte AR-1-01 (12.10.), AR-1-04 (vorläufig, 20.10.)“. */
function berichtZeile(codes:string[],berichte:Bericht[]){
 const b=codes.map(c=>berichte.find(x=>x.bericht===c)).filter(Boolean) as Bericht[];if(!b.length)return '';
 if(b.length===1)return `Prüfbericht ${b[0].bericht}${b[0].vorlaeufig?' (vorläufig)':''}${b[0].datum?` vom ${datum(b[0].datum)}`:''}`;
 return `Prüfberichte ${b.map(x=>`${x.bericht}${x.vorlaeufig||x.datum?` (${[x.vorlaeufig?'vorläufig':'',x.datum?datum(x.datum).slice(0,6):''].filter(Boolean).join(', ')})`:''}`).join(', ')}`;
}
// ---- Ansicht „Nach Stelle“ (ab 1.4.0): eine Zeile je Probenahmestelle, Lesen wie in Excel ----
// Nur lesen: sortieren über den Spaltenkopf, Zeilen markieren (Klick, Umschalt, Strg, Ziehen, Pfeiltasten), Details mit
// Doppelklick oder Enter, Strg+C kopiert als Tabelle für Excel/Word. Werte und Bezeichnungen sind nie bearbeitbar –
// sie kommen aus dem Prüfbericht des Labors und aus LabelKit.
let ansicht:'stelle'|'art'=merke('ansicht')==='art'?'art':'stelle';
let msort:{s:MSpalte;auf:boolean}=(()=>{try{const v=JSON.parse(merke('msort')||'null');if(v&&['probe','stelle','PAK','Chlorid','Asbest','Weitere'].includes(v.s)&&typeof v.auf==='boolean')return v;}catch{/* alt */}return {s:'stelle',auf:true};})();
let mZeilen:MZeile[]=[],mGruppen:UGruppe[]=[],cursor:string|null=null,anker:string|null=null;
const markiert=new Set<string>();
const mFilter=(r:MZeile)=>filter==='offen'?Object.values(r.zellen).some(z=>z!.ausstehend):filter==='auff'?Object.values(r.zellen).some(z=>zuPruefen(z!)):true;
function mTabelle(s:Scan,gruppen:UGruppe[]){
 mGruppen=gruppen;
 mZeilen=sortiereMatrix(matrix(gruppen),msort.s,msort.auf).filter(mFilter);
 const keys=new Set(mZeilen.map(r=>r.key));for(const k of [...markiert])if(!keys.has(k))markiert.delete(k);if(cursor&&!keys.has(cursor))cursor=null;
 const n=1+gruppen.length;
 const kopf=(id:MSpalte,titel:string,cls='')=>{const an=msort.s===id;return `<th scope="col"${cls?` class="${cls}"`:''} aria-sort="${an?(msort.auf?'ascending':'descending'):'none'}"><button type="button" class="m-sort" data-msort="${id}" title="Sortieren${an?` – erneut klicken: ${msort.auf?'absteigend':'aufsteigend'}`:''}">${esc(titel)}<span class="m-pfeil" aria-hidden="true">${an?(msort.auf?'▲':'▼'):''}</span></button></th>`;};
 const titel=(g:UGruppe)=>`${SPALTE_TITEL[g.gruppe]}${g.einheit&&(g.gruppe==='PAK'||g.gruppe==='Chlorid')?` (${g.einheit})`:''}`;
 const codes=[...new Set(gruppen.flatMap(g=>g.zeilen.flatMap(z=>z.berichte)))];
 const leer=`<tr><td colspan="${n}" class="muted">${filter==='offen'?'Keine offenen Proben.':filter==='auff'?'Keine auffälligen Proben.':'Keine Proben.'}</td></tr>`;
 // 2.0 (E13.5): die Stelle steht vorn, die Probennummer klein am Wert – „P1 · P7“ als Zeilenkopf entfällt
 const zeile=(r:MZeile)=>{const key=`M|${r.key}`,auf=aufgeklappt.has(key),proben=gruppen.map(g=>({g,z:r.zellen[g.gruppe]})).filter(x=>x.z);
  const zellen=gruppen.map(g=>{const z=r.zellen[g.gruppe];return `<td class="rk-wz">${z?`${ergebnis(g.gruppe,g.einheit,z)}${hinweis(z,quelleVon(s,z))}<small class="rk-p">${esc(z.label)}${auftragMarke(s,z)}</small>`:'<span class="m-leer" aria-label="keine Probe">–</span>'}</td>`;}).join('');
  const det=auf?`<tr class="u-detail"><td colspan="${n}">${proben.map(({g,z})=>{const q=quelleVon(s,z!);return q?`<h3 class="m-det-titel">${esc(z!.label)} · ${esc(GTITEL[g.gruppe])}</h3>${probeDetails(s,q)}`:'';}).join('')}</td></tr>`:'';
  return `<tr class="u-zeile m-zeile${auf?' auf':''}" data-m="${esc(r.key)}" aria-selected="false"><th scope="row"><button type="button" class="u-auf" tabindex="-1" aria-expanded="${auf}" title="${esc(auf?'Details zuklappen':`${r.labels.join(' · ')}: alle Parameter, Hinweise und Prüfbericht zeigen`)}">${esc(r.stelle)}</button></th>${zellen}</tr>${det}`;};
 return `<section class="u-gruppe m-gruppe" aria-label="Ergebnisse nach Probenahmestelle"><h2>Nach Probenahmestelle${codes.length?` <small>${esc(berichtZeile(codes,s.u.berichte))}</small>`:''}</h2><div class="rk-legenden">${gruppen.map(g=>legendeFuer(g,gruppen.length>1)).join('')}</div>
  <div class="m-scroll" id="m-tabelle" tabindex="0" aria-label="Ergebnistabelle: Pfeiltasten wählen, Enter zeigt Details, Strg+C kopiert" title="Klick markiert (Umschalt/Strg für mehrere) · Doppelklick oder Enter: Details · Strg+C kopiert für Excel"><table class="u-tabelle m-tabelle" role="grid" aria-multiselectable="true" aria-readonly="true"><thead><tr>${kopf('stelle','Probenahmestelle')}${gruppen.map(g=>kopf(g.gruppe,titel(g),'rk-wz')).join('')}</tr></thead>
  <tbody>${mitGeschoss(mZeilen,r=>r.stelle,msort.s==='stelle',n,zeile)||leer}</tbody></table></div></section>`;
}
/** Markierung und Cursor ohne neues Zeichnen anzeigen. */
function markierungZeigen(){
 document.querySelectorAll<HTMLElement>('#m-tabelle tr.m-zeile').forEach(tr=>{const k=tr.dataset.m!;tr.classList.toggle('sel',markiert.has(k));tr.classList.toggle('cur',k===cursor);tr.setAttribute('aria-selected',String(markiert.has(k)));});
 if(cursor)document.querySelector(`#m-tabelle tr.m-zeile[data-m="${CSS.escape(cursor)}"]`)?.scrollIntoView({block:'nearest'});
}
function markiere(key:string,art:'eins'|'bereich'|'umschalten'){
 const idx=(k:string|null)=>k?mZeilen.findIndex(r=>r.key===k):-1;
 if(art==='bereich'&&anker&&idx(anker)>=0){const a=idx(anker),b=idx(key);markiert.clear();for(let i=Math.min(a,b);i<=Math.max(a,b);i++)markiert.add(mZeilen[i].key);}
 else if(art==='umschalten'){if(markiert.has(key))markiert.delete(key);else markiert.add(key);anker=key;}
 else{markiert.clear();markiert.add(key);anker=key;}
 cursor=key;markierungZeigen();
}
function detailUmschalten(key:string){if(!scan)return;const k=`M|${key}`;if(aufgeklappt.has(k))aufgeklappt.delete(k);else aufgeklappt.add(k);cursor=key;renderUebersicht(scan);$('m-tabelle')?.focus({preventScroll:true});}
/** Markierte Zeilen (sonst alle sichtbaren) als Tabelle: Text mit Tabulatoren für Excel, HTML-Tabelle für Word. */
function kopierDaten(){
 const rows=markiert.size?mZeilen.filter(r=>markiert.has(r.key)):mZeilen,d=tabelleDaten(rows,mGruppen);
 const html=`<table><thead><tr>${d.kopf.map(k=>`<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${d.zeilen.map(z=>`<tr>${z.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
 return {text:alsTSV(d),html,n:rows.length};
}
const kopiertText=(n:number)=>`${n} Zeile${n===1?'':'n'} kopiert – in Excel oder Word einfügen (Strg+V).`;
/** Hinweise an einem Ergebnis: ausstehend, vorläufig, nicht beauftragt, ⚠ Hinweis. */
const hinweis=(z:UZeile,q:Zeile|undefined)=>{const rest=q?zeilenHinweise(q).filter(h=>!(z.unklar&&ZAHL_HINWEIS.test(h))):[];return `${z.unklar?' <small class="u-hw rk-zahl-tag" title="Tausenderpunkt oder Komma? ResultKit rät nicht und bewertet den Wert nicht – bitte im PDF des Prüfberichts nachsehen">⚠ Zahl prüfen</small>':''}${z.konflikt?' <small class="u-hw rk-konflikt-tag" title="Zwei verschiedene Prüfberichte haben Werte für diese Probe">⚠ 2 Berichte</small>':''}${z.ausstehend?(z.neu?`<span class="u-aus u-neu" title="Neue Probe – in LabelKit noch keinem Laborauftrag zugeordnet">${NEU}</span>`:'<span class="u-aus">ausstehend</span>'):''}${!z.ausstehend&&z.vorlaeufig?' <small class="u-vorl" title="Nur vorläufiger Prüfbericht – der endgültige Wert kann sich noch ändern">vorläufig</small>':''}${z.nichtBeauftragt?' <small class="u-nb" title="Steht im Prüfbericht, aber nicht im Laborauftrag aus LabelKit">nicht beauftragt</small>':''}${rest.length?` <small class="u-hw" title="${esc(rest.join(' '))}">⚠ Hinweis</small>`:''}`;};
/** Skala für die Legende in der Einheit der Spalte (2.9.2): Chlorid aus Berichten in mg/m² steht umgerechnet in µg/cm² da, dann auch die Grenzen. */
function legendeSkala(scale:Scale,z:UZeile):{scale:Scale;u:string;key:string}{
 const f=z.original?chloridEinheit(z.bewertet!.u):0,s=f?{...scale,cats:scale.cats.map(c=>({...c,from:c.from/f}))}:scale,u=f?z.haupt!.u:z.bewertet!.u;
 return {scale:s,u,key:[s.name,u,...s.cats.map(c=>c.from.toFixed(4))].join('|')};
}
/** Legende einer Probenart (2.0, E13.1): eine Zeile – Skala kurz, Farbpunkte mit Bereich; Kategorienamen und volle Skala im Tooltip. */
function legendeFuer(g:UGruppe,mitName=false){
 const skalen=new Map<string,{scale:Scale;u:string;quelle:string}>();let bg=false;
 for(const z of g.zeilen)if(z.bewertet){const w=z.bewertet,q=labQualifier(w.r);if(q==='below'||q==='notDetected')bg=true;if(q==='measured'){const k=skala(w.p,w.u);if(k.scale){const l=legendeSkala(k.scale,z);skalen.set(l.key,{...l,quelle:k.quelle});}}}
 const vor=mitName?`<b>${esc(SPALTE_TITEL[g.gruppe])}</b> `:'';
 const leg=(farbe:string,text:string,titel:string,leer=false)=>`<span class="rk-leg" title="${esc(titel)}"><i class="rk-punkt${leer?' leer':''}" style="--c:${farbeSicher(farbe)}" aria-hidden="true"></i>${text}</span>`;
 if(g.gruppe==='Asbest')return `<p class="u-legende">${vor}<span class="rk-skala">Befund wie im Prüfbericht</span>${leg(ASBEST_ROT,'nachgewiesen','Asbest nachgewiesen')}</p>`;
 if(g.gruppe!=='PAK'&&g.gruppe!=='Chlorid')return '';
 if(!skalen.size)return `<p class="u-legende">${vor}<span class="rk-skala">ohne Bewertungsskala</span></p>`;
 return [...skalen.values()].map(({scale,u,quelle})=>`<p class="u-legende">${vor}<span class="rk-skala" title="${esc(`${scale.name} (${quelle})`)}">${esc(scale.name.split(' · ')[0])}</span>${scale.cats.map((c,i)=>leg(c.color||UNRATED,esc(rangeText(scale,i,u)),c.name)).join('')}${bg?leg(BELOW_LIMIT,'&lt; BG','unter der Bestimmungsgrenze / nicht nachweisbar',true):''}</p>`).join('');
}
/** Zwischenzeilen je Geschoss (2.0, E13.4) – nur bei Sortierung nach Ort und mindestens zwei Geschossen. */
function mitGeschoss<T>(zeilen:T[],stelle:(z:T)=>string,an:boolean,spalten:number,zeile:(z:T)=>string){
 if(!an)return zeilen.map(zeile).join('');
 const kopf=zeilen.map(z=>geschossKopf(stelle(z)));if(new Set(kopf).size<2)return zeilen.map(zeile).join('');
 let vorher:string|null=null;
 return zeilen.map((z,i)=>{const k=kopf[i],teiler=k!==vorher?`<tr class="rk-geschoss" aria-hidden="true"><th colspan="${spalten}">${esc(k||'ohne Geschoss')}</th></tr>`:'';vorher=k;return teiler+zeile(z);}).join('');
}
/** Ergebnis einer Probe als Zelle (Farbpunkt nach Skala, Asbest-Befund rot) – in beiden Ansichten gleich. */
function ergebnis(gruppe:Gruppe,einheit:string,z:UZeile){
 // K2 (2.2): zwei Berichte, beide Werte wie im Bericht, ohne Bewertung – bis eine Datei aus dem Ordner genommen ist
 if(z.konflikt?.werte.length)return `<span class="rk-w rk-konflikt" title="Zwei verschiedene Prüfberichte – es gilt keiner, bis ${scan?.u.konflikte.some(k=>k.satz&&k.proben.includes(z.label.toUpperCase()))?'mit dem Labor geklärt ist, welcher Bericht gilt (vermutlich doppelt ans Labor)':'eine der Dateien aus „Laborergebnisse“ genommen ist'}">${z.konflikt.werte.map(w=>`<span><span class="u-wert">${w.p?`${esc(shortParameter(w.p))}: `:''}${esc(w.r)}${w.u&&w.u!==einheit?` <small>${esc(w.u)}</small>`:''}</span> <small>${esc(w.bericht)}</small></span>`).join('')}</span>`;
 if(gruppe==='Asbest')return z.befund?(z.befund.gefunden?punktWert(ASBEST_ROT,esc(z.befund.text),'Asbest nachgewiesen',true):`<span class="rk-w">${esc(z.befund.text)}</span>`):z.ausstehend?'':'<span class="u-aus">kein Asbest-Befund im Bericht</span>';
 if(gruppe!=='Weitere'&&!z.haupt)return z.ausstehend?'':`<span class="u-aus">kein ${gruppe==='PAK'?'Σ16-EPA-PAK':'Chlorid'}-Wert im Bericht</span>`;
 if(gruppe==='Weitere'&&!z.weitere.length)return z.ausstehend?'':'<span class="u-aus">ohne Messwerte</span>';
 if(gruppe==='Weitere')return z.weitere.map(w=>`${esc(shortParameter(w.p))} <span class="u-wert">${esc(w.r)}</span> ${esc(w.u)}`).join(' · ');
 const w=z.haupt!,b=z.bewertet?bewertung(z.bewertet):null,text=`${esc(w.r)}${w.u&&w.u!==einheit?` <small>${esc(w.u)}</small>`:''}`;
 const titel=[b?.text,z.original?`laut Bericht ${z.original}`:''].filter(Boolean).join(' · ');
 return b?punktWert(b.farbe,`<span class="u-wert">${text}</span>`,titel,b.index>0,b.index<0):`<span class="rk-w"${titel?` title="${esc(titel)}"`:''}><span class="u-wert">${text}</span></span>`;
}
function uTabelle(s:Scan,g:UGruppe,nach:'ort'|'nr'){
 const berichte=s.u.berichte;
 let zeilen=sortiere(g.zeilen,nach);
 if(filter==='offen')zeilen=zeilen.filter(z=>z.ausstehend);else if(filter==='auff')zeilen=zeilen.filter(zuPruefen);
 const legende=legendeFuer(g);
 const codes=[...new Set(g.zeilen.flatMap(z=>z.berichte))];
 const kopf=g.gruppe==='PAK'?`Σ16 EPA-PAK${g.einheit?` (${g.einheit})`:''}`:g.gruppe==='Chlorid'?`Chlorid${g.einheit?` (${g.einheit})`:''}`:g.gruppe==='Asbest'?'Befund':'Ergebnis';
 const leer=`<tr><td colspan="3" class="muted">${filter==='offen'?'Keine offenen Proben.':filter==='auff'?'Keine auffälligen Proben.':''}</td></tr>`;
 const zeile=(z:UZeile)=>{const erg=ergebnis(g.gruppe,g.einheit,z),q=quelleVon(s,z),key=`${g.gruppe}|${z.label}`,auf=aufgeklappt.has(key);
  return `<tr class="u-zeile${z.ausstehend?' u-offen':''}${auf?' auf':''}" data-zeile="${esc(key)}"><th scope="row"><button type="button" class="u-auf" aria-expanded="${auf}" title="${auf?'Details zuklappen':'Alle Parameter, Hinweise und Prüfbericht zeigen'}">${esc(z.label)}</button>${auftragMarke(s,z)}</th><td>${esc(stelleText(z.stelle))}</td><td class="rk-wz">${erg}${hinweis(z,q)}</td></tr>${auf&&q?`<tr class="u-detail"><td colspan="3">${probeDetails(s,q)}</td></tr>`:''}`;};
 return `<section class="u-gruppe" aria-label="${esc(GTITEL[g.gruppe])}"><h2>${esc(GTITEL[g.gruppe])}${codes.length?` <small>${esc(berichtZeile(codes,berichte))}</small>`:''}</h2>${legende}
  <div class="tabelle-scroll" title="Zeile anklicken: alle Parameter, Hinweise und Prüfbericht"><table class="u-tabelle"><thead><tr><th scope="col">Probe</th><th scope="col">${g.gruppe==='Asbest'?'Material und Stelle':'Probenahmestelle'}</th><th scope="col" class="rk-wz">${esc(kopf)}</th></tr></thead>
  <tbody>${mitGeschoss(zeilen,z=>z.stelle,nach==='ort',3,zeile)||leer}</tbody></table></div></section>`;
}
/** Aufgeklappte Probe (2.0, E13.6): Hinweise als Satz oben, links alle Parameter als kleine Tabelle, rechts Stand, Prüfbericht, Labor-Nr., Probenahme. */
function probeDetails(s:Scan,z:Zeile){
 const berichte=z.berichte.map(c=>s.u.berichte.find(b=>b.bericht===c)).filter(Boolean) as Bericht[];
 const probe=berichte.filter(b=>!b.ersetztDurch).concat(berichte).flatMap(b=>b.proben).find(p=>(p.label||p.ref)===(z.label||z.ref));
 const hinweise=z.hinweise;
 const bericht=(b:Bericht)=>`${esc(b.bericht||b.sources.xml||b.sources.pdf||'ohne Nummer')}${b.vorlaeufig?' (vorläufig)':''}${b.datum?` vom ${esc(datum(b.datum))}`:''}${b.ersetztDurch?' – ersetzt':''} · ${b.sources.xml?'XML ✓':'XML fehlt'} · ${b.sources.pdf?'PDF ✓':'ohne PDF'}`;
 const feld=(titel:string,inhalt:string,cls='')=>inhalt?`<div${cls?` class="${cls}"`:''}><dt>${titel}</dt><dd>${inhalt}</dd></div>`:'';
 const mitBericht=!!z.konflikt?.length;   // K2 (2.2): bei zwei Berichten steht an jedem Wert, woher er kommt
 const params=z.werte.length?`<table class="rk-param"><caption>Alle Parameter (${z.werte.length})</caption><tbody>${z.werte.map(w=>`<tr><th scope="row" title="${esc(w.p)}">${esc(shortParameter(w.p))}</th><td>${wertZelle(w)}</td><td>${esc(w.u)}${w.nwg?` <small>(NWG ${esc(w.nwg)})</small>`:''}</td>${mitBericht?`<td><small>${esc(w.bericht)}</small></td>`:''}</tr>`).join('')}</tbody></table>`
  :`<p class="rk-param-leer"><b>Alle Parameter (0)</b> · <span class="muted">noch keine Messwerte</span></p>`;
 const beschreibung=z.desc&&stelleText(z.desc)!==z.desc?feld('Beschreibung',esc(z.desc)):'';
 return `<div class="rk-det">${hinweise.length?`<ul class="u-hinweise">${hinweise.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:''}
  <div class="rk-det-spalten"><div class="rk-det-werte">${params}</div><dl class="u-det">
  ${feld('Stand',esc(z.neu?NEU:STATUS[z.status]))}
  ${s.u.auftraege.length&&z.erwartet?feld('Laborauftrag',esc(auftragZeile(s,z))):''}
  ${feld(berichte.length===1?'Prüfbericht':'Prüfberichte',berichte.map(bericht).join('<br>'))}
  ${feld(probe?.labNr?'Labor-Nr. · Probenahme':'Probenahme',esc([probe?.labNr,datum(z.datum),[...new Set([z.typ,...(z.art||'').split(' · ')].filter(Boolean))].join(' · ')].filter(Boolean).join(' · ')),'mono-feld')}
  ${z.ref&&z.ref!==z.label?feld('Probenreferenz',esc(z.ref)):''}
  ${beschreibung}
 </dl></div></div>`;
}
function renderBerichte(s:Scan){
 const b=s.u.berichte,gueltig=b.filter(x=>!x.ersetztDurch&&!x.fremdProjekt),ersetzt=b.filter(x=>x.ersetztDurch).length,fremd=b.filter(x=>x.fremdProjekt).length;
 $('berichte-zahl').textContent=b.length?`${b.length}`:'';
 const codes=gueltig.map(x=>x.bericht).filter(Boolean);
 $('berichte-kurz').textContent=[b.length?berichtZeile(codes,b):'Noch keine',ersetzt?`${ersetzt} ersetzt`:'',fremd?`${fremd} anderes Projekt`:'',s.u.konflikte.length?'⚠ Werte doppelt – erst klären':'',s.fehler.length?`${s.fehler.length} nicht lesbar`:'','Neue hier ablegen'].filter(Boolean).join(' · ');
 if(!b.length||s.fehler.length||s.u.konflikte.length)($('berichte-block') as HTMLDetailsElement).open=true;
 const storniert=new Set(s.u.storniert);   // ab 1.13: in LabelKit stornierte Proben im Bericht kennzeichnen
 $('berichte').innerHTML=b.length?[...b].sort((x,y)=>(x.ersetztDurch?1:0)-(y.ersetztDurch?1:0)||y.geaendert-x.geaendert).map(x=>berichtKarte(x,storniert)).join(''):`<p class="leer">${s.ohneOrdner?`Noch kein Ordner „${esc(LABOR)}“ im Projekt – er wird beim ersten Import angelegt.`:`Noch keine Prüfberichte in „${esc(LABOR)}“.`}</p>`;
}
/** XML↔PDF-Abgleich der Hauptwerte in einem Satz (ab 1.6). */
function wertAbgleichText(b:Bericht){const w=b.wertAbgleich;if(!w)return '';
 if(w.abweichend)return `⚠ ${w.abweichend} von ${w.geprueft} Hauptwert${w.geprueft===1?'':'en'} weich${w.abweichend===1?'t':'en'} im PDF ab`;
 if(w.geprueft)return `Hauptwerte XML↔PDF: ${w.geprueft} geprüft ✓`;
 return w.erkannt?'Hauptwerte im PDF nicht zuzuordnen':'Werte im PDF nicht erkannt – nicht abgeglichen';}
function berichtKarte(b:Bericht,storniert:Set<string>){
 const proben=b.proben,daten=[...new Set(proben.map(p=>p.datum).filter(Boolean))].sort() as string[];
 const zustand=b.fremdProjekt?[`anderes Projekt (${b.fremdProjekt})`,'ersetzt']:b.ersetztDurch?['ersetzt','ersetzt']:b.ohneWerte?['ohne Messwerte','offen']:b.vorlaeufig?['vorläufig','vorl']:['endgültig','ok'];
 const konflikt=b.konfliktMit?.length?' <span class="badge konflikt">⚠ Werte auch in einem anderen Bericht</span>':'';
 const spalten=[...new Map(proben.flatMap(p=>kernwerte(p.werte||[])).map(w=>[`${w.p}|${w.u}`,w])).values()].slice(0,5);
 const alle=[...new Map(proben.flatMap(p=>p.werte||[]).map(w=>[`${w.p}|${w.u}`,w])).values()];
 const zelle=(werte:Wert[]|undefined,p:string,u:string)=>{const w=wertFuer(werte||[],p,u);return w?wertZelle(w):'<span class="muted">–</span>';};
 const kopf=`<span class="eyebrow">PRÜFBERICHT</span><h3>${esc(b.bericht||b.sources.xml||b.sources.pdf||'ohne Nummer')} <span class="badge ${zustand[1]}">${esc(zustand[0])}</span>${konflikt}</h3>
  <p class="meta">${b.datum?`Bericht vom ${datum(b.datum)} · `:''}${proben.length} Probe${proben.length===1?'':'n'}${daten.length?` · Probenahme ${daten.map(datum).join(' – ')}`:''}${b.auftragsreferenz?` · Auftragsreferenz „${esc(b.auftragsreferenz)}“`:''} · ${[b.sources.xml?`XML ✓`:'XML fehlt',b.sources.pdf?'PDF ✓':'ohne PDF',wertAbgleichText(b)].filter(Boolean).join(' · ')} · Datei vom ${esc(uhr(b.geaendert))}</p>`;
 const hinweise=b.hinweise.length?`<ul class="bericht-hinweise">${b.hinweise.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:'';
 if(b.ersetztDurch)return `<article class="bericht ersetzt"><details><summary>${kopf}</summary>${hinweise}</details></article>`;
 const tabelle=proben.length?`<div class="tabelle-scroll"><table class="werte-tabelle"><thead><tr><th scope="col">Probe</th><th scope="col">Beschreibung</th>${spalten.map(w=>`<th scope="col">${esc(shortParameter(w.p))}<small>${esc(w.u)}</small></th>`).join('')}</tr></thead>
  <tbody>${proben.map(p=>`<tr><th scope="row">${esc(p.label||p.ref)}${p.label&&storniert.has(p.label)?' <small class="u-nb" title="In LabelKit storniert – der Wert wird nicht übernommen">storniert</small>':''}</th><td class="beschreibung">${esc(p.desc)}</td>${spalten.map(w=>`<td>${zelle(p.werte,w.p,w.u)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
 const voll=alle.length>spalten.length?`<details class="alle"><summary>Alle Parameter (${alle.length})</summary><div class="tabelle-scroll"><table class="werte-tabelle alle-tabelle"><thead><tr><th scope="col">Parameter</th><th scope="col">Einheit</th>${proben.map(p=>`<th scope="col">${esc(p.label||p.ref)}</th>`).join('')}</tr></thead>
  <tbody>${alle.map(w=>`<tr><th scope="row">${esc(w.p)}</th><td>${esc(w.u)}</td>${proben.map(p=>`<td>${zelle(p.werte,w.p,w.u)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`:'';
 return `<article class="bericht${b.fremdProjekt?' fremd':''}${b.konfliktMit?.length?' konflikt':''}">${kopf}${hinweise}${tabelle}${voll}</article>`;
}
// ---- Projekt öffnen ----
async function neuEinlesen(still=false){
 const f=folder;if(!f)return;const lauf=++laeuft;
 // 2.9.2: Nutzung und Skalen aus PlanKit jedes Mal mit – sonst bleibt die alte Bewertung stehen, wenn sie inzwischen geändert wurden
 try{const [s,e]=await Promise.all([einlesen(f),planEinstellungen(f)]);if(lauf!==laeuft||folder!==f)return;if(s.nutzung!==undefined)setNutzung(s.nutzung);einstellungen=e;scan=s;render();}
 catch(e){if(lauf===laeuft&&folder===f&&(!still||(e as DOMException)?.name==='NotFoundError'))fail(e);}
}
async function oeffnen(dir:Dir){
 let f:ProjectFolder;try{f=await openFolder(dir);}catch(e){fail(e);return;}
 folder=f;scan=null;einstellungen=null;nachImport=null;aufgeklappt.clear();wahlLokal.clear();mtSicht='';sichtCache=null;($('berichte-block') as HTMLDetailsElement).open=false;$('ordner-frage').hidden=true;render();PROJEKT_URL.setzen(f.name);
 window.MosaikLeiste?.aktualisieren();
 setNutzung('');
 await neuEinlesen();
 void skalenAbgleich().then(()=>{if(folder===f&&scan)render();}).catch(()=>{});
}
/** Angefordertes Projekt geht (noch) nicht auf (2.9.2): das bisherige schließen – sonst bleibt es stehen und der Hinweis auf der Startseite verdeckt. */
function schliessen(){if(!folder)return;folder=null;scan=null;laeuft++;startHinweis('');$('ordner-frage').hidden=true;render();}
async function ausZentrale(name:string){
 if(!supported()){startHinweis('Dieser Browser kann keine Ordner öffnen. Bitte ResultKit in Chrome oder Edge verwenden.');return;}
 const root=await archiv();
 if(!root){schliessen();startHinweis(`Projekt „${name}“: Der Archivordner ist in diesem Browser nicht bekannt. Bitte in der Projektzentrale einmal den Archivordner wählen – oder hier den Projektordner öffnen.`);return;}
 const los=async()=>{try{await oeffnen(await root.getDirectoryHandle(name) as Dir);}catch(e){schliessen();startHinweis((e as DOMException)?.name==='NotFoundError'?`Projekt „${name}“ gibt es im Archivordner „${root.name}“ nicht (mehr) – vielleicht umbenannt oder verschoben. Bitte unten rechts den Projektordner öffnen.`:`Projekt „${name}“ ließ sich nicht öffnen: ${meldung(e)}`);}};
 if(await permission(root)){await los();return;}
 schliessen();$('ordner-frage-text').innerHTML=`Projekt <b>${esc(name)}</b> aus der Projektzentrale`;$('ordner-frage').hidden=false;rk?.nachRender();
 $('ordner-erlauben').onclick=async()=>{if(await permission(root,true))await los();else toast('Ohne Zugriff auf den Archivordner kann das Projekt nicht geöffnet werden.',true);};
}
function startHinweis(text:string){const p=$('start-hinweis');p.textContent=text;p.hidden=!text;}
async function projektWaehlen(){
 if(!supported()){toast('Dieser Browser kann keine Ordner öffnen. Bitte Chrome oder Edge verwenden.',true);return;}
 try{const dir=await pickFolder();if(!dir)return;const p=await projectDirOf(dir);if(!p){toast('Bitte den Projektordner (z. B. „26.0123 Köln“) oder dessen Ordner „Laborergebnisse“ wählen.',true);return;}await oeffnen(p);}catch(e){fail(e);}
}

// ---- Ergebnisse übernehmen ----
const versionsText=(neuer:string)=>`Nicht übernommen: „_Ergebnisse.json“ stammt von ${neuer} – neuer als dieses Fenster (${APP_VERSION}). Bitte die Seite neu laden (Strg+F5); nichts wurde überschrieben.`;
async function uebernehmen(){
 const f=folder;if(!f||!scan||beschaeftigt)return;
 const recht=permission(f.dir,true);   // noch in der Klick-Geste fragen
 beschaeftigt=true;render();
 try{
  if(!await recht)throw Error('Ohne Schreibzugriff auf den Projektordner kann ResultKit nichts übernehmen.');
  // Stand von _Ergebnisse.json, wie er beim Anzeigen der Übersicht gelesen wurde: Übernimmt inzwischen jemand anderes (anderes
  // Fenster, anderer Rechner), wird dessen neuerer Stand nicht mit diesem älteren Bild überschrieben (Prüfbericht 29.10., F08).
  const vorherText=scan.vorhandenText;
  const frisch=await einlesen(f);if(folder!==f)return;
  if(frisch.stand!==scan.stand){scan=frisch;toast('Im Ordner hat sich gerade etwas geändert – bitte die Übersicht prüfen und erneut auf „Ergebnisse übernehmen“ klicken.',true);return;}
  scan=frisch;const u=frisch.u;
  // R6 (2.7.0): Übernahme einer neueren Fassung nie überschreiben – bitte neu laden
  const neuer=neuereFassung(frisch.vorhandenText,APP_VERSION);if(neuer){toast(versionsText(neuer),true);return;}
  // K2 (2.2): zwei verschiedene Berichte mit Werten für dieselben Proben → nichts übernehmen, kein „Trotzdem“
  if(u.konflikte.length){toast(konfliktText(u.konflikte),true);return;}
  // Berichte eines anderen Projekts zählen nicht (stehen nur in der Liste) – daher keine Rückfrage mehr dafür.
  // Weicht die Beschreibung bei allen Proben eines Berichts von LabelKit ab, gehört er vermutlich zu einem anderen Projekt.
  const bedenken=[...u.fremdVerdacht.map(v=>`Bei Prüfbericht ${v.bericht} weicht die Probenbeschreibung bei ${v.proben===1?'der einzigen Probe':`allen ${v.proben} Proben`} von LabelKit ab. Gehört der Bericht wirklich zu diesem Projekt? Wenn nicht: Abbrechen und die Datei aus „Laborergebnisse“ nehmen.`),
   ...(vollstaendig(u)?[]:[`Noch nicht vollständig: ${standText(u)}.`])];
  if(bedenken.length){beschaeftigt=false;render();
   const zwischen=vollstaendig(u)?'':'\n\nPlanKit und FotoKit zeigen dann diesen Zwischenstand. Kommen weitere Berichte, einfach erneut übernehmen.';
   if(await frage('Ergebnisse übernehmen?',`${bedenken.join('\n\n')}${zwischen}`,['Abbrechen','Trotzdem übernehmen'])!=='Trotzdem übernehmen')return;
   if(folder!==f||scan?.stand!==frisch.stand){toast('Abgebrochen – die Übersicht hat sich inzwischen geändert.',true);return;}
   beschaeftigt=true;render();}
  const ablage=(await ortZumSchreiben(f.dir,'resultkit')).dir;   // bisher „Laborergebnisse“, künftig „_Spektron/ResultKit“
  await sicherSchreiben(f,ablage,frisch.stand,vorherText,()=>ergebnisDatei(u,frisch.auftrag,frisch.dateien,APP_VERSION,new Date(),wahlZumSchreiben(frisch)));
  nachImport=null;wahlLokal.clear();toast(`Übernommen: ${standText(u)}. PlanKit und FotoKit verwenden jetzt diesen Stand.`);
  window.MosaikLeiste?.aktualisieren();
 }catch(e){fail(e);}
 finally{beschaeftigt=false;render();if(folder===f)await neuEinlesen();}
}
const sperreVon=(s:Scan)=>ruecknahmeSperre(s.vorhanden,s.eingaenge,s.xmlUnlesbar);
/** „_Ergebnisse.json“ schreiben: unter Sperre (im selben Browser) unmittelbar vorher prüfen, dass Quellen (stand) und Datei
 *  (vorherText) noch genau so sind wie angezeigt; der vorige Stand bleibt als „_Ergebnisse.vorher.json“. */
async function sicherSchreiben(f:ProjectFolder,ablage:Dir,stand:string,vorherText:string|null,inhalt:(zuletzt:Scan)=>ErgebnisDatei){
  const schreiben=async()=>{
   const zuletzt=await einlesen(f);if(folder!==f)throw Error('Projekt inzwischen gewechselt – nicht übernommen.');
   if(zuletzt.stand!==stand)throw Error('Im Ordner hat sich gerade etwas geändert – nichts übernommen. Bitte die Übersicht prüfen und erneut übernehmen.');
   const alt=await fileInfo(ablage,DATEI),altText=alt?await alt.text():null;
   if(altText!==vorherText)throw Error('Die Ergebnisse wurden inzwischen an anderer Stelle übernommen – nichts überschrieben. Bitte die Übersicht prüfen und bei Bedarf erneut übernehmen.');
   {const neu=neuereFassung(altText,APP_VERSION);if(neu)throw Error(versionsText(neu));}   // R6: auch unmittelbar vor dem Schreiben
   const text=JSON.stringify(inhalt(zuletzt),null,1);   // vor dem ersten Schreiben: wirft bei einer Sperre, dann bleibt auch die Sicherung
   if(alt)await writeFile(ablage,VORHER,altText!);
   const jetzt=await fileInfo(ablage,DATEI);
   if((jetzt?await jetzt.text():null)!==vorherText)throw Error('Die Ergebnisse wurden gerade eben an anderer Stelle übernommen – nichts überschrieben.');
   await writeFile(ablage,DATEI,text);
  };
  if(navigator.locks)await navigator.locks.request('resultkit:projekt:'+f.name.normalize('NFC'),schreiben);else await schreiben();
}
/** Alte Werte zurücknehmen (2.10.0): Die übernommenen Prüfberichte sind aus dem Ordner genommen – nach Rückfrage gilt das auch für
 *  die anderen Apps. Gleiche Prüfungen wie beim Übernehmen; Prüfberichte und Pläne rührt ResultKit nicht an. */
async function zuruecknehmen(){
 const f=folder;if(!f||!scan||beschaeftigt)return;
 const recht=permission(f.dir,true);
 beschaeftigt=true;render();
 try{
  if(!await recht)throw Error('Ohne Schreibzugriff auf den Projektordner kann ResultKit nichts zurücknehmen.');
  const vorherText=scan.vorhandenText,frisch=await einlesen(f);if(folder!==f)return;
  const geaendert=frisch.stand!==scan.stand||frisch.vorhandenText!==vorherText;scan=frisch;const alt=frisch.vorhanden;
  if(geaendert||!alt||!hatWerte(alt)){toast('Im Ordner hat sich gerade etwas geändert – nichts zurückgenommen. Bitte noch einmal ansehen.',true);return;}
  const neuer=neuereFassung(frisch.vorhandenText,APP_VERSION);if(neuer){toast(versionsText(neuer),true);return;}
  // 2.10.1: Liegt die XML noch da und ist nur nicht lesbar, ist nichts entfernt – hier und (mit dem letzten Einlesen) vor dem Schreiben.
  const sperre=sperreVon(frisch);if(sperre.length){toast(`Nicht zurückgenommen: ${sperreSatz(sperre)} Die übernommenen Werte bleiben.`,true);return;}
  const datei=(s:Scan)=>zuruecknahme(alt,s.u,s.auftrag,s.dateien,sperreVon(s),APP_VERSION);datei(frisch);   // wirft, wenn doch wieder Werte da sind
  const mit=alt.berichte.filter(b=>b.proben?.some(s=>s.werte?.length)),proben=new Set(mit.flatMap(b=>b.proben.filter(s=>s.werte?.length).map(s=>s.label||s.ref))).size;
  const codes=mit.map(b=>b.bericht||b.sources?.xml||'ohne Nummer');
  beschaeftigt=false;render();
  if(await frage('Alte Werte zurücknehmen?',`In „${LABOR}“ liegen keine Messwerte mehr zu ${codes.length===1?'dem übernommenen Prüfbericht':'den übernommenen Prüfberichten'} ${codes.join(', ')} (${proben} Probe${proben===1?'':'n'} mit Werten).\n\n`+
   'FotoKit, BerichtKit und die Projektzentrale zeigen die Werte danach nicht mehr. In einem Plan, in den PlanKit sie schon übernommen hat, bleiben sie stehen; PlanKit zeigt dort einen Hinweis.'+
   `${mit.some(b=>b.mitteilung)?' Die von Hand gewählte Mitteilung dieser Prüfberichte geht verloren.':''}\n\nDie bisherige Übernahme bleibt als „${VORHER}“ liegen. Kommen die Prüfberichte zurück, einfach wieder übernehmen.`,['Abbrechen','Werte zurücknehmen'])!=='Werte zurücknehmen')return;
  if(folder!==f||scan?.stand!==frisch.stand){toast('Abgebrochen – im Ordner hat sich inzwischen etwas geändert.',true);return;}
  beschaeftigt=true;render();
  await sicherSchreiben(f,(await ortZumSchreiben(f.dir,'resultkit')).dir,frisch.stand,vorherText,datei);
  nachImport=null;wahlLokal.clear();toast('Alte Werte zurückgenommen – FotoKit und BerichtKit zeigen sie nicht mehr. Steht schon ein Plan mit diesen Werten, bitte in PlanKit ansehen.');
  window.MosaikLeiste?.aktualisieren();
 }catch(e){fail(e);}
 finally{beschaeftigt=false;render();if(folder===f)await neuEinlesen();}
}

// ---- Prüfberichte importieren ----
interface Vorschau {dateien:File[];report?:LabReport;fehler?:string;hinweise:string[];ziel:Map<File,string>;schonDa:boolean;fremd:boolean}
const gleich=async(a:Blob,b:Blob)=>{if(a.size!==b.size)return false;const [x,y]=await Promise.all([a.arrayBuffer(),b.arrayBuffer()]);const u=new Uint8Array(x),v=new Uint8Array(y);for(let i=0;i<u.length;i++)if(u[i]!==v[i])return false;return true;};
async function importieren(files:File[]){
 const f=folder;if(!f){toast('Bitte zuerst ein Projekt öffnen.',true);return;}
 if(beschaeftigt){toast('Einen Moment – ResultKit arbeitet noch. Bitte gleich noch einmal.',true);return;}
 const passend=files.filter(x=>/\.(xml|pdf)$/i.test(x.name));
 if(!passend.length){toast('Bitte Prüfberichte als XML und/oder PDF wählen (Eurofins).',true);return;}
 beschaeftigt=true;render();toast('Berichte werden gelesen …');
 try{
  const labor=await findSubdir(f.dir,LABOR),gruppen=new Map<string,File[]>();
  for(const x of passend){const k=x.name.replace(/\.(xml|pdf)$/i,'').normalize('NFC').toLowerCase();gruppen.set(k,[...(gruppen.get(k)||[]),x]);}
  const vorschau:Vorschau[]=[];
  for(const dateien of gruppen.values()){
   const v:Vorschau={dateien,hinweise:[],ziel:new Map(),schonDa:false,fremd:false};
   try{v.report=await readLabFiles(dateien);if(!v.report.rows.length&&!v.report.bericht)v.fehler=v.report.warnings.join(' ')||'Kein Prüfbericht erkannt.';else v.hinweise=reportWarnings(v.report,{report:f.name});}catch(e){v.fehler=meldung(e);}
   const nr=v.report?projektnummerIn(v.report.auftragsreferenz,f.nr):'';if(nr&&nr!==f.nr){v.fremd=true;v.hinweise=v.hinweise.filter(h=>!/^Auftragsreferenz „.*“ passt möglicherweise nicht/.test(h));v.hinweise.unshift(`Auftragsreferenz nennt Projekt ${nr} – geöffnet ist ${f.nr}.`);}
   // Gleichnamige Dateien: identisch → liegt schon da; abweichend → ganze Gruppe unter „Name (2)“, damit XML und PDF zusammenbleiben.
   let konflikt=false,alleDa=true;
   for(const d of dateien){const da=labor?await fileInfo(labor,d.name):null;if(!da){alleDa=false;continue;}if(!await gleich(da,d)){konflikt=true;alleDa=false;}}
   v.schonDa=alleDa;
   if(konflikt){for(let n=2;n<100;n++){const namen=dateien.map(d=>d.name.replace(/(\.(xml|pdf))$/i,` (${n})$1`));if((await Promise.all(namen.map(m=>labor?fileInfo(labor,m):null))).every(x=>!x)){dateien.forEach((d,i)=>v.ziel.set(d,namen[i]));break;}}
    v.hinweise.push(`Gleichnamige, aber andere Datei liegt schon im Ordner – wird als „${[...v.ziel.values()].join('“, „')}“ abgelegt.`);}
   else for(const d of dateien)if(!labor||!await fileInfo(labor,d.name))v.ziel.set(d,d.name);
   vorschau.push(v);}
  beschaeftigt=false;render();$('toast').hidden=true;
  if(folder!==f)return;
  zeigeVorschau(f,vorschau,files.length-passend.length);
 }catch(e){beschaeftigt=false;render();fail(e);}
}
function zeigeVorschau(f:ProjectFolder,vorschau:Vorschau[],uebrig:number){
 const d=$<HTMLDialogElement>('import-dialog');
 $('import-liste').innerHTML=vorschau.map((v,i)=>{const r=v.report,moeglich=!v.fehler&&!v.schonDa&&v.ziel.size>0;
  return `<label class="import-eintrag${moeglich?'':' aus'}"><input type="checkbox" data-i="${i}"${moeglich&&!v.fremd?' checked':''}${moeglich?'':' disabled'}>
   <span><b>${esc(r?.bericht||v.dateien.map(x=>x.name).join(' + '))}</b>${r?.vorlaeufig?' <span class="badge vorl">vorläufig</span>':''}
   <small>${esc(v.dateien.map(x=>x.name).join(' + '))}${r?` · ${r.rows.length} ${r.rows.length===1?'Probe':'Proben'}${r.auftragsreferenz?` · Auftragsreferenz „${esc(r.auftragsreferenz)}“`:''}${r.rows.some(x=>x.werte?.length)?'':' · ohne Messwerte'}`:''}</small>
   ${v.fehler?`<small class="fehler-text">Nicht lesbar: ${esc(v.fehler)}</small>`:v.schonDa?'<small>Liegt schon unverändert im Ordner.</small>':''}
   ${v.hinweise.length?`<ul>${v.hinweise.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:''}</span></label>`;}).join('')+(uebrig?`<p class="muted klein">${uebrig} Datei${uebrig===1?'':'en'} ohne .xml/.pdf übersprungen.</p>`:'');
 const ok=$<HTMLButtonElement>('import-ok'),pruefen=()=>{ok.disabled=!d.querySelector('input[data-i]:checked');};pruefen();
 $('import-liste').onchange=pruefen;$('import-abbrechen').onclick=()=>d.close();
 ok.onclick=async()=>{
  const wahl=[...d.querySelectorAll<HTMLInputElement>('input[data-i]:checked')].map(x=>vorschau[Number(x.dataset.i)]);d.close();
  if(folder!==f)return;
  try{
   if(!await permission(f.dir,true))throw Error('Ohne Schreibzugriff auf den Projektordner kann ResultKit keine Berichte ablegen.');
   const labor=await f.dir.getDirectoryHandle(LABOR,{create:true}) as Dir;let n=0;
   for(const v of wahl)for(const [datei,name] of v.ziel){if(await fileInfo(labor,name))throw Error(`„${name}“ ist inzwischen im Ordner – bitte erneut importieren.`);await writeFile(labor,name,datei);n++;}
   nachImport=wahl.map(v=>v.report?.bericht||v.dateien.map(x=>x.name).join(' + '));
   toast(`${n} Datei${n===1?'':'en'} in „${LABOR}“ abgelegt.`);$('jetzt').scrollIntoView({block:'nearest'});
  }catch(e){fail(e);}
  await neuEinlesen();
 };
 d.showModal();
}

// ---- Übersicht drucken (2.1.0): eine A4-Seite quer aus der übernommenen „_Ergebnisse.json“ – nur lesen, nichts wird geschrieben ----
/** Legende der Druckseite: je Probenart die Skala kurz mit Farbfeld und Bereich (wie die Legende der Übersicht). */
function druckLegende(gruppen:UGruppe[]){
 const leg=(farbe:string,text:string,cls='')=>`<span class="dr-leg${cls}"><i style="--c:${farbeSicher(farbe)}"></i>${text}</span>`;
 return gruppen.map(g=>{
  if(g.gruppe==='Asbest')return g.zeilen.some(z=>z.befund?.gefunden)?`<span class="dr-leg"><b>Asbest</b></span>${leg(ASBEST_ROT,'nachgewiesen',' dr-leg-asb')}`:'';
  if(g.gruppe!=='PAK'&&g.gruppe!=='Chlorid')return '';
  const skalen=new Map<string,{scale:Scale;u:string}>();
  for(const z of g.zeilen)if(z.bewertet&&labQualifier(z.bewertet.r)==='measured'){const k=skala(z.bewertet.p,z.bewertet.u);if(k.scale){const l=legendeSkala(k.scale,z);skalen.set(l.key,l);}}
  return [...skalen.values()].map(({scale,u})=>`<span class="dr-leg"><b>${esc(SPALTE_TITEL[g.gruppe])}</b>${esc(scale.name.split(' · ')[0])}</span>${scale.cats.map((c,i)=>leg(c.color||UNRATED,esc(rangeText(scale,i,u)))).join('')}`).join('');
 }).filter(Boolean).join('<span class="dr-leg"></span>');
}
const bewerteDruck:Bewerte=w=>{const b=bewertung(w);return b?{farbe:farbeSicher(b.farbe),index:b.index,titel:b.text}:null;};
/** Was der Knopf „Übersicht drucken“ kann: zeigen, sobald die Übersicht Proben hat; drucken nur mit übernommener Datei. */
function druckStand(){return {zeigen:!!folder&&!!scan&&!$('u-filter').hidden,moeglich:!!folder&&!!scan?.vorhanden};}
async function uebersichtDrucken(){
 const f=folder,s=scan;if(!f||!s)return;
 const d=s.vorhanden;
 if(!d){toast('Erst „Ergebnisse übernehmen“ – gedruckt wird der übernommene Stand aus „_Ergebnisse.json“.',true);return;}
 let pj:Record<string,unknown>={};try{pj=await readProjectData(f);}catch{/* ohne Projektdaten: nur Nummer und Ort */}
 if(folder!==f||scan!==s)return;
 const feld=(k:string)=>{const v=pj[k]??(pj.daten&&typeof pj.daten==='object'?(pj.daten as Record<string,unknown>)[k]:undefined);return typeof v==='string'?v.trim():'';};
 const t=Date.parse(d.uebernommen);
 const kopf:DruckKopf={nr:f.nr,ort:f.ort,objekt:feld('objekt'),auftraggeber:feld('auftraggeber'),gedruckt:uhr(Date.now()),stand:Number.isFinite(t)?`übernommen am ${uhr(t)}`:'',
  veraltet:d.stand!==s.stand,version:APP_VERSION,legende:''};
 const m=druckModell(d);kopf.legende=druckLegende(m.gruppen);
 const el=$('rk-druck');el.innerHTML=druckHtml(m,kopf,bewerteDruck);el.hidden=false;
 document.body.classList.add('rk-drucken');
 window.print();
}
window.addEventListener('afterprint',()=>{if(!document.body.classList.contains('rk-drucken'))return;document.body.classList.remove('rk-drucken');const el=$('rk-druck');el.hidden=true;el.innerHTML='';});

// ---- Bedienung ----
$('btn-projekt').onclick=$('start-projekt').onclick=()=>void projektWaehlen();
$('btn-neu').onclick=()=>void neuEinlesen();
$('projekt').addEventListener('click',e=>{const t=e.target as HTMLElement;
 const ms=t.closest<HTMLElement>('[data-mtsicht]');if(ms){mtSicht=ms.dataset.mtsicht||'';if(scan){renderMitteilungen(scan);renderUebersicht(scan);}return;}
 const f=t.closest<HTMLElement>('[data-filter]');if(f){filter=f.dataset.filter as Filter;merke('filter',filter);if(scan)renderUebersicht(scan);return;}
 const an=t.closest<HTMLElement>('[data-ansicht]');if(an){ansicht=an.dataset.ansicht==='art'?'art':'stelle';merke('ansicht',ansicht);if(scan)renderUebersicht(scan);return;}
 const so=t.closest<HTMLElement>('[data-msort]');if(so){const sp=so.dataset.msort as MSpalte;msort=msort.s===sp?{s:sp,auf:!msort.auf}:{s:sp,auf:sp==='probe'||sp==='stelle'};   // Werte: zuerst die höchsten
  merke('msort',JSON.stringify(msort));if(scan)renderUebersicht(scan);$('m-tabelle')?.focus({preventScroll:true});return;}
 const mz=t.closest<HTMLElement>('tr.m-zeile');if(mz){if(t.closest('.u-auf'))detailUmschalten(mz.dataset.m!);return;}   // Markieren: über mousedown
 const a=t.closest<HTMLButtonElement>('[data-aktion]');
 if(a){const aktion=a.dataset.aktion as Aktion;
  if(aktion==='uebernehmen')void uebernehmen();
  else if(aktion==='zuruecknehmen')void zuruecknehmen();
  else if(aktion==='import'){wahl.value='';wahl.click();}
  else if(aktion==='ansehen'){nachImport=null;if(scan)renderJetzt(scan);document.getElementById('u-kacheln')?.scrollIntoView({behavior:'smooth',block:'start'});}
  else if(aktion==='hinweise')hinweiseZeigen();
  else if(aktion==='berichte'){const b=$('berichte-block') as HTMLDetailsElement;b.open=true;(document.querySelector('#berichte .bericht.konflikt')||b).scrollIntoView({behavior:'smooth',block:'start'});}
  return;}
 // Probe auf- und zuklappen: Klick auf die Zeile (nicht beim Markieren von Text)
 const tr=t.closest<HTMLElement>('tr.u-zeile');if(!tr||!scan||String(getSelection()||''))return;
 const key=tr.dataset.zeile!;if(aufgeklappt.has(key))aufgeklappt.delete(key);else aufgeklappt.add(key);
 renderUebersicht(scan);
 document.querySelector<HTMLButtonElement>(`tr.u-zeile[data-zeile="${CSS.escape(key)}"] .u-auf`)?.focus({preventScroll:true});});
// ab 2.8.0: Prüfbericht von Hand einer Mitteilung zuordnen – gilt nach „Übernehmen“
$('mt-block').addEventListener('change',e=>{const sel=(e.target as HTMLElement).closest<HTMLSelectElement>('select[data-mtwahl]');if(!sel||!scan||beschaeftigt)return;
 wahlLokal.set(sel.dataset.mtwahl!,sel.value);render();
 document.querySelector<HTMLSelectElement>(`select[data-mtwahl="${CSS.escape(sel.dataset.mtwahl!)}"]`)?.focus({preventScroll:true});});
// Nach Stelle: markieren mit Maus (auch Ziehen), Tastatur und Kopieren – nur lesen.
let ziehMarkierung=false;
$('u-tabellen').addEventListener('mousedown',e=>{const tr=(e.target as HTMLElement).closest<HTMLElement>('tr.m-zeile');if(!tr||e.button>0||(e.target as HTMLElement).closest('.u-auf'))return;
 e.preventDefault();$('m-tabelle')?.focus({preventScroll:true});const k=tr.dataset.m!;markiere(k,e.shiftKey?'bereich':e.ctrlKey||e.metaKey?'umschalten':'eins');ziehMarkierung=!e.ctrlKey&&!e.metaKey;});
$('u-tabellen').addEventListener('mouseover',e=>{if(!ziehMarkierung)return;const tr=(e.target as HTMLElement).closest<HTMLElement>('tr.m-zeile');if(tr&&tr.dataset.m!==cursor)markiere(tr.dataset.m!,'bereich');});
window.addEventListener('mouseup',()=>{ziehMarkierung=false;});
$('u-tabellen').addEventListener('dblclick',e=>{const tr=(e.target as HTMLElement).closest<HTMLElement>('tr.m-zeile');if(tr&&!(e.target as HTMLElement).closest('.u-auf'))detailUmschalten(tr.dataset.m!);});
$('u-tabellen').addEventListener('keydown',e=>{
 if(!(e.target as HTMLElement).closest('#m-tabelle')||!mZeilen.length)return;
 const i=cursor?mZeilen.findIndex(r=>r.key===cursor):-1,geh=(j:number)=>{const k=mZeilen[Math.max(0,Math.min(mZeilen.length-1,j))].key;markiere(k,e.shiftKey?'bereich':'eins');};
 if(e.key==='ArrowDown'){e.preventDefault();geh(i<0?0:i+1);}
 else if(e.key==='ArrowUp'){e.preventDefault();geh(i<0?0:i-1);}
 else if(e.key==='PageDown'){e.preventDefault();geh(i+10);}
 else if(e.key==='PageUp'){e.preventDefault();geh(i-10);}
 else if(e.key==='Home'){e.preventDefault();geh(0);}
 else if(e.key==='End'){e.preventDefault();geh(mZeilen.length-1);}
 else if(e.key==='Enter'&&cursor&&!(e.target as HTMLElement).closest('button')){e.preventDefault();detailUmschalten(cursor);}
 else if(e.key==='Escape'){if(cursor&&aufgeklappt.has(`M|${cursor}`)){e.preventDefault();detailUmschalten(cursor);}else if(markiert.size){e.preventDefault();markiert.clear();markierungZeigen();}}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();markiert.clear();for(const r of mZeilen)markiert.add(r.key);markierungZeigen();}
});
// Strg+C in der Tabelle: Tabelle statt markiertem Text (markierter Text in den Details wird normal kopiert)
document.addEventListener('copy',e=>{if(ansicht!=='stelle'||!document.activeElement?.closest('#m-tabelle')||String(getSelection()||'').trim()||!e.clipboardData)return;
 const d=kopierDaten();e.preventDefault();e.clipboardData.setData('text/plain',d.text);e.clipboardData.setData('text/html',d.html);toast(kopiertText(d.n));});
$('u-kopieren').onclick=async()=>{const d=kopierDaten();
 try{if('ClipboardItem' in window)await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([d.text],{type:'text/plain'}),'text/html':new Blob([d.html],{type:'text/html'})})]);else await navigator.clipboard.writeText(d.text);toast(kopiertText(d.n));}
 catch{toast('Kopieren wurde vom Browser blockiert. In der Tabelle Strg+C drücken.',true);}};
$('u-sort').onchange=()=>{const v=($('u-sort') as HTMLSelectElement).value;if(v!=='ort'&&v!=='nr')return;
 if(ansicht==='stelle'){msort={s:v==='nr'?'probe':'stelle',auf:true};merke('msort',JSON.stringify(msort));}else merke('sortierung',v);
 if(scan)renderUebersicht(scan);};
const wahl=$<HTMLInputElement>('datei-wahl');
$('btn-import').onclick=$('ablage-wahl').onclick=()=>{wahl.value='';wahl.click();};
wahl.onchange=()=>{const files=[...wahl.files||[]];if(files.length)void importieren(files);};
let ziehTiefe=0;const hatDateien=(e:DragEvent)=>!!e.dataTransfer?.types.includes('Files');
window.addEventListener('dragenter',e=>{if(!hatDateien(e)||!folder)return;e.preventDefault();ziehTiefe++;$('ziehen').hidden=false;});
window.addEventListener('dragover',e=>{if(hatDateien(e))e.preventDefault();});   // auch ohne Projekt: sonst öffnet der Browser die Datei statt ResultKit
window.addEventListener('dragleave',()=>{if(ziehTiefe&&--ziehTiefe===0)$('ziehen').hidden=true;});
window.addEventListener('drop',e=>{if(!hatDateien(e))return;e.preventDefault();ziehTiefe=0;$('ziehen').hidden=true;if(!folder){toast('Bitte zuerst ein Projekt öffnen.',true);return;}const files=[...e.dataTransfer!.files];if(files.length)void importieren(files);});
// Zurück im Fenster (z. B. nach dem Speichern in LabelKit oder dem Ablegen im Explorer): still neu einlesen.
let fokusZeit=0;const fokus=()=>{if(!folder||beschaeftigt||document.hidden||Date.now()-fokusZeit<1500)return;fokusZeit=Date.now();void neuEinlesen(true);};
window.addEventListener('focus',fokus);document.addEventListener('visibilitychange',fokus);
window.addEventListener('hashchange',()=>{const p=PROJEKT_URL.lesen();if(p&&p!==folder?.name)void ausZentrale(p);});
declare global {interface Window {MosaikLeiste?:{start:(app:string,opt?:Record<string,unknown>)=>void;aktualisieren:()=>void}}}
// Leiste v3 startet in suite-bar.ts (Kopfband). 2.0: einfache Oberfläche – Fußleiste, „Mehr …“, Kurzanleitung.
rk=new Oberflaeche({projekt:()=>!!folder,stand:()=>scan?standText(scan.u):'',jetzt:()=>letzteJetzt,beschaeftigt:()=>beschaeftigt,ansicht:()=>ansicht,druck:druckStand,drucken:()=>void uebersichtDrucken(),version:APP_VERSION});
if(!supported()){startHinweis('Dieser Browser kann keine Ordner öffnen. ResultKit arbeitet direkt im Projektordner – bitte Chrome oder Edge verwenden.');($('start-projekt') as HTMLButtonElement).disabled=true;}
render();
if(PROJEKT_URL.projekt)void ausZentrale(PROJEKT_URL.projekt);
if(import.meta.env.PROD&&'serviceWorker' in navigator)void navigator.serviceWorker.register('./sw.js').catch(()=>{});
