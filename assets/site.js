'use strict';
const one = (sel, scope = document) => scope.querySelector(sel);
const all = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
const root = document.documentElement.dataset.base;
const esc = s => String(s).replace(/[&<>]/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;'
} [c]));
const menu = one('#menu');
const finder = one('#finder');
const input = one('#query');

function openMenu(open) {
  menu.setAttribute('aria-expanded', open);
  one('#nav').classList.toggle('open', open);
}
menu.onclick = () => openMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => {
  if (!e.target.closest('header')) openMenu(false);
});

function searchDocs() {
  openMenu(false);
  finder.showModal();
  input.value = '';
  showMatches();
  input.focus();
}
let result = 0;

function selectMatch(i, scroll = true) {
  const links = all('#matches a');
  if (!links.length) return;
  result = (i + links.length) % links.length;
  links.forEach((item, index) => item.classList.toggle('current', index === result));
  if (scroll) links[result].scrollIntoView({
    block: 'nearest'
  });
  input.setAttribute('aria-activedescendant', links[result].id);
}

// Accept everyday operation names as well as native spellings.
function terms(value) {
  return value.toLowerCase().replace(/bismuth::/g, '').replace(/[_:/–−-]+/g, ' ')
    .replace(/\binvers(?:e|ion|ian)\b|\binvert(?:ing)?\b/g, 'inverse')
    .replace(/\bjacobians\b/g, 'jacobian').replace(/\bmatrices\b/g,'matrix')
    .replace(/\bfactoris/g,'factoriz').replace(/\s+/g,' ').trim();
}

function hasTerm(text, word) {
  if (['lu', 'jacobi', 'mg', 'c', 'ir'].includes(word)) {
    return text.split(/[^a-z0-9]+/).includes(word);
  }
  return text.includes(word);
}

function findOperations(input) {
  const rows = all('.op');
  const sections = all('.family');
  const keys = rows.map(r => terms(r.dataset.terms));
  const output = one('#op-total');
  function filter() {
    const words = terms(input.value).split(' ');
    let count = 0;
    rows.forEach((row,i) => {
      row.hidden = !words.every(word => hasTerm(keys[i],word));
      if (!row.hidden) count++;
      const more = one('.variants',row);
      if (more && input.value) {
        const related = terms(one('div',more).textContent);
        const main = terms(one('.sequence',row).textContent);
        more.open = !words.every(w=>hasTerm(main,w)) && words.every(w=>hasTerm(related,w));
        more.dataset.filtered = '1';
      } else if (more?.dataset.filtered) {
        more.open = false;
        delete more.dataset.filtered;
      }
    });
    sections.forEach(section => {
      section.hidden = !one('.op:not([hidden])', section);
      const id = one('h2',section).id;
      const link = one('.outline a[href="#' + id + '"]');
      if(link) link.hidden = section.hidden;
    });
    one('#no-ops').hidden = count > 0;
    output.textContent = count + (count === 1 ? ' task' : ' tasks');
  }
  input.addEventListener('input', filter);
  one('#clear-ops').onclick = () => {
    input.value = '';
    filter();
    input.focus();
  };
  window.addEventListener('hashchange', () => {
    if (location.hash) {
      const row = document.getElementById(location.hash.slice(1));
      if (row?.hidden) {
        input.value = '';
        filter();
        row.scrollIntoView();
      }
    }
  });
  input.addEventListener('keydown', e => {
    if(e.key === 'Enter') one('.op:not([hidden]) h3 a')?.click();
  });
  filter();
}

function showMatches() {
  const q = input.value.trim().toLowerCase();
  const matches = one('#matches');
  const words = terms(q).split(' ');
  const items = window.DOCS.map(([name, kind, url, desc]) => {
    const title = name.toLowerCase(),
      text = [title, kind, desc, url].join(' ').toLowerCase();
    const match = title.startsWith(q) ? 30 : hasTerm(title,q) ? 18 : 0;
    const score = title === q ? 100 : (kind === 'Calculation' && q.length > 1 ? 50 : 10) + match;
    const normalized = terms(text);
    return {
      name,
      kind,
      url,
      score: words.every(w => hasTerm(normalized,w)) ? score : 0
    };
  }).filter(r => q ? r.score > 0 : ['docs/', 'docs/operations/', 'examples/', 'reference/', 'benchmarks/', 'lab/', '#interpolation', 'docs/c/', 'docs/lattice/'].includes(r.url));
  items.sort((a, b) => b.score - a.score);
  matches.innerHTML = items.slice(0, 40).map(({
      name,
      kind,
      url
    }, i) =>
    `<a id="match-${i}" href="${root}${url}"><strong>${esc(name)}</strong><small>${esc(kind)}</small></a>`
  ).join('') || '<p>No matches. Try “matrix”, “solver” or a function name.</p>';
  input.removeAttribute('aria-activedescendant');
  matches.scrollTop = 0;
  selectMatch(0, false);
}
input.setAttribute('aria-controls', 'matches');
input.oninput = showMatches;
input.onkeydown = e => {
  if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    selectMatch(result + (e.key === 'ArrowDown' ? 1 : -1));
  } else if (e.key === 'Enter') {
    e.preventDefault();
    one('#matches .current')?.click();
  }
};
one('#search').onclick = searchDocs;
finder.addEventListener('click', e => {
  if (e.target.closest('[data-close],a') || e.target === finder) finder.close();
});
document.addEventListener('keydown', e => {
  if (one('dialog[open]:not(#finder)')) return;
  if (e.key === 'Escape') {
    openMenu(false);
    if (finder.open) {
      e.preventDefault();
      finder.close();
    }
  }
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input,textarea,select,[contenteditable]') ||
    ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault();
    if (!finder.open) searchDocs();
  }
});

function highlight(text) {
  return text.split(/(\/\/[^\n]*|"(?:[^"\\]|\\.)*"|\b(?:pub|enum|let|mut|use|fn|void|double|int|return|include|const|struct|main|assert|true|false|for|in|usize|f64|f32|Self)\b|\b\d+\.?\d*(?:e-?\d+)?\b)/g)
    .map((s, i) => i % 2 ? `<span class="${s.startsWith('//')?'comment':s.startsWith('"')?'str':/^\d/.test(s)?'number':'word'}">${esc(s)}</span>` : esc(s)).join('');
}
all('pre code').forEach(el => {
  el.innerHTML = highlight(el.textContent)
});
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-copy]');
  if (!button) return;
  const code = one('code', button.closest('.listing,.example-editor'));
  try {
    await navigator.clipboard.writeText(code.textContent);
    button.classList.add('copied');
    const prev = button.getAttribute('aria-label') || button.title;
    button.setAttribute('aria-label', 'Copied');
    if (one('span', button)) one('span', button).textContent = 'Copied';
    setTimeout(() => {
      button.classList.remove('copied');
      button.setAttribute('aria-label', prev);
      if (one('span', button)) one('span', button).textContent = 'Copy';
    }, 1600);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const tip = document.createElement('span');
    tip.className = 'copy-help';
    tip.textContent = 'Selected. Use Ctrl+C or ⌘C.';
    button.before(tip);
    setTimeout(() => tip.remove(), 3500);
  }
});

function catalog() {
  const lang = one('#lang'),
    group = one('#group'),
    filter = one('#filter');
  const entries = all('.entries details');
  const initial = new URLSearchParams(location.search);
  if (Array.from(lang.options).some(option => option.value === initial.get('lang'))) lang.value = initial.get('lang');

  const labels = new Map(entries.map(entry => [entry, terms([
    entry.dataset.name,entry.dataset.group,entry.dataset.terms,one('summary',entry).textContent
  ].join(' '))]));
  function apply() {
    const tokens = terms(filter?.value || '').split(' ');
    const hint = one('#jacobian-hint');
    if (hint) hint.hidden = !tokens.includes('jacobian');
    let count = 0;
    for (const entry of entries) {
      const label = labels.get(entry);
      entry.hidden = !!((group?.value && entry.dataset.group !== group.value) ||
        (lang.value && entry.dataset.lang !== lang.value) || !tokens.every(word => hasTerm(label,word)));
      if (!entry.hidden) count++;
    }
    if (one('#found')) one('#found').textContent = count + ' ' + (count === 1 ? 'entry' : 'entries');
    if (one('#none')) one('#none').hidden = !!count;
  }

  function clear() {
    [filter, lang, group].forEach(field => {
      if (field) field.value = ''
    });
    apply();
  }
  [filter, group, lang].forEach(field => field?.addEventListener('input', apply));
  one('[data-clear]')?.addEventListener('click', () => {
    clear();
    filter.focus()
  });

  function reveal() {
    const item = document.getElementById(location.hash.slice(1));
    if (item?.matches('.entries details')) {
      if (item.hidden) clear();
      item.open = true;
      requestAnimationFrame(() => item.scrollIntoView({
        block: 'start'
      }));
    }
  }
  window.addEventListener('hashchange', reveal);
  apply();
  reveal();
}

function matrixDemo() {
  const initial = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const box = one('#matrices'),
    editor = one('#demo-code'),
    formula = one('#formula');
  let chosen = 0,
    language = 'Rust';
  all('.entries-m', box).forEach((el, k) => {
    const cols = k === 0 ? 3 : 2;
    const count = k === 2 ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const label = `${'ABC'[k]} row ${1+Math.floor(i/cols)}, column ${i%cols+1}`;
      const item = document.createElement(k === 2 ? 'button' : 'input');
      item.setAttribute('aria-label', label);
      if (k === 2) {
        item.onclick = () => {
          chosen = i;
          draw()
        };
        item.dataset.label = label;
      } else {
        item.type = 'number';
        item.step = 1;
        item.min = -99;
        item.max = 99;
        item.required = true;
        item.title = 'Enter a whole number from −99 to 99';
        item.value = initial[k * 6 + i];
        item.addEventListener('input', draw);
        item.onfocus = () => {
          chosen = k === 0 ? Math.floor(i / 3) * 2 + chosen % 2 : chosen - chosen % 2 + i % 2;
          draw()
        };
      }
      el.appendChild(item);
    }
  });
  const inputs = all('input', box),
    outputs = all('button', box);

  function draw() {
    const values = inputs.map(i => i.valueAsNumber);
    const valid = inputs.every(i => i.validity.valid);
    const row = Math.floor(chosen / 2),
      col = chosen % 2;
    const copy = one('.example-editor [data-copy]');
    copy.disabled = !valid;
    inputs.forEach((el, i) => el.classList.toggle('pick', i < 6 ? Math.floor(i / 3) === row : i % 2 === col));
    const a = values.slice(0, 6),
      b = values.slice(6);
    outputs.forEach((el, i) => {
      const r = Math.floor(i / 2),
        c = i % 2;
      const v = [0, 1, 2].reduce((sum, k) => sum + a[3 * r + k] * b[2 * k + c], 0);
      el.textContent = valid ? v : '—';
      el.setAttribute('aria-label', el.dataset.label + ', ' + el.textContent);
      el.setAttribute('aria-pressed', chosen === i);
    });
    if (!valid) {
      formula.textContent = 'Enter whole numbers between −99 and 99.';
      editor.textContent = '// Complete the matrices to generate the example.';
      return;
    }
    const num = x => x < 0 ? '(−' + Math.abs(x) + ')' : String(x);
    formula.innerHTML = [0, 1, 2].map(k => `<span><b>${num(a[row*3+k])}</b> × <i>${num(b[2*k+col])}</i></span>`).join(' + ') +
      ' = <strong>' + outputs[chosen].textContent + '</strong>';
    const ar = arr => arr.map(x => x + '.').join(', ');
    const rust = `use bismuth::{gemm_f64, Layout::RowMajor, Transpose::NoTrans};

fn main() {
    let a = [${ar(a)}];
    let b = [${ar(b)}];
    let mut c = [0.; 4];

    gemm_f64(RowMajor, NoTrans, NoTrans,
             2, 2, 3, 1., &a, 3, &b, 2, 0., &mut c, 2);
    println!("{c:?}");
}`;
    const c = `#include "bismuth.h"
#include <stdio.h>

int main(void) {
    double a[] = {${a.join(', ')}};
    double b[] = {${b.join(', ')}};
    double c[4] = {0};

    cblas_dgemm(CblasRowMajor, CblasNoTrans, CblasNoTrans,
                2, 2, 3, 1, a, 3, b, 2, 0, c, 2);
    printf("%.0f %.0f\\n%.0f %.0f\\n", c[0], c[1], c[2], c[3]);
    return 0;
}`;
    editor.innerHTML = highlight(language === 'Rust' ? rust : c);
  }
  one('#reset').onclick = () => {
    inputs.forEach((el, i) => el.value = initial[i]);
    chosen = 0;
    draw()
  };
  all('[data-code]').forEach(btn => btn.onclick = () => {
    language = btn.dataset.code;
    all('[data-code]').forEach(el => el.setAttribute('aria-pressed', el === btn));
    draw();
  });
  draw();
}

function benchmarks() {
  const operation = one('#operation'),
    metric = one('#metric');
  const tags = {
    ms: 'ms',
    cold: 'ms',
    peak: 'MiB',
    gflops: 'GFLOP/s',
    error: ''
  };
  const fmt = (n, key) => key === 'error' ? (n === 0 ? '0' : n.toExponential(2)) : n.toFixed(key === 'peak' ? 1 : key === 'gflops' ? 2 : 3);

  function draw() {
    const op = operation.value,
      key = metric.value;
    const rows = ['bismuth', 'mkl', 'openblas'].map(key => window.TIMINGS[op][key]);
    const maximum = Math.max(...rows.map(r => r[key]));
    const more = key === 'gflops';
    const [top, second] = rows.slice().sort((x, y) => more ? y[key] - x[key] : x[key] - y[key]);
    const delta = second[key] ? 100 * Math.abs(top[key] - second[key]) / second[key] : null;
    const metricName = {
      ms: 'less time',
      cold: 'less cold-start time',
      peak: 'less peak RAM',
      error: 'lower maximum error',
      gflops: 'higher throughput'
    } [key];
    const verdict = top[key] === second[key] ? (rows.every(r => r[key] === 0) ? 'All three results matched the reference exactly.' : 'The top values are tied.') :
      delta == null ? top.name + ' leads this test.' : `${top.name} recorded ${delta<.01?'under 0.01':delta.toFixed(delta<1?2:1)}% ${metricName} than ${second.name}.`;
    one('#plot').innerHTML = rows.map(r => `<div class="bar ${r.key}"><span>${esc(r.name)}</span><div><i style="width:${maximum?r[key]*100/maximum:0}%"></i></div><code>${fmt(r[key],key)} ${tags[key]}</code></div>`).join('') +
      `<p>${esc(verdict)} <span>${more?'Higher':'Lower'} is better.</span></p>`;
    all('[data-op]').forEach(el => el.closest('tr').classList.toggle('chosen', el.dataset.op === op));
  }

  function fromHash() {
    const op = location.hash.slice(1);
    if (Object.hasOwn(window.TIMINGS, op)) {
      operation.value = op;
      one('.bench-chart').scrollIntoView({
        block: 'nearest'
      });
    }
    draw();
  }
  operation.onchange = () => {
    history.replaceState(null, '', '#' + operation.value);
    draw()
  };
  metric.onchange = draw;
  window.addEventListener('hashchange', fromHash);
  all('[data-op]').forEach(el => el.onclick = e => {
    e.preventDefault();
    history.replaceState(null, '', el.hash);
    fromHash();
  });
  fromHash();
}
if (one('#op-query')) findOperations(one('#op-query'));
if (one('#matrices')) matrixDemo();
if (one('#lang')) catalog();
if (one('#operation')) window.addEventListener('DOMContentLoaded', benchmarks);
if (one('.outline')) {
  const anchors = all('.outline a');

  function sync() {
    const active = anchors.filter(a => !a.hidden && one(a.hash)?.getBoundingClientRect().top <= 135).pop() || anchors[0];
    anchors.forEach(a => a.classList.toggle('active', a === active));
  }
  window.addEventListener('scroll', sync, {
    passive: true
  });
  sync();
}
