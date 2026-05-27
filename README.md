# dravix-agent — GitHub Action

Real-time code-quality gate for AI coding agents and developers — multi-engine
SAST + LLM critic, runs on every Pull Request. Flags only **new** issues on
added/changed lines so you don't drown in legacy noise.

This repo contains the **GitHub Action wrapper**. The scanner itself ships as
[`dravix-agent`](https://www.npmjs.com/package/dravix-agent) on npm.

## Quick start

Add `.github/workflows/dravix.yml` to your repo:

```yaml
name: Dravix Scan Diff
on:
  pull_request:
    branches: [main, master]

jobs:
  scan:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0   # full history needed to diff against base
      - uses: rotem1230/dravix-agent/actions/scan-diff@v0.3.0
        with:
          dravix-version: '0.3.0'   # pin for reproducible CI
          fail-on: block            # block | warn | never
```

That's it. Every PR will get inline annotations on findings and a job-status
gate that blocks merges with new high/critical issues.

## What it catches

- SQL injection, XSS, command injection, path traversal
- Hardcoded secrets, API keys, weak crypto (MD5/SHA1)
- `eval()`, `exec()`, `os.system()`, `subprocess(shell=True)`, `pickle.loads`
- JWT misuse (alg:none, hardcoded secret, missing algorithms)
- Prompt injection in LLM apps, hardcoded LLM API keys
- Race conditions, TOCTOU bugs (Joern CPG + LLM critic)
- Cross-file taint (caller-of-risky import + Pysa)
- 50+ deterministic rules across Python / JS / TS

## Action inputs

See [`actions/scan-diff/README.md`](actions/scan-diff/README.md) for the full
input reference (base-ref, fail-on modes, context-slop, etc.).

## Privacy

The scan runs entirely inside your GitHub Actions runner. Your source code
never leaves your repo. The action installs `dravix-agent` from npm at job
time; no upload, no telemetry endpoint is contacted unless you explicitly
opt in via `aegis telemetry on`.

## CLI

The same scanner is available as a standalone CLI:

```bash
npm install -g dravix-agent
aegis scan-diff --base origin/main --human
aegis pre-commit install   # git pre-commit hook
```

## License

MIT — see [LICENSE](LICENSE).
