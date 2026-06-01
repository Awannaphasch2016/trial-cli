// Walk a promptfoo EvaluateSummary and emit one Langfuse trace per cell.
// Each trace gets: input (rendered prompt), output, scores per componentResult, generation metadata.
// Annotates each cell in the summary with .metadata.langfuse = { traceId, traceUrl }.

import { createTrace, shutdownLangfuse } from 'trial-lib/langfuse-client';

/**
 * @param {object} summary - promptfoo EvaluateSummary
 * @param {{ name: string, tags?: string[], metadata?: object }} traceCtx
 * @returns {Promise<object>} the same summary, with .metadata.langfuse attached per cell
 */
export async function postprocess(summary, traceCtx) {
  for (const cell of (summary.results || [])) {
    const trace = createTrace({
      name: traceCtx.name,
      metadata: {
        provider: cell.provider?.id,
        promptIdx: cell.promptIdx ?? 0,
        testIdx: cell.testIdx ?? 0,
        timestamp: new Date().toISOString(),
        ...(traceCtx.metadata || {}),
      },
      tags: traceCtx.tags ?? ['trial-cli'],
    });
    if (!trace) {
      cell.metadata = { ...(cell.metadata || {}), langfuse: null };
      continue;
    }

    // Main generation: the LLM call itself.
    try {
      trace.addGeneration({
        name: 'main-call',
        model: cell.provider?.id ?? 'unknown',
        input: cell.prompt?.raw ?? '',
        output: cell.response?.output ?? '',
        metadata: { latencyMs: cell.latencyMs, tokenUsage: cell.response?.tokenUsage },
      }).end(cell.response?.output);
    } catch { /* don't fail trial on trace emit errors */ }

    // One score per componentResult that has a meaningful metric name.
    for (const cr of (cell.gradingResult?.componentResults || [])) {
      const metricName = cr.assertion?.metric ?? cr.assertion?.type;
      if (!metricName) continue;
      try {
        trace.addScore({
          name: metricName,
          value: typeof cr.score === 'number' ? cr.score : (cr.pass ? 1 : 0),
          comment: cr.reason,
          dataType: 'NUMERIC',
        });
      } catch { /* swallow */ }
    }

    cell.metadata = { ...(cell.metadata || {}), langfuse: { traceId: trace.id, traceUrl: trace.url } };
  }
  await shutdownLangfuse();
  return summary;
}
