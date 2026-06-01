// Minimal help — JSON envelope when --json, plain text otherwise.

export function showHelp(options = {}) {
  const data = {
    cli: 'trial',
    version: '0.1.0',
    description: 'Agent-native wrapper around promptfoo for evaluations and experiments',
    commands: {
      experiment: 'Run a multi-condition experiment from experiments/<name>.yaml',
      eval: 'Score a single artifact via evals/<name>.yaml (Phase 2+)',
      list: 'List registered evals + experiments',
    },
    global_flags: ['--json', '--help', '--no-langfuse', '--no-cache', '--dry-run', '--verbose'],
  };
  if (options.json) {
    console.log(JSON.stringify({ status: 'success', action: 'help', data }, null, 2));
    return;
  }
  console.log(`
trial — agent-native wrapper around promptfoo

USAGE
  trial experiment <name> [args...]
  trial eval <name> [args...]   (Phase 2+)
  trial list
  trial --help

EXPERIMENTS (in experiments/)`);
  console.log('  stock-report — Thai stock report against 9 deterministic + 6 LLM-rubric checks\n');
  console.log('FLAGS');
  for (const f of data.global_flags) console.log(`  ${f}`);
  console.log('');
}
