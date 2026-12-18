// Pure, optional strict budgets. Evidence and verification must come from a server-owned source.
import { utcCalendarDateKey } from "./siteTime.js";
const NUM = Object.freeze({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12});
const CNT = "(\\d{1,2}|" + Object.keys(NUM).join("|") + ")";
const capCue = /\b(?:under|less than|below|no more than|max(?:imum)?(?: of)?|at most|up to|within|budget(?:\s+(?:of|is|cap))?|cap(?:\s+(?:of|at))?|(?:i|we)(?:\s+have|['’]ve got|\s+can spend))\s*[:=]?\s*$/i;
const lower = /\b(?:under|less than|below)\s*$/i;
const money = /(?:\bUSD\s*)?\$\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?!\d|[.,]\d)/gi;
const validCents = (n) => Number.isSafeInteger(n) && n >= 0;
const validCount = (n) => Number.isSafeInteger(n) && n > 0 && n <= 30;
const countOf = (x) => NUM[String(x).toLowerCase()] ?? Number(x);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (s) => typeof s === 'string' && DATE.test(s) && Number.isFinite(Date.parse(s+'T00:00:00Z')) && utcCalendarDateKey(s+'T00:00:00Z')===s;
const normalizeDollars = notes => String(notes ?? "").replace(/(?<![a-z\d$.,])((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s+(?:US dollars?|dollars?|bucks|USD)\b/gi, "$$$1");

export function parsePlanBudget(notes) {
  const s = normalizeDollars(notes);
  const out = {total:null,perPerson:null,ambiguous:false};
  for (const m of s.matchAll(money)) {
    const left=s.slice(Math.max(0,m.index-55),m.index), right=s.slice(m.index+m[0].length,m.index+m[0].length+55);
    const per=/^\s*(?:\/\s*(?:person|pp)|per\s+(?:person|head)|each|a\s+person)\b/i.test(right);
    const total=/^\s*(?:total|max(?:imum)?|all[ -]?in|for\s+(?:all|everyone|the group))\b/i.test(right);
    const unsupported=/^\s*(?:per\s+(?:adult|child|kid|day|night|vehicle|ticket)\b|(?:to|[-–—])\s*\$?\s*\d)/i.test(right);
    const foreign=/(?:\b(?:a|c|au|ca|cad|aud|nzd)|€|£)\s*$/i.test(left) && m[0].startsWith("$");
    const soft=/(?:\b(?:about|around|roughly|approximately)|~)\s*$/i.test(left);
    if (!(per || total || capCue.test(left))) continue;
    if (!capCue.test(left) && /\b(?:tickets?|admission|parking|lunch|fee|it)\s+(?:costs?|is|are)\s*$/i.test(left)) continue;
    const cents=Number(m[1].replaceAll(",",""))*100+Number((m[2]??"").padEnd(2,"0"));
    if (unsupported || foreign || soft || !validCents(cents)) {out.ambiguous=true;continue;}
    const key=per?"perPerson":"total", inclusive=!lower.test(left);
    if (out[key] && out[key].cents!==cents) {out.ambiguous=true;continue;}
    out[key]={cents,inclusive:inclusive&&(out[key]?.inclusive??true)};
  }
  if (/\b(?:under|budget|within|at most|up to)\s*(?:[:=]\s*)?(?:[€£]|(?:EUR|GBP|CAD|AUD|JPY)\b)/i.test(s)) out.ambiguous=true;
  if (!out.total && !out.perPerson && /\b(?:under|budget|within|at most|up to)\s*[:=]?\s*\$\s*\d/i.test(s)) out.ambiguous=true;
  return out;
}

export function parsePlanParty(notes) {
  const s=normalizeDollars(notes);
  const pick=(rx)=>[...new Set([...s.matchAll(rx)].map(m=>countOf(m[1])).filter(validCount))];
  const after=(tail)=>pick(new RegExp("\\b"+CNT+"\\s+"+tail+"\\b","gi"));
  const a=after("(?:adults?|grown[ -]?ups?)"), b=after("(?:kids?|child|children)");
  const t=[...new Set([...after("(?:people|persons?|guests?|of\\s+us)"),
    ...pick(new RegExp("\\b(?:family|party|group)\\s+of\\s+"+CNT+"\\b","gi"))])];
  const ageMatches=[...s.matchAll(/\b(?:kids?|child|children)\s+(?:ages|aged)\s+(\d{1,2}(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+)\d{1,2})*)\b/gi)];
  const ages=ageMatches.length===1 ? [...ageMatches[0][1].matchAll(/\d+/g)].map(m=>Number(m[0])) : [];
  const validAges=ages.length>0 && ages.every(age=>age<=17);
  let adults=a[0]??null, children=b[0]??(validAges?ages.length:null), total=t[0]??null;
  const kidsMentioned=/\b(?:kids?|children|child)\b/i.test(s);
  // A standalone age can identify another traveler without using “child” or “kid”.
  // Do not certify a smaller party when that phrasing cannot be reconciled.
  const standaloneAge = /\b(?:\d{1,3}|[a-z]+)[\s\u2010-\u2015-]+(?:years?|months?)[\s\u2010-\u2015-]+old\b/i.test(s);
  let ambiguous=standaloneAge||a.length>1||b.length>1||t.length>1||ageMatches.length>1||(validAges&&children!==ages.length);
  if (adults!==null && children===null && !kidsMentioned) children=total===null?0:total-adults;
  if (total!==null && children!==null && adults===null) adults=total-children;
  if (adults!==null && children!==null) {
    const n=adults+children;
    if (!validCount(n)||adults<0||children<0||(total!==null&&total!==n)) ambiguous=true;
    else total=n;
  }
  return {total:ambiguous?null:total,adults:ambiguous?null:adults,children:ambiguous?null:children,
    childAges:!ambiguous&&validAges&&ages.length===children?ages:[],ambiguous};
}

function sourceOk(raw) {
  try {const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port;}
  catch {return false;}
}
const exceeds=(cap,cents)=>cap!==null&&(cap.inclusive?cents>cap.cents:cents>=cap.cents);
const bas=new Set(["party","person","adult","child","vehicle"]);
const kinds=new Set(["base","tax","fee"]);
function amounts(q,party,vehicles) {
  if(!q||q.currency!=="USD"||q.verified!==true||!sourceOk(q.sourceUrl)||!Array.isArray(q.lines)||!q.lines.length||q.lines.length>20) return null;
  let total=0,adult=0,child=0,individuallyKnown=true,complete=q.complete===true;
  const types=new Set();
  if (q.fees!=="included" && q.fees!=="itemized") complete=false;
  for(const line of q.lines) {
    if(!line||!validCents(line.cents)||!kinds.has(line.kind)||!bas.has(line.basis)) return null;
    const {basis,cents}=line; types.add(line.kind);
    const qty=basis==="party"?1:basis==="person"?party?.total:basis==="adult"?party?.adults:basis==="child"?party?.children:vehicles;
    // Age-dependent prices only count with the exact children verified for the quoted band(s).
    if(basis==="child"&&qty!==0&&(!party?.childAges?.length||q.childAgesVerified!==true)) return null;
    if(basis==="party"&&cents>0&&(!validCount(party?.total)||q.partySize!==party.total)) return null;
    if((basis==="party"||basis==="vehicle")&&cents>0) individuallyKnown=false;
    if(!Number.isSafeInteger(qty)||qty<0||qty>30||(basis==="person"&&qty===0)) complete=false;
    else total+=cents*qty;
    if(basis==="person"||basis==="adult") adult+=cents;
    if(basis==="person"||basis==="child") child+=cents;
    if(![total,adult,child].every(validCents)) return null;
  }
  if(!types.has("base")||(q.fees==="itemized"&&(!types.has("tax")||!types.has("fee")))) complete=false;
  return {total,adult,child,individuallyKnown,complete};
}

export function proveOptionalPlanBudget({limits,party,required,quotes,vehicles=null}) {
  const unknown=(reason,knownCents=0,totalCents=null,missing=[])=>({verdict:"unknown",reason,knownCents,totalCents,missing});
  if(limits?.ambiguous) return unknown("ambiguous_budget");
  const cap=limits?.total??null,per=limits?.perPerson??null;
  if(!cap&&!per) return {verdict:"not_requested",knownCents:0,totalCents:null,missing:[]};
  if(party?.ambiguous || (party?.total!=null&&!validCount(party.total)) ||
     [party?.adults,party?.children].some(n=>n!=null&&(!Number.isSafeInteger(n)||n<0||n>30)) ||
     (party?.total!=null&&party.adults!=null&&party.children!=null&&party.adults+party.children!==party.total)) return unknown("ambiguous_party");
  if([cap,per].some(c=>c&&(!validCents(c.cents)||typeof c.inclusive!=="boolean"))||
     !Array.isArray(required)||!required.length||required.length>80) return unknown("missing_or_invalid_scope");
  const input=Array.isArray(quotes)?quotes:[];
  const seen=new Set(),missing=[];
  let knownCents=0,adult=0,child=0,individuallyKnown=true;
  for(const need of required) {
    if(!need||typeof need.id!=="string"||!need.id||!isDay(need.date)) return unknown("invalid_scope");
    const key=need.id+"@"+need.date;
    if(seen.has(key)) return unknown("duplicate_required_cost");
    seen.add(key);
    const matches=input.filter(q=>q?.id===need.id&&q.date===need.date);
    const q=matches.length===1?amounts(matches[0],party,vehicles):null;
    if(!q?.complete) missing.push(key);
    if(!q) continue;
    knownCents+=q.total; adult+=q.adult; child+=q.child;
    if(![knownCents,adult,child].every(validCents)) return unknown("overflow");
    individuallyKnown&&=q.individuallyKnown;
  }
  const totalCents=missing.length?null:knownCents;
  const splitKnown = individuallyKnown && validCount(party?.total) && Number.isSafeInteger(party.adults) &&
      party.adults>=0 && Number.isSafeInteger(party.children) && party.children>=0 && party.total===party.adults+party.children;
  const knownHead=splitKnown?Math.max(party.adults?adult:0,party.children?child:0):
    individuallyKnown&&validCount(party?.total)&&adult===child?adult:null;
  const averageMustExceed=per&&validCount(party?.total)&&validCents(per.cents*party.total)&&
    exceeds({cents:per.cents*party.total,inclusive:per.inclusive},knownCents);
  if(exceeds(cap,knownCents)||averageMustExceed||(knownHead!==null&&exceeds(per,knownHead))) return {verdict:"over",knownCents,totalCents,missing};
  if(missing.length||(per&&knownHead===null)) return unknown(missing.length?"unverified_costs":"per_person_allocation_unknown",knownCents,totalCents,missing);
  return {verdict:"within",knownCents,totalCents,missing};
}

// This is the notes-route boundary. A missing constraint is not a price
// warning. An explicit request without complete server-owned evidence is.
// Never infer a quote from an itinerary's display price or from model copy.
export function planDayBudgetCheck(notes, { required, quotes, vehicles } = {}) {
  const text = String(notes ?? "");
  const limits = parsePlanBudget(text);
  if (!limits.total && !limits.perPerson && !limits.ambiguous) {
    if (/\b(?:(?:a|the) completely free (?:day|trip|plan)|(?:no|zero) spend(?:ing)?)(?!\s+(?:cap|limit))\b/i.test(text)) {
      limits.total = { cents: 0, inclusive: true };
    } else if (/\b(?:budget|(?:can(?:not|'t|’t)?|could|want to) spend|under|no more than|at most|up to|less than)\s*(?:(?:of|is)\s+)?[:=]?\s*(?:[$€£]|\d+(?:[.,]\d+)?\s*(?:dollars?|bucks|USD|total|max|all[ -]?in))/i.test(text)) {
      limits.ambiguous = true;
    } else {
      return null;
    }
  }
  const { verdict } = proveOptionalPlanBudget({
    limits, party: parsePlanParty(text), required, quotes, vehicles,
  });
  return { verdict, totalLimit: limits.total, perPersonLimit: limits.perPerson };
}
