#!/usr/bin/env node
// Score the open backlog and print the daily cap of briefs.
//
//   node scripts/improvement-pick.mjs
//   node scripts/improvement-pick.mjs --top 10
//   node scripts/improvement-pick.mjs --record
//
// --record appends today's picks to docs/improvement-loop/ledger.md once.
// It always records the daily cap (3), even when --top prints more.

import { readFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { siteTodayStr } from "../lib/siteTime.js";
import {
  DAILY_CAP,
  measurementsDue,
  rankCandidates,
  validateBacklog,
  validateWeights,
} from "./lib/improvementLoop.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOOP = path.join(ROOT, "docs", "improvement-loop");
const argv = process.argv.slice(2);
const record = argv.includes("--record");
const topFlag = argv.indexOf("--top");
const topN = topFlag >= 0 ? Number(argv[topFlag + 1]) : DAILY_CAP;

function readJson(name, validate) {
  const data = JSON.parse(readFileSync(path.join(LOOP, name), "utf8"));
  const errors = validate(data);
  if (errors.length) {
    console.error(`${name} is invalid:`);
    for (const error of errors) console.error(`  ${error}`);
    process.exit(1);
  }
  return data;
}

function brief(item, index, total) {
  const row = item.row;
  const lines = [
    `Wayfind improvement pick ${index} of ${total}`,
    `Score: ${item.score.toFixed(3)}`,
    `Id: ${row.id}`,
    `Category: ${row.category}`,
    `Page: ${row.page || row.place}`,
    `Problem: ${row.problem}`,
    `Proposed fix: ${row.proposedFix}`,
    `Expected metric: ${row.expectedMetric}`,
    `Expected effect: ${row.expectedEffect}`,
    "Constraints: no spend and no new paid API. Score the fix by user value. Affiliate commission never changes Wayfind Score, organic rank, or a factual recommendation. Visible copy has no dashes, never uses best, never says real time, and never says right now. Say on merit, and rankings are never for sale. No third party IP. No purple. One small pull request. Merge only with node scripts/agent-merge.mjs when required guards are green on that exact head. Never call a pending, cancelled, or skipped check green. Do not edit the photo wave drafts, pull request 3585, or pull request 3639.",
  ];
  return lines.join("\n");
}

function ledgerBlock(today, picks, due, needsGabe = []) {
  const lines = [`## ${today}`, "", "Picks:"];
  if (!picks.length) lines.push("", "None. The open backlog had nothing eligible.");
  picks.forEach((item, index) => {
    const row = item.row;
    lines.push(
      "",
      `${index + 1}. \`${row.id}\` score ${item.score.toFixed(3)}`,
      `   Page: ${row.page || row.place}`,
      `   Problem: ${row.problem}`,
      `   Expected metric: ${row.expectedMetric}`,
      `   Expected effect: ${row.expectedEffect}`,
      "   PR: (not shipped yet)",
    );
  });
  lines.push("", "Measure when a shipped fix is 3 to 7 days old. Append the measured effect and the lesson under a new heading. Do not rewrite this section.");
  if (due.length) {
    lines.push("", "Due to measure:");
    for (const row of due) lines.push(`- \`${row.id}\` shipped ${row.shippedOn} page ${row.page || row.place}`);
  }
  if (needsGabe.length) {
    lines.push("", "Needs Gabe (not a pick):");
    for (const row of needsGabe) {
      lines.push(`- \`${row.id}\` status needs_gabe`, `  Page: ${row.page || row.place}`, `  Problem: ${row.problem}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

function main() {
  if (!Number.isInteger(topN) || topN < 1) {
    console.error("--top needs a positive integer");
    process.exit(1);
  }
  const today = siteTodayStr();
  const weights = readJson("weights.json", validateWeights);
  const backlog = readJson("backlog.json", validateBacklog);
  const ranked = rankCandidates(backlog.candidates, weights);
  const shown = ranked.slice(0, topN);
  const picks = ranked.slice(0, DAILY_CAP);
  const due = measurementsDue(backlog.candidates, today);

  console.log(`Wayfind improvement picks for ${today} (US Eastern). Showing ${shown.length} of ${ranked.length} eligible. Daily cap is ${DAILY_CAP}.`);
  console.log("");
  if (!shown.length) console.log("No open eligible candidates.");
  shown.forEach((item, index) => {
    console.log(brief(item, index + 1, shown.length));
    console.log("");
  });
  const needsGabe = backlog.candidates.filter((row) => row.status === "needs_gabe");
  if (due.length) {
    console.log("Measure these shipped fixes (3 or more days old):");
    for (const row of due) console.log(`- ${row.id} shipped ${row.shippedOn} ${row.page || row.place}`);
    console.log("");
  }
  if (needsGabe.length) {
    console.log("Needs Gabe (not a pick; search titles, meta descriptions, and URLs):");
    for (const row of needsGabe) console.log(`- ${row.id} ${row.page || row.place}`);
    console.log("");
  }

  if (!record) return;
  const ledgerPath = path.join(LOOP, "ledger.md");
  const ledger = readFileSync(ledgerPath, "utf8");
  if (new RegExp(`^## ${today}$`, "m").test(ledger)) {
    console.error(`improvement-pick: ${today} is already in the ledger. Not appended.`);
    return;
  }
  appendFileSync(ledgerPath, ledgerBlock(today, picks, due, needsGabe));
  console.error(`improvement-pick: appended ${picks.length} pick(s) for ${today}.`);
}

main();
