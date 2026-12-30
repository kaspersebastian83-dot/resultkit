// ResultKit – Kern ohne Browserteile (in Node testbar).
// Aus Laborauftrag (LabelKit) und Prüfberichten (Ordner „Laborergebnisse“) wird eine Übersicht je Probe:
// erwartet, Ergebnis da, nur vorläufig, offen oder nicht beauftragt. „Ergebnisse übernehmen“ schreibt daraus
// „Laborergebnisse/_Ergebnisse.json“, aus der PlanKit, FotoKit und die Projektzentrale lesen.
//
// Zusammenführen (ab 2.2, Audit K2/M1, Entscheidung 10.11.2026): gleicher Bericht (gleiche Nummer) mehrfach abgelegt → die Datei mit
// Messwerten (XML), dann endgültig vor vorläufig, sonst die neueste Datei – nur hier zählt das Dateidatum. „Gleicher Bericht“ in
// mehreren Fassungen (Eurofins: letzter Block „-01“, „-02“ …): je Probe/Parameter/Einheit endgültig vor vorläufig, dann die höhere
// Fassung. Verschiedene Berichte (andere Grundnummer) ersetzen einander nie: gleiche Probe/Parameter in zwei Berichten ist
// ein Konflikt – beide Werte bleiben sichtbar, übernommen wird nichts, bis eine Datei aus dem Ordner genommen ist. Ein Bericht,
// dessen Auftragsreferenz ein anderes Projekt nennt, steht in der Liste, seine Werte zählen nicht. Ein Bericht, von dem nichts
// übrig bleibt, gilt als ersetzt.
// Einheit (ab 2.5, Audit o41, Entscheidung 11.11.2026, Variante A): Probe + Parameter entscheiden, die Einheit nicht – eine neue
// Fassung ersetzt die ältere auch dann, wenn sie den Wert in einer anderen Einheit angibt (Eurofins wechselte zwischen mg/m² und
// µg/cm²), und zwei Grundnummern mit Werten für dieselbe Probe/Parameter sind auch in verschiedenen Einheiten ein Konflikt.
// Umgerechnet wird dafür nichts; gezeigt und weitergegeben wird die Einheit wie im Bericht.
import type {LabReport,Abweichung} from './labreport';
import {referenceLabel,mitPdfAbgleichen,abgleichHinweis,ABGLEICH,projektnummerIn} from './labreport';
import type {LabOrigin,LabSample,LaborAuftrag,Wert} from './model';

export const FORMAT='spektron-ergebnisse',VERSION=1,DATEI='_Ergebnisse.json';
const tidy=(s:unknown)=>String(s??'').normalize('NFC').replace(/\s+/g,' ').trim();
/** Probenbeschreibung vergleichbar machen. Eurofins übernimmt den Text der LabelKit-Laborübergabe wörtlich (geprüft an 15 echten
    Asbestproben, 30.10.2026 – sogar Tippfehler bleiben stehen); angeglichen werden nur Leerraum, Groß-/Kleinschreibung, Striche
    und Anführungszeichen. In BerichtKit (bericht-text.js) gleich halten. */
export const beschreibungKey=(s:unknown)=>tidy(s).toLowerCase().replace(/[\u2010-\u2015\u2212]/g,'-').replace(/[\u201E\u201C\u201D\u201A\u2018\u2019\u00AB\u00BB"']/g,'"')
 // m6 (2.2): LabelKit übergibt die Felder ungetrimmt („EG Küche , Wand“), ResultKit baut sie getrimmt nach – Leerraum um die Kommas
 // und leere Abschnitte zählen nicht. Verglichen wird nur; gespeichert und angezeigt wird der Text unverändert.
 .split(',').map(t=>t.trim()).filter(Boolean).join(', ');
/** Weicht die Beschreibung im Prüfbericht von der aus LabelKit ab? Nie bei fehlendem Text und bei Bohrkernen (andere Reihenfolge
    in der Übergabe); „Tiefe: …“ am Ende zählt nicht (LabelKit übergibt sie nur bei Bohrmehl). */
/** Lassen sich die beiden Beschreibungen überhaupt vergleichen? (beide vorhanden, kein Bohrkern) */
export const beschreibungVergleichbar=(auftrag:unknown,bericht:unknown,art='')=>!!tidy(auftrag)&&!!tidy(bericht)&&!/bohrkern/i.test(art);
export function beschreibungWeichtAb(auftrag:unknown,bericht:unknown,art=''){
 if(!beschreibungVergleichbar(auftrag,bericht,art))return false;
 const a=beschreibungKey(auftrag),b=beschreibungKey(bericht);
 return a!==b&&a.replace(/, tiefe: [^,]*$/,'')!==b;
}
/** Einheit nur in der Schreibweise angleichen, nie umrechnen: griechisches My, Leerraum um „/“, hochgestellte Zwei (ab 2.5, o41).
 *  Gleich wie `einheit` im Datenarchiv der Projektzentrale (archiv/auswertung.js) – dort gleich halten. Nur zum Vergleichen. */
export const einheitKey=(u:unknown)=>tidy(u).replace(/\u03BC/g,'\u00B5').replace(/\s*\/\s*/g,'/').replace(/m2\b/g,'m²').replace(/cm2\b/g,'cm²');
const norm=(s:unknown)=>tidy(s).toLocaleLowerCase('de').replace(/[^\p{L}\p{N}]/gu,'');
const nummer=(label:string)=>{const n=Number(label.replace(/^P/i,''));return Number.isSafeInteger(n)&&n>0?n:null;};
const auftragNr=(id:unknown)=>{const m=/^a(\d+)$/.exec(String(id||''));return m?Number(m[1]):0;};
/** „P1–P13, P20“ (wie LabelKit nrListeText). */
export function nrListeText(nrs:number[],v='P'){
 const s=[...new Set(nrs.map(Number).filter(Number.isFinite))].sort((a,b)=>a-b),teile:string[]=[];
 for(let i=0;i<s.length;){let j=i;while(j+1<s.length&&s[j+1]===s[j]+1)j++;teile.push(j>i?`${v}${s[i]}–${v}${s[j]}`:`${v}${s[i]}`);i=j+1;}
 return teile.join(', ');
}
/** „Auftrag 1“, „Aufträge 1 und 2“, „Aufträge 1, 2 und 3“ */
export const auftragWort=(nrs:number[])=>{const l=[...new Set(nrs)].sort((a,b)=>a-b);return l.length===1?`Auftrag ${l[0]}`:`Aufträge ${l.slice(0,-1).join(', ')} und ${l.at(-1)}`;};
/** Probenliste: „P1–P13“ für Probennummern, sonst wie im Bericht. */
/** ab 2.9.0: eigene Asbest-Nummern „A1–A3“ hinter den P-Nummern (wie LabelKit 5.12.0 nrListeText) */
const aNummer=(label:string)=>{const m=/^A(\d+)$/i.exec(label);const n=m?Number(m[1]):NaN;return Number.isSafeInteger(n)&&n>0?n:null;};
const probenText=(labels:string[])=>{const p=labels.filter(l=>!/^A/i.test(l)),a=labels.filter(l=>/^A/i.test(l)),nrs=p.map(nummer),as=a.map(aNummer);
 return nrs.every(n=>n!==null)&&as.every(n=>n!==null)?[nrListeText(nrs as number[]),nrListeText(as as number[],'A')].filter(Boolean).join(', '):labels.join(', ');};
/** Neutraler Satz bei „doppelt beim Labor“ (R5, Entscheidung 27.11.2026): kein Rat, eine Datei herauszunehmen. */
export function doppeltSatz(k:Konflikt){
 const d=k.doppelt!,p=probenText(k.proben),eine=k.proben.length===1;
 return `${p} (${auftragWort(d.auftraege)}) ${eine?'steht':'stehen'} in ${k.berichte.join(' und in ')} – vermutlich ${eine?'ging sie':'gingen sie'} doppelt ans Labor. `+
  `${d.weitere.map(w=>`${w.bericht} enthält auch ${probenText(w.proben)} aus ${auftragWort(w.auftraege)}`).join('; ')}; eine Datei herauszunehmen würde Werte verlieren. `+
  `Bitte mit dem Labor klären, welcher Bericht für ${p} gilt; bis dahin übernimmt ResultKit nichts.`;
}

/** Ein Prüfbericht, wie er im Ordner liegt (XML und/oder PDF gleichen Namens). */
export interface Eingang {report:LabReport;geaendert:number}
/** wertAbgleich (ab 1.6): Hauptwerte XML↔PDF – nur wenn beide Dateien vorliegen. */
/** grund/fassung (ab 2.2): Berichtsnummer ohne Fassungsblock und die Fassung (null = nicht lesbar → eigener Bericht).
 *  fremdProjekt: Auftragsreferenz nennt diese andere Projektnummer – Werte zählen nicht. konfliktMit: andere Berichte mit Werten
 *  für dieselbe Probe/Parameter/Einheit. Alles nur in der Übersicht, nicht in „_Ergebnisse.json“. */
export interface Bericht extends LabOrigin {datum?:string;proben:LabSample[];geaendert:number;hinweise:string[];ersetztDurch?:string[];ohneWerte:boolean;wertAbgleich?:{erkannt:boolean;geprueft:number;abweichend:number};
 grund:string;fassung:number|null;fremdProjekt?:string;konfliktMit?:string[]}
export type Status='ergebnis'|'vorlaeufig'|'ohneWerte'|'offen'|'nichtBeauftragt';
/** konflikt (ab 2.2): Parameter, für die zwei verschiedene Berichte einen Wert haben – alle Werte stehen in `werte`; u = Einheit
 *  des ersten Werts (ab 2.5 können die Berichte verschiedene Einheiten nennen). */
/** auftrag (ab 2.7.0): Kennung des Laborauftrags aus LabelKit (nur erwartete Proben, nur gültige). neu (ab 2.7.0): Projekt mit
 *  Laboraufträgen, Probe ohne Kennung und in keinem Prüfbericht – „noch nicht beim Labor“; bleibt erwartet und offen (R4). */
export interface Zeile {label:string;nr:number|null;ref:string;desc:string;typ?:string;art?:string;datum?:string;erwartet:boolean;status:Status;werte:(Wert&{bericht:string;vorlaeufig:boolean})[];berichte:string[];hinweise:string[];
 konflikt?:{p:string;u:string;berichte:string[]}[];auftrag?:string;neu?:true}
/** Konflikt (ab 2.2): zwei verschiedene Prüfberichte mit Werten für dieselben Proben.
 *  doppelt (ab 2.7.0, R5): die strittigen Proben gehören zu einem früheren Laborauftrag, und ein beteiligter Bericht enthält auch Proben
 *  eines späteren Auftrags – vermutlich gingen sie doppelt ans Labor; eine Datei herauszunehmen würde Werte verlieren. satz: der neutrale
 *  Text dazu (kein Rat „Datei herausnehmen“) – auch für einen anderen Konflikt, an dem ein solcher Bericht beteiligt ist. Die Sperre (K2) bleibt in jedem Fall. */
export interface Konflikt {berichte:string[];proben:string[];doppelt?:{auftraege:number[];weitere:{bericht:string;proben:string[];auftraege:number[]}[]};satz?:string}
/** Alle vergleichbaren Beschreibungen eines Berichts weichen von LabelKit ab (ab 2.2) – vor dem Übernehmen fragen. */
export interface FremdVerdacht {bericht:string;proben:number}
/** storniert (ab 1.13): Probennummern, die in LabelKit storniert sind – keine Proben mehr, nicht offen, nicht gezählt, nicht übernommen.
 *  storniertMitWert (ab 2.6): davon die, für die ein geltender Prüfbericht dieses Projekts Messwerte hat (für BelegKit, Audit Lauf 2 B1). */
/** auftraege (ab 2.7.0): Laboraufträge aus LabelKit – leer, solange keine Probe eine gültige Kennung trägt (ein Auftrag, wie bis 2.6).
 *  zaehler.strittig (ab 2.7.0, R5): Proben mit Werten aus zwei verschiedenen Berichten – zählen nicht als Ergebnis (auch nicht als vorläufig). */
export interface Uebersicht {projekt:string;auftrag:{quelle:string;proben:number;hinweise:string[]}|null;berichte:Bericht[];zeilen:Zeile[];storniert:string[];storniertMitWert:string[];konflikte:Konflikt[];fremdVerdacht:FremdVerdacht[];
 auftraege:LaborAuftrag[];zaehler:{erwartet:number|null;ergebnis:number;vorlaeufig:number;strittig:number;offen:number;nichtBeauftragt:number};hinweise:string[]}

/** Was je Probenart im Bericht stehen sollte (grob, nur für einen Hinweis – nie zum Aussortieren). */
const ERWARTET:Record<string,RegExp>={PAK:/pak|pyren|anthen|anthracen|naphthalin|chrysen|fluor|phenanthren|acenaph/i,Chlorid:/^\s*Chlorid\b/i,Asbest:/asbest/i};
/** Hinweis, wenn ein Prüfbericht eine Probe nennt, die in LabelKit storniert ist (ab 1.13). */
export function stornoHinweis(label:string,berichte:string[],mitWerten:boolean){
 const b=`Prüfbericht${berichte.length===1?'':'e'} ${berichte.join(', ')}`;
 return mitWerten?`${label} ist in LabelKit storniert – der Laborwert gehört zu keiner offenen Probe (${b}). ResultKit übernimmt ihn nicht; gilt die Probe doch, heb das Storno in LabelKit auf.`
  :`${label} ist in LabelKit storniert, steht aber im ${b} (ohne Messwerte) – gehört zu keiner offenen Probe.`;
}
const gross=(s:string)=>s.toUpperCase();
/** „2026-11-24“ → „24.11.2026“ (sonst unverändert) – Daten in Hinweisen deutsch. */
const tagDe=(iso:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');return m?`${m[3]}.${m[2]}.${m[1]}`:iso;};
const HAUPTWERT=/^\s*(?:(?:Summe|Σ)\s*16\s*EPA|Chlorid\b|Asbest)/i;
/** Wie labNumber (bewertung.ts) „1.790“ oder „1,790“ (auch „< 1.790“) – Tausenderpunkt oder Dezimalstelle? Wird nicht bewertet
 *  (2.7.1: Hinweis an der Probe; 2.10.0: „Zahl prüfen“ in Kachel, Tabelle, Filter und Druck). */
export const mehrdeutig=(r:string)=>/^[<>]?\s*[1-9]\d{0,2}[.,]\d{3}$/.test(tidy(r));
export const ZAHL_HINWEIS=/: Zahl nicht eindeutig \(/;
/** Berichtsnummer in Grundnummer und Fassung teilen (ab 2.2, Entscheidung 10.11.2026): echte Eurofins-Nummern enden auf einen
 *  Fassungsblock („AR-…-01“, „-02“); eine Änderung am Bericht gibt die nächste Fassung. Gelesen wird er nur bei Eurofins und nur
 *  als genau zwei Ziffern nach dem letzten Strich. Sonst (anderes Labor, kein Block) ist die ganze Nummer der Grund, Fassung null:
 *  der Bericht steht für sich. */
export function berichtsFassung(bericht:string,labor:string):{grund:string;fassung:number|null}{
 const t=tidy(bericht).replace(/[\u2010-\u2015\u2212]/g,'-').replace(/\s+/g,'').toUpperCase();
 const m=/eurofins/i.test(labor)?/^(.*[^-])-(\d{2})$/.exec(t):null;
 return m?{grund:m[1],fassung:Number(m[2])}:{grund:t,fassung:null};
}
/** Hinweis am Bericht, wenn die Auftragsreferenz ein anderes Projekt nennt (ab 2.2: Werte zählen nicht). */
export const fremdHinweis=(ref:string,nr:string,projekt:string)=>`Die Auftragsreferenz „${ref}“ nennt Projekt ${nr} – dieses Projekt ist ${projekt}. ResultKit übernimmt die Werte dieses Berichts nicht. `+
 `Das gilt auch, wenn nur die Auftragsreferenz einen Tippfehler hat – dann gibt es keinen zweiten Bericht zu suchen: lass sie bei Eurofins berichtigen (der berichtigte Bericht kommt als neue Fassung). Gehört der Bericht nicht hierher, nimm die Datei aus „Laborergebnisse“.`;

/** E11: Auftragsreferenz ohne jede Projektnummer (nur Hinweis, Werte zählen). */
export const ohneNummerHinweis=(ref:string,projekt:string)=>`Die Auftragsreferenz „${ref}“ nennt keine Projektnummer – bitte prüfen, ob der Bericht zu Projekt ${projekt} gehört. Die Werte zählen.`;

export function uebersicht(projekt:string,auftrag:LabReport|null,eingaenge:Eingang[]):Uebersicht{
 const hinweise:string[]=[];
 // 1. Gleicher Bericht mehrfach abgelegt → die Datei mit Messwerten (XML), dann endgültig vor vorläufig, sonst die neuere.
 //    Eine PDF allein (anderer Dateiname als die XML) verdrängt die Werte nicht, sie bleibt als PDF des Berichts genannt.
 //    Ohne Nummer zählt die Datei als eigener Bericht – ebenso eine getrennt gelesene Datei (gleichnamig, aber nicht derselbe Bericht, ab 1.14).
 const nachCode=new Map<string,Eingang>(),mitWerten=(e:Eingang)=>e.report.rows.some(row=>row.werte?.length);
 for(const e of eingaenge){const key=e.report.bericht&&!e.report.getrennt?`b:${norm(e.report.bericht)}`:`d:${e.report.quelle}`;const alt=nachCode.get(key);
  if(!alt){nachCode.set(key,e);continue;}
  const [grund,neuGilt]=mitWerten(e)!==mitWerten(alt)?['die Datei mit Messwerten',mitWerten(e)]:!e.report.vorlaeufig!==!alt.report.vorlaeufig?['der endgültige Bericht',!e.report.vorlaeufig]:['die neuere Datei',e.geaendert>=alt.geaendert];
  hinweise.push(`Prüfbericht ${e.report.bericht} liegt mehrfach im Ordner (${[alt.report.quelle,e.report.quelle].join(', ')}). Es zählt ${grund}.`);
  const [gilt,andere]=neuGilt?[e,alt]:[alt,e];
  const pdf=!mitWerten(andere)&&andere.report.sources.pdf&&!gilt.report.sources.pdf?andere.report.sources.pdf:'';
  if(!pdf){nachCode.set(key,gilt);continue;}
  // XML und PDF mit verschiedenem Dateinamen: wie gemeinsam abgelegt behandeln – auch die Hauptwerte abgleichen (ab 1.6)
  const zusammen:LabReport={...gilt.report,sources:{...gilt.report.sources,pdf},warnings:[...gilt.report.warnings]};if(gilt.report.sources.xml)mitPdfAbgleichen(zusammen,andere.report);
  nachCode.set(key,{...gilt,report:zusammen});}
 const abweichungen=new Map<Bericht,Record<string,Abweichung[]>>();
 const berichte:Bericht[]=[...nachCode.values()].map((e,i)=>{const r=e.report,id=`b${i+1}`;const b:Bericht={id,bericht:r.bericht,labor:r.labor,auftragsreferenz:r.auftragsreferenz,...(r.batch?{batch:r.batch}:{}),sources:{...r.sources},...(r.vorlaeufig?{vorlaeufig:true as const}:{}),...(r.datum?{datum:r.datum}:{}),
  proben:r.rows.map(row=>({...row,label:row.label||referenceLabel(row.ref),bericht:r.bericht,...(row.werte?{werte:row.werte.map(w=>({...w}))}:{})})),geaendert:e.geaendert,hinweise:[...new Set(r.warnings.filter(h=>!h.startsWith(ABGLEICH)))],ohneWerte:!r.rows.some(row=>row.werte?.length),
   ...(r.bericht&&!r.getrennt?berichtsFassung(r.bericht,r.labor):{grund:`?${r.quelle}`,fassung:null})};   // ohne Nummer (oder getrennt gelesen): eigener Bericht
  // Anderes Projekt (K2): wie im Import-Dialog – steht in der Liste, die Werte zählen nicht
  const nr=projektnummerIn(r.auftragsreferenz,projekt);if(projekt&&nr&&nr!==projekt){b.fremdProjekt=nr;b.hinweise.unshift(fremdHinweis(r.auftragsreferenz,nr,projekt));}
  // E11 (Audit Lauf 5): Referenz ganz ohne Projektnummer – nur ein ruhiger Hinweis, die Werte zählen (K2 unverändert). PlanKit lässt ihn weg.
  else if(projekt&&!nr&&tidy(r.auftragsreferenz))b.hinweise.push(ohneNummerHinweis(tidy(r.auftragsreferenz),projekt));
  if(r.wertAbgleich&&r.sources.xml&&r.sources.pdf){b.wertAbgleich={erkannt:r.wertAbgleich.erkannt,geprueft:r.wertAbgleich.geprueft,abweichend:0};abweichungen.set(b,r.wertAbgleich.abweichend);}
  if(b.ohneWerte)b.hinweise.push(r.sources.xml?'Der Bericht enthält keine Messwerte.':'Nur die PDF liegt vor – Messwerte kommen aus der XML. Bitte die XML des Berichts von Eurofins (EOL) ergänzen.');
  return b;});
 // 2. Je Probe/Parameter (ab 2.2; Einheit bis 2.4): innerhalb eines Berichts (gleiche Grundnummer) endgültig vor vorläufig, dann die höhere
 //    Fassung, zuletzt die neuere Datei (nur, wenn auch die Fassung nicht lesbar ist). Verschiedene Berichte ersetzen einander nie –
 //    haben zwei einen Wert für dieselbe Probe/Parameter, bleiben beide stehen (Konflikt, Übernahme gesperrt). Die Einheit gehört
 //    ab 2.5 nicht zum Schlüssel (o41): „-02“ in µg/cm² ersetzt „-01“ in mg/m²; innerhalb eines Berichts bleiben alle Einheiten
 //    eines Parameters stehen (Chlorid „µg/Probe“ und „µg/cm²“).
 //    Berichte eines anderen Projekts zählen gar nicht.
 const besser=(a:Bericht,b:Bericht)=>(a.vorlaeufig?0:1)-(b.vorlaeufig?0:1)||(a.fassung??-1)-(b.fassung??-1)||a.geaendert-b.geaendert;
 const zaehlt=berichte.filter(b=>!b.fremdProjekt),probeKey=(s:LabSample)=>s.label||norm(s.ref)||norm(s.labNr);
 const wkey=(s:LabSample,w:Wert)=>`${probeKey(s)}\u0000${tidy(w.p)}`;
 const kandidaten=new Map<string,Bericht[]>();
 for(const b of zaehlt)for(const s of b.proben)for(const w of s.werte||[]){const k=wkey(s,w),l=kandidaten.get(k)||[];if(!l.includes(b))l.push(b);kandidaten.set(k,l);}
 /** je Schlüssel die geltenden Berichte: einer, oder bei Konflikt der beste je Grundnummer */
 // In LabelKit stornierte Proben sind keine Proben: ihre Werte gehen nirgends hin, zwei Berichte dafür sperren nichts (Codex, PR #33)
 const stornoLabels=new Set((auftrag?.storniert||[]).map(gross).filter(l=>!(auftrag?.rows||[]).some(r=>gross(r.label)===l)));
 const gilt=new Map<string,Bericht[]>(),konfliktKeys=new Map<string,Bericht[]>();
 for(const [k,l] of kandidaten){const jeGrund=new Map<string,Bericht>();
  for(const b of l){const g=`${b.fassung===null?'ohne':'mit'}:${b.grund}`,alt=jeGrund.get(g);if(!alt||besser(b,alt)>0)jeGrund.set(g,b);}   // „AR-1“ ohne Block ist nicht „AR-1-01“
  const g=[...jeGrund.values()];gilt.set(k,g);if(g.length>1&&!stornoLabels.has(gross(k.split('\u0000')[0])))konfliktKeys.set(k,g);}
 for(const b of berichte){let blieb=false;const durch=new Set<string>();
  if(b.fremdProjekt)continue;   // anderes Projekt: die Karte zeigt seine Werte, sie zählen aber nirgends (nicht in Zeilen, nicht in _Ergebnisse.json)
  for(const s of b.proben){if(!s.werte)continue;s.werte=s.werte.filter(w=>{const g=gilt.get(wkey(s,w))||[];if(g.includes(b))return true;for(const x of g)durch.add(x.bericht||x.sources.xml||'');return false;});if(s.werte.length)blieb=true;}
  if(!b.ohneWerte&&!blieb){b.ersetztDurch=[...durch].filter(Boolean);b.hinweise.push(`Ersetzt durch ${b.ersetztDurch.join(', ')||'eine neuere Fassung'} – die Werte dieses Berichts gelten nicht mehr.`);}
  else if(durch.size&&b.vorlaeufig)b.hinweise.push(`Teilweise ersetzt durch ${[...durch].join(', ')}.`);}
 // Konflikte je Berichtspaar sammeln (für „Jetzt dran“, die Karten und die Sperre beim Übernehmen)
 const code=(b:Bericht)=>b.bericht||b.sources.xml||b.sources.pdf||'';
 const konfliktMap=new Map<string,Konflikt>();
 for(const [k,g] of konfliktKeys){const codes=g.map(code).sort((a,b)=>a.localeCompare(b,'de',{numeric:true})),id=codes.join('\u0000'),probe=k.split('\u0000')[0];
  const e=konfliktMap.get(id)||{berichte:codes,proben:[]};if(!e.proben.includes(probe))e.proben.push(probe);konfliktMap.set(id,e);
  for(const b of g){b.konfliktMit=[...new Set([...(b.konfliktMit||[]),...codes.filter(c=>c!==code(b))])];}}
 const konflikte:Konflikt[]=[...konfliktMap.values()].map(k=>({...k,proben:k.proben.map(p=>/^[PA]\d+$/i.test(p)?p.toUpperCase():p).sort((a,b)=>a.localeCompare(b,'de',{numeric:true}))}));
 // R5 (2.7.0): Gehören alle strittigen Proben zu einem früheren Laborauftrag und enthält ein beteiligter Bericht auch Proben eines
 // späteren Auftrags, gingen sie vermutlich doppelt ans Labor – dann ein neutraler Satz statt „Datei herausnehmen“ (würde Werte verlieren).
 const kennung=new Map((auftrag?.rows||[]).filter(r=>r.auftrag&&r.label).map(r=>[gross(r.label),auftragNr(r.auftrag)]));
 for(const k of konflikte){
  const strittig=k.proben.map(p=>kennung.get(gross(p))||0);if(!strittig.length||strittig.some(n=>!n))continue;
  const max=Math.max(...strittig),weitere:{bericht:string;proben:string[];auftraege:number[]}[]=[];
  for(const c of k.berichte){const b=berichte.find(x=>code(x)===c);if(!b)continue;
   const spaeter=[...new Set(b.proben.map(s=>gross(s.label||'')).filter(l=>l&&!k.proben.includes(l)&&(kennung.get(l)||0)>max))].sort((a,b)=>a.localeCompare(b,'de',{numeric:true}));
   if(spaeter.length)weitere.push({bericht:c,proben:spaeter,auftraege:[...new Set(spaeter.map(l=>kennung.get(l)!))].sort((a,b)=>a-b)});}
  if(weitere.length){k.doppelt={auftraege:[...new Set(strittig)].sort((a,b)=>a-b),weitere};k.satz=doppeltSatz(k);}}
 // Ist ein Bericht eines anderen Konflikts an „doppelt beim Labor“ beteiligt, hieße „Datei herausnehmen“ auch dort Werte verlieren
 // (Review 2.7.0): dann ebenfalls neutral, ohne Rat zum Herausnehmen.
 const doppeltBerichte=new Set(konflikte.filter(k=>k.doppelt).flatMap(k=>k.berichte));
 for(const k of konflikte)if(!k.satz){const mit=k.berichte.filter(c=>doppeltBerichte.has(c));if(!mit.length)continue;const p=probenText(k.proben),eine=k.proben.length===1;
  k.satz=`${p} ${eine?'steht':'stehen'} in ${k.berichte.join(' und in ')}. ${mit.join(' und ')} enthält auch Proben, die doppelt ans Labor gingen; eine Datei herauszunehmen würde Werte verlieren. `+
   `Bitte mit dem Labor klären, welcher Bericht für ${p} gilt; bis dahin übernimmt ResultKit nichts.`;}
 const neutralProben=new Set(konflikte.filter(k=>k.satz).flatMap(k=>k.proben.map(gross))),doppeltProben=new Set(konflikte.filter(k=>k.doppelt).flatMap(k=>k.proben.map(gross)));
 for(const b of berichte)if(b.konfliktMit){
  const neutral=konflikte.filter(k=>k.satz&&k.berichte.includes(code(b))),andere=b.konfliktMit.filter(c=>!neutral.some(k=>k.berichte.includes(c)));
  if(andere.length)b.hinweise.unshift(`Werte für dieselben Proben stehen auch in ${andere.join(', ')} – ein anderer Bericht, keine neue Fassung. Es gilt keiner, bis eine der Dateien aus „Laborergebnisse“ genommen ist.`);
  for(const k of neutral)b.hinweise.unshift(`Werte für ${probenText(k.proben)}${k.doppelt?` (${auftragWort(k.doppelt.auftraege)})`:''} stehen auch in ${k.berichte.filter(c=>c!==code(b)).join(', ')}${k.doppelt?' – vermutlich doppelt ans Labor':''}. Keine Datei herausnehmen (das würde Werte verlieren): Es gilt keiner, bis mit dem Labor geklärt ist, welcher Bericht gilt.`);}
 // Abweichungen XML↔PDF nur für Werte, die noch gelten (ein neuerer Bericht kann einzelne Parameter ersetzen)
 for(const [b,alle] of abweichungen){const gilt:Record<string,Abweichung[]>={};
  for(const s of b.proben){const k=norm(s.ref),a=(alle[k]||[]).filter(x=>(s.werte||[]).some(w=>tidy(w.p)===tidy(x.p)&&einheitKey(w.u)===einheitKey(x.u)));if(a.length)gilt[k]=a;}
  abweichungen.set(b,gilt);const n=Object.values(gilt).flat().length;b.wertAbgleich!.abweichend=n;
  const h=abgleichHinweis(Object.keys(gilt).map(k=>b.proben.find(s=>norm(s.ref)===k)?.ref||k),n);if(h)b.hinweise.push(h);}
 // 3. Zeilen je Probe: erwartet (LabelKit) ∪ in Berichten. In LabelKit stornierte Proben (ab 1.13) bekommen keine Zeile:
 //    nicht offen, kein Ergebnis, nicht „nicht beauftragt“ – ein Laborwert dafür wird nur gemeldet (Hinweis oben).
 const aktiv=new Set((auftrag?.rows||[]).map(r=>gross(r.label)));
 const storniert=(auftrag?.storniert||[]).filter(l=>!aktiv.has(gross(l))),istStorniert=new Set(storniert.map(gross));
 const stornoImBericht=new Map<string,{berichte:string[];werte:boolean}>();
 const zeilen=new Map<string,Zeile>();
 const zeile=(s:LabSample,erwartet:boolean)=>{const key=s.label||`?${norm(s.ref)||norm(s.labNr)}`;let z=zeilen.get(key);
  if(!z){z={label:s.label,nr:s.label?nummer(s.label):null,ref:tidy(s.ref),desc:tidy(s.desc),...(s.typ?{typ:s.typ}:{}),...(s.art?{art:tidy(s.art)}:{}),...(s.datum?{datum:s.datum}:{}),erwartet,status:'offen',werte:[],berichte:[],hinweise:[],...(erwartet&&s.auftrag?{auftrag:s.auftrag}:{})};zeilen.set(key,z);}
  return z;};
 for(const s of auftrag?.rows||[])zeile(s,true);
 const vergleich=new Map<Bericht,{n:number;ab:number}>();
 for(const b of berichte)for(const s of b.proben){
  if(b.fremdProjekt)continue;   // anderes Projekt: keine Zeilen, keine Hinweise an den Proben (steht am Bericht)
  if(s.label&&istStorniert.has(gross(s.label))){if(b.ersetztDurch)continue;   // Werte ersetzter Berichte gelten ohnehin nicht
   const e=stornoImBericht.get(gross(s.label))||{berichte:[],werte:false},code=b.bericht||b.sources.xml||b.sources.pdf||'';
   if(code&&!e.berichte.includes(code))e.berichte.push(code);e.werte||=!!s.werte?.length;stornoImBericht.set(gross(s.label),e);continue;}
  const z=zeile(s,false);
  if(!z.berichte.includes(b.bericht))z.berichte.push(b.bericht);
  // Beschreibung: Der Text aus der Laborübergabe kommt wörtlich zurück – weicht er ab, gehört der Wert evtl. zu einer anderen Stelle
  // (umnummeriert, nachträglich geändert). Nur Hinweis; berichtigt wird in LabelKit oder beim Labor, nie hier.
  if(z.erwartet&&!b.ersetztDurch&&beschreibungVergleichbar(z.desc,s.desc,z.art)){const v=vergleich.get(b)||{n:0,ab:0};v.n++;if(beschreibungWeichtAb(z.desc,s.desc,z.art))v.ab++;vergleich.set(b,v);}
  if(z.erwartet&&beschreibungWeichtAb(z.desc,s.desc,z.art))z.hinweise.push(`Beschreibung: LabelKit „${z.desc}“, Bericht ${b.bericht||b.sources.xml||b.sources.pdf||''} „${tidy(s.desc)}“ – stimmt die Zuordnung? In LabelKit oder beim Labor klären.`);
  if(!z.desc)z.desc=tidy(s.desc);if(!z.art&&s.art)z.art=tidy(s.art);
  if(z.erwartet&&z.datum&&s.datum&&z.datum!==s.datum)z.hinweise.push(`Probenahmedatum: LabelKit ${tagDe(z.datum)}, Bericht ${b.bericht} ${tagDe(s.datum)}.`);
  if(!z.datum&&s.datum)z.datum=s.datum;
  for(const a of abweichungen.get(b)?.[norm(s.ref)]||[])z.hinweise.push(`PDF zeigt einen anderen Wert – ${a.text} (Bericht ${b.bericht}). Bitte mit dem unterschriebenen PDF prüfen; berichtigen kann nur das Labor.`);
  for(const w of s.werte||[])z.werte.push({...w,bericht:b.bericht,vorlaeufig:!!b.vorlaeufig});
  // 2.7.1: „1.790“ / „1,790“ ist für die Bewertung mehrdeutig (labNumber → keine Zahl) – kein Farbpunkt, zählt nicht als auffällig. Nur sagen, nie raten.
  if(!b.ersetztDurch)for(const w of s.werte||[])if(HAUPTWERT.test(w.p)&&mehrdeutig(w.r))z.hinweise.push(`${w.p} „${tidy(w.r)}“ (Bericht ${b.bericht}): Zahl nicht eindeutig (Tausenderpunkt oder Komma?) – nicht bewertet, bitte im PDF prüfen.`);}
 // Konflikt an der Probe: welche Parameter, welche Berichte, welche Werte
 for(const z of zeilen.values()){const jeP=new Map<string,typeof z.werte>();
  for(const w of z.werte){const k=tidy(w.p);jeP.set(k,[...(jeP.get(k)||[]),w]);}   // wie der Wertschlüssel: ohne Einheit (o41)
  const strittig=[...jeP.values()].filter(l=>new Set(l.map(w=>w.bericht)).size>1);if(!strittig.length)continue;
  z.konflikt=strittig.map(l=>({p:l[0].p,u:l[0].u,berichte:[...new Set(l.map(w=>w.bericht))]}));
  // ein Satz je Probe: der Hauptwert (Σ16 EPA-PAK, Chlorid, Asbest), sonst der erste strittige Parameter, dazu die Zahl der übrigen
  const l=strittig.find(x=>HAUPTWERT.test(x[0].p))||strittig[0],rest=strittig.length-1;
  const eineEinheit=new Set(l.map(w=>einheitKey(w.u))).size===1;   // verschiedene Einheiten: je Wert mit seiner Einheit (o41)
  z.hinweise.unshift(`Zwei Prüfberichte: ${l.map(w=>`${w.bericht} „${w.r}${!eineEinheit&&w.u?` ${w.u}`:''}“`).join(', ')} (${l[0].p}${eineEinheit&&l[0].u?`, ${l[0].u}`:''}${rest?` und ${rest} weitere${rest===1?'r':''} Parameter`:''}) – es gilt keiner, bis ${neutralProben.has(gross(z.label||''))?`mit dem Labor geklärt ist, welcher Bericht gilt${doppeltProben.has(gross(z.label||''))?' (vermutlich doppelt ans Labor)':''}`:'eine der Dateien aus „Laborergebnisse“ genommen ist'}.`);}
 const fremdVerdacht:FremdVerdacht[]=[...vergleich].filter(([,v])=>v.n>0&&v.ab===v.n).map(([b,v])=>({bericht:code(b),proben:v.n}));
 for(const z of zeilen.values()){
  // Endgültig erst, wenn kein Wert der Probe mehr nur vorläufig ist (z. B. PAK endgültig, Chlorid erst vorläufig → noch vorläufig)
  const vorlaeufigeWerte=z.werte.filter(w=>w.vorlaeufig),endgueltig=z.werte.length>0&&!vorlaeufigeWerte.length;
  z.status=!z.erwartet&&auftrag?'nichtBeauftragt':z.werte.length?(endgueltig?'ergebnis':'vorlaeufig'):z.berichte.length?'ohneWerte':'offen';
  if(auftrag?.auftraege?.length&&z.erwartet&&!z.auftrag&&z.status==='offen')z.neu=true;   // R4 (2.7.0): nur das Wort; bleibt erwartet und offen
  if(z.status==='nichtBeauftragt'&&!z.werte.length)z.hinweise.push('Steht im Bericht, aber ohne Messwerte.');
  if(z.status==='nichtBeauftragt')z.hinweise.push('Nicht im Laborauftrag aus LabelKit – Probennummer prüfen.');
  if(!z.label)z.hinweise.push(`Probenreferenz „${z.ref}“ hat keine Probennummer („Probe 3“).`);
  const muster=z.typ?ERWARTET[z.typ]:undefined;
  if(muster&&z.werte.length&&!z.werte.some(w=>muster.test(w.p)))z.hinweise.push(`${z.typ} beauftragt – der Bericht enthält dazu keinen Wert.`);
  if(z.status==='vorlaeufig')z.hinweise.push(vorlaeufigeWerte.length<z.werte.length
   ?`Nur vorläufige Werte für ${[...new Set(vorlaeufigeWerte.map(w=>w.p))].join(', ')} – der endgültige Bericht fehlt dafür noch.`
   :'Nur vorläufige Werte – der endgültige Bericht fehlt noch.');}
 const liste=[...zeilen.values()].sort((a,b)=>(a.nr??1e9)-(b.nr??1e9)||a.ref.localeCompare(b.ref,'de',{numeric:true}));
 const strittig=(z:Zeile)=>!!z.konflikt?.length&&(z.status==='ergebnis'||z.status==='vorlaeufig');   // R5 (2.7.0): zählt nicht als Ergebnis
 const zahl=(s:Status)=>liste.filter(z=>z.status===s&&!strittig(z)).length;
 for(const l of storniert){const e=stornoImBericht.get(gross(l));if(e)hinweise.push(stornoHinweis(l,e.berichte,e.werte));}
 if(!auftrag)hinweise.push('Kein Laborauftrag aus LabelKit gefunden (Ordner „Laboraufträge“) – welche Proben noch fehlen, lässt sich nicht prüfen.');
 for(const b of berichte)if(b.fremdProjekt)hinweise.push(`Prüfbericht ${code(b)} nennt Projekt ${b.fremdProjekt} – seine Werte zählen hier nicht.`);
 const storniertMitWert=storniert.filter(l=>stornoImBericht.get(gross(l))?.werte);
 return {projekt,auftrag:auftrag?{quelle:auftrag.quelle,proben:auftrag.rows.length,hinweise:[...auftrag.warnings]}:null,berichte,zeilen:liste,storniert,storniertMitWert,konflikte,fremdVerdacht,
  auftraege:[...(auftrag?.auftraege||[])],
  zaehler:{erwartet:auftrag?auftrag.rows.length:null,ergebnis:zahl('ergebnis'),vorlaeufig:zahl('vorlaeufig'),strittig:liste.filter(strittig).length,offen:zahl('offen')+zahl('ohneWerte'),nichtBeauftragt:zahl('nichtBeauftragt')},hinweise};
}

/** Kurzer Stand in einem Satz, z. B. „8 von 10 Proben mit Ergebnis · 2 offen“. Mit Laboraufträgen (ab 2.7.0, R3) je Auftrag:
 *  „Auftrag 1 (14.08.): 13 von 13 ✓ · Auftrag 2 (22.08.): 5 von 8 · 3 offen · 2 neue Proben noch nicht beim Labor“. */
export function standText(u:Uebersicht){
 const je=auftragStandText(u);if(je)return je;
 const z=u.zaehler,teile:string[]=[];
 if(z.erwartet!==null)teile.push(`${z.ergebnis} von ${z.erwartet} Proben mit Ergebnis`);else teile.push(`${z.ergebnis} ${z.ergebnis===1?'Probe':'Proben'} mit Ergebnis`);
 if(z.strittig)teile.push(`${z.strittig} strittig`);if(z.vorlaeufig)teile.push(`${z.vorlaeufig} nur vorläufig`);if(z.offen)teile.push(`${z.offen} offen`);if(z.nichtBeauftragt)teile.push(`${z.nichtBeauftragt} nicht beauftragt`);
 return teile.join(' · ');
}
const tagKurz=(iso:string)=>{const m=/^\d{4}-(\d{2})-(\d{2})$/.exec(iso||'');return m?`${m[2]}.${m[1]}.`:'';};
/** Stand je Laborauftrag (ab 2.7.0) – '' ohne Aufträge (dann gilt der Satz wie bis 2.6). Gerechnet aus Kennung und Status je Zeile. */
export function auftragStandText(u:Uebersicht){
 if(!u.auftraege?.length)return '';
 const erwartet=u.zeilen.filter(z=>z.erwartet),teile:string[]=[];
 const gruppe=(titel:string,zeilen:Zeile[])=>{
  const strittig=zeilen.filter(z=>z.konflikt?.length&&(z.status==='ergebnis'||z.status==='vorlaeufig')).length;
  const e=zeilen.filter(z=>z.status==='ergebnis'&&!z.konflikt?.length).length,v=zeilen.filter(z=>z.status==='vorlaeufig'&&!z.konflikt?.length).length;
  const o=zeilen.filter(z=>z.status==='offen'||z.status==='ohneWerte').length;
  teile.push(`${titel}: ${e} von ${zeilen.length}${e===zeilen.length?' ✓':''}`);if(strittig)teile.push(`${strittig} strittig`);if(v)teile.push(`${v} nur vorläufig`);if(o)teile.push(`${o} offen`);};
 for(const a of u.auftraege){const z=erwartet.filter(x=>x.auftrag===a.id);if(z.length)gruppe(`Auftrag ${a.nr}${tagKurz(a.am)?` (${tagKurz(a.am)})`:''}`,z);}
 // Kennung ohne Eintrag in der Liste gibt es nach der Regel nicht – falls doch: nicht verschweigen
 const bekannt=new Set(u.auftraege.map(a=>a.id)),sonst=erwartet.filter(x=>x.auftrag&&!bekannt.has(x.auftrag));if(sonst.length)gruppe('Weitere Aufträge',sonst);
 const ohne=erwartet.filter(x=>!x.auftrag),neu=ohne.filter(x=>x.neu),mitBericht=ohne.filter(x=>!x.neu);
 if(mitBericht.length)gruppe('Ohne Laborauftrag in LabelKit',mitBericht);
 if(neu.length)teile.push(`${neu.length} neue Probe${neu.length===1?'':'n'} noch nicht beim Labor`);
 if(u.zaehler.nichtBeauftragt)teile.push(`${u.zaehler.nichtBeauftragt} nicht beauftragt`);
 return teile.join(' · ');
}
/** Vollständig: alle erwarteten Proben mit endgültigem Ergebnis, keine „nicht beauftragt“ – und kein Konflikt (ab 2.7.0, R5). */
export const vollstaendig=(u:Uebersicht)=>u.zaehler.erwartet!==null&&u.zaehler.erwartet>0&&u.zaehler.ergebnis===u.zaehler.erwartet&&!u.zaehler.nichtBeauftragt&&!u.konflikte?.length;

/** Dateistand, auf dem eine Übernahme beruht: ändert sich der Ordner danach, zeigen die Apps „neu prüfen“. */
export interface DateiStand {name:string;size:number;t:number}
export const standKennung=(dateien:DateiStand[])=>[...dateien].sort((a,b)=>a.name.localeCompare(b.name)).map(d=>`${d.name}|${d.size}|${d.t}`).join('\n');

/** storniertMitWert (ab 2.6, optional – Leser müssen ohne das Feld arbeiten; fehlt es, ist es unbekannt, nicht leer): in LabelKit stornierte
 *  Proben, für die ein geltender Prüfbericht Messwerte hat. Die Werte selbst stehen nie in `berichte`. Liest BelegKit (Hinweis vor der Rechnung). */
/** auftrag.proben[].auftrag (ab 2.7.0, optional – `version` bleibt 1; Plan resultkit-nachauftrag-plan.md R1/R7): Kennung des
 *  Laborauftrags aus LabelKit („a1“, „a2“ …), nur wenn sie nach LabelKits Regel gilt. Es gibt kein Feld am Bericht, keine Liste der
 *  Aufträge und kein Datum in der Datei (Datum und „wer“ stehen in der LabelKit-Datei). Lesart für alle Leser:
 *   – Keine Probe trägt eine Kennung → ein Laborauftrag, alles wie bis 2.6 (auch Dateien älterer Fassungen).
 *   – Sonst ist eine Probe ohne Kennung neu (noch nicht beim Labor); sie steht trotzdem in `offen[]`, solange kein Ergebnis da ist.
 *   – Ein Prüfbericht gehört zu den Aufträgen seiner Proben (`berichte[].proben[].label` → `auftrag.proben[].auftrag`) – gerechnet,
 *     nicht gespeichert; Proben beider Runden → beide Aufträge; ohne Probe mit Kennung → keinem Auftrag zuzuordnen. */
export interface ErgebnisDatei {format:typeof FORMAT;version:typeof VERSION;projekt:string;uebernommen:string;app:{name:'ResultKit';version:string};
 vollstaendig:boolean;stand:string;dateien:DateiStand[];storniertMitWert?:string[];auftrag:{quelle:string;proben:{label:string;typ?:string;ref:string;desc:string;surface?:LabSample['surface'];raum?:string;auftrag?:string}[]}|null;
 berichte:(LabOrigin&{datum?:string;mitteilung?:string;proben:LabSample[]})[];ersetzt:{bericht:string;durch:string[]}[];offen:string[];hinweise:string[]}

/** berichte[].mitteilung (ab 2.8.0, optional – `version` bleibt 1): Kennung der Mitteilung („m2“) aus der Projektzentrale, der jemand
 *  diesen Prüfbericht in ResultKit von Hand zugeordnet hat. Fehlt das Feld, gilt die Zuordnung nach dem Laborauftrag wie bis 2.7. Lesart
 *  für alle Leser (MITTEILUNG-JE-BERICHT v1, src/mitteilung.ts): Bericht mit gültiger Kennung → ganz in diese Mitteilung, in keine andere. */
/** Inhalt von „_Ergebnisse.json“: nur geltende Werte (ersetzte entfallen), je Bericht mit Herkunft wie in PlanKit.
 *  wahl (ab 2.8.0): Mitteilung je Bericht, von Hand gewählt ('' = keine Wahl). */
export function ergebnisDatei(u:Uebersicht,auftrag:LabReport|null,dateien:DateiStand[],app:string,jetzt=new Date(),wahl?:(b:Bericht)=>string):ErgebnisDatei{
 if(u.konflikte?.length)throw Error(konfliktText(u.konflikte));   // K2: nie Werte zweier verschiedener Berichte für dieselbe Probe weitergeben
 // Oberflächenart und Raum kennt nur LabelKit (der Prüfbericht nicht): je Probennummer an die Berichtsproben hängen,
 // damit PlanKit sie auch bei Proben aus dem Prüfbericht übernimmt (Balken am Plan, Raumbuch). Probenart ebenso, falls fehlend.
 const ausAuftrag=new Map((auftrag?.rows||[]).filter(r=>r.label).map(r=>[r.label.toUpperCase(),r]));
 // In LabelKit stornierte Proben (ab 1.13) gehen nicht an PlanKit/FotoKit – auch nicht, wenn ein Bericht noch einen Wert dafür hat (Hinweis in „hinweise“).
 const storniert=new Set((u.storniert||[]).map(gross)),istStorniert=(s:LabSample)=>!!s.label&&storniert.has(gross(s.label));
 const ergaenzt=(s:LabSample)=>{const a=s.label?ausAuftrag.get(s.label.toUpperCase()):undefined;if(!a)return {};
  return {...(!s.typ&&a.typ?{typ:a.typ}:{}),...(!s.surface&&a.surface?{surface:a.surface}:{}),...(!s.raum&&a.raum?{raum:a.raum}:{})};};
 const berichte=u.berichte.filter(b=>!b.ersetztDurch&&!b.fremdProjekt).map(b=>({id:b.id,bericht:b.bericht,labor:b.labor,auftragsreferenz:b.auftragsreferenz,...(b.batch?{batch:b.batch}:{}),sources:{...b.sources},...(b.vorlaeufig?{vorlaeufig:true as const}:{}),...(b.datum?{datum:b.datum}:{}),...(wahl&&wahl(b)?{mitteilung:wahl(b)}:{}),
  proben:b.proben.filter(s=>(!b.ohneWerte?s.werte?.length:true)&&!istStorniert(s)).map(s=>({...s,...ergaenzt(s),reportId:b.id,werte:(s.werte||[]).map(w=>({...w}))}))}));
 return {format:FORMAT,version:VERSION,projekt:u.projekt,uebernommen:jetzt.toISOString(),app:{name:'ResultKit',version:app},vollstaendig:vollstaendig(u),stand:standKennung(dateien),dateien:[...dateien],
  auftrag:auftrag?{quelle:auftrag.quelle,proben:auftrag.rows.map(r=>({label:r.label,...(r.typ?{typ:r.typ}:{}),ref:r.ref,desc:r.desc,...(r.surface?{surface:r.surface}:{}),...(r.raum?{raum:r.raum}:{}),...(r.auftrag?{auftrag:r.auftrag}:{})}))}:null,
  berichte,ersetzt:u.berichte.filter(b=>b.ersetztDurch).map(b=>({bericht:b.bericht,durch:b.ersetztDurch!})),storniertMitWert:[...(u.storniertMitWert||[])],
  offen:u.zeilen.filter(z=>z.status==='offen'||z.status==='ohneWerte').map(z=>z.label||z.ref),hinweise:[...u.hinweise,...u.zeilen.flatMap(z=>z.hinweise.map(h=>`${z.label||z.ref}: ${h}`))]};
}

/** Führt die Übernahme noch Messwerte? Ohne sie gibt es nichts zurückzunehmen. */
export const hatWerte=(d:ErgebnisDatei|null)=>!!d?.berichte.some(b=>b?.proben?.some(s=>s?.werte?.length));
/** XML-Dateien, wegen denen nichts zurückgenommen wird (2.10.1): Sie liegen noch in „Laborergebnisse“, liefern aber keine Werte – nicht
 *  lesbar (beschädigt, gesperrt) oder ein übernommener Prüfbericht, der darin jetzt ohne Messwerte steht. Ein Lesefehler ist keine
 *  Entfernung. Welcher Bericht in einer unlesbaren Datei steckt, weiß niemand: Jede sperrt. Geprüft werden die gelesenen Dateien, nicht
 *  die Übersicht: Dort kann eine neuere PDF desselben Berichts die XML ohne Werte verdrängt haben. */
export function ruecknahmeSperre(alt:ErgebnisDatei|null,eingaenge:Eingang[],xmlUnlesbar:string[]):string[]{
 const mitWerten=new Set((alt?.berichte||[]).filter(b=>b?.proben?.some(s=>s?.werte?.length)).map(b=>norm(b.bericht||'')).filter(Boolean));
 return [...new Set([...xmlUnlesbar,...eingaenge.map(e=>e.report).filter(r=>r.sources.xml&&!r.rows.some(row=>row.werte?.length)&&mitWerten.has(norm(r.bericht))).map(r=>r.sources.xml!)])];
}
export const sperreSatz=(namen:string[])=>`${namen.map(n=>`„${n}“`).join(', ')} ${namen.length===1?'liegt':'liegen'} noch in „Laborergebnisse“, aber ResultKit kann daraus keine Messwerte lesen.`;
/** Alte Werte zurücknehmen (2.10.0): Die übernommenen Prüfberichte liegen nicht mehr in „Laborergebnisse“, und kein anderer mit
 *  Messwerten ist da. Die Datei führt dann keinen Bericht mehr. Die entfallenen Berichte stehen in `ersetzt` ohne
 *  Nachfolger – daran erkennt PlanKit, dass im Plan noch ihre alten Werte stehen (zurueckgenommen). sperre: aus ruecknahmeSperre. */
export function zuruecknahme(alt:ErgebnisDatei,u:Uebersicht,auftrag:LabReport|null,dateien:DateiStand[],sperre:string[],app:string,jetzt=new Date()):ErgebnisDatei{
 if(sperre.length)throw Error(`Nicht zurückgenommen: ${sperreSatz(sperre)} Die übernommenen Werte bleiben.`);
 const neu=ergebnisDatei(u,auftrag,dateien,app,jetzt);
 if(hatWerte(neu))throw Error('Es liegen wieder Prüfberichte mit Messwerten im Ordner – bitte „Ergebnisse übernehmen“.');
 const weg=new Set([...alt.berichte.map(b=>b?.bericht),...(Array.isArray(alt.ersetzt)?alt.ersetzt:[]).map(e=>e?.bericht)].filter((b):b is string=>typeof b==='string'&&!!b.trim()));
 return {...neu,berichte:[],vollstaendig:false,ersetzt:[...weg].map(bericht=>({bericht,durch:[]}))};
}

/** Satz für die Sperre beim Übernehmen (ab 2.2). „Doppelt beim Labor“ (ab 2.7.0, R5): neutral, ohne Rat zum Herausnehmen. */
export function konfliktText(k:Konflikt[]){
 const neutral=k.filter(x=>x.satz),rest=k.filter(x=>!x.satz);
 return `Nicht übernommen: ${[...neutral.map(x=>x.satz!),...(rest.length?[`${rest.map(x=>`${x.berichte.join(' und ')} haben Werte für ${x.proben.join(', ')}`).join('; ')} – verschiedene Berichte, keine neue Fassung. `+
  'Nimm die falsche Datei aus „Laborergebnisse“, dann erneut übernehmen.']:[])].join(' ')}`;
}
/** Werte, wie sie in „_Ergebnisse.json“ stehen (Bericht, Probe, Parameter, Einheit, Ergebnis) – zum Vergleich alter Übernahmen. */
const werteKennung=(berichte:{bericht:string;proben:LabSample[]}[])=>berichte.flatMap(b=>(b.proben||[]).flatMap(s=>(s.werte||[]).map(w=>[b.bericht,s.label||norm(s.ref),tidy(w.p),tidy(w.u),tidy(w.r)].join('\u0000')))).sort().join('\n');
/** Vor ResultKit 2.2 übernommen (oder nach einer anderen Regel): die gespeicherte Datei enthält andere Werte, als die Regel jetzt
 *  schreiben würde – z. B. eine ältere Fassung, die nur wegen des Dateidatums galt, oder Werte eines anderen Projekts. Bei Konflikt
 *  false (dann zeigt „Jetzt dran“ den Konflikt). */
export function regelGeaendert(datei:ErgebnisDatei|null,u:Uebersicht):boolean{
 if(!datei||u.konflikte?.length)return false;
 const jetzt=ergebnisDatei(u,null,[],'').berichte;
 return werteKennung(datei.berichte||[])!==werteKennung(jetzt);
}
/** Vor ResultKit 1.5 übernommen: die Datei kennt Oberflächenart/Raum aus LabelKit noch nicht, der Laborauftrag hat sie aber. */
export function ohneLage(datei:ErgebnisDatei|null,auftrag:LabReport|null):boolean{
 if(!datei||!auftrag?.rows.some(r=>r.surface||r.raum))return false;
 return !(datei.auftrag?.proben||[]).some(p=>p.surface||p.raum);
}
/** Vor ResultKit 2.7.0 übernommen (oder die Kennungen in LabelKit haben sich ohne neuen Dateistand geändert): die Datei führt den
 *  Laborauftrag je Probe nicht so, wie ResultKit ihn jetzt aus LabelKit liest (Muster ohneLage). Werte ändern sich dadurch nicht. */
export function ohneAuftrag(datei:ErgebnisDatei|null,auftrag:LabReport|null):boolean{
 if(!datei||!auftrag)return false;
 const inDatei=new Map((datei.auftrag?.proben||[]).filter(p=>p&&typeof p.label==='string').map(p=>[gross(p.label),typeof p.auftrag==='string'?p.auftrag:'']));
 return auftrag.rows.some(r=>inDatei.has(gross(r.label))&&inDatei.get(gross(r.label))!==(r.auftrag||''));
}
/** Versionen wie LabelKit versionVergleich: 1 = a neuer, -1 = b neuer, 0 = gleich. */
export function versionVergleich(a:string,b:string){
 const x=String(a||'').split('.').map(n=>parseInt(n,10)||0),y=String(b||'').split('.').map(n=>parseInt(n,10)||0);
 for(let i=0;i<Math.max(x.length,y.length,3);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1;}return 0;
}
/** Versionssperre (ab 2.7.0, R6): stammt die vorhandene „_Ergebnisse.json“ von einer neueren ResultKit-Fassung (app.version) oder hat
 *  sie ein neueres Format, nennt dies die Fassung – dann nur ansehen, nie überschreiben. Sonst ''. Liest den Text selbst (auch bei
 *  einem Format, das liesErgebnisDatei ablehnt). */
export function neuereFassung(text:string|null,app:string):string{
 if(!text)return '';let o:{format?:unknown;version?:unknown;app?:{name?:unknown;version?:unknown}}|null=null;try{o=JSON.parse(text);}catch{return '';}
 if(!o||typeof o!=='object'||o.format!==FORMAT)return '';
 const v=typeof o.app?.version==='string'?o.app.version.trim():'';
 const zahl=/^\d+(?:\.\d+)*/.exec(v)?.[0]||'';   // „2.8.0-rc1“ zählt als 2.8.0
 if(zahl&&versionVergleich(zahl,app)>0)return `ResultKit ${v}`;
 if(typeof o.version==='number'&&o.version>VERSION)return `einer neueren ResultKit-Fassung (Format ${o.version})`;
 return '';
}
/** Vor ResultKit 1.10 übernommen: Asbestwerte ohne Nachweisgrenze, obwohl die Prüfberichte sie nennen (für den Asbest-Bericht nötig). */
export function ohneNwg(datei:ErgebnisDatei|null,u:Uebersicht):boolean{
 if(!datei)return false;
 // Je Wert vergleichen (Bericht, Probe, Parameter, Einheit): nur ein gespeicherter Asbestwert ohne NWG, dessen aktueller
 // Gegenpart eine NWG hat, zählt – ein Wert, für den der Bericht keine nennt, löst den Hinweis nicht immer wieder aus.
 const asbest=(w:Wert)=>/asbest/i.test(w.p),key=(bericht:string,probe:string,w:Wert)=>[bericht,probe,tidy(w.p),tidy(w.u)].join('\u0000');
 const mitNwg=new Set<string>();
 for(const z of u.zeilen)for(const w of z.werte)if(asbest(w)&&w.nwg)mitNwg.add(key(w.bericht,z.label||norm(z.ref),w));
 if(!mitNwg.size)return false;
 return datei.berichte.some(b=>b.proben.some(s=>(s.werte||[]).some(w=>asbest(w)&&!w.nwg&&mitNwg.has(key(b.bericht,s.label||norm(s.ref),w)))));
}
/** Vor ResultKit 1.13 übernommen (oder vor dem Storno, ohne dass sich der Dateistand geändert hat): die Datei führt eine Probe,
 *  die in LabelKit storniert ist – als offen, im Laborauftrag oder mit Werten für PlanKit/FotoKit. */
export function mitStorniert(datei:ErgebnisDatei|null,u:Uebersicht):boolean{
 if(!datei||!u.storniert?.length)return false;
 const st=new Set(u.storniert.map(gross)),drin=(l:unknown)=>typeof l==='string'&&st.has(gross(l));
 return (datei.offen||[]).some(drin)||(datei.auftrag?.proben||[]).some(p=>drin(p.label))||datei.berichte.some(b=>(b.proben||[]).some(s=>drin(s.label)));
}
/** Gelesene „_Ergebnisse.json“ prüfen (für ResultKit selbst und als Muster für PlanKit/FotoKit). */
export function liesErgebnisDatei(text:string):ErgebnisDatei{
 let v:unknown;try{v=JSON.parse(text);}catch{throw Error(`„${DATEI}“ ist keine gültige JSON-Datei.`);}
 const o=v as Partial<ErgebnisDatei>;
 if(!o||typeof o!=='object'||o.format!==FORMAT)throw Error(`„${DATEI}“ stammt nicht aus ResultKit.`);
 if(o.version!==VERSION)throw Error(`„${DATEI}“ hat ein unbekanntes Format (Version ${String(o.version)}) – bitte ResultKit aktualisieren.`);
 if(!Array.isArray(o.berichte)||typeof o.uebernommen!=='string'||typeof o.stand!=='string')throw Error(`„${DATEI}“ ist unvollständig.`);
 return o as ErgebnisDatei;
}
