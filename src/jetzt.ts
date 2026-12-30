// „Jetzt dran“: der eine nächste Schritt in ResultKit – aus dem Ordnerstand abgeleitet, ohne Browserteile (in Node testbar).
// Je Zustand höchstens ein Hauptknopf: Berichte importieren → Ergebnisse übernehmen → (übernommen, nichts zu tun) → erneut übernehmen.
import {sperreSatz} from './ergebnisse';
export type JetztArt='leer'|'warten'|'ohneWerte'|'importiert'|'uebernehmen'|'geaendert'|'unlesbar'|'fertig'|'konflikt'|'neuer';
export type Aktion='import'|'uebernehmen'|'ansehen'|'hinweise'|'berichte'|'zuruecknehmen';
export interface JetztEingabe {
 /** Zeilen der Übersicht (LabelKit-Auftrag ∪ Berichte) */proben:number;
 /** Prüfberichte im Ordner (gelesen), davon gültig: nicht ersetzt und mit Messwerten */berichte:number;gueltig:number;
 auftrag:boolean;stand:string;
 vorhanden:{stand:string;uebernommen:string;vollstaendig:boolean;
  /** übernommen vor 1.5: Oberflächenart/Raum fehlen für PlanKit */ohneLage?:boolean;
  /** übernommen vor 1.10: Nachweisgrenze der Asbestwerte fehlt */ohneNwg?:boolean;
  /** übernommen vor 1.13: führt eine in LabelKit stornierte Probe (offen, im Auftrag oder mit Werten) */mitStorniert?:boolean;
  /** übernommen vor 2.2: andere Werte, als die Regel jetzt schreibt (Fassung statt Dateidatum, andere Projekte zählen nicht) */regel?:boolean;
  /** übernommen vor 2.7: ohne den Laborauftrag je Probe aus LabelKit */ohneAuftrag?:boolean;
  /** ab 2.10: die Übernahme führt keine Messwerte (mehr) */ohneWerte?:boolean;
  /** ab 2.8: Prüfbericht seit der Übernahme von Hand einer anderen Mitteilung zugeordnet (noch nicht übernommen) */zuordnung?:boolean}|null;vorhandenFehler:string;
 /** Versionssperre (ab 2.7.0, R6): vorhandene „_Ergebnisse.json“ stammt von einer neueren Fassung („ResultKit 2.8.0“) – nur ansehen */neuer?:string;
 /** diese Fassung („2.7.0“) – für den Satz der Versionssperre */version?:string;
 /** Konflikt (ab 2.2): verschiedene Berichte mit Werten für dieselben Proben – Übernahme gesperrt. satz (ab 2.7.0): neutraler Text
  *  „doppelt beim Labor“ (R5) statt „Datei herausnehmen“ */konflikte?:{berichte:string[];proben:string[];satz?:string}[];
 /** ab 2.10.1: XML im Ordner, aus denen sich keine Werte lesen lassen – sperren „Alte Werte zurücknehmen …“ */sperre?:string[];
 /** Hinweise insgesamt (Ordner, Laborauftrag, Berichte, Proben) */hinweise:number;
 /** Gerade importierte Berichte (bis „Übernehmen“ oder „Erst ansehen“) */importiert:string[]|null;
}
export interface Knopf {aktion:Aktion;text:string}
export interface Chip {text:string;art:'warn';aktion:Aktion}
/** stand: Stand in einem Satz (standText) über dem Text zeigen */
export interface Jetzt {art:JetztArt;eyebrow:string;titel:string;text:string;stand:boolean;chips:Chip[];haupt?:Knopf;neben?:Knopf;ok:boolean}

const uhr=(t:string)=>new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const IMPORT:Knopf={aktion:'import',text:'📥 Berichte importieren'};
const ZURUECK:Knopf={aktion:'zuruecknehmen',text:'Alte Werte zurücknehmen …'};
const plural=(n:number,eins:string,mehr:string)=>`${n} ${n===1?eins:mehr}`;

export function jetztDran(e:JetztEingabe):Jetzt{
 // Der Stand (vorläufig, offen, nicht beauftragt) steht als Satz darüber – als Chip nur, was man anklicken kann.
 const chips:Chip[]=[];
 if(e.hinweise)chips.push({text:`⚠ ${plural(e.hinweise,'Hinweis','Hinweise')}`,art:'warn',aktion:'hinweise'});
 const basis={eyebrow:'Jetzt dran',chips,ok:false,stand:true};
 if(!e.gueltig){
  // 2.9.2: die übernommenen Berichte sind nicht mehr im Ordner – die Werte gelten in den anderen Apps weiter
  const gilt=!!e.vorhanden&&!e.vorhanden.ohneWerte;
  const alt=gilt?` Achtung: PlanKit, FotoKit und BerichtKit zeigen noch die Werte der Übernahme vom ${uhr(e.vorhanden!.uebernommen)}${e.neuer?', bis wieder ein Prüfbericht übernommen wird.':'. Sind die Prüfberichte absichtlich entfernt, nimm die alten Werte zurück.'}`:'';
  // 2.10.1: Die Datei ist noch da, nur nicht lesbar – das ist keine Entfernung. Ersetzen statt zurücknehmen.
  if(gilt&&!e.neuer&&e.sperre?.length){const eine=e.sperre.length===1;
   return {...basis,art:'ohneWerte',titel:eine?'XML nicht lesbar – bitte ersetzen':'XML-Dateien nicht lesbar – bitte ersetzen',
    text:`${sperreSatz(e.sperre)} Die Übernahme vom ${uhr(e.vorhanden!.uebernommen)} gilt weiter. Lade ${eine?'die XML':'die XML-Dateien'} bei Eurofins (EOL) neu herunter und ersetze ${eine?'die Datei':'sie'} im Ordner. Zurücknehmen lassen sich die Werte erst, wenn ${eine?'die Datei':'die Dateien'} absichtlich aus dem Ordner genommen ${eine?'ist':'sind'}.`,haupt:IMPORT};}
  const neben=gilt&&!e.neuer?{neben:ZURUECK}:{};   // 2.10.0; Übernahme einer neueren Fassung nie überschreiben (R6)
  if(!e.proben&&!e.berichte)return {...basis,stand:false,art:'leer',titel:'Prüfberichte importieren',text:'Noch keine Proben und keine Prüfberichte. In LabelKit im Projekt speichern oder hier die Prüfberichte (Eurofins-XML und PDF) importieren.'+alt,haupt:IMPORT,...neben};
  if(e.berichte)return {...basis,art:'ohneWerte',titel:'XML des Prüfberichts ergänzen',text:`Im Ordner liegt kein Prüfbericht mit Messwerten – die Werte kommen aus der XML (Eurofins EOL).${alt}`,haupt:IMPORT,...neben};
  return {...basis,art:'warten',titel:'Beim Labor – noch keine Prüfberichte',text:(e.auftrag?'Die Proben sind beauftragt; sobald die Prüfberichte da sind, hier importieren.':'Kein Laborauftrag aus LabelKit gefunden – Prüfberichte können trotzdem importiert werden.')+alt,haupt:IMPORT,...neben};
 }
 // R6 (2.7.0): Übernahme einer neueren Fassung – ansehen ja, nie überschreiben (auch nicht nach einem Konflikt oder mit „Erneut übernehmen“)
 if(e.neuer)return {...basis,art:'neuer',titel:'Neuere ResultKit-Fassung – bitte die Seite neu laden',
  text:`Die Übernahme in „_Ergebnisse.json“ stammt von ${e.neuer} – neuer als dieses Fenster${e.version?` (${e.version})`:''}. Ansehen geht; übernehmen nicht, damit nichts von der neueren Fassung verloren geht. Bitte die Seite neu laden (Strg+F5).`,
  haupt:{aktion:'ansehen',text:'Ergebnisse ansehen'},neben:IMPORT};
 // K2 (2.2): vor allem anderen, auch vor „Übernommen ✓“ – eine alte Übernahme kann nach der früheren Regel den falschen Bericht enthalten
 if(e.konflikte?.length){const rest=e.konflikte.filter(k=>!k.satz),proben=[...new Set(rest.flatMap(k=>k.proben))],berichte=[...new Set(rest.flatMap(k=>k.berichte))];
  return {...basis,art:'konflikt',titel:'Zwei Prüfberichte für dieselben Proben – erst klären',
   text:[...e.konflikte.filter(k=>k.satz).map(k=>k.satz!),...(rest.length?[`Für ${proben.join(', ')} stehen Werte in ${berichte.join(' und ')} – verschiedene Berichte, keine neue Fassung. Welcher gehört zu diesem Projekt? Nimm die falsche Datei aus „Laborergebnisse“ – bis dahin übernimmt ResultKit nichts.`]:[])].join(' ')+
    (e.vorhanden?' PlanKit und FotoKit zeigen noch den Stand der letzten Übernahme.':''),
   haupt:{aktion:'berichte',text:'Prüfberichte zeigen'},neben:IMPORT};}
 if(e.vorhandenFehler)return {...basis,art:'unlesbar',titel:'Ergebnisse erneut übernehmen',text:`„_Ergebnisse.json“ ist nicht lesbar: ${e.vorhandenFehler} Erneut übernehmen schreibt eine neue Datei (die alte bleibt als „_Ergebnisse.vorher.json“).`,haupt:{aktion:'uebernehmen',text:'Erneut übernehmen'},neben:IMPORT};
 // ab 2.8.0: Zuordnung Prüfbericht → Mitteilung von Hand geändert – gilt für BerichtKit und Projektzentrale erst nach dem Übernehmen
 if(e.vorhanden&&e.vorhanden.stand===e.stand&&e.vorhanden.zuordnung)
  return {...basis,art:'geaendert',titel:'Zuordnung geändert – bitte übernehmen',
   text:'Du hast Prüfberichte einer anderen Mitteilung zugeordnet. BerichtKit und die Projektzentrale sehen das erst nach dem Übernehmen. Werte ändern sich dadurch nicht.',
   haupt:{aktion:'uebernehmen',text:'Erneut übernehmen'},neben:IMPORT};
 if(e.vorhanden&&e.vorhanden.stand===e.stand&&(e.vorhanden.ohneLage||e.vorhanden.ohneNwg||e.vorhanden.mitStorniert||e.vorhanden.regel||e.vorhanden.ohneAuftrag)){
  const neu=[e.vorhanden.ohneLage?'Oberflächenart und Raum aus LabelKit gehen mit an PlanKit (Balken am Plan, Raumbuch)':'',
   e.vorhanden.ohneNwg?'Asbestwerte tragen die Nachweisgrenze aus dem Prüfbericht (0,001 % / 0,1 % / 1 %)':'',
   e.vorhanden.mitStorniert?'in LabelKit stornierte Proben zählen nicht mehr als offen und gehen nicht an PlanKit und FotoKit':'',
   e.vorhanden.ohneAuftrag?'zu jeder Probe steht der Laborauftrag aus LabelKit (für die Mitteilungen in der Projektzentrale)':'',
   e.vorhanden.regel?'bei mehreren Fassungen eines Prüfberichts gilt die höhere Fassung (-02 vor -01) – auch wenn sie die Werte in einer anderen Einheit angibt –, nicht mehr die zuletzt gespeicherte Datei, und Berichte eines anderen Projekts zählen nicht mit':''].filter(Boolean).join('; ');
  return {...basis,art:'geaendert',titel:'Bitte einmal erneut übernehmen',
   text:'Neu: '+neu+'. Die Übernahme vom '+uhr(e.vorhanden.uebernommen)+' enthält das noch nicht – '+(e.vorhanden.regel?'dabei ändern sich übernommene Werte – bitte die Übersicht vorher ansehen.':e.vorhanden.mitStorniert?'die Werte der übrigen Proben ändern sich dadurch nicht.':'Werte ändern sich dadurch nicht.'),haupt:{aktion:'uebernehmen',text:'Erneut übernehmen'},neben:IMPORT};}
 if(e.vorhanden&&e.vorhanden.stand===e.stand)
  return {...basis,art:'fertig',eyebrow:'Übernommen',ok:true,titel:`Übernommen am ${uhr(e.vorhanden.uebernommen)} ✓`,
   text:e.vorhanden.vollstaendig?'PlanKit und FotoKit verwenden diesen Stand.':'Zwischenstand – kommen weitere Berichte, einfach importieren und erneut übernehmen.',neben:IMPORT};
 if(e.importiert?.length&&!e.hinweise)
  return {...basis,art:'importiert',eyebrow:'Importiert',titel:`${e.importiert.join(', ')} eingelesen`,text:'Keine Hinweise. Jetzt übernehmen? PlanKit und FotoKit sehen die Werte erst danach.',
   haupt:{aktion:'uebernehmen',text:'Ergebnisse übernehmen'},neben:{aktion:'ansehen',text:'Erst ansehen'}};
 if(e.vorhanden)return {...basis,art:'geaendert',titel:'Geändert seit der Übernahme – bitte erneut übernehmen',
  text:`Übernommen am ${uhr(e.vorhanden.uebernommen)}; seitdem haben sich Prüfberichte oder der Laborauftrag geändert. PlanKit und FotoKit zeigen noch den alten Stand.`,haupt:{aktion:'uebernehmen',text:'Erneut übernehmen'},neben:IMPORT};
 return {...basis,art:'uebernehmen',titel:'Ergebnisse prüfen und übernehmen',text:'Noch nicht übernommen – PlanKit und FotoKit sehen die Werte erst danach.',haupt:{aktion:'uebernehmen',text:'Ergebnisse übernehmen'},neben:IMPORT};
}
