// Promptfoo dynamic prompt generator for the stock-report experiment.
// Port of experiment-cli/src/experiments/stock-report.mjs:buildStockPrompt() — same template
// substitution semantics so the rendered prompt is byte-identical to the prior implementation.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROMPT_TEMPLATE = resolve(__dirname, 'report_prompt.txt');
const MOCKS_DIR = resolve(__dirname, 'mocks');

const SECTION_HEADERS = {
  RISK_METRICS: 'Risk Metrics (Core):',
  MOMENTUM_INDICATORS: 'Momentum Indicators:',
  TREND_INDICATORS: 'Trend Indicators:',
  VOLATILITY_INDICATORS: 'Volatility Indicators:',
  VOLUME_INDICATORS: 'Volume Indicators:',
  FUNDAMENTAL_VARIABLES: 'Fundamentals:',
  COMPARATIVE_VARIABLES: 'Comparative Analysis (optional):',
  STRATEGY_VARIABLES: 'Strategy Performance (optional):',
  PERCENTILES_VARIABLES: 'Percentiles (optional - historical context):',
};

const SECTION_TO_DATA_KEY = {
  RISK_METRICS: 'risk_metrics',
  MOMENTUM_INDICATORS: 'momentum_indicators',
  TREND_INDICATORS: 'trend_indicators',
  VOLATILITY_INDICATORS: 'volatility_indicators',
  VOLUME_INDICATORS: 'volume_indicators',
  FUNDAMENTAL_VARIABLES: 'fundamentals',
  COMPARATIVE_VARIABLES: 'comparative',
  STRATEGY_VARIABLES: 'strategy',
  PERCENTILES_VARIABLES: 'percentiles',
};

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatSection(data) {
  return Object.entries(data)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join('\n');
}

function collectAllPlaceholders(data) {
  const all = {};
  for (const key of Object.values(SECTION_TO_DATA_KEY)) {
    const section = data[key];
    if (section && typeof section === 'object') Object.assign(all, section);
  }
  return all;
}

async function buildStockPrompt(ticker, mockData) {
  let prompt = await readFile(PROMPT_TEMPLATE, 'utf-8');
  prompt = prompt.replaceAll('{TICKER}', ticker);

  for (const [sectionKey, dataKey] of Object.entries(SECTION_TO_DATA_KEY)) {
    const placeholder = `{${sectionKey}}`;
    const data = mockData[dataKey];
    if (data && Object.keys(data).length > 0) {
      prompt = prompt.replace(placeholder, formatSection(data));
    } else {
      const header = SECTION_HEADERS[sectionKey];
      const pattern = new RegExp(`${escapeRegex(header)}\\s*\\n\\s*${escapeRegex(placeholder)}\\s*\\n`, 'g');
      prompt = prompt.replace(pattern, '');
      prompt = prompt.replaceAll(placeholder, '');
    }
  }

  const contextParts = [];
  if (mockData.news?.length) {
    contextParts.push('News:');
    mockData.news.forEach((item, i) => contextParts.push(`[${i + 1}] ${item}`));
  }
  if (mockData.context_notes) {
    contextParts.push('\nAdditional Context:');
    contextParts.push(mockData.context_notes);
  }
  prompt = prompt.replace('{CONTEXT}', contextParts.length ? contextParts.join('\n') : 'No additional context.');

  const all = collectAllPlaceholders(mockData);
  for (const [key, value] of Object.entries(all)) {
    prompt = prompt.replaceAll(`{{${key}}}`, String(value));
  }

  return prompt;
}

// Promptfoo dynamic prompt API: default export is an async function (context) → string
// context = { vars, provider, config, ... }
export default async function (context) {
  const vars = context?.vars ?? {};
  const ticker = String(vars.ticker || '').toUpperCase();
  if (!ticker) throw new Error('generate-prompt.mjs: vars.ticker is required');
  const mockPath = resolve(MOCKS_DIR, `${ticker.toLowerCase()}.json`);
  const mockData = JSON.parse(await readFile(mockPath, 'utf-8'));
  return await buildStockPrompt(ticker, mockData);
}
