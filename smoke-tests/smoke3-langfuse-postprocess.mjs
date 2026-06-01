// Smoke 3: Langfuse post-processing fidelity.
// Verify: after promptfoo.evaluate(), we can walk summary.results[] and emit Langfuse traces
// via trial-lib/langfuse-client. Trace URL should come back; trace should land in Langfuse Cloud.

import promptfoo from 'promptfoo';
import { createTrace, shutdownLangfuse } from 'trial-lib/langfuse-client';

const testSuite = {
  providers: ['openrouter:openai/gpt-4o-mini'],
  prompts: ['What is 2+2? Reply with only the number.'],
  tests: [
    {
      vars: {},
      assert: [{ type: 'contains', value: '4' }],
    },
  ],
};

console.log('Step 1: run promptfoo.evaluate');
const summary = await promptfoo.evaluate(testSuite, { maxConcurrency: 1 });

console.log(`  total cells: ${summary.results.length}`);

console.log('\nStep 2: post-process results into Langfuse traces');
const traceUrls = [];
for (const cell of summary.results) {
  const trace = createTrace({
    name: 'smoke3-langfuse-postprocess',
    metadata: {
      smokeTest: 'trial-cli/smoke-tests/smoke3',
      provider: cell.provider?.id,
      promptIndex: cell.promptIdx ?? 0,
      testIndex: cell.testIdx ?? 0,
      timestamp: new Date().toISOString(),
    },
    tags: ['trial-cli-smoke', 'phase-0'],
  });
  if (!trace) {
    console.log('  WARN: createTrace returned null — Langfuse creds missing');
    continue;
  }
  trace.addGeneration({
    name: 'main-call',
    model: cell.provider?.id ?? 'unknown',
    input: cell.prompt?.raw ?? '<no prompt>',
    output: cell.response?.output ?? '<no output>',
    metadata: { latencyMs: cell.latencyMs, tokenUsage: cell.response?.tokenUsage },
  }).end(cell.response?.output);
  trace.addScore({
    name: 'cell_pass',
    value: cell.gradingResult?.pass ? 1 : 0,
    comment: cell.gradingResult?.reason,
    dataType: 'NUMERIC',
  });
  traceUrls.push({ id: trace.id, url: trace.url });
}

console.log('\nStep 3: flush + shutdown');
await shutdownLangfuse();

console.log('\n=== Trace URLs ===');
for (const t of traceUrls) console.log(`  ${t.url}`);

const pass =
  traceUrls.length === 1 &&
  traceUrls[0].id &&
  traceUrls[0].url.includes('langfuse.com/trace/');

console.log(`\n${pass ? 'PASS' : 'FAIL'}: Langfuse post-processing fidelity`);
if (!pass) {
  console.log('  Expected 1 trace with a valid trace URL');
}
process.exit(pass ? 0 : 1);
