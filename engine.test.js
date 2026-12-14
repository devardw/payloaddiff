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
