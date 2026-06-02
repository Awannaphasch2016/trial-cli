# trial-cli

Agent-native wrapper around [promptfoo](https://promptfoo.dev) for evaluations and experiments. Joins the agent-native CLI family (preferences, scenario-cli, patterns, pw, evaluate-cli).

## Install

```bash
cd ~/dev/trial-cli && npm install
```

## Usage

```bash
# Paradigm-A — score one artifact via stdin (rich rubric-shaped output)
cat my-blog-post.md | doppler run --project blog --config dev_personal -- \
  trial eval blog-llm --json

# Paradigm-B — compare conditions in a matrix
doppler run --project blog --config dev_personal -- \
  trial experiment stock-report --ticker DBS19 --json

# Discoverability
trial --help --json | jq .data
trial list --json    # enumerate available evals + experiments
```

## Available evaluators (paradigm-A — `trial eval <name>`)

| Name | Framework | Stdin | Args |
|---|---|---|---|
| `ad-copy-llm` | AIDA / PAS / 4Cs | the ad copy text | `--platform` (facebook / google / instagram / linkedin) |
| `blog-llm` | Zinsser writing principles | the article markdown | — |
| `email-llm` | Hormozi cold email principles | the email text | — |

## Available experiments (paradigm-B — `trial experiment <name>`)

| Name | Subject | Args |
|---|---|---|
| `stock-report` | Thai stock report generation: 9 deterministic + 6 LLM-as-judge | `--ticker` (DBS19 / AAPL / NVDA / PTT), `--model` (default `openai/gpt-4o`) |

## Architecture

```
trial <subcommand> <name>
  → bin/trial.mjs (parseArgs router)
  → src/commands/{eval, experiment}.mjs
      ↓
  src/lib/yaml-expander.mjs        — domain YAML → promptfoo TestSuiteConfiguration
  src/lib/promptfoo-driver.mjs     — promptfoo.evaluate(testSuite)
  src/lib/langfuse-postprocessor.mjs — walks results[], emits Langfuse traces via trial-lib
  src/lib/result-translator.mjs    — promptfoo summary → {status, action, data} envelope
```

Sequence diagram: `docs/architecture.html` (serve via `python3 -m http.server` from `docs/`).

## How to add an evaluator (paradigm-A)

1. Drop `evals/<name>.yaml` declaring `input: stdin`, providers, prompts, and a custom JS assertion.
2. Put the system prompt at `prompts/<name>/system_prompt.md`.
3. Put the LLM-prompt builder at `prompts/<name>/build-prompt.mjs` (returns the messages JSON).
4. Reuse `prompts/ad-copy-llm/aida-rubric-assertion.js` as the JS assertion — it's framework-agnostic; it parses `parsed.principles` generically.
5. Smoke-test: `cat sample.txt | doppler run -- trial eval <name> --json`

## How to add an experiment (paradigm-B)

1. Drop `experiments/<name>.yaml` declaring providers (with `{{model}}` from args), prompts, tests with `assert:` (mixed deterministic + `llm-rubric`).
2. Optionally use `load_mock_data:` + `flatten_mock_into_vars: true` for per-test data injection.
3. Smoke-test: `trial experiment <name> --ticker DBS19 --dry-run --json`

## Relationship to evaluate-cli + experiment-cli

- **`~/dev/evaluate-cli`**: kept active for its rule-based evaluators (`blog`, `ad-copy`) — pure algorithmic scoring, no LLM call, doesn't benefit from a promptfoo wrapper. Agents pick `evaluate` or `trial eval` based on which evaluator they need.
- **`~/dev/experiment-cli`**: superseded by trial-cli's stock-report. To be archived once the wrapper has soaked.
- **`~/dev/trial-lib`**: still the dependency providing `doppler-loader`, `langfuse-client`, `output`. The retired modules (`openrouter-client`, `trial-runner`) will be deleted in a future cleanup.

## Backstory

See `~/.claude/plans/what-i-d-actually-abstract-nebula.md` for the migration plan and `~/dev/code-review/docs/eval-evaluate-cli-migration.html` for the visual history (the prior migration that built experiment-cli + trial-lib + slimmed evaluate-cli, which this plan replaces with promptfoo underneath).

## Stale duplicate paragraph (intentionally bad for the demo)

trial-cli wraps promptfoo and joins the agent-native CLI family — see above. This sentence repeats what the intro already says, which a code reviewer should flag.

## Another paragraph (incremental change for the re-review test)

Adding this line so Pullfrog has fresh content to incrementally review.
