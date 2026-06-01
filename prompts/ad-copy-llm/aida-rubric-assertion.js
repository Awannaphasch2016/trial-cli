// Custom JS assertion for ad-copy-llm.
// Parses the LLM's JSON response and returns rich componentResults that the
// trial-cli's result-translator unpacks to top-level envelope fields
// (overallScore, principleScores, suggestions, interpretation, framework).

// Note: promptfoo passes (output, context) to JS files, where context.vars,
// context.providerResponse, etc. are available. The default export is the function.

module.exports = async (output, context) => {
  // Strip optional markdown code fences just in case
  const clean = String(output).replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(clean);
  } catch (e) {
    return { pass: false, score: 0, reason: 'LLM did not return valid JSON: ' + e.message };
  }

  const overall = Number(parsed.overallScore ?? 0);
  const principles = parsed.principles ?? {};
  const interpretation = parsed.interpretation ?? {};
  const framework = parsed.framework ?? null;
  const suggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];

  const componentResults = [
    {
      pass: overall >= 60,
      score: overall,
      reason: `overallScore=${overall} (${interpretation.grade ?? '?'})`,
      assertion: { type: 'javascript', metric: 'overallScore' },
    },
  ];
  for (const [name, info] of Object.entries(principles)) {
    const s = Number(info?.score ?? 0);
    componentResults.push({
      pass: s >= 5,
      score: s,
      reason: `principle ${name} score ${s}/10`,
      assertion: { type: 'javascript', metric: `principle_${name}` },
    });
  }

  return {
    pass: overall >= 60,
    score: overall / 100,
    reason: `ad-copy-llm rich-rubric: overall=${overall}, grade=${interpretation.grade ?? '?'}`,
    namedScores: {
      overall: overall / 100,
      ...Object.fromEntries(Object.entries(principles).map(([k, v]) => [k, Number(v?.score ?? 0) / 10])),
    },
    componentResults,
    metadata: {
      grade: interpretation.grade,
      interpretation,
      suggestions,
      framework,
    },
  };
};
