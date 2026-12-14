'use strict';

// Each node pools observations from all siblings at the same array path.
function profile(values) {
  const types = new Set(), fields = new Map(), items = [];
  let objects = 0;
  for (const v of values) {
    const type = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
    types.add(type);
    if (type === 'array') for (const item of v) items.push(item);
    if (type === 'object') {
      objects++;
      for (const [key, value] of Object.entries(v)) {
        if (!fields.has(key)) fields.set(key, []);
        fields.get(key).push(value);
      }
    }
  }
  return { types, fields, objects, items };
}

function compare(before, after) {
  const changes = [];
  const label = p => [...p.types].sort().join(' | ');
  function visit(a, b, path) {
    function add(level, reason, from = label(a), to = label(b)) {
      changes.push({ level, path, reason, from, to });
    }
    if ([...b.types].some(t => !a.types.has(t))) add('risk', 'New type');
    else if (a.types.size > b.types.size) add('review', 'Narrower sample');

    if (a.objects && b.objects) {
      const keys = new Set([...a.fields.keys(), ...b.fields.keys()]);
      for (const key of [...keys].sort()) {
        const child = path + (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ? '.' + key : '[' + JSON.stringify(key) + ']');
        const left = a.fields.get(key), right = b.fields.get(key);
        if (!left || !right) {
          changes.push({
            level: !left ? 'added' : left.length === a.objects ? 'risk' : 'review',
            path: child, reason: !left ? 'Added field' : 'Missing field',
            from: left ? label(profile(left)) : '—', to: right ? label(profile(right)) : '—'
          });
          continue;
        }
        if ((left.length === a.objects) !== (right.length === b.objects)) {
          const optional = right.length < b.objects;
          changes.push({level: optional ? 'risk' : 'review', path: child,
            reason: 'Field presence', from: optional ? 'always' : 'sometimes',
            to: optional ? 'sometimes' : 'always'});
        }
        visit(profile(left), profile(right), child);
      }
    }
    if (a.types.has('array') && b.types.has('array')) {
      if (a.items.length && b.items.length) visit(profile(a.items), profile(b.items), path + '[*]');
      else if (a.items.length || b.items.length)
        add('review', 'No item evidence', a.items.length ? 'populated' : 'empty', b.items.length ? 'populated' : 'empty');
    }
  }
  visit(profile([before]), profile([after]), '$');
  return changes;
}
if (typeof module !== 'undefined') module.exports = {compare};

// A waiver applies to one exact change, including direction and severity.
function reviewChanges(changes, approvals = []) {
  const keys = ['level', 'path', 'reason', 'from', 'to'];
  function signature(entry) {
    if (!entry || typeof entry !== 'object' || Object.keys(entry).length !== keys.length ||
        keys.some(k => typeof entry[k] !== 'string' || !entry[k]) ||
        !['risk', 'added', 'review'].includes(entry.level) || !entry.path.startsWith('$')) {
      throw new Error('Invalid approval. Use the JSON exported by PayloadDiff.');
    }
    return JSON.stringify(keys.map(k => entry[k]));
  }
  if (!Array.isArray(approvals)) throw new Error('Approvals must be a JSON array');
  const allowed = new Set(approvals.map(signature));
  if (allowed.size !== approvals.length) throw new Error('Duplicate approval');
  const pending = [], approved = [];
  for (const change of changes) {
    (allowed.delete(signature(change)) ? approved : pending).push(change);
  }
  return {pending, approved, stale: approvals.filter(a => allowed.has(signature(a)))};
}
if (typeof module !== 'undefined') module.exports.reviewChanges = reviewChanges;
