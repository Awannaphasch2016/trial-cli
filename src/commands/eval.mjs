// trial eval <name> [args...] — paradigm-A handler.
// Reads stdin as the artifact, expands evals/<name>.yaml, runs promptfoo,
// post-processes Langfuse, unpacks componentResults to top-level envelope fields.

import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { expand } from '../lib/yaml-expander.mjs';
import { runPromptfoo } from '../lib/promptfoo-driver.mjs';
import { postprocess } from '../lib/langfuse-postprocessor.mjs';
import { translateEval } from '../lib/result-translator.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');

async function readStdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf-8');
}

export async function runEvalCommand(name, args) {
  const configPath = resolve(ROOT, 'evals', `${name}.yaml`);
  // Inject stdin BEFORE expansion so YAML can reference {{stdin}}
  args.stdin = await readStdin();

  const { testSuite, meta } = await expand(configPath, args);

  if (args['dry-run']) {
    return {
      status: 'success',
      action: 'eval',
      data: {
        dry_run: true,
        config: meta.name,
        providers: testSuite.providers,
        prompts: testSuite.prompts,
        test_count: (testSuite.tests || []).length,
      },
    };
  }

  const summary = await runPromptfoo(testSuite, {
    cache: !args['no-cache'],
    maxConcurrency: 1,
  });

  if (meta.langfuse_trace && !args['no-langfuse']) {
    await postprocess(summary, {
      name: `eval/${meta.name}`,
      tags: ['trial-cli', 'eval', meta.name],
      metadata: { args },
    });
  }

  // Re-parse the LLM's raw response to extract the rich-rubric metadata (grade, suggestions,
  // framework, interpretation). Promptfoo strips the JS assertion's returned `metadata` field
  // when wrapping it in a componentResult, but the raw response is preserved on cell.response.
  const cell = summary.results?.[0];
  if (cell?.response?.output) {
    try {
      const clean = String(cell.response.output).replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(clean);
      cell.gradingResult = cell.gradingResult || {};
      cell.gradingResult.metadata = {
        grade: parsed.interpretation?.grade,
        interpretation: parsed.interpretation,
        suggestions: parsed.suggestions ?? [],
        framework: parsed.framework ?? null,
      };
    } catch { /* leave metadata empty if LLM returned non-JSON */ }
  }

  return translateEval(summary, args, { name: meta.name });
}
