// Promptfoo dynamic prompt for ad-copy-llm.
// Combines the AIDA/PAS/4Cs system prompt + the evaluation instructions + the artifact content.
// The LLM is asked to return rich JSON with overallScore, principles, suggestions, etc.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default async function (context) {
  const vars = context?.vars ?? {};
  const content = String(vars.content ?? '').trim();
  const platform = String(vars.platform ?? 'facebook');
  if (!content) throw new Error('build-prompt.mjs: vars.content is required (pipe via stdin)');

  const systemPrompt = await readFile(resolve(__dirname, 'system_prompt_v1.md'), 'utf-8');
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  const evaluationPrompt = `Evaluate the following advertising copy according to proven copywriting frameworks and performance metrics.

Content Information:
- File: stdin
- Word Count: ${wordCount}
- Target Platform: ${platform}

AD COPY TO EVALUATE:
${content}

INSTRUCTIONS:
1. Read the entire ad copy carefully
2. Identify which framework it follows (AIDA, PAS, 4Cs, or hybrid)
3. Evaluate each principle on a 1-10 scale with specific examples
4. Predict performance metrics (CTR, CVR) based on industry benchmarks
5. Provide platform-specific optimization suggestions

Return your evaluation as JSON in this exact format (no markdown fences, no other text):
{
  "overallScore": <0-100 weighted average>,
  "interpretation": { "grade": "<A+/A/B+/B/C+/C/D+/D/F>", "message": "<brief overall assessment>" },
  "framework": { "detected": "<AIDA|PAS|4Cs|Hybrid|None>", "confidence": <1-100> },
  "principles": {
    "framework_compliance": { "score": <1-10>, "analysis": "<...>" },
    "headline_strength": { "score": <1-10>, "analysis": "<...>" },
    "value_proposition_clarity": { "score": <1-10>, "analysis": "<...>" },
    "emotional_triggers": { "score": <1-10>, "analysis": "<...>" },
    "cta_effectiveness": { "score": <1-10>, "analysis": "<...>" },
    "platform_optimization": { "score": <1-10>, "analysis": "<...>" }
  },
  "suggestions": ["<actionable improvement>", "<another>", "<third>"]
}`;

  // Promptfoo's chat-format prompts use a JSON array of messages.
  return JSON.stringify([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: evaluationPrompt },
  ]);
}
