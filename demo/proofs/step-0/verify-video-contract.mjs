import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../VIDEO.md", import.meta.url), "utf8");
const requiredStates = [
  "healthy",
  "poisoned",
  "issue_open",
  "bisecting",
  "suspect_found",
  "quarantining",
  "recovering",
  "resolved",
  "meta",
  "title_card",
];

const missingStates = requiredStates.filter(
  (state) => !source.includes(`\`${state}\``),
);
const totalMatch = source.match(/\*\*Total runtime: (\d+) seconds\.\*\*/);
const totalSeconds = totalMatch ? Number(totalMatch[1]) : Number.NaN;
const requiredSections = [
  "## Shot table",
  "## State storyboard",
  "## Required transition order",
  "## Honesty map",
  "SUSPECT MEMORIES",
  "Find the memory that broke your agent.",
  "Git bisect for learned state.",
];
const missingSections = requiredSections.filter((section) => !source.includes(section));

if (
  missingStates.length > 0 ||
  missingSections.length > 0 ||
  totalSeconds < 60 ||
  totalSeconds > 75
) {
  console.error(
    JSON.stringify({
      ok: false,
      totalSeconds,
      missingStates,
      missingSections,
    }, null, 2),
  );
  process.exit(1);
}

console.log(
  JSON.stringify({
    ok: true,
    totalSeconds,
    states: requiredStates,
    sections: requiredSections,
  }, null, 2),
);
