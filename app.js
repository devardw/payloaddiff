'use strict';
const el = id => document.getElementById(id);
const left = el('before'), right = el('after');
let report = [];
function render() {
  const body = document.querySelector('tbody');
  body.replaceChildren();
  for (const c of report) {
    if (el('filter').value && el('filter').value !== c.level) continue;
    const row = body.insertRow();
    const badge = document.createElement('span');
    badge.className = badge.textContent = c.level;
    row.insertCell().append(badge);
    for (const value of [c.path,c.reason,c.from,c.to]) row.insertCell().textContent = value;
  }
  document.querySelector('table').hidden = !body.rows.length;
  if (report.length) el('status').textContent = body.rows.length + ' of ' + report.length +
    ' changes · ' + report.filter(c => c.level === 'risk').length + ' total risks';
}
function reset(message) {
  report = [];
  el('status').textContent = message;
  el('save').disabled = true;
  el('filter').value = '';
  render();
}
function run() {
  reset('No shape changes detected');
  const inputs = [];
  for (const field of [left,right]) {
    try { inputs.push(JSON.parse(field.value.trim())); }
    catch { return reset('Invalid JSON in ' + (field === left ? 'baseline' : 'candidate')); }
  }
  try { report = compare(...inputs); }
  catch { return reset('Unable to compare. Try a smaller or less nested sample.'); }
  el('save').disabled = false;
  render();
}
for (const field of [left,right]) field.oninput = () => reset('Ready to compare');
for (const button of document.querySelectorAll('[data-side]')) button.onclick = () => {
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.onchange = async () => {
    if (!file.files.length) return;
    try { el(button.dataset.side).value = await file.files[0].text(); run(); }
    catch { reset('Could not open file'); }
  };
  file.click();
};
el('save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  link.download = 'changes.local.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
};
el('filter').onchange = render;
el('run').onclick = run;
el('swap').onclick = () => { [left.value,right.value] = [right.value,left.value]; run(); };
el('clear').onclick = () => { left.value = right.value = ''; reset('Paste two JSON samples'); };
el('demo').onclick = () => {
  left.value = '{"items":[{"sku":"A","qty":2},{"sku":"B","qty":1}],"total":95000,"currency":"IDR","tags":["gift"]}';
  right.value = '{"items":[{"sku":"C","qty":1},{"sku":"D"}],"total":"125000","discount":5000,"tags":[]}';
  for (const f of [left,right]) f.value = JSON.stringify(JSON.parse(f.value),null,2);
  run();
};
el('demo').click();
