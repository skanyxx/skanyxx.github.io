// After a review: `node clear-scenarios.mjs <id>...` clears these scenarios, `--all-but <id>...` all others. A cleared
// scenario shows as long as its data stays exactly as it was reviewed.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { printOf } from './templates/scenario-rules.mjs';

const file = name => join(import.meta.dirname, 'content', name);
const { scenarios } = JSON.parse(readFileSync(file('scenarios.json'), 'utf8'));
const allBut = process.argv[2] === '--all-but';
const ids = process.argv.slice(allBut ? 3 : 2);
const unknown = ids.filter(id => !scenarios.some(scenario => scenario.id === id));
if (!ids.length || unknown.length) {
  console.error(unknown.length ? `No such scenario: ${unknown.join(', ')}` : 'Usage: node clear-scenarios.mjs [--all-but] <id>...');
  process.exit(1);
}
const before = allBut ? {} : JSON.parse(readFileSync(file('cleared-scenarios.json'), 'utf8'));
const chosen = scenarios.filter(({ id }) => ids.includes(id) !== allBut);
const cleared = { ...before, ...Object.fromEntries(chosen.map(scenario => [scenario.id, printOf(scenario)])) };
writeFileSync(file('cleared-scenarios.json'), `${JSON.stringify(cleared, null, 2)}\n`);
console.log(`${Object.keys(cleared).length} of ${scenarios.length} scenarios are cleared.`);
