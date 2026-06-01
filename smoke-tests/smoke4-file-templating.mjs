// Smoke 4: file:// path templating semantics.
// Verify: does `file://prompts/{{ticker}}.txt` substitute {{ticker}} into the PATH,
// or treat it literally?
//
// Strategy: configure a prompt path that contains a templated variable.
// - If promptfoo substitutes {{ticker}}, the path becomes file://prompts/DBS19.txt (likely missing → error)
// - If promptfoo does NOT substitute, the path stays file://prompts/{{ticker}}.txt (likely missing → error)
//
// We distinguish by checking the error message: which filename does promptfoo report as missing?

import promptfoo from 'promptfoo';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tempDir = join(tmpdir(), `smoke4-${Date.now()}`);
mkdirSync(tempDir, { recursive: true });

// Create a control file that exists with the substituted name only.
const substitutedFile = join(tempDir, 'prompt-DBS19.txt');
writeFileSync(substitutedFile, 'Stock ticker check for {{ticker}}.');
console.log(`Created control file: ${substitutedFile}`);

const testSuite = {
  providers: ['openrouter:openai/gpt-4o-mini'],
  prompts: [`file://${tempDir}/prompt-{{ticker}}.txt`],
  tests: [
    {
      vars: { ticker: 'DBS19' },
      assert: [{ type: 'contains', value: 'DBS19' }],
    },
  ],
};

let result;
let errorMsg = null;
try {
  console.log('Running promptfoo.evaluate with templated file:// path');
  result = await promptfoo.evaluate(testSuite, { maxConcurrency: 1 });
} catch (err) {
  errorMsg = err.message;
}

let templatedInPath = null;
if (errorMsg) {
  console.log('\nERROR:', errorMsg);
  if (errorMsg.includes('{{ticker}}')) {
    templatedInPath = false;
    console.log('  → promptfoo treated {{ticker}} LITERALLY in the path (no substitution)');
  } else if (errorMsg.includes('DBS19') && errorMsg.includes('prompt-DBS19')) {
    templatedInPath = true;
    console.log('  → promptfoo SUBSTITUTED {{ticker}} into the path');
  }
} else {
  console.log('\nNo error — promptfoo loaded the file successfully');
  if (result.results?.length > 0) {
    const rendered = result.results[0].prompt?.raw ?? '';
    console.log('Rendered prompt:', rendered.slice(0, 200));
    if (rendered.includes('Stock ticker check')) {
      templatedInPath = true;
      console.log('  → File contents were loaded — path was substituted to prompt-DBS19.txt');
    }
  }
}

// Cleanup
try { rmSync(tempDir, { recursive: true, force: true }); } catch {}

console.log(`\n=== Conclusion ===`);
console.log(`file:// path templating: ${templatedInPath === null ? 'INCONCLUSIVE' : templatedInPath ? 'SUBSTITUTES' : 'LITERAL'}`);

// This test is informational, not a hard pass/fail. The plan assumes LITERAL (will use a JS generator for per-test file selection).
// We pass either way but document the finding for the plan.
console.log(`\nPASS (informational): templating semantics = ${templatedInPath}`);
process.exit(0);
