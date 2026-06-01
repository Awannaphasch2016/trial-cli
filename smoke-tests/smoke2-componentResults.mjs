// Smoke 2: custom JS assertion componentResults preservation.
// Verify: a JS assertion that returns {pass, score, componentResults: [...]} preserves
// the componentResults structure in the EvaluateSummary (load-bearing for paradigm-A).
//
// Promptfoo's inline javascript assertion treats `value` as a function body — uses `output` and
// `context` as available variables, returns boolean/number/GradingResult.

import promptfoo from 'promptfoo';

const jsAssertion = `
  let parsed = {};
  try { parsed = JSON.parse(output); } catch (e) {
    return { pass: false, score: 0, reason: 'not JSON' };
  }
  return {
    pass: parsed.score >= 60,
    score: parsed.score / 100,
    reason: 'rich-rubric returned ' + parsed.score + ' / ' + parsed.category,
    namedScores: {
      overall: parsed.score / 100,
      category_match: parsed.category === 'good' ? 1 : 0,
    },
    componentResults: [
      { pass: parsed.score >= 60, score: parsed.score, reason: 'rawScore', assertion: { type: 'javascript', metric: 'rawScore' } },
      { pass: parsed.category === 'good', score: parsed.category === 'good' ? 1 : 0, reason: 'category_good', assertion: { type: 'javascript', metric: 'category_good' } }
    ],
  };
`;

const testSuite = {
  providers: ['openrouter:openai/gpt-4o-mini'],
  prompts: [
    'Return ONLY this JSON (no markdown fences, no extra text): {"score": 87, "category": "good"}',
  ],
  tests: [
    {
      vars: {},
      assert: [{ type: 'javascript', value: jsAssertion }],
    },
  ],
};

console.log('Running promptfoo.evaluate with custom JS assertion returning componentResults');
const summary = await promptfoo.evaluate(testSuite, { maxConcurrency: 1 });

const cell = summary.results[0];
console.log('\n=== Result inspection ===');
console.log('cell pass:', cell.gradingResult?.pass);
console.log('cell score:', cell.gradingResult?.score);
console.log('cell response:', cell.response?.output);
console.log('namedScores:', cell.namedScores);
console.log('componentResults present:', !!cell.gradingResult?.componentResults);

if (cell.gradingResult?.componentResults) {
  console.log('componentResults length:', cell.gradingResult.componentResults.length);
  for (const cr of cell.gradingResult.componentResults) {
    console.log('  metric:', cr.assertion?.metric, '| score:', cr.score, '| pass:', cr.pass);
  }
}

const cr = cell.gradingResult?.componentResults ?? [];
const hasRawScore = cr.find(x => x.assertion?.metric === 'rawScore');
const hasCategory = cr.find(x => x.assertion?.metric === 'category_good');

// Promptfoo wraps the JS assertion's own return value in a synthetic outer componentResult
// (metric: undefined, score = aggregated). The relevant pass condition is whether OUR
// componentResults from the return value are preserved alongside.
const pass = cr.length >= 2 && !!hasRawScore && !!hasCategory && hasRawScore.score === 87 && hasCategory.pass === true;

console.log(`\n${pass ? 'PASS' : 'FAIL'}: JS assertion componentResults preservation`);
console.log(`  Note: promptfoo adds a synthetic outer componentResult, so length=${cr.length} (expected >= 2)`);
if (!pass) {
  console.log('  Missing: rawScore=', hasRawScore?.score, 'category_good.pass=', hasCategory?.pass);
}
process.exit(pass ? 0 : 1);
