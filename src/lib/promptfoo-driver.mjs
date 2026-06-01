// Spawn promptfoo (programmatic API) and return its EvaluateSummary.
// Silences promptfoo's chatty stdout logs by redirecting them to stderr during the run,
// so the wrapper's stdout stays clean for the agent-native JSON envelope.

import promptfoo from 'promptfoo';

/**
 * @param {object} testSuite - promptfoo TestSuiteConfiguration
 * @param {object} opts      - { maxConcurrency?, cache?, dryRun? }
 * @returns {Promise<object>} promptfoo EvaluateSummary
 */
export async function runPromptfoo(testSuite, opts = {}) {
  const evalOptions = {
    maxConcurrency: opts.maxConcurrency ?? 1,
    cache: opts.cache !== false,
  };

  // Redirect process.stdout to stderr during the run so the JSON envelope on stdout stays clean.
  const origWrite = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, encoding, cb) => process.stderr.write(chunk, encoding, cb);

  try {
    return await promptfoo.evaluate(testSuite, evalOptions);
  } finally {
    process.stdout.write = origWrite;
  }
}
