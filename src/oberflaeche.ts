// ResultKit 2.0 – einfache Oberfläche (Spektron Schritt 3, Plan: resultkit-schritt3-plan.md).
// Kopfband (Leiste v3) statt eigener Kopfzeile, Fußleiste mit „Mehr …“, Stand und EINER Hauptaktion, die aus „Jetzt dran“ kommt.
// Nur Oberfläche: Die Zustandsmaschine jetztDran() bleibt die Quelle; die Fußleiste klickt die (unsichtbaren) Knöpfe der Karte.
// Die alten Kopfzeilen-Knöpfe liegen unsichtbar in #rk-alt und werden aus „Mehr …“ ausgelöst (IDs und Handler unverändert).
import type {Jetzt} from './jetzt';

export interface RkHooks {
 /** Projekt geöffnet? */projekt():boolean;
 /** Stand in einem Satz (standText) oder '' */stand():string;
 /** Zuletzt gezeigtes „Jetzt dran“ (null: noch keins) */jetzt():Jetzt|null;
 /** Übernahme oder Import läuft */beschaeftigt():boolean;
 /** Ansicht der Übersicht */ansicht():'stelle'|'art';
 /** Druckseite (2.1.0): zeigen = Übersicht hat Proben, moeglich = „_Ergebnisse.json“ liegt vor */druck():{zeigen:boolean;moeglich:boolean};
 /** Druckseite aufbauen und den Druckdialog öffnen */drucken():void;
 version:string;
}
type MehrEintrag={text?:string;id?:string;title?:string;onclick?:()=>void;hidden?:boolean;disabled?:boolean;trenner?:boolean};
type ML={mehr?:(k:HTMLElement,e:MehrEintrag[])=>void;aktualisieren?:()=>void};

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
function h<K extends keyof HTMLElementTagNameMap>(tag:K,attrs:Record<string,string>={},text?:string):HTMLElementTagNameMap[K]{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;}
const MEHR_ICON='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
/** Ablauf-Zeile in der Karte (E2, reine Anzeige): welcher der drei Schritte ist dran? */
const ABLAUF:Record<string,number>={leer:0,warten:0,ohneWerte:0,importiert:1,uebernehmen:1,geaendert:1,unlesbar:1,fertig:2};

export class Oberflaeche {
 constructor(private hooks:RkHooks){this.aufbauen();}

 private aufbauen(){
  document.body.classList.add('rk2');
  // Alte Kopfzeile: unsichtbar, Knöpfe bleiben (Mehr … klickt sie)
  const alt=h('div',{id:'rk-alt',hidden:''});document.body.append(alt);
  const kopf=document.querySelector('header.kopf');if(kopf)alt.append(kopf);
  // Ansicht-Umschalter „Nach Stelle / Je Probenart“ und Tipp bleiben in der Filterzeile (Klicks laufen über #projekt),
  // sind aber unsichtbar (einfach.css): die Ansicht wählt man unter „Mehr …“ (E4), der Tipp steht als Tooltip an der Tabelle.
  // Fußleiste
  const fuss=h('footer',{id:'rk-fuss'});
  const mehr=h('button',{type:'button',id:'rk-mehr',class:'sp-knopf','aria-haspopup':'menu',title:'Prüfberichte, Übersicht drucken, Ansicht, Ordner neu einlesen, anderes Projekt, Kurzanleitung, Version, Handbuch …'});mehr.innerHTML=MEHR_ICON+'Mehr …';mehr.onclick=()=>this.mehr(mehr);
  // 2.1.0: „Übersicht drucken“ links neben „Mehr …“ – nur, wenn die Ergebnisübersicht da und übernommen ist
  const drucken=h('button',{type:'button',id:'rk-drucken',class:'sp-knopf',hidden:'',title:'Ergebnisübersicht als eine A4-Seite quer drucken – alle Werte aus der übernommenen „_Ergebnisse.json“'},'Übersicht drucken');drucken.onclick=()=>{if(!drucken.disabled)this.hooks.drucken();};
  const stand=h('span',{id:'rk-stand',class:'rk-stand'});
  const neben=h('button',{type:'button',id:'rk-neben',class:'sp-knopf',hidden:''});neben.onclick=()=>this.klick(neben);
  const haupt=h('button',{type:'button',id:'rk-haupt',class:'sp-haupt'});haupt.onclick=()=>this.klick(haupt);
  fuss.append(mehr,drucken,stand,neben,haupt);document.body.append(fuss);
  // Kurzanleitung + Version (statt Fußzeile und Hilfe-Link)
  const d=h('dialog',{id:'rk-hilfe','aria-labelledby':'rk-hilfe-titel'});
  d.innerHTML=`<form method="dialog"><button class="schliessen" aria-label="Schließen">×</button></form>
   <span class="eyebrow">KURZANLEITUNG</span><h2 id="rk-hilfe-titel">ResultKit – Laborergebnisse</h2>
   <ol class="rk-anleitung">
    <li><b>Prüfberichte importieren.</b> Eurofins-XML (und die PDF dazu) auf die Seite ziehen oder unten „Berichte importieren“. ResultKit legt eine unveränderte Kopie in „Laborergebnisse“ ab – nichts wird überschrieben. Die Messwerte kommen aus der XML, die PDF dient dem Abgleich.</li>
    <li><b>Ergebnisse prüfen.</b> Oben steht, was dran ist; darunter je Probenart der Zähler und die Tabelle (Ort · Probe · Wert). Farbpunkt = Bewertung nach Skala (VdS 2357 oder Büro-Skala), ⚠ = Hinweis, „⚠ Zahl prüfen“ = im PDF nachsehen, ob Tausenderpunkt oder Komma gemeint ist. Zeile anklicken zeigt alle Parameter, Hinweise und den Prüfbericht. „Nur auffällige“ / „Nur offene“ filtern; „Für Excel kopieren“ kopiert die Tabelle (oder markierte Zeilen, Strg+C).</li>
    <li><b>Ergebnisse übernehmen.</b> Der große Knopf unten rechts schreibt die geltenden Werte nach „_Ergebnisse.json“ – erst dann sehen PlanKit, FotoKit und die Projektzentrale die Werte. Kommen weitere Berichte: importieren und erneut übernehmen. Danach führt „Weiter“ zum Probenplan.</li>
   </ol>
   <p>Unter <b>„Mehr …“</b> unten links: Prüfberichte zeigen, Ansicht „Nach Stelle“ (eine Zeile je Probenahmestelle, PAK und Chlorid nebeneinander) oder „Je Probenart“, Ordner neu einlesen, anderes Projekt öffnen, Handbuch, Rückmeldung.</p>
   <h3 id="rk-aenderungen">Neu in ResultKit 2.10.1 · 30.12.2026</h3>
   <p><b>Alte Werte zurücknehmen:</b> Das geht nur noch, wenn die Prüfberichte wirklich aus dem Ordner genommen sind. Liegt eine XML noch da und lässt sich nur nicht lesen, bleiben die übernommenen Werte; ResultKit nennt die Datei und bittet, sie zu ersetzen.</p>
   <h3>Neu in ResultKit 2.10.0 · 29.12.2026</h3>
   <p><b>Zahl prüfen:</b> Steht im Prüfbericht ein Wert wie „1.790“, ist nicht sicher, ob 1790 oder 1,79 gemeint ist. ResultKit rät nicht. Der Wert trägt jetzt „⚠ Zahl prüfen“, zählt in der Kachel, erscheint unter „Nur auffällige“ und steht mit Bemerkung auf der Druckseite. Bitte im PDF nachsehen.</p>
   <p><b>Alte Werte zurücknehmen:</b> Sind alle übernommenen Prüfberichte aus dem Ordner genommen, zeigt ein neuer Knopf nach einer Rückfrage auch FotoKit, BerichtKit und der Projektzentrale, dass die Werte nicht mehr gelten. In einem Plan, in dem sie schon stehen, zeigt PlanKit einen Hinweis.</p>
   <p><b>Unterordner:</b> Liegen Prüfberichte in einem Unterordner von „Laborergebnisse“, sagt ResultKit das. Gelesen werden weiterhin nur Dateien direkt in „Laborergebnisse“.</p>
   <h3>Neu in ResultKit 2.9.2 · 29.12.2026</h3>
   <p><b>Fehler behoben:</b> Die Legende für Chlorid steht jetzt in derselben Einheit wie die Spalte (µg/cm²), auch auf der Druckseite. Lässt sich ein Projekt aus der Projektzentrale nicht öffnen, bleibt nicht mehr das vorherige stehen. Eine geänderte Nutzung oder Skala gilt nach „Ordner neu einlesen“ sofort. Sind alle übernommenen Prüfberichte aus dem Ordner genommen, steht dort, dass die anderen Apps noch die alten Werte zeigen. Meldungen bei umbenannten Ordnern oder gesperrten Dateien sind auf Deutsch.</p>
   <h3>Neu in ResultKit 2.9.1 · 28.12.2026</h3>
   <p><b>Asbestgehalt „0 %“:</b> Steht im Prüfbericht als Asbestgehalt „0 %“, gilt die Probe als „kein Asbest nachgewiesen“ – jetzt in allen Spektron-Apps gleich. Nennt der Prüfbericht eine Asbestart (z. B. Chrysotil), bleibt es „nachgewiesen“.</p>
   <h3>Neu in ResultKit 2.9.0 · 15.12.2026</h3>
   <p><b>Eigene Asbest-Nummern:</b> Führt LabelKit (ab 5.12.0) die Asbestproben eines Projekts als A1, A2 …, heißen sie auch in ResultKit so. Ein Prüfbericht mit „Probe A1“ füllt genau diese Probe – nicht P1. PAK, Chlorid und Sonstige behalten ihre Nummern P1, P2 …; in Listen steht „P1–P8, A1–A3“. Ohne A-Nummern in LabelKit alles wie bisher.</p>
   <h3>Neu in ResultKit 2.8.0 · 14.12.2026</h3>
   <p><b>Prüfberichte je Mitteilung:</b> Gibt es im Projekt mehrere Mitteilungen (angelegt in der Projektzentrale), stehen die Prüfberichte jetzt nach Mitteilung gegliedert im Block „Prüfberichte je Mitteilung“ – automatisch nach dem Laborauftrag. Mit „1. Mitteilung“, „2. Mitteilung“ … zeigt die Übersicht nur deren Proben, und der Link „In BerichtKit: … öffnen“ springt direkt in den passenden Bericht. Gehört ein Prüfbericht woanders hin (z. B. eine Nachanalyse an Proben der ersten Runde), unter „Gehört zu“ die Mitteilung wählen und „Ergebnisse übernehmen“ – BerichtKit und die Projektzentrale folgen dieser Wahl. Die Messwerte ändern sich dadurch nicht.</p>
   <h3>Neu in ResultKit 2.7.1 · 30.11.2026</h3>
   <p><b>Kleinigkeiten aus dem Durchklicken:</b> Der rote Knopf „⚠ … Hinweise“ klappt jetzt auch in der Ansicht „Nach Stelle“ die Proben mit Hinweis auf (bisher passierte dort nichts). Fehlt ein Projekt aus der Projektzentrale im Archivordner, steht das auf Deutsch da statt einer englischen Fehlermeldung. Beim Importieren „1 Probe“ statt „1 Proben“, und bei einem Bericht eines anderen Projekts nur noch ein Hinweis statt zwei gleicher. Eine nicht lesbare XML rät nicht mehr zum „manuell eingeben“ (das geht in ResultKit nicht). Der Hinweis zum Probenahmedatum zeigt deutsche Daten (24.11.2026 statt 2026-11-24). Bei offenen Proben heißt die Zeile im Detail „Probenahme“, weil es noch keine Labor-Nr. gibt. <b>Zahl wie „1.790“:</b> ResultKit kann nicht sicher sagen, ob 1790 oder 1,79 gemeint ist – solche Werte bekommen keinen Farbpunkt, jetzt aber einen Hinweis „bitte im PDF prüfen“. Die Druckseite sagt „keine gutachterliche Bewertung“.</p>
   <h3>Neu in ResultKit 2.7.0 · 27.11.2026</h3>
   <p><b>Mehrere Laboraufträge:</b> Gibt es in LabelKit einen zweiten Laborauftrag (Nachauftrag), zeigt ResultKit den Stand je Auftrag – z. B. „Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 5 von 8 · 3 offen“ –, an jeder Probe klein „A1“/„A2“ und im Detail den Laborauftrag. Neue Proben, die noch keinem Auftrag angehören, heißen „noch nicht beim Labor“; sie zählen weiter mit, bis ihr Ergebnis da ist. „Ergebnisse übernehmen“ schreibt zu jeder Probe den Laborauftrag mit – daraus ordnet die Projektzentrale die Prüfberichte später den Mitteilungen zu. Ein Projekt mit einem Laborauftrag bleibt wie bisher. <b>Zwei Prüfberichte für dieselben Proben</b> zählen als „strittig“ statt als Ergebnis; gingen Proben vermutlich doppelt ans Labor, rät ResultKit nicht mehr, eine Datei herauszunehmen (das würde Werte verlieren), sondern es mit dem Labor zu klären. <b>Neuere Fassung:</b> Stammt die letzte Übernahme von einer neueren ResultKit-Fassung, kannst du ansehen, aber nicht übernehmen – bitte die Seite neu laden (Strg+F5).</p>
   <h3>Neu in ResultKit 2.6.1 · 21.11.2026</h3>
   <p><b>Auftragsreferenz ohne Projektnummer:</b> Nennt die Auftragsreferenz eines Prüfberichts gar keine Projektnummer, steht am Bericht ein Hinweis („bitte prüfen, ob der Bericht zu diesem Projekt gehört“). Die Werte zählen wie bisher – nichts wird gesperrt. PlanKit zeigt diesen Hinweis künftig nicht mehr, er gehört dorthin, wo die Berichte geprüft werden. <b>Kopfband</b> oben schmaler (wie LabelKit, FotoKit und PlanKit) – mehr Platz für die Ergebnisse.</p>
   <h3>Neu in ResultKit 2.6.0 · 20.11.2026</h3>
   <p><b>Datum in der Auftragsreferenz:</b> Steht in der Auftragsreferenz eines Prüfberichts ein Datum („Ortstermin 18.11.2026“), liest ResultKit daraus keine Projektnummer mehr – bisher galt „11.2026“ als anderes Projekt, und die Werte zählten nicht. Stehen mehrere Projektnummern da, gilt die dieses Projekts. „Nach Stelle“: die Probenahmestelle steht auch bei mittlerer Fensterbreite in einer Zeile. Für BelegKit vermerkt „_Ergebnisse.json“ jetzt, welche in LabelKit stornierten Proben trotzdem einen Laborwert haben.</p>
   <h3>Neu in ResultKit 2.5.0 · 11.11.2026</h3>
   <p><b>Neue Fassung auch in anderer Einheit:</b> Gibt die neuere Fassung eines Prüfberichts (-02) einen Wert in einer anderen Einheit an als die ältere (-01) – z. B. µg/cm² statt mg/m² –, gilt jetzt trotzdem nur die neuere Fassung; bisher blieben beide Werte stehen. Umgerechnet wird dafür nichts, die Einheit bleibt wie im Bericht. Haben zwei verschiedene Berichte (andere Nummer) einen Wert für dieselbe Probe und denselben Parameter, gilt keiner, bis eine der Dateien aus „Laborergebnisse“ genommen ist – auch wenn sie verschiedene Einheiten nennen. Eine ältere Übernahme mit beiden Werten zeigt „Bitte einmal erneut übernehmen“.</p>
   <h3>Neu in ResultKit 2.4.0 · 11.11.2026</h3>
   <p><b>Chlorid genau 10 µg/cm²:</b> Ein Chloridwert von genau 10 µg/cm² (bzw. 100 mg/m²) liegt jetzt „im Bereich“ der korrosionschemisch relevanten Größenordnung (VdS 2357: 5–10 µg/cm²), nicht mehr „oberhalb“ – „oberhalb“ erst über 10. Genau 5 bleibt „im Bereich“. Die Legende zeigt „5 – 10 µg/cm²“ und „> 10 µg/cm²“. Gleich in PlanKit, FotoKit und BerichtKit. Eine in PlanKit angepasste Chlorid-Skala mit denselben Grenzen folgt derselben Regel, eine mit anderen Grenzen zählt ab ihren „ab“-Werten.</p>
   <h3>Neu in ResultKit 2.3.0 · 11.11.2026</h3>
   <p><b>Nur die LabelKit-Datei dieses Projekts:</b> ResultKit nimmt als Laborauftrag nur eine „…_Daten.json“, deren Name mit der Projektnummer beginnt – dieselbe Wahl wie LabelKit, PlanKit und FotoKit. Liegt nur die Datei eines anderen Projekts dort, lädt ResultKit nichts und sagt es in einer gelben Zeile. Einmalig kann eine Übernahme „Geändert seit der Übernahme“ zeigen, wenn bisher eine fremde oder eine ältere datierte Datei mitgezählt wurde: einmal „Erneut übernehmen“, die Werte ändern sich dadurch nicht.</p>
   <h3>Neu in ResultKit 2.2.0 · 10.11.2026</h3>
   <p><b>Welcher Prüfbericht gilt:</b> Bei mehreren Fassungen desselben Berichts (Nummer endet auf -01, -02 …) gilt die höhere Fassung – nicht mehr die zuletzt gespeicherte Datei. Verschiedene Berichte ersetzen einander nie: Haben zwei Berichte einen Wert für dieselbe Probe, siehst du beide, und „Ergebnisse übernehmen“ ist gesperrt, bis du die falsche Datei aus „Laborergebnisse“ nimmst. Ein Bericht, dessen Auftragsreferenz ein anderes Projekt nennt (auch durch einen Tippfehler), steht in der Liste, seine Werte zählen aber nicht. Weicht die Beschreibung bei allen Proben eines Berichts von LabelKit ab, fragt ResultKit vor dem Übernehmen.</p>
   <h3>Neu in ResultKit 2.1.1 · 10.11.2026</h3>
   <p><b>Dateien an zwei Orten:</b> Liegt „_Ergebnisse.json“, die LabelKit-Datei, der Plan oder „_Projekt.json“ in „_Spektron“ und zusätzlich am früheren Ort (z. B. eine kopierte Datei), gilt immer die in „_Spektron“. Eine Zeile oben nennt beide Dateien mit Datum; gelöscht wird nichts.</p>
   <h3>Neu in ResultKit 2.1.0 · 06.11.2026</h3>
   <p><b>Übersicht drucken</b> (unten links neben „Mehr …“): alle Werte auf einer A4-Seite quer – eine Zeile je Probenahmestelle mit Etage, Raum, Oberfläche, PAK, Chlorid, Asbest und Bemerkung, Bewertung in ruhigen Farben, REF und Freimessung markiert. Gedruckt wird der übernommene Stand („_Ergebnisse.json“), ohne etwas zu ändern oder abzulegen – statt des Stapels ausgedruckter Prüfberichte.</p>
   <h3>Neu in ResultKit 2.0.0 · 05.11.2026</h3>
   <p>Kopfband wie in den anderen Spektron-Apps, eine Hauptaktion unten rechts, „Mehr …“ unten links. Ruhigere Tabelle: Farbpunkte statt farbiger Pillen, Legende in einer Zeile, Probennummer klein am Wert, Zwischenzeile je Geschoss, kompakte Details. Werte, Regeln, Import, Übernahme und die Datei „_Ergebnisse.json“ sind unverändert.</p>
   <p id="rk-version-zeile" class="muted klein">ResultKit v${this.hooks.version} · liest und schreibt nur im Projektordner · keine Daten verlassen diesen Rechner</p>`;
  document.body.append(d);
  // Ablauf-Zeile in der Karte „Jetzt dran“ (E2 Variante A)
  this.ablaufZeile();
  // Das Kopfband zeichnet sich nach eigenem Takt neu (Ordnerstand, Fokus, Timer): „Weiter“ in der Fußleiste dann nachziehen
  let geplant=0;const nachziehen=()=>{if(geplant)return;geplant=requestAnimationFrame(()=>{geplant=0;this.nachRender();});};
  const band=()=>document.getElementById('mosaikLeiste');
  const beobachte=(el:HTMLElement)=>new MutationObserver(nachziehen).observe(el,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','hidden']});
  const b=band();if(b)beobachte(b);else{const warte=new MutationObserver(()=>{const x=band();if(x){warte.disconnect();beobachte(x);nachziehen();}});warte.observe(document.body,{childList:true});}
  this.nachRender();
 }
 private ablaufZeile(){
  const jetzt=document.getElementById('jetzt');if(!jetzt||document.getElementById('rk-ablauf'))return;
  const z=h('ol',{id:'rk-ablauf',class:'rk-ablauf','aria-label':'Ablauf'});
  for(const t of ['Berichte importiert','Geprüft','Übernommen'])z.append(h('li',{},t));
  jetzt.before(z);
 }

 /** Fußleiste → unsichtbarer Kartenknopf bzw. Kopfband-„Weiter“. */
 private klick(b:HTMLButtonElement){
  const a=b.dataset.aktion;if(!a||b.disabled)return;
  if(a==='kopfband'){this.kopfbandWeiter()?.click();return;}
  if(a==='start'){$('start-projekt').click();return;}
  if(a==='erlauben'){$('ordner-erlauben').click();return;}
  document.querySelector<HTMLButtonElement>(`#jetzt .jetzt-knoepfe button[data-aktion="${a}"]`)?.click();
 }
 private kopfbandWeiter(){return document.querySelector<HTMLAnchorElement>('#mosaikLeiste a.ml-weiter');}

 private mehr(knopf:HTMLElement){
  const ML=(window as unknown as {MosaikLeiste?:ML}).MosaikLeiste;if(!ML?.mehr)return;
  const projekt=this.hooks.projekt(),ansicht=this.hooks.ansicht(),druck=this.hooks.druck(),dis=(id:string)=>!!(document.getElementById(id) as HTMLButtonElement|null)?.disabled;
  const umschalten=(a:'stelle'|'art')=>document.querySelector<HTMLButtonElement>(`.u-ansicht [data-ansicht="${a}"]`)?.click();
  ML.mehr(knopf,[
   {text:'Prüfberichte zeigen',id:'rk-m-berichte',title:'Die Prüfberichte im Ordner „Laborergebnisse“ (XML/PDF, alle Parameter) und die Ablage für neue Berichte',hidden:!projekt,onclick:()=>{const b=$<HTMLDetailsElement>('berichte-block');b.open=true;b.scrollIntoView({behavior:'smooth',block:'start'});}},
   {text:'Berichte importieren …',id:'rk-m-import',title:'Prüfberichte (Eurofins-XML und PDF) in „Laborergebnisse“ ablegen – oder einfach auf die Seite ziehen',hidden:!projekt,disabled:dis('btn-import'),onclick:()=>$('btn-import').click()},
   {text:'Übersicht drucken …',id:'rk-m-drucken',title:druck.moeglich?'Ergebnisübersicht als eine A4-Seite quer drucken – alle Werte aus der übernommenen „_Ergebnisse.json“':'Erst „Ergebnisse übernehmen“ – gedruckt wird der übernommene Stand',hidden:!projekt,disabled:!druck.moeglich,onclick:()=>this.hooks.drucken()},
   {trenner:true},
   {text:(ansicht==='stelle'?'✓ ':'')+'Ansicht: Nach Stelle',id:'rk-m-stelle',title:'Eine Zeile je Probenahmestelle – PAK, Chlorid und Asbest derselben Stelle nebeneinander (gilt in diesem Browser)',hidden:!projekt,onclick:()=>umschalten('stelle')},
   {text:(ansicht==='art'?'✓ ':'')+'Ansicht: Je Probenart',id:'rk-m-art',title:'Eine Tabelle je Probenart (gilt in diesem Browser)',hidden:!projekt,onclick:()=>umschalten('art')},
   {trenner:true},
   {text:'Ordner neu einlesen',id:'rk-m-neu',title:'Projektordner neu einlesen (passiert beim Zurückkommen ins Fenster von selbst)',hidden:!projekt,disabled:dis('btn-neu'),onclick:()=>$('btn-neu').click()},
   {text:'Anderes Projekt öffnen …',id:'rk-m-projekt',title:'Projektordner wählen (z. B. „26.0123 Köln“) – zuletzt benutzte Projekte stehen oben im Kopfband',disabled:dis('btn-projekt')&&dis('start-projekt'),onclick:()=>(projekt?$('btn-projekt'):$('start-projekt')).click()},
   {trenner:true},
   {text:'Kurzanleitung',id:'rk-m-hilfe',onclick:()=>this.hilfe()},
   {text:'Version und Änderungen',id:'rk-m-version',onclick:()=>{this.hilfe();requestAnimationFrame(()=>document.getElementById('rk-aenderungen')?.scrollIntoView({block:'start'}));}},
  ]);
 }
 private hilfe(){const d=$<HTMLDialogElement>('rk-hilfe');if(!d.open)d.showModal();}

 /** Nach jedem render(): Fußleiste und Ablauf-Zeile aus dem Zustand. */
 nachRender(){
  const projekt=this.hooks.projekt(),j=this.hooks.jetzt(),busy=this.hooks.beschaeftigt();
  const haupt=$<HTMLButtonElement>('rk-haupt'),neben=$<HTMLButtonElement>('rk-neben'),stand=$('rk-stand');
  const setze=(b:HTMLButtonElement,text:string,aktion:string,disabled=false,title='')=>{b.hidden=false;if(b.textContent!==text)b.textContent=text;b.dataset.aktion=aktion;b.disabled=disabled;b.title=title;};
  neben.hidden=true;delete neben.dataset.aktion;
  const dr=$<HTMLButtonElement>('rk-drucken'),druck=projekt?this.hooks.druck():{zeigen:false,moeglich:false};dr.hidden=!(druck.zeigen&&druck.moeglich);dr.disabled=busy;
  document.body.classList.toggle('rk-ohne-projekt',!projekt);
  if(!projekt){
   const frage=!$('ordner-frage').hidden;
   if(frage)setze(haupt,'Zugriff erlauben und Projekt öffnen →','erlauben',false,'Das Projekt aus der Projektzentrale im Archivordner öffnen');
   else setze(haupt,'Projektordner öffnen →','start',$<HTMLButtonElement>('start-projekt').disabled,'Projektordner wählen (z. B. „26.0123 Köln“)');
   stand.textContent='';stand.className='rk-stand';
   this.ablauf(-1);return;
  }
  // Stand der Übernahme (der Stand der Proben steht schon in der Karte): übernommen / nicht aktuell / noch nicht
  const art=j?.art||'',text=art==='fertig'?'✓ '+(j!.titel.replace(/\s*✓\s*$/,'')):art==='geaendert'||art==='unlesbar'?'Übernahme nicht mehr aktuell':art==='uebernehmen'||art==='importiert'?'Noch nicht übernommen':art==='konflikt'||art==='neuer'?'Übernahme gesperrt':'';
  stand.textContent=text;stand.className=`rk-stand${art==='fertig'?' ok':art==='geaendert'||art==='unlesbar'||art==='konflikt'||art==='neuer'?' gelb':''}`;stand.title=this.hooks.stand();
  if(!j){haupt.hidden=true;this.ablauf(-1);return;}
  this.ablauf(ABLAUF[j.art]??1);
  const satz=(t:string)=>t.replace(/^📥\s*/,'').replace(/\s*→$/,'')+' →';
  if(j.haupt){setze(haupt,satz(j.haupt.text),j.haupt.aktion,busy&&j.haupt.aktion!=='ansehen',j.haupt.aktion==='uebernehmen'?'Schreibt die geltenden Werte nach „_Ergebnisse.json“ – erst dann sehen PlanKit, FotoKit und die Projektzentrale die Werte':'');
   if(j.neben)setze(neben,j.neben.text.replace(/^📥\s*/,''),j.neben.aktion,busy&&j.neben.aktion!=='ansehen');}
  else{
   // fertig: Hauptaktion = „Weiter“ des Kopfbands (Spiegel); Nebenaktion „Berichte importieren“
   const w=this.kopfbandWeiter();
   const wt=(w?.querySelector('strong')?.textContent||'').replace(/\s+/g,' ').trim().replace(/\s*→$/,'');   // wie PlanKit: Kopfband-„Weiter“ ohne Grundzeile
   if(w&&wt&&w.offsetParent!==null)setze(haupt,`${wt} →`,'kopfband',false,w.title||'');
   else haupt.hidden=true;
   if(j.neben)setze(neben,j.neben.text.replace(/^📥\s*/,''),j.neben.aktion,busy);
  }
 }
 private ablauf(aktiv:number){
  const z=document.getElementById('rk-ablauf');if(!z)return;z.hidden=aktiv<0;
  z.querySelectorAll('li').forEach((li,i)=>{li.classList.toggle('fertig',aktiv===2||i<aktiv);li.classList.toggle('aktiv',aktiv<2&&i===aktiv);li.setAttribute('aria-current',aktiv<2&&i===aktiv?'step':'false');});
 }
}
