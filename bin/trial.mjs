#!/usr/bin/env node
// trial — agent-native wrapper around promptfoo.
// Subcommands: experiment (Phase 1), eval (Phase 2), list, view, --help.

import { parseArgs } from 'node:util';
import { showHelp } from '../src/commands/help.mjs';
import * as output from 'trial-lib/output';

async function main() {
  let positionals, values;
  try {
    ({ positionals, values } = parseArgs({
      allowPositionals: true,
      strict: false,
      options: {
        help: { type: 'boolean', short: 'h' },
        json: { type: 'boolean' },
        verbose: { type: 'boolean', short: 'v' },
        quiet: { type: 'boolean', short: 'q' },
        'no-langfuse': { type: 'boolean' },
        'no-cache': { type: 'boolean' },
        'dry-run': { type: 'boolean' },
        ticker: { type: 'string' },
        model: { type: 'string' },
        platform: { type: 'string' },
      },
    }));
  } catch (err) {
    output.error({ code: 'PARSE_ERROR', message: err.message }, {});
    process.exit(2);
  }

  const [subcommand, name] = positionals;

  if (values.help || !subcommand) {
    showHelp(values);
    process.exit(0);
  }

  try {
    if (subcommand === 'experiment') {
      if (!name) throw new Error('trial experiment <name> requires an experiment name');
      const { runExperimentCommand } = await import('../src/commands/experiment.mjs');
      const envelope = await runExperimentCommand(name, values);
      output.success(envelope, values);
      process.exit(0);
    }
    if (subcommand === 'eval') {
      if (!name) throw new Error('trial eval <name> requires an evaluator name');
      const { runEvalCommand } = await import('../src/commands/eval.mjs');
      const envelope = await runEvalCommand(name, values);
      output.success(envelope, values);
      process.exit(0);
    }
    if (subcommand === 'list') {
      // Phase 1 minimum: enumerate yaml files in experiments/
      const { readdir } = await import('node:fs/promises');
      const { dirname, resolve } = await import('node:path');
      const { fileURLToPath } = await import('node:url');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const ROOT = resolve(__dirname, '..');
      let experiments = [], evals = [];
      try { experiments = (await readdir(resolve(ROOT, 'experiments'))).filter(f => f.endsWith('.yaml')).map(f => f.replace(/\.yaml$/, '')); } catch {}
      try { evals = (await readdir(resolve(ROOT, 'evals'))).filter(f => f.endsWith('.yaml')).map(f => f.replace(/\.yaml$/, '')); } catch {}
      output.success({ status: 'success', action: 'list', data: { experiments, evals } }, values);
      process.exit(0);
    }
    throw new Error(`Unknown subcommand: ${subcommand}`);
  } catch (err) {
    output.error({
      code: 'TRIAL_ERROR',
      message: err.message,
      stack: values.verbose ? err.stack : undefined,
    }, { json: values.json });
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
