// Smoke 1: mixed-provider matrix expansion.
// Verify: providers: [openrouter:gpt-4o-mini, openrouter:claude-3-5-haiku] expands to 2 cells,
// each cell carries the correct provider id.

import promptfoo from 'promptfoo';

const testSuite = {
  providers: [
    'openrouter:openai/gpt-4o-mini',
    'openrouter:anthropic/claude-3-5-haiku',
  ],
  prompts: ['Say hi in exactly one word, all lowercase.'],
  tests: [
    {
      vars: {},
      assert: [{ type: 'javascript', value: 'output.length > 0 && output.length < 20' }],
    },
  ],
};

console.log('Running promptfoo.evaluate with 2 providers x 1 prompt x 1 test = 2 cells expected');
const summary = await promptfoo.evaluate(testSuite, { maxConcurrency: 1 });

console.log('\n=== Results ===');
console.log(`total cells: ${summary.results.length}`);

const providers = summary.results.map(r => r.provider?.id ?? '(no provider)');
console.log('providers seen:', providers);

const distinct = new Set(providers);
const expected = new Set(['openrouter:openai/gpt-4o-mini', 'openrouter:anthropic/claude-3-5-haiku']);

const pass =
  summary.results.length === 2 &&
  distinct.size === 2 &&
  [...expected].every(p => distinct.has(p));

console.log(`\n${pass ? 'PASS' : 'FAIL'}: mixed-provider matrix expansion`);
if (!pass) {
  console.log('  expected providers:', [...expected]);
  console.log('  got providers:', [...distinct]);
  console.log('  cells:', summary.results.length);
}
process.exit(pass ? 0 : 1);
