# PayloadDiff

**[Try the live demo](https://devardw.github.io/payloaddiff/)** · [v0.3.0](https://github.com/devardw/payloaddiff/releases/tag/v0.3.0)

[![Tests](https://github.com/devardw/payloaddiff/actions/workflows/test.yml/badge.svg)](https://github.com/devardw/payloaddiff/actions/workflows/test.yml) · [Download ZIP](https://github.com/devardw/payloaddiff/archive/refs/heads/main.zip) · [Bahasa Indonesia](README.id.md) · [Changelog](CHANGELOG.md)

Compare the **shape** of two JSON responses before shipping an API change.
Run locally in your browser or in CI with Node.js 20+. No dependencies, telemetry, API keys or server.

Changing an order total from 95 to 125 is ordinary. Changing it from a number to a string can break a client. PayloadDiff ignores the first change and flags the second.

## Try it

Download the repository as a ZIP, extract it, then open **index.html** with its adjacent scripts. The example runs immediately. Paste two JSON responses or open files, compare, and filter the results. Export always includes all findings.

For the same example in a terminal, from the repository root run

```sh
node cli.js examples/before.json examples/after.json
```

| Level | Path | Finding | Before | After |
| --- | --- | --- | --- | --- |
| Risk | `$.currency` | Missing field | string | — |
| Added | `$.discount` | Added field | — | number |
| Risk | `$.items[*].qty` | Field presence | always | sometimes |
| Review | `$.tags` | No item evidence | populated | empty |
| Risk | `$.total` | New type | number | string |

This example deliberately exits with status **1**. To see a passing check, compare the baseline to itself.

## Install the portable CLI

Use Node.js 20+ and npm. The versioned tarball comes from GitHub Releases. No registry account is required.

```sh
npm install -g https://github.com/devardw/payloaddiff/releases/download/v0.3.0/payloaddiff-cli-0.3.0.tgz
payloaddiff before.json after.json --markdown
```

[Download the offline app](https://github.com/devardw/payloaddiff/releases/download/v0.3.0/payloaddiff-offline.zip) · [Checksums](https://github.com/devardw/payloaddiff/releases/download/v0.3.0/SHA256SUMS) · [Share feedback](https://github.com/devardw/payloaddiff/issues/new/choose)

## Reusable GitHub Action

Run on an Ubuntu runner with Node 20+ and Bash. The action compares files in the caller's workspace and writes a Markdown report to the job summary. Keep sensitive field names out of public workflows.

```yaml
name: API contract
on: [pull_request]
permissions:
  contents: read
jobs:
  compare:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - uses: devardw/payloaddiff@v0.3.0
        with:
          baseline: fixtures/before.json
          candidate: fixtures/after.json
```

Replace both paths with your own fixtures. Optional inputs are `approvals` (file path), `strict` and `fail-stale` (both default to false). The `exit-code` output matches the CLI. For a stricter supply chain, pin the action to the release commit SHA.

## Automation

```sh
node cli.js examples/before.json examples/before.json
node cli.js before.local.json after.local.json --json > changes.local.json
node cli.js before.local.json after.local.json --strict
```

Without an approval file, exit **0** means no risks, **1** means at least one risk (any change in strict mode), and **2** means a usage, read or parse failure. JSON output is an array of objects with level, path, reason, from and to. Errors go to stderr.

To gate an API build, check out the code, set up Node and generate a candidate from your test server. Then run this step with paths adjusted for your repository.

```yaml
- name: Check response shape
  run: node tools/payloaddiff/cli.js fixtures/baseline.json build/candidate.json
```

Or import the pure comparison function from Node.

```js
const {compare} = require('./engine');
const findings = compare([{id: 1}], [{id: 2}, {}]);
console.log(findings); // risk at $[*].id
```

## Review intentional changes

Suppose the team agreed to replace a numeric total with a formatted string. You still want a failure if the total disappears or becomes a boolean.

1. Open the offline app and compare the samples.
2. Select **Allow** only next to the agreed row. Filters preserve the selection. Swapping, editing or rerunning clears it.
3. Choose **Save approvals**. Review the downloaded JSON. Use a separate file per endpoint since the comparison has no endpoint identity.
4. Run the CLI with `--allow approved.local.json`. Keep approval changes under review alongside code changes. **Export all** contains every finding and should never be used as a blanket approval.

Each approval matches the exact path, level, finding, before and after labels. An approval for a type change to a string cannot suppress a change to a boolean. Matching uses the displayed shapes, so swapping datasets with identical findings can reuse the same approval.

Try the sample policy, which intentionally accepts all three risks to demonstrate a passing check.

```sh
node cli.js examples/before.json examples/after.json --allow examples/approved.json --fail-stale
```

Expected result is **2 pending / 3 approved / 0 stale** with exit 0. Add `--strict` to fail on the remaining addition and review finding. Remove an approved change from the candidate to see it become stale. Use `--fail-stale` to make obsolete approvals fail CI.

| Flag | Behavior |
| --- | --- |
| `--allow FILE` | Accept an array of exact findings. Invalid and duplicate entries cause exit 2. |
| `--json` | Return all findings as an array, or an object with pending, approved and stale arrays when using an approval file. |
| `--markdown` | Print tables grouped by review status. Mutually exclusive with JSON. |
| `--strict` | Fail on any pending finding. |
| `--fail-stale` | Require an approval file and fail on any unused entry. |

### GitHub Actions summary

The following step assumes Node is installed, PayloadDiff is checked out under tools/payloaddiff and the candidate was generated earlier in the job. The shell preserves the comparison exit status. Avoid publishing reports with private field names.

```yaml
- name: Compare order responses
  shell: bash
  run: |
    node tools/payloaddiff/cli.js fixtures/order.json build/order.json \
      --allow fixtures/order-approvals.json --fail-stale \
      --markdown >> "$GITHUB_STEP_SUMMARY"
```

## How to interpret results

- **Risk** marks a previously unseen type, disappearance of an always-observed field, or a field becoming intermittent.
- **Review** marks a narrower type sample, a formerly intermittent field becoming universal or disappearing, or an empty array on one side with no items to compare.
- **Added** marks a newly observed key. Strict clients may reject extra keys.
- Arrays pool every element at the same path. Presence is measured among object siblings only. The wildcard describes the pooled sample. It does not identify a particular row.
- Scalars are compared by JSON type. Object key order, array order, counts, formats, value constraints, correlations between fields and business rules are outside scope. This is sample evidence, not a schema guarantee. Use representative samples and verify findings against the contract.
- Inputs must fit in memory. Very deep nesting can exceed the runtime stack. Duplicate JSON keys follow JSON.parse semantics.

## Privacy and contributions

The browser app processes data in memory and makes no network requests. Reports omit scalar values but retain key names, which can contain sensitive identifiers. Keep private samples outside the repo or use the ignored *.local.json suffix. Use synthetic examples in issues and pull requests.

Run `node --test` before contributing. For matching changes, add a minimal pair of samples and expected findings in engine.test.js. For UI changes, check file loading, invalid JSON, swap, filters and report export. The CLI and browser share engine.js.

MIT licensed. See [LICENSE](LICENSE).
