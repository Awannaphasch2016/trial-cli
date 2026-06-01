// Promptfoo dynamic prompt for blog-llm — Zinsser writing principles evaluation.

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

  const evaluationPrompt = `Evaluate the following content according to Zinsser's writing principles.

Content Information:
- File: stdin
- Word Count: ${wordCount}

CONTENT TO EVALUATE:
${content}

INSTRUCTIONS:
1. Read the entire piece carefully
2. Evaluate each principle on a 1-10 scale
3. Provide specific examples from the text to support your scores
4. Identify the most significant strengths and weaknesses
5. Suggest concrete improvements based on Zinsser's teachings

Return your evaluation as JSON in this exact format (no markdown fences, no other text):
{
  "overallScore": <0-100 weighted average>,
  "interpretation": { "grade": "<A+/A/B+/B/C+/C/D+/D/F>", "message": "<brief overall assessment>" },
  "principles": {
    "clarity_simplicity": { "score": <1-10>, "analysis": "<...>" },
    "clutter_elimination": { "score": <1-10>, "analysis": "<...>" },
    "audience_awareness": { "score": <1-10>, "analysis": "<...>" },
    "voice_style": { "score": <1-10>, "analysis": "<...>" },
    "structure_organization": { "score": <1-10>, "analysis": "<...>" },
    "precision_word_choice": { "score": <1-10>, "analysis": "<...>" }
  },
  "suggestions": ["<actionable improvement>", "<another>", "<third>"]
}`;

  return JSON.stringify([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: evaluationPrompt },
  ]);
}
