#!/usr/bin/env node
// Checks design-reasoning.md: nine steps in order, each with Engine, Decision, Because and Check, and
// decisions that are values or rules rather than adjectives. Exit 0 pass, 1 fail.
import fs from 'node:fs';

export const STEPS = ['intent', 'color', 'contrast', 'brightness', 'typography', 'rhythm', 'negative space', 'motion', 'voice'];
const FIELDS = ['Engine', 'Decision', 'Because', 'Check'];
const ADJECTIVES = /^(?:(?:very|more|less|really|super|ultra)\s+)?(?:clean|modern|premium|elegant|sleek|bold|minimal|beautiful|nice|professional|polished|luxurious|stunning|fresh|good|better|balanced|generous|subtle|strong|soft)\.?$/i;

export function checkLedger(text) {
  const problems = [];
  const sections = [...text.matchAll(/^##\s+(\d+)\.\s*(.+)$/gm)].map((m, i, all) => ({
    n: Number(m[1]), title: m[2].trim().toLowerCase(), body: text.slice(m.index + m[0].length, all[i + 1]?.index ?? text.length),
  }));
  let last = 0;
  for (const [i, step] of STEPS.entries()) {
    const found = sections.find(s => s.title.startsWith(step) || s.title.includes(step));
    if (!found) { problems.push(`Step ${i + 1} (${step}) is missing.`); continue; }
    const position = sections.indexOf(found);
    if (position < last) problems.push(`Step "${step}" is out of order.`);
    last = position;
    for (const field of FIELDS) {
      const m = found.body.match(new RegExp(`^${field}:\\s*(.*)$`, 'm'));
      if (!m || !m[1].trim()) { problems.push(`Step "${step}": ${field} is empty.`); continue; }
      const value = m[1].trim();
      if (field === 'Decision' && ADJECTIVES.test(value)) problems.push(`Step "${step}": Decision "${value}" is an adjective; write a value or rule.`);
      if (field === 'Because' && ADJECTIVES.test(value)) problems.push(`Step "${step}": Because "${value}" is taste, not a fact; cite product.md, the user's words, a brand asset or a standard.`);
      if (/\b(TODO|TBD)\b|\?\?\?/.test(value) || /^<[^>]*>$/.test(value)) problems.push(`Step "${step}": ${field} is unfinished.`);
    }
    if (['color', 'contrast', 'typography', 'rhythm', 'negative space', 'motion'].includes(step)) {
      const decision = found.body.match(/^Decision:\s*(.*)$/m)?.[1] ?? '';
      if (decision && !/\d/.test(decision) && !/\bnone\b|\bnot\b|\bno\b/i.test(decision)) problems.push(`Step "${step}": Decision has no number; give the value (ratio, px, ms, OKLCH, ratio:1).`);
    }
  }
  return { pass: problems.length === 0, problems, steps: sections.length };
}

if (process.argv[1]?.endsWith('ledger-check.mjs')) {
  const file = process.argv[2] ?? 'design-reasoning.md';
  if (!fs.existsSync(file)) { console.log(`No ledger at ${file}. Write it with references/design-reasoning.md.`); process.exit(1); }
  const result = checkLedger(fs.readFileSync(file, 'utf8'));
  console.log(result.pass ? `Ledger complete: ${STEPS.length} steps in order.` : `Ledger incomplete:\n${result.problems.map(p => `  - ${p}`).join('\n')}`);
  process.exit(result.pass ? 0 : 1);
}
