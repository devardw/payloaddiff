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
