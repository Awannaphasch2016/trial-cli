// trial experiment <name> [args...] — paradigm-B handler.
// Loads experiments/<name>.yaml, expands to promptfoo TestSuite, runs promptfoo.evaluate,
// post-processes Langfuse traces, translates to agent-native envelope.

import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { expand } from '../lib/yaml-expander.mjs';
import { runPromptfoo } from '../lib/promptfoo-driver.mjs';
import { postprocess } from '../lib/langfuse-postprocessor.mjs';
import { translateExperiment } from '../lib/result-translator.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');

export async function runExperimentCommand(name, args) {
  const configPath = resolve(ROOT, 'experiments', `${name}.yaml`);
  const { testSuite, meta } = await expand(configPath, args);

  if (args['dry-run']) {
    return {
      status: 'success',
      action: 'experiment',
      data: {
        dry_run: true,
        config: meta.name,
        providers: testSuite.providers,
        prompts: testSuite.prompts,
        test_count: (testSuite.tests || []).length,
        assertion_count: (testSuite.tests?.[0]?.assert || []).length,
      },
    };
  }

  // Run promptfoo
  const summary = await runPromptfoo(testSuite, {
    cache: !args['no-cache'],
    maxConcurrency: 1,
  });

  // Post-process Langfuse traces (unless suppressed)
  if (meta.langfuse_trace && !args['no-langfuse']) {
    await postprocess(summary, {
      name: `experiment/${meta.name}`,
      tags: ['trial-cli', 'experiment', meta.name],
      metadata: { args },
    });
  }

  // Translate to agent-native envelope
  return translateExperiment(summary, args, {
    name: meta.name,
    prompt_template: (testSuite.prompts || [])[0]?.toString() ?? null,
  });
}
