// Promptfoo dynamic prompt for email-llm — Hormozi cold email principles.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default async function (context) {
  const vars = context?.vars ?? {};
  const content = String(vars.content ?? '').trim();
  if (!content) throw new Error('build-prompt.mjs: vars.content is required (pipe via stdin)');

  const systemPrompt = await readFile(resolve(__dirname, 'system_prompt.md'), 'utf-8');
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  const evaluationPrompt = `Evaluate the following email according to Alex Hormozi's cold email principles.

Content Information:
- File: stdin
- Word Count: ${wordCount}

EMAIL TO EVALUATE:
${content}

INSTRUCTIONS:
1. Read the entire email carefully
2. Evaluate each principle on a 0-100 scale
3. Predict deliverability and response likelihood
4. Provide actionable suggestions

Return your evaluation as JSON in this exact format (no markdown fences, no other text):
{
  "overallScore": <0-100 weighted average>,
  "interpretation": { "grade": "<A+/A/B+/B/C+/C/D+/D/F>", "message": "<brief overall assessment>" },
  "principles": {
    "value_first": { "score": <1-10>, "analysis": "<...>" },
    "personalization": { "score": <1-10>, "analysis": "<...>" },
    "clarity_simplicity": { "score": <1-10>, "analysis": "<...>" },
    "offer_quality": { "score": <1-10>, "analysis": "<...>" },
    "psychology": { "score": <1-10>, "analysis": "<...>" },
    "deliverability": { "score": <1-10>, "analysis": "<...>" }
  },
  "suggestions": ["<actionable improvement>", "<another>", "<third>"]
}`;

  return JSON.stringify([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: evaluationPrompt },
  ]);
}
