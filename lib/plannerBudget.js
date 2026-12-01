import { addDays } from "./reserveFormat.js";

export const DINNER_BUDGET_QUESTION = "What’s your budget per person?";

// Individual dinner items on the operators' own menus, matched to the exact
// Wayfind venue ID. An item price is not the price of a visit or a table.
const DINNER_MENU_EVIDENCE = Object.freeze({
  "ChIJVaGvf6gkw4gROjdp7yQzLh4": {
    city: "Parrish", checkedOn: "2026-11-30", channel: "online_ordering",
    // Ferraro's official site links directly to this location's Toast menu.
    url: "https://order.toasttab.com/online/ferraros-italian-grille-8348-us-301",
    items: [{ name: "Baked rigatoni", dollars: 15, unit: "individual_main" }],
  },
  "ChIJZW-6RgAjw4gRDVp3TtAFsaM": {
    city: "Parrish", checkedOn: "2026-11-30",
    url: "https://www.oarandiron.com/parrish",
    items: [{ name: "Oar & Iron Burger with a side", dollars: 18, unit: "individual_main" }],
  },
  "ChIJnQifTaUlw4gRnDjF9zalB1g": {
    city: "Parrish", checkedOn: "2026-11-30",
    url: "https://parrishpizza.com/menu/",
    items: [{ name: "Spaghetti and meatballs", dollars: 14.95, unit: "individual_main" }],
  },
});
const MENU_MAX_AGE_DAYS = 30;
const DINNER_TYPES = /\b(?:restaurant|food|dining|pizza|steak|seafood|sushi|taco|grill|bistro|bbq|burger)\b/i;
const PRICE_OBJECTION = /\b(?:too (?:expensive|pricey)|over (?:(?:my|our|the) )?budget|cheaper|more affordable)\b/i;
const PRICE_QUESTION = /\b(?:how much|what (?:does|would|will) .{0,45} cost|what (?:is|are) (?:the )?(?:price|prices|cost)|(?:check|compare) (?:the )?(?:price|prices|cost)|fits? (?:the |my |our )?budget)\b/i;
const DINNER_SUBJECT = /\b(?:dinner|supper|restaurant|food|entree|entrée|meal|menu)\b/i;
const AMOUNT = "[1-9]\\d{0,3}(?:\\.\\d{1,2})?";
const PER_PERSON = new RegExp("(?:^|\\s)\\$?\\s*(" + AMOUNT + ")\\s*(?:(?:dollars?|bucks)\\s+)?(?:per\\s+(?:person|guest|adult)|each|a\\s+person)\\b", "i");
const BARE_AMOUNT = new RegExp("^(?:(?:about|under|up to|max(?:imum)?|around)\\s+)?\\$?\\s*(" + AMOUNT + ")(?:\\s*(?:bucks|dollars|each|per person))?[.!?]*$", "i");
const TOTAL_AMOUNT = /\b(?:total|combined|for everyone|for the (?:group|table|party))\b/i;
const MONEY_RANGE = /\$\s*\d+(?:\.\d+)?\s*(?:to|[–—-])\s*\$?\s*\d|\b\d+(?:\.\d+)?\s*(?:to|[–—-])\s*\d+(?:\.\d+)?\s*(?:each|per\s+(?:person|guest|adult)|dollars?|bucks)\b/i;
const BARE_RANGE = /^\d+(?:\.\d+)?\s*(?:to|[–—-])\s*\d+(?:\.\d+)?[.!?]*$/i;

export function readDinnerBudgetTurn(message, history = []) {
  const text = String(message || "").trim();
  if (!text || /\b(?:book|reserve)\s+(?:me\s+)?(?:a\s+)?table\b/i.test(text)) return null;
  const last = history.at(-1);
  const askedAmount = last?.role === "assistant" && last.text.endsWith(DINNER_BUDGET_QUESTION);
  const objection = PRICE_OBJECTION.test(text);
  const priceQuestion = PRICE_QUESTION.test(text);
  const perPerson = PER_PERSON.exec(text);
  const dinner = DINNER_SUBJECT.test(text);
  if (!dinner && /\b(?:tickets?|admission|parking|hotels?|accommodation)\b/i.test(text)) return null;
  const dinnerInContext = dinner || history.some((turn) => turn.role === "user" && DINNER_SUBJECT.test(turn.text));
  const budgetRequest = /\b(?:budget|under|up to|no more than|max(?:imum)?|limit)\b/i.test(text);
  const dollarCount = (text.match(/\$\s*\d/g) || []).length;
  const ambiguous = MONEY_RANGE.test(text) || (askedAmount && BARE_RANGE.test(text))
    || dollarCount > 1 || ((dollarCount > 0 || perPerson || askedAmount) && TOTAL_AMOUNT.test(text));
  const amountMatch = !ambiguous && (perPerson || (askedAmount && BARE_AMOUNT.exec(text)));
  const amount = amountMatch ? Number(amountMatch[1]) : null;

  if (!objection && !askedAmount && !((dinnerInContext || budgetRequest) && (amount || ambiguous)) && !(dinnerInContext && priceQuestion)) return null;
  if (askedAmount && !amount && !ambiguous && !objection && !priceQuestion && !dinner) return null;
  if (!dinner && !amount && /^(?:can you )?(?:make|revise|change)\b.+\bcheaper\b/i.test(text)) return null;
  return { amount, needsAmount: !amount && (ambiguous || askedAmount || objection && !priceQuestion), ambiguous };
}

function verifiedMenuRecord(record, today) {
  return record && typeof record.url === "string" && /^https:\/\/[a-z0-9.-]+\//i.test(record.url)
    && record.checkedOn <= today && addDays(record.checkedOn, MENU_MAX_AGE_DAYS) >= today;
}

export function verifiedDinnerMenuPrice(record, today, budgetPerPerson = null) {
  if (!verifiedMenuRecord(record, today) || !Array.isArray(record.items)) return null;
  const item = record.items.filter((row) => row.unit === "individual_main" && typeof row.name === "string" && row.name.trim()
    && Number.isFinite(row.dollars) && row.dollars > 0 && (budgetPerPerson == null || row.dollars <= budgetPerPerson))
    .sort((a, b) => a.dollars - b.dollars)[0];
  return item ? { item: item.name, dollars: item.dollars, url: record.url, online: record.channel === "online_ordering" } : null;
}

export function dinnerMenuIds(city) {
  return Object.entries(DINNER_MENU_EVIDENCE).filter(([, record]) => record.city.toLowerCase() === city?.toLowerCase()).map(([id]) => id);
}

export function isDinnerCandidate(candidate) {
  return Boolean(candidate && candidate.itemType !== "event" && DINNER_TYPES.test([
    candidate.type, candidate.category, candidate.primaryType, ...(Array.isArray(candidate.tags) ? candidate.tags : []),
  ].filter(Boolean).join(" ").replace(/_/g, " ")));
}

export function dinnerBudgetPrice(candidate, today, budgetPerPerson) {
  if (!isDinnerCandidate(candidate)) return null;
  return verifiedDinnerMenuPrice(DINNER_MENU_EVIDENCE[candidate.id], today, budgetPerPerson);
}

export function dinnerMenuEvidenceUrl(id, today) {
  const record = DINNER_MENU_EVIDENCE[id];
  return verifiedMenuRecord(record, today) ? record.url : null;
}

const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export const dinnerDollars = (amount) => USD.format(amount);

export function dinnerPriceReason(price, budgetPerPerson = null) {
  const menu = price.online ? "The online ordering menu" : "The restaurant’s menu";
  const listing = menu + " lists " + price.item + " at " + dinnerDollars(price.dollars);
  return listing + (budgetPerPerson === null ? "." : ", within " + dinnerDollars(budgetPerPerson) + " for the main.")
    + " That’s before extras, tax or tip." + (price.online ? " Dine-in prices may differ." : "");
}

export function draftDinnerCandidate(days, candidates, message) {
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const dinners = days.flatMap((day) => (day.stops || []).map((stop) => ({ stop, candidate: byId.get(stop.id) })))
    .filter(({ candidate }) => isDinnerCandidate(candidate));
  const mentioned = dinners.find(({ candidate }) => message.toLowerCase().includes(candidate.name.toLowerCase()));
  return mentioned?.candidate || dinners.find(({ stop }) => /\b(?:dinner|evening|(?:[5-9]|10|11)(?::\d{2})?\s*pm)\b/i.test(stop.slotLabel || ""))?.candidate
    || (dinners.length === 1 ? dinners[0].candidate : null);
}
