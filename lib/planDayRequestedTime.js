import { eventSessionsOnDay } from "./eventVisitFacts.js";
import { minUsefulVisitMinutes } from "./mapDecisionEngine.js";
import { floridaTimezoneForCoords } from "./ownedHours.js";
import { parseClockMinutes } from "./plannerActions.js";
import { sameDaySlots } from "./plannerSameDay.js";

const CLOCK = "(?:\\d{1,2}(?::[0-5]\\d)?\\s*(?:am|pm)|(?:[01]\\d|2[0-3]):[0-5]\\d|noon|midnight)";
const RANGE = new RegExp("\\b(?:from|between)\\s+("+CLOCK+")\\s*(?:to|through|until|and|[-–—])\\s*("+CLOCK+")\\b","gi");
const START = new RegExp("\\b(?:(?:start|arrive|head out|go)\\s+(?:at|after)|at|after)\\s+("+CLOCK+")\\b","gi");
const END = new RegExp("\\b(?:(?:done|finish|home|back|end|wrap up)\\s+by|until)\\s+("+CLOCK+")\\b","gi");
const EVENT_TIME_CONTEXT = /\b(?:ballet|show|concert|performance|play|opera|musical|fireworks|movie|screening|tour|cruise|game|match)\s*$/i;
const CONTEXT_ONLY = /\b(?:rain|weather|storm|showers|wind|heat|indoors?|outdoors?|dark|lunch|dinner|breakfast|ticket|closes?)\b[^,;.!?]{0,35}$/i;

export function parseRequestedVisitWindow(notes) {
  const input = String(notes ?? "").replace(/\b([ap])\s*\.\s*m\.?(?=\s|[,;.!?]|$)/gi,"$1m");
  const starts = new Set(), ends = new Set(), ranges = [];
  const add = (set, value) => {
    const word=String(value).trim().toLowerCase();
    const minute=word==="noon"?720:word==="midnight"?(set===ends?1440:0):parseClockMinutes(value);
    if (minute != null) set.add(minute);
  };
  const skip = m => { const context=input.slice(Math.max(0,m.index-50),m.index); return CONTEXT_ONLY.test(context) || EVENT_TIME_CONTEXT.test(context) ||
    ranges.some(([a,b]) => m.index >= a && m.index < b); };
  for (const m of input.matchAll(RANGE)) {
    if (skip(m)) continue;
    add(starts,m[1]); add(ends,m[2]); ranges.push([m.index,m.index + m[0].length]);
  }
  for (const m of input.matchAll(START)) if (!skip(m)) add(starts,m[1]);
  for (const m of input.matchAll(END)) if (!skip(m)) add(ends,m[1]);
  if (!starts.size && !ends.size) return null;
  const [startMinute=null] = starts, [endMinute=null] = ends;
  return {startMinute,endMinute,invalid:starts.size>1||ends.size>1||(startMinute!==null&&endMinute!==null&&startMinute>=endMinute)};
}

function finishForEvent(item,date,start) {
  const sessions = eventSessionsOnDay({
    start_date:item.startDate,end_date:item.endDate,start_time:item.startTime,end_time:item.endTime,
    event_status:item.eventStatus,occurrence_dates:item.occurrenceDates,closed_dates:item.closedDates,
    exception_dates:item.exceptionDates,canceled_dates:item.canceledDates,
    visit_schedule:item.visitSchedule||item.recurringSchedule,
  },date) ?? (item.startDate===date&&(!item.endDate||item.endDate===date)?[[item.startTime,item.endTime]]:[]);
  const clock = s => typeof s === "string" ? parseClockMinutes(s.replace(/^(\d{1,2}:\d{2}):\d{2}$/,"$1")) : null;
  const row = sessions.find(s=>Array.isArray(s)&&clock(s[0])===start);
  const end = clock(row?.[1]);
  return end===0&&start>0?1440:end!==null&&end>start?end:null;
}

export function planDayRequestedTiming(parsed,{readSlots=sameDaySlots}={}) {
  const value=parsed?.requestedVisitWindow;
  if (!value||value.invalid) return null;
  const {startMinute,endMinute}=value,days=new Set(parsed.dates?.days??[]);
  const timeZone=floridaTimezoneForCoords(parsed.destination?.lat,parsed.destination?.lng);
  const memo=new WeakMap();
  return {applies: date => days.has(date), slots(candidate,date,minVisitMinutes) {
    if (!candidate||!days.has(date)) return [];
    let cache=memo.get(candidate);
    if (!cache) {cache=new Map();memo.set(candidate,cache);}
    const key=date+":"+(minVisitMinutes??"");
    if (!cache.has(key)) cache.set(key,readSlots(candidate,{date,timeZone,earliestMinute:startMinute??0,minVisitMinutes}).filter(label=>{
      const minute=parseClockMinutes(label);
      if (minute===null||(startMinute!==null&&minute<startMinute)) return false;
      if (endMinute===null) return true;
      const finish=candidate.itemType==="event" ? finishForEvent(candidate,date,minute) :
        minute+Math.max(minVisitMinutes??0,minUsefulVisitMinutes({...candidate,types:candidate.tags}));
      return finish!==null&&minute<endMinute&&finish<=endMinute;
    }));
    return cache.get(key);
  }};
}

// A direct ticket inherited from a canonical event is safe for a timed stop
// only when the source itself identifies that one date and one start. A series
// or multi-session listing may still be shown with its ordinary detail link.
export function hasSingleExactTicketSession(candidate,date,label) {
  if (!candidate || candidate.itemType!=="event" || candidate.startDate!==date ||
      (candidate.endDate && candidate.endDate!==date) || candidate.selectNights ||
      (candidate.occurrenceDates?.length??0)>1) return false;
  const clock = value => typeof value==="string"?parseClockMinutes(value.replace(/^(\d{1,2}:\d{2}):\d{2}$/,"$1")):null;
  const selected=clock(label), sourceStart=clock(candidate.startTime);
  if(selected===null||sourceStart!==selected)return false;
  const sessions=eventSessionsOnDay({start_date:candidate.startDate,end_date:candidate.endDate,
    start_time:candidate.startTime,end_time:candidate.endTime,event_status:candidate.eventStatus,
    occurrence_dates:candidate.occurrenceDates,closed_dates:candidate.closedDates,
    exception_dates:candidate.exceptionDates,canceled_dates:candidate.canceledDates,
    visit_schedule:candidate.visitSchedule||candidate.recurringSchedule},date);
  return sessions===null || (Array.isArray(sessions)&&sessions.length===1&&clock(sessions[0]?.[0])===selected);
}
