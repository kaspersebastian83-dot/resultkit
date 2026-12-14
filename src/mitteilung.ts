// Prüfberichte je Mitteilung (ab 2.8.0, Rückmeldung 09.12.2026: „klare Trennung der Ergebnisse mehrerer Mitteilungen“).
// Nur rechnen, ohne Browserteile (in Node testbar). Die Mitteilungen legt die Projektzentrale an (_Projekt.json „weitereMitteilungen“);
// ResultKit liest sie nur. Neu ist allein die Wahl von Hand je Prüfbericht – sie steht beim Übernehmen in „_Ergebnisse.json“ als
// berichte[].mitteilung („m2“), nur wenn jemand sie gewählt hat. Ohne Wahl gilt alles wie bisher.
//
// ===== MITTEILUNG-JE-BERICHT v1 – gleiche Regel in BerichtKit (bericht-mitteilung.js, filter) und Projektzentrale (mitteilungen.js,
// pruefberichteFuer); Test tests/mitteilung-berichtkit.mjs vergleicht ResultKit mit BerichtKits echtem Code =====
//  Bericht mit Wahl (Kennung einer Mitteilung, die es gibt) → ganz in diese Mitteilung, mit allen seinen Proben, in keine andere.
//  Bericht ohne Wahl → wie bis 2.7: bei Laboraufträgen in LabelKit je Probe nach dem Auftrag (Mitteilungen, denen der Auftrag
//   zugeordnet ist); ohne Laboraufträge (ein Auftrag) gehört alles zur 1. Mitteilung.
//  Probe aus LabelKit → in die Mitteilungen ihres Auftrags (ohne Aufträge: die 1.), außer jeder Prüfbericht, der sie nennt, ist von
//   Hand einer anderen Mitteilung zugeordnet; dazu in jede Mitteilung, der ein Prüfbericht mit ihr von Hand zugeordnet ist.
//  Eine Wahl, deren Mitteilung es nicht (mehr) gibt, zählt nicht (Hinweis).
import type {LaborAuftrag} from './model';

export interface MtEintrag {id:string;nr:number;auftraege:string[]}
const KENNUNG=/^m(\d+)$/;
const gross=(s:unknown)=>String(s??'').trim().toUpperCase();

/** Mitteilungen aus _Projekt.json – gültige Einträge wie in der Projektzentrale (mitteilungen.js eintraege), nach Nummer.
 *  Nur bei mindestens zwei Einträgen gibt es die Trennung (sonst []). Bei doppelter Nummer gilt der erste Eintrag (wie liste()). */
export function mitteilungenAus(pj:unknown):MtEintrag[]{
 const l=pj&&typeof pj==='object'&&Array.isArray((pj as {weitereMitteilungen?:unknown}).weitereMitteilungen)?(pj as {weitereMitteilungen:unknown[]}).weitereMitteilungen:[];
 const out:MtEintrag[]=[],nrn=new Set<number>();
 for(const e of l){
  if(!e||typeof e!=='object'||Array.isArray(e))continue;
  const x=e as {id?:unknown;nr?:unknown;auftraege?:unknown};const m=KENNUNG.exec(String(x.id??''));
  if(!m||Number(m[1])<1||!Number.isInteger(x.nr)||(x.nr as number)<1||nrn.has(x.nr as number))continue;
  nrn.add(x.nr as number);
  out.push({id:String(x.id),nr:x.nr as number,auftraege:Array.isArray(x.auftraege)?[...new Set(x.auftraege.map(a=>String(a??'').trim()).filter(Boolean))]:[]});
 }
 out.sort((a,b)=>a.nr-b.nr);
 return out.length>=2?out:[];
}

/** Eingaben der Regel: Mitteilungen, Kennung je LabelKit-Probe (nur gültige), LabelKit-Proben, geltende Berichte mit ihren Proben. */
export interface ZuordnungEingabe {ms:MtEintrag[];kennung:Map<string,string>;proben:string[];berichte:{key:string;labels:string[];hand?:string}[]}
export interface BerichtZiel {
 /** Mitteilungen, in die (Teile von) diesem Bericht gehen */ziele:string[];
 /** von Hand gewählt (gültig) */hand:string;
 /** Wahl von Hand, deren Mitteilung es nicht gibt */handUngueltig:string;
 /** Proben ohne Mitteilung (Auftrag keiner Mitteilung zugeordnet, Probe ohne Auftrag) */ohne:string[];
 /** automatisch: je Mitteilung die Proben */je:Map<string,string[]>}
export interface Zuordnung {mehrere:boolean;erste:string;berichte:Map<string,BerichtZiel>;
 /** Proben (LabelKit und aus Berichten von Hand), die in diese Mitteilung gehören */probenVon:(id:string)=>Set<string>;
 /** Proben eines Berichts, die in diese Mitteilung gehören */berichtProben:(key:string,id:string)=>string[]}

export function zuordnen(e:ZuordnungEingabe):Zuordnung{
 const ids=new Set(e.ms.map(m=>m.id)),erste=e.ms[0]?.id||'',mehrere=e.kennung.size>0;
 const kenn=(l:string)=>e.kennung.get(gross(l))||'';
 /** Mitteilungen nach dem Auftrag (ohne Wahl von Hand) */
 const basis=(l:string):string[]=>{if(!mehrere)return erste?[erste]:[];const k=kenn(l);return k?e.ms.filter(m=>m.auftraege.includes(k)).map(m=>m.id):[];};
 const berichte=new Map<string,BerichtZiel>(),jeLabel=new Map<string,{key:string;hand:string}[]>();
 for(const b of e.berichte){
  const h=b.hand&&ids.has(b.hand)?b.hand:'',labels=[...new Set(b.labels.map(gross).filter(Boolean))];
  for(const l of labels){if(!jeLabel.has(l))jeLabel.set(l,[]);jeLabel.get(l)!.push({key:b.key,hand:h});}
  if(h){berichte.set(b.key,{ziele:[h],hand:h,handUngueltig:'',ohne:[],je:new Map([[h,labels]])});continue;}
  const je=new Map<string,string[]>(),ohne:string[]=[];
  for(const l of labels){const z=basis(l);if(!z.length)ohne.push(l);for(const id of z){if(!je.has(id))je.set(id,[]);je.get(id)!.push(l);}}
  berichte.set(b.key,{ziele:e.ms.map(m=>m.id).filter(id=>je.has(id)),hand:'',handUngueltig:b.hand&&!ids.has(b.hand)?b.hand:'',ohne,je});
 }
 const probenVon=(id:string)=>{
  const out=new Set<string>();
  for(const p of e.proben.map(gross).filter(Boolean)){
   if(!basis(p).includes(id))continue;
   const in_=jeLabel.get(p)||[];
   // weg, wenn jeder Bericht, der sie nennt, von Hand einer anderen Mitteilung zugeordnet ist
   if(in_.length&&in_.every(x=>x.hand&&x.hand!==id))continue;
   out.add(p);
  }
  for(const [l,in_] of jeLabel)if(in_.some(x=>x.hand===id))out.add(l);
  return out;
 };
 const berichtProben=(key:string,id:string)=>berichte.get(key)?.je.get(id)||[];
 return {mehrere,erste,berichte,probenVon,berichtProben};
}

/** Name einer Mitteilung: „2. Mitteilung“ */
export const mtName=(ms:MtEintrag[],id:string)=>{const m=ms.find(x=>x.id===id);return m?`${m.nr}. Mitteilung`:`Mitteilung „${id}“`;};
/** Kurzer Satz zur automatischen Zuordnung eines Berichts: „nach Auftrag 2 → 2. Mitteilung“ */
export function autoText(z:BerichtZiel,ms:MtEintrag[],auftraege:LaborAuftrag[],kennung:Map<string,string>,mehrere:boolean){
 if(!mehrere)return z.ziele.length?`→ ${mtName(ms,z.ziele[0])} (ein Laborauftrag)`:'→ keiner Mitteilung';
 const nrs=[...new Set([...z.je.values()].flat().concat(z.ohne).map(l=>kennung.get(l)).filter(Boolean).map(k=>auftraege.find(a=>a.id===k)?.nr).filter((n):n is number=>!!n))].sort((a,b)=>a-b);
 const a=nrs.length?`nach ${nrs.length===1?'Auftrag':'Aufträgen'} ${nrs.join(', ')} `:'';
 if(!z.ziele.length)return `${a}→ keiner Mitteilung zugeordnet`;
 return `${a}→ ${z.ziele.map(id=>mtName(ms,id)).join(' und ')}${z.ziele.length>1?' (je nach Probe)':''}${z.ohne.length?` · ${z.ohne.join(', ')} keiner Mitteilung`:''}`;
}
