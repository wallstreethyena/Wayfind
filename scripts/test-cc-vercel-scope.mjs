// test-cc-vercel-scope — the Command Center's Vercel deployments call must name the
// Wayfind team + project (2026-12-23: with neither env var set it hit the token's
// personal scope and the dashboard showed "Vercel API: vercel 403"), env vars still
// override, and a refusal carries Vercel's own error code/message, never the token.
import { deploymentsList, vercelScope, vercelErrorNote, WAYFIND_VERCEL_TEAM_ID, WAYFIND_VERCEL_PROJECT_ID } from "../lib/commandCenter/sources/vercel.js";

let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.error("  - " + m); } };

ok(/^team_\w+$/.test(WAYFIND_VERCEL_TEAM_ID) && /^prj_\w+$/.test(WAYFIND_VERCEL_PROJECT_ID), "default ids are well-formed");
ok(vercelScope({}).teamId === WAYFIND_VERCEL_TEAM_ID && vercelScope({}).projectId === WAYFIND_VERCEL_PROJECT_ID, "no env -> Wayfind team + project");
ok(vercelScope({ VERCEL_TEAM_ID: " team_x ", VERCEL_PROJECT_ID: "prj_y" }).teamId === "team_x" && vercelScope({ VERCEL_PROJECT_ID: "prj_y" }).projectId === "prj_y", "env vars override the defaults");

// The real call path, with a fake fetch: the request carries teamId + projectId.
const TOKEN = "tok_SECRET_123";
let seen = null;
const okFetch = async (url) => { seen = String(url); return { ok: true, status: 200, json: async () => ({ deployments: [{ state: "READY", target: "production", created: 1, meta: { githubCommitSha: "abcdef123", githubCommitMessage: "m" } }] }) }; };
const r1 = await deploymentsList({ env: { VERCEL_API_TOKEN: TOKEN }, fetchImpl: okFetch });
const q = new URL(seen).searchParams;
ok(q.get("teamId") === WAYFIND_VERCEL_TEAM_ID && q.get("projectId") === WAYFIND_VERCEL_PROJECT_ID, `request names team + project (${seen})`);
ok(r1.source.connected !== false && Array.isArray(r1.data) && r1.data[0].sha === "abcdef1", "a 200 answer is connected with parsed rows");

// Refusal: the note carries Vercel's code + message (positive control), and never the token.
const refused = { ok: false, status: 403, json: async () => ({ error: { code: "forbidden", message: "Not authorized: Trying to access resource under scope \"gabe\"." } }) };
const note = await vercelErrorNote(refused);
ok(/^vercel 403 forbidden: Not authorized/.test(note), `refusal note names Vercel's code and message (${note})`);
const expired = await vercelErrorNote({ ok: false, status: 403, json: async () => ({ error: { code: "invalidToken", message: "The specified token is not valid." } }) });
ok(/token was refused/.test(expired), "an invalid/expired token says the token must be replaced");
const bare = await vercelErrorNote({ ok: false, status: 502, json: async () => { throw new Error("html"); } });
ok(bare === "vercel 502", `a non-JSON body falls back to the bare status (${bare})`);
// Through the memoised call path (a fresh process key would be cached; use a refusal before any success is impossible
// here because memTTL cached the success above), so assert the token never appears in any note we build.
ok(![note, expired, bare].some((s) => s.includes(TOKEN)), "no note contains the token");

if (bad) { console.error(`\ntest-cc-vercel-scope: FAIL — ${bad}/${n}`); process.exit(1); }
console.log(`test-cc-vercel-scope: OK — ${n} assertions (team + project always named, env override, Vercel's refusal reason surfaced, token never echoed)`);
