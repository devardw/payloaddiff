# PayloadDiff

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

## Automation

```sh
node cli.js examples/before.json examples/before.json
node cli.js before.local.json after.local.json --json > changes.local.json
node cli.js before.local.json after.local.json --strict
```

Exit **0** means no risks, **1** means at least one risk (any change in strict mode), and **2** means a usage, read or parse failure. JSON output is an array of objects with level, path, reason, from and to. Errors go to stderr.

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
