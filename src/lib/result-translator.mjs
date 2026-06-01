// Translate a promptfoo EvaluateSummary into the agent-native {status, action, data} envelope.
// Two shapes:
//   - translateExperiment(): paradigm-B — matrix of observations + summary
//   - translateEval(): paradigm-A — single artifact, rich rubric-shaped output

/**
 * Paradigm-B: experiment with N conditions × M test cases.
 * Output matches experiment-cli's stock-report.mjs:summarize() schema.
 */
export function translateExperiment(summary, args, meta) {
  const observations = (summary.results || []).map(cell => {
    const componentResults = cell.gradingResult?.componentResults ?? [];
    // promptfoo wraps user componentResults in a synthetic outer one; skip that.
    const real = componentResults.filter(cr => cr.assertion?.metric);
    const deterministic = real.filter(cr => cr.assertion?.type !== 'llm-rubric')
      .map(cr => ({
        name: cr.assertion.metric,
        pass: cr.pass,
        score: cr.score,
        description: cr.reason,
      }));
    const rubric = real.filter(cr => cr.assertion?.type === 'llm-rubric')
      .map(cr => ({
        name: cr.assertion.metric,
        pass: cr.pass,
        score: cr.score,
        threshold: 0,
        description: cr.reason,
      }));

    return {
      ticker: cell.vars?.ticker ?? cell.testCase?.vars?.ticker ?? null,
      output: cell.response?.output ?? '',
      pass: cell.gradingResult?.pass ?? false,
      scores: { deterministic, rubric },
      langfuse: cell.metadata?.langfuse ?? null,
      metadata: {
        model: cell.provider?.id,
        latencyMs: cell.latencyMs,
        tokenUsage: cell.response?.tokenUsage,
      },
    };
  });

  const passCount = observations.filter(o => o.pass).length;
  const rubricScores = observations.flatMap(o => o.scores.rubric.map(r => r.score).filter(s => typeof s === 'number' && !isNaN(s)));
  const averageScore = rubricScores.length ? rubricScores.reduce((a, b) => a + b, 0) / rubricScores.length : 0;

  return {
    status: 'success',
    action: 'experiment',
    data: {
      experiment_id: `${meta.name}_${ts()}`,
      experiment_name: meta.name,
      timestamp: new Date().toISOString(),
      git: { commit: 'unknown', branch: 'unknown', message: 'unknown' },
      model: observations[0]?.metadata?.model ?? null,
      prompt_template: meta.prompt_template ?? null,
      conditions: distinctConditions(summary),
      test_cases: observations,
      summary: {
        all_passed: passCount === observations.length && observations.length > 0,
        pass_rate: observations.length ? passCount / observations.length : 0,
        average_score: averageScore,
        total_tests: observations.length,
      },
    },
  };
}

/**
 * Paradigm-A: single artifact in, rich rubric-shaped output.
 * Unpacks the LLM's componentResults to top-level envelope fields.
 */
export function translateEval(summary, args, meta) {
  const cell = summary.results?.[0] ?? {};
  const cr = cell.gradingResult?.componentResults ?? [];

  // Find the rich-rubric componentResults the LLM produced.
  const overallScoreCR = cr.find(c => c.assertion?.metric === 'overallScore');
  const principleCRs = cr.filter(c => c.assertion?.metric?.startsWith('principle_'));
  const principleScores = Object.fromEntries(
    principleCRs.map(c => [c.assertion.metric.replace('principle_', ''), c.score])
  );

  return {
    status: 'success',
    action: 'eval',
    data: {
      overallScore: overallScoreCR?.score ?? cell.gradingResult?.score ?? null,
      principleScores,
      interpretation: cell.gradingResult?.metadata?.grade
        ? { grade: cell.gradingResult.metadata.grade }
        : null,
      suggestions: cell.gradingResult?.metadata?.suggestions ?? [],
      framework: cell.gradingResult?.metadata?.framework ?? null,
      traceUrl: cell.metadata?.langfuse?.traceUrl,
      raw_response: cell.response?.output,
      pass: cell.gradingResult?.pass ?? false,
    },
  };
}

function distinctConditions(summary) {
  const seen = new Map();
  for (const cell of (summary.results || [])) {
    const id = cell.provider?.id ?? 'unknown';
    if (!seen.has(id)) seen.set(id, { label: id, model: id });
  }
  return [...seen.values()];
}

function ts() {
  return new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
}
