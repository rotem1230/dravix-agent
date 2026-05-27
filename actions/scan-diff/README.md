# Dravix Scan Diff — GitHub Action

Runs [`dravix-agent`](https://www.npmjs.com/package/dravix-agent) `scan-diff` on a
pull-request and posts inline annotations for every NEW finding (added/changed
lines only — legacy issues from before the PR are filtered out, no FP fatigue).

## Quick start

Add `.github/workflows/dravix.yml` to your repo:

```yaml
name: Dravix Scan Diff
on:
  pull_request:
    branches: [main]

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0   # full history so we can diff against base
      - uses: rotem1230/dravix-agent/actions/scan-diff@v0.3.0
        with:
          fail-on: block
```

## Inputs

| Input | Default | Description |
|---|---|---|
| `node-version` | `20` | Node.js version (>=18). |
| `dravix-version` | `latest` | npm tag/version of `dravix-agent` to install. Pin to a specific version (e.g. `0.3.0`) for reproducible CI. |
| `base-ref` | `$GITHUB_BASE_REF` | Branch to diff against. Auto-detected for `pull_request` events. |
| `fail-on` | `block` | When to mark the job failed: `block` (default), `warn` (any warning fails), `never` (always pass — annotations only). |
| `context-slop` | `0` | Include findings within ±N lines of an added line. `0` is strict (recommended). |
| `aegis-disable` | `` | Set to `1` to skip the scan entirely (emergency bypass). |

## Outputs

| Output | Description |
|---|---|
| `verdict` | `allow` / `warn` / `block` |
| `total-findings` | Number of surviving findings (after legacy filter) |
| `report-path` | Path to the full JSON report (in `$RUNNER_TEMP`) |

## What gets annotated

Every finding shows up as an inline annotation on the PR diff:
- **error** annotation for `critical` + `high` severity
- **warning** annotation for `medium`
- **notice** annotation for `low` / `info`

Each annotation includes the rule id, CWE, severity, confidence, and the
remediation. Reference URLs are NOT inlined (GitHub annotations are single
line) but available in the JSON report.

## Tips

- **Pin the version** for reproducible CI: `dravix-version: 0.3.0`.
- **Use `fetch-depth: 0`** in checkout, otherwise the diff has no base to
  compare against.
- For `pull_request_target` events (privileged), be aware that the diff is
  computed AFTER attacker-controlled code runs the action — review carefully.
- The action installs Node + dravix on every run (~30s overhead). For
  high-PR-volume repos, cache `~/.npm` or pre-build a Docker action.

## Local equivalent

Same scan, locally:

```bash
npx dravix-agent scan-diff --base main --human
```

Or as a git pre-commit hook (catches issues before they even reach the PR):

```bash
npx dravix-agent pre-commit install
```
