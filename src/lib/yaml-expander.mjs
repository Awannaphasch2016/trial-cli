// Expand a domain-shaped YAML config to a promptfoo TestSuiteConfiguration.
// Resolves house_defaults macros, ticker-keyed mock loading, var flattening,
// and CLI arg substitution.

import yaml from 'js-yaml';
import { readFile } from 'node:fs/promises';
import { dirname, resolve, isAbsolute } from 'node:path';

/**
 * @param {string} configPath  - path to the YAML config file
 * @param {Object} args        - CLI args parsed (e.g. { ticker, model, platform, stdin })
 * @returns {{ testSuite: object, configName: string, meta: object }}
 */
export async function expand(configPath, args = {}, rootDir = null) {
  const raw = await readFile(configPath, 'utf-8');
  const doc = yaml.load(raw);
  const configDir = dirname(configPath);
  // All path references in the YAML resolve from the package root (parent of experiments/ or evals/).
  const root = rootDir ?? dirname(configDir);

  // 0) Apply default values for declared args (filling in any the caller didn't pass).
  const argsWithDefaults = { ...args };
  for (const argDef of (doc.args || [])) {
    if (argsWithDefaults[argDef.name] == null && argDef.default != null) {
      argsWithDefaults[argDef.name] = argDef.default;
    }
  }

  // 1) Substitute {{ticker}}, {{model}}, etc. in scalar values throughout the doc.
  const argScope = { ...argsWithDefaults, ticker_lower: String(argsWithDefaults.ticker ?? '').toLowerCase(), ticker_upper: String(argsWithDefaults.ticker ?? '').toUpperCase() };
  const substituted = substituteArgs(doc, argScope);

  // 2) Resolve file:// references to absolute paths relative to the package root.
  resolveRelativePaths(substituted, root);

  // 3) Expand load_mock_data: load the JSON, flatten nested sections, merge into each test's vars.
  if (substituted.load_mock_data) {
    const mockPath = isAbsolute(substituted.load_mock_data)
      ? substituted.load_mock_data
      : resolve(root, substituted.load_mock_data);
    const mockData = JSON.parse(await readFile(mockPath, 'utf-8'));
    const flatVars = substituted.flatten_mock_into_vars ? flattenMock(mockData) : {};
    for (const test of (substituted.tests || [])) {
      test.vars = { ...test.vars, ...flatVars };
    }
  }

  // 4) Strip house-schema fields that promptfoo doesn't understand
  const houseFields = ['name', 'description', 'when_to_use', 'args', 'house_defaults', 'langfuse_trace', 'load_mock_data', 'flatten_mock_into_vars'];
  const meta = {};
  for (const f of houseFields) {
    if (f in substituted) { meta[f] = substituted[f]; delete substituted[f]; }
  }

  return {
    testSuite: substituted,
    configName: meta.name,
    meta,
  };
}

function substituteArgs(node, scope) {
  if (typeof node === 'string') {
    return node.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) =>
      Object.prototype.hasOwnProperty.call(scope, key) ? String(scope[key]) : `{{${key}}}`
    );
  }
  if (Array.isArray(node)) return node.map(item => substituteArgs(item, scope));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = substituteArgs(v, scope);
    return out;
  }
  return node;
}

function resolveRelativePaths(doc, root) {
  // For prompts: file://relative/path → file://<absolute>
  if (Array.isArray(doc.prompts)) {
    doc.prompts = doc.prompts.map(p => {
      if (typeof p === 'string' && p.startsWith('file://')) {
        const rel = p.slice('file://'.length);
        if (!isAbsolute(rel)) return 'file://' + resolve(root, rel);
      }
      return p;
    });
  }
}

// Flatten { risk_metrics: {UNCERTAINTY: 45}, volume_indicators: {VOLUME_RATIO: 1.8} }
// to { UNCERTAINTY: 45, VOLUME_RATIO: 1.8 }
function flattenMock(mockData) {
  const out = {};
  for (const section of Object.values(mockData)) {
    if (section && typeof section === 'object' && !Array.isArray(section)) {
      for (const [k, v] of Object.entries(section)) out[k] = v;
    }
  }
  return out;
}
