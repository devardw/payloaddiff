const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {compare} = require('./engine');

for (const [name, before, after, expected] of [
  ['ignore values and order',{a:1,b:2},{b:3,a:2},[]],
  ['missing key',{x:false},{},['risk $.x']],
  ['new field',{}, {x:1},['added $.x']],
  ['null root',{},null,['risk $']],
  ['null union',[1],[1,null],['risk $[*]']],
  ['mixed arrays',[1,'a'],[2],['review $[*]']],
  ['nested array',[[{x:1}]],[[{x:true}]],['risk $[*][*].x']],
  ['partial loss',[{a:1}],[{a:2},{}],['risk $[*].a']],
  ['optional loss',[{}, {x:1}],[{}],['review $[*].x']],
  ['empty vs populated',[],[2],['review $']],
  ['empty vs empty',[],[],[]],
  ['special key',{'a.b':1},{},['risk $["a.b"]']],
  ['prototype keys',JSON.parse('{"__proto__":3}'),{},['risk $.__proto__']],
  ['reordering',[1,{},true],[false,{},3],[]],
  ['no child noise',{a:{b:1}},{a:1},['risk $.a']]
]) test(name,()=>assert.deepEqual(compare(before,after).map(c=>c.level+' '+c.path),expected));

function cli(...args) {
  return spawnSync(process.execPath,['cli.js',...args],{cwd:__dirname,encoding:'utf8'});
}
const a='examples/before.json', b='examples/after.json';
test('identical samples pass',()=>assert.equal(cli(a,a).status,0));
test('risk exit and JSON report',()=>{
  const result=cli(a,b,'--json');
  assert.equal(result.status,1);
  assert.deepEqual(JSON.parse(result.stdout),compare(require('./'+a),require('./'+b)));
  assert.ok(!result.stdout.includes('125000'));
});
test('invalid input fails without printing source',()=>{
  const result=cli(a,'engine.js');
  assert.equal(result.status,2);
  assert.match(result.stderr,/Invalid JSON/);
});
test('strict fails for additions',()=>{
  const fs=require('node:fs'), path=require('node:path');
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pd-'));
  try {
    const file=path.join(dir,'empty.json');
    fs.writeFileSync(file,'{}');
    assert.equal(cli(file,a).status,0);
    assert.equal(cli(file,a,'--strict').status,1);
  } finally { fs.rmSync(dir,{recursive:true}); }
});

const {reviewChanges} = require('./engine');
const fixture = 'examples/approved.json';
test('exact approvals preserve pending changes',()=>{
  const result=cli(a,b,'--allow',fixture,'--json');
  assert.equal(result.status,0);
  const report=JSON.parse(result.stdout);
  assert.equal(report.pending.length,2);
  assert.equal(report.approved.length,3);
  assert.deepEqual(report.stale,[]);
});
test('strict still checks pending additions',()=>assert.equal(cli(a,b,'--allow',fixture,'--strict').status,1));
test('expired approvals are visible and optionally fail',()=>{
  assert.equal(cli(a,a,'--allow',fixture).status,0);
  assert.equal(cli(a,a,'--allow',fixture,'--fail-stale').status,1);
});
test('approval cannot hide a different type or path',()=>{
  const approvals=compare({a:1},{a:'x'});
  const report=reviewChanges(compare({a:1,b:1},{a:false,b:'x'}),approvals);
  assert.equal(report.pending.length,2);
  assert.deepEqual(report.stale,approvals);
});
test('reject malformed and duplicate entries',()=>{
  const changes=compare(1,null);
  for (const bad of [null,{},[{}],[...changes,...changes]]) assert.throws(()=>reviewChanges([],bad));
});
test('CLI validates flags',()=>{
  for (const args of [['--markdown','--json'],['--allow'],['--fail-stale'],['--allow',a]])
    assert.equal(cli(a,b,...args).status,2);
});
test('markdown summary hides values and escapes paths',()=>{
  const result=cli(a,b,'--markdown');
  assert.match(result.stdout,/pending \(5\)/);
  assert.match(result.stdout,/&#36;/);
  assert.ok(!result.stdout.includes('125000'));
});
