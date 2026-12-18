import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {parsePlanBudget as budget,parsePlanParty as parse,proveOptionalPlanBudget as prove,planDayBudgetCheck} from '../lib/planDayBudget.js';
assert.deepEqual(budget("a day out with my family"),{total:null,perPerson:null,ambiguous:false});
assert.deepEqual(budget("$80 total."),{total:{cents:8000,inclusive:true},perPerson:null,ambiguous:false});
assert.deepEqual(budget("under $80"),{total:{cents:8000,inclusive:false},perPerson:null,ambiguous:false});
assert.deepEqual(budget("up to $24.50 per person."),{total:null,perPerson:{cents:2450,inclusive:true},ambiguous:false});
assert.deepEqual(budget("budget of $1,099.25"),{total:{cents:109925,inclusive:true},perPerson:null,ambiguous:false});
assert.equal(budget("tickets cost $80 each").perPerson,null);
assert.equal(budget("roughly $80 total").ambiguous,true);
assert.equal(budget("under £80").ambiguous,true);
assert.equal(budget("under $80 and under $100").ambiguous,true);
assert.equal(budget("under $80 per adult").ambiguous,true);
assert.equal(budget("under $80-100").ambiguous,true);
assert.deepEqual(parse("2 adults and kids ages 7 and 10"),{total:4,adults:2,children:2,childAges:[7,10],ambiguous:false});
assert.deepEqual(parse("family of four"),{total:4,adults:null,children:null,childAges:[],ambiguous:false});
assert.deepEqual(parse("two adults"),{total:2,adults:2,children:0,childAges:[],ambiguous:false});
assert.equal(parse("two adults and kids").total,null);
assert.equal(parse("two adults and two kids, group of 5").ambiguous,true);
assert.equal(parse("two adults and two kids ages 7 and 10").childAges.length,2);
const party=parse("two adults and kids ages 7 and 10");
const date="2026-12-19",need=id=>({id,date}),required=["tickets","lunch","parking"].map(need);
const line=(cents,basis="party",kind="base")=>({cents,basis,kind});
const q=(id,lines,opts={})=>({id,date,currency:"USD",verified:true,complete:true,fees:"included",partySize:4,sourceUrl:"https://example.org/tickets",lines,...opts});
const fit=(text,quotes,opts={})=>prove({limits:budget(text),party,required,quotes,...opts});
const quotes=[q("tickets",[line(1500,"adult"),line(500,"child")],{childAgesVerified:true}),q("lunch",[line(1000,"person")]),q("parking",[line(0)])];
assert.deepEqual(fit("$80 total",quotes),{verdict:"within",knownCents:8000,totalCents:8000,missing:[]});
assert.equal(fit("under $80",quotes).verdict,"over");
assert.equal(fit("$20 per person",quotes).verdict,"over"); // four-person average is $20, individual adult price is $25.
assert.equal(fit("$25 per person",quotes).verdict,"within");
assert.equal(fit("$80 total",quotes.slice(0,2)).verdict,"unknown");
assert.equal(fit("under $80",quotes.slice(0,2)).verdict,"over"); // verified lower bound equals exclusive cap.
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0)],{verified:false})]).verdict,"unknown");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0)],{date:"2026-12-20"})]).verdict,"unknown");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0)],{sourceUrl:"http://example.org"})]).verdict,"unknown");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0)],{fees:"itemized"})]).verdict,"unknown");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0),line(0,"party","tax"),line(0,"party","fee")],{fees:"itemized"})]).verdict,"within");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0,"vehicle")])]).verdict,"unknown");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(0,"vehicle")])],{vehicles:1}).verdict,"within");
assert.equal(fit("$80 total",quotes,{party:parse("family of four")}).verdict,"unknown");
assert.equal(fit("$100 per person",[...quotes.slice(0,2),q("parking",[line(600)])]).reason,"per_person_allocation_unknown");
assert.equal(fit("$100 total",[...quotes.slice(0,2),q("parking",[line(600)])]).totalCents,8600);
assert.equal(fit("no budget",[]).verdict,"not_requested");
assert.equal(fit("$80 total",[...quotes,quotes[0]]).verdict,"unknown");
assert.equal(fit("$80 total",quotes,{required:[]}).verdict,"unknown");
assert.equal(fit("$80 total",[...quotes.slice(0,2),q("parking",[line(1)],{partySize:2})]).verdict,"unknown");
assert.equal(fit("$80 total",quotes,{required:[need("tickets"),{id:"lunch",date:"2026-02-31"}]}).verdict,"unknown");
assert.equal(fit("$25 per person",[],{required:[need("lunch")],party:parse("family of four")}).verdict,"unknown");
assert.equal(fit("$10 per person",[quotes[1]],{required:[need("lunch")],party:parse("family of four")}).verdict,"within");

const perHead = [q("tickets",[line(2800,"person")])];
for(const request of ["Two adults and my 7-year-old", "Two adults and a seven-year-old", "Two adults with my 7‑year‑old", "Two adults and a 7 year old"]) {
  const result = prove({limits:budget("$80 total"),party:parse(request),required:[need("tickets")],quotes:perHead});
  assert.equal(result.verdict,"unknown",request);
  assert.equal(result.reason,"ambiguous_party",request);
}
const exactThree = prove({limits:budget("$80 total"),party:parse("Two adults and one child aged 7"),required:[need("tickets")],quotes:perHead});
assert.equal(exactThree.verdict,"over");
assert.equal(exactThree.totalCents,8400);
assert.equal(prove({limits:budget("no budget"),party:parse("Two adults and my 7-year-old"),required:[need("tickets")],quotes:perHead}).verdict,"not_requested");

const sarasota = "Sarasota with two adults and kids ages 7 and 10, 80 dollars max including lunch and parking";
assert.equal(planDayBudgetCheck("Sarasota Saturday afternoon with my family; no budget limit"), null);
assert.equal(planDayBudgetCheck("Sarasota on the weekend, budget friendly please"), null);
assert.deepEqual(planDayBudgetCheck(sarasota), {verdict:"unknown",totalLimit:{cents:8000,inclusive:true},perPersonLimit:null});
assert.equal(planDayBudgetCheck(sarasota,{required,quotes:[q("tickets",[line(0)])]}).verdict,"unknown");
assert.equal(planDayBudgetCheck(sarasota,{required,quotes}).verdict,"within");
assert.equal(planDayBudgetCheck(sarasota,{required,quotes:[...quotes.slice(0,2),q("parking",[line(1)])]}).verdict,"over");
assert.equal(planDayBudgetCheck("Sarasota on Saturday, zero spending").totalLimit.cents,0);
assert.equal(planDayBudgetCheck("Free event and a nice dinner"),null);
assert.deepEqual(planDayBudgetCheck("We've got $80 for four people").totalLimit,{cents:8000,inclusive:true});

// Keep both response paths wired even when the recommendation feature is off.
const route = readFileSync(new URL("../app/api/plan-my-day/route.js", import.meta.url), "utf8");
const ui = readFileSync(new URL("../app/plan-my-day/ItineraryBuilder.js", import.meta.url), "utf8");
assert.match(route, /if \(notes\) \{\s*const budgetCheck = planDayBudgetCheck\(notes\);/);
assert.match(route, /return json\(withBudgetCheck\(fromCache\(hit\.v, clientIp\(req\)\), budgetCheck\)\);/);
assert.match(route, /return json\(withBudgetCheck\(withPlanRef\(out\), budgetCheck\)\);/);
assert.match(ui, /budgetUnverified: d\.budgetCheck\?\.verdict === "unknown"/);
assert.match(ui, /state\.budgetUnverified \? \(\s*<p role="note"[^>]*>We couldn’t verify that the whole plan fits your budget/);
console.log('strict optional budget fixtures passed');
