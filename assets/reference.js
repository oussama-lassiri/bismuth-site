// The static task links and signatures double as the search index. No API requests.
(() => {
  const panel = one('#api-browser');
  const filter = one('#filter'), language = one('#lang'), group = one('#group');
  const chooser = one('#choose-symbol'), results = one('#ref-results');
  const topics = all('[data-topic]', panel), sets = all('.ref-set', panel);
  const items = all('.api-entry', panel);
  const mobile = matchMedia('(max-width: 720px)');
  const pageSize = 9;
  const labels = new Map(Array.from(group.options, o => [o.value, o.textContent]));
  const calls = sets.flatMap(set => {
    const {parent, task, intent, primary} = set.dataset;
    const goal = terms(intent);
    return all('.call-list a', set).map((link, index) => {
      const entry = document.getElementById(link.hash.slice(1));
      const {name, lang, terms: aliases} = entry.dataset;
      const title = terms(name);
      const short = terms(one('code', link).textContent);
      const note = one('.symbol-note', entry).textContent;
      const topic = parent === 'jacobian' ? task : labels.get(parent);
      const text = terms([name, lang, aliases, goal, topic, note].join(' '));
      return {entry, link, lang, set, parent, task, title, short, text, goal, index, primary: index < +primary};
    });
  });
  const diagram = {
    products: 'product', systems: 'system', cholesky: 'cholesky', lu: 'lu', inverse: 'inverse',
    jacobian: 'system', lattice: 'sites', dirac: 'sites', fields: 'sites', multigrid: 'sites'
  };
  let current, matches = [], active, state;

  function search(pool, query, raw) {
    const words = query.split(' ');
    const ranked = [];
    for (const call of pool) {
      if (!words.every(word => hasTerm(call.text, word))) continue;
      const exact = call.title === query || call.short === query;
      const prefix = call.short.startsWith(query);
      const intent = words.every(word => hasTerm(call.goal, word));
      const wholeSuffix = call.title.endsWith(' ' + query);
      const score = (exact ? 500 : prefix ? 250 : wholeSuffix ? 220 : call.title.includes(query) ? 140 : 0)
        + (intent ? 60 : 0) + (call.primary ? 20 : 0) - call.index;
      ranked.push({call, score});
    }
    // A symbol can serve several tasks. Give it one result, in its best context.
    ranked.sort((a, b) => b.score - a.score);
    const qualified = /[_:]/.test(raw);
    const exact = qualified && ranked.some(({call}) => call.title === query || call.short === query);
    const seen = new Set();
    return ranked.flatMap(({call}) => {
      if (exact && call.title !== query && call.short !== query) return [];
      if (seen.has(call.entry)) return [];
      seen.add(call.entry);
      return [call];
    });
  }

  function showIndex(open) {
    chooser.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('choosing', open);
  }

  function showEntry(call) {
    if (active) {
      active.hidden = true;
      active.open = false;
      one('.symbol-actions a[data-example]', active)?.remove();
    }
    active = call?.entry;
    one('#detail-view').hidden = !active;
    one('#none').hidden = !!active;
    if (!active) return;
    active.hidden = false;
    active.open = true;
    const info = one('.task-info', call.set);
    const guide = one('a', info);
    const example = one('a[data-lang="' + call.lang + '"]', info);
    const workflow = one('#ref-workflow');
    workflow.replaceChildren(guide.cloneNode(true), one('p', info).cloneNode(true));
    if (example) {
      const link = example.cloneNode(true);
      link.dataset.example = '';
      one('.symbol-actions', active).prepend(link);
    }
    const jacobian = call.task === 'jacobian';
    const hint = one('#jacobian-hint');
    hint.hidden = !jacobian;
    one('.symbol-note', active).after(hint);
    const art = one('#ref-figure');
    const fig = diagram[call.parent];
    art.style.display = fig ? '' : 'none';
    one('use', art).setAttribute('href', fig ? '#fig-' + fig : '');
    one('h2', active).before(art);
    const permalink = one('.symbol-link', active);
    const url = new URL(location.pathname, location.href);
    if (calls.find(c => c.entry === active).task !== call.task) url.searchParams.set('task', call.task);
    url.hash = active.id;
    permalink.href = url.href;
    one('span', permalink).textContent = 'Copy link';
    permalink.setAttribute('aria-label', 'Copy link to ' + active.dataset.name);
    document.title = active.dataset.name + ' · API reference · Bismuth';
  }

  function render(next) {
    state = next;
    let query = terms(next.q);
    const target = document.getElementById(next.id);
    // A direct symbol URL always wins over a stale scope.
    if (target?.classList.contains('api-entry') && target.dataset.lang !== next.lang) next.lang = '';
    language.value = next.lang;

    const pool = calls.filter(c => !next.lang || c.lang === next.lang);
    const allowed = new Set(pool.map(c => c.parent));
    const total = new Set(pool.map(c => c.entry)).size;
    one('#ref-total').textContent = total + ' symbols';
    for (const option of group.options) option.disabled = !allowed.has(option.value);
    for (const section of all('.ref-topics section')) {
      section.hidden = !all('a', section).some(a => allowed.has(a.dataset.topic));
    }
    for (const a of topics) {
      a.hidden = !allowed.has(a.dataset.topic);
      const url = new URL(location.pathname, location.href);
      url.searchParams.set('topic', a.dataset.topic);
      if (next.lang) url.searchParams.set('lang', next.lang);
      a.href = url.href;
    }

    matches = query ? search(pool, query, next.q) : [];
    if (query && target?.classList.contains('api-entry') && !matches.some(c => c.entry === target)) {
      query = next.q = '';
      matches = [];
    }
    filter.value = next.q;
    one('#clear-query').hidden = !next.q;
    const candidates = query ? matches : pool;
    const targetCall = candidates.find(c => c.entry === target && c.task === next.task)
      || candidates.find(c => c.entry === target);
    current = targetCall || (!query && (pool.find(c => c.task === next.task)
      || pool.find(c => c.parent === next.topic))) || candidates[0];
    const topic = current?.parent || (allowed.has(next.topic) ? next.topic : pool[0].parent);
    group.value = topic;
    for (const a of topics) {
      if (a.dataset.topic === topic && current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
    one('#ref-heading').textContent = query ? 'Search results' : labels.get(topic);
    const count = query ? matches.length : new Set(pool.filter(c => c.parent === topic).map(c => c.entry)).size;
    one('#found').textContent = count + (count === 1 ? ' symbol' : ' symbols');
    one('#choose-symbol span').textContent = query ? 'Results (' + count + ')' : 'Functions (' + count + ')';
    chooser.disabled = !count;
    one('#task-sets').hidden = !!query;
    results.hidden = !query;
    for (const call of calls) {
      call.link.hidden = !!next.lang && next.lang !== call.lang;
      if (call === current) call.link.setAttribute('aria-current', 'true');
      else call.link.removeAttribute('aria-current');
    }
    for (const set of sets) {
      const size = all('.call-list a:not([hidden])', set).length;
      one('summary span', set).textContent = size;
      set.hidden = set.dataset.parent !== topic || !size;
      set.open = set === current?.set;
    }
    if (query) {
      const start = Math.floor(Math.max(0, matches.indexOf(current)) / pageSize) * pageSize;
      const slice = matches.slice(start, start + pageSize);
      one('.call-list', results).replaceChildren(...slice.map(call => call.link.cloneNode(true)));
      one('.result-pages').hidden = matches.length <= pageSize;
      one('.result-pages span').textContent = `${start + 1}–${start + slice.length} of ${matches.length}`;
      one('#prev-page').disabled = start === 0;
      one('#next-page').disabled = start + pageSize >= matches.length;
    }
    showEntry(current);
    one('.ref-alert').textContent = current ? current.entry.dataset.name + ' · ' + current.lang : '';
    if (!current) document.title = 'API reference · Bismuth';
    showIndex(!!query && !!current && !next.id && mobile.matches);
    one('#symbol-index').scrollTop = 0;
    const row = one((query ? '#ref-results' : '#task-sets') + ' a[aria-current]');
    if (row && !mobile.matches) {
      const list = one('#symbol-index');
      const offset = row.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
      if (offset > 0) list.scrollTop += offset + 10;
    }
  }

  function readLocation() {
    const params = new URLSearchParams(location.search);
    const lang = params.get('lang');
    render({
      id: location.hash.slice(1), topic: params.get('topic'), task: params.get('task'),
      q: params.get('q') || '', lang: Array.from(language.options).some(o => o.value === lang) ? lang : ''
    });
  }

  function go(change, replace = false) {
    const next = {lang: language.value, q: '', topic: '', task: '', id: '', ...change};
    const url = new URL(location.href);
    for (const key of ['topic', 'task', 'lang', 'q']) {
      if (next[key]) url.searchParams.set(key, next[key]);
      else url.searchParams.delete(key);
    }
    url.hash = next.id;
    if (url.href !== location.href) history[replace ? 'replaceState' : 'pushState'](null, '', url.href);
    render(next);
  }

  function browse(topic) {
    go({topic});
    if (one('.ref-grid').getBoundingClientRect().top < 0) one('.ref-grid').scrollIntoView();
  }

  function select(call) {
    if (!call) return;
    go({task: call.task, id: call.entry.id, q: filter.value});
    if (mobile.matches || one('.ref-grid').getBoundingClientRect().top < 0) {
      one('.ref-grid').scrollIntoView({block: 'start'});
    }
    if (mobile.matches || document.activeElement === filter) one('h2', active).focus({preventScroll: true});
  }
  function pageBy(amount) {
    const start = Math.floor(matches.indexOf(current) / pageSize) * pageSize;
    select(matches[start + amount * pageSize]);
    if (mobile.matches) showIndex(true);
  }

  one('#prev-page').onclick = () => pageBy(-1);
  one('#next-page').onclick = () => pageBy(1);
  chooser.onclick = () => showIndex(!panel.classList.contains('choosing'));
  group.onchange = () => browse(group.value);
  language.onchange = () => go({topic: group.value, task: current?.task, q: filter.value});
  filter.oninput = () => go({q: filter.value, topic: group.value, task: filter.value ? '' : current?.task},
    !!state.q && !state.id);
  one('#clear-query').onclick = () => {
    go({topic: group.value, task: current?.task, id: current?.entry.id});
    filter.focus();
  };
  filter.onkeydown = e => {
    if (e.key === 'Enter' && current) {
      e.preventDefault();
      select(current);
    } else if (e.key === 'Escape' && filter.value) {
      e.preventDefault();
      one('#clear-query').click();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      showIndex(true);
      one((state.q ? '#ref-results' : '#task-sets') + ' a[aria-current]')?.focus();
    }
  };
  one('[data-clear]').onclick = () => {
    go({lang: ''});
    filter.focus();
  };
  one('#symbol-index').onkeydown = e => {
    if (e.key === 'Escape') {
      showIndex(false);
      (mobile.matches ? chooser : filter).focus();
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const links = all('.call-list a', e.currentTarget).filter(link => link.getClientRects().length);
    const index = links.indexOf(e.target);
    if (index >= 0) {
      e.preventDefault();
      const direction = e.key === 'ArrowDown' ? 1 : -1;
      links[(index + direction + links.length) % links.length].focus();
    }
  };
  panel.addEventListener('click', async e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const topic = e.target.closest('[data-topic]');
    const link = e.target.closest('.call-list a');
    const head = e.target.closest('.ref-set summary');
    const copy = e.target.closest('.symbol-link');
    if (!topic && !link && !head && !copy) return;
    e.preventDefault();
    if (topic) browse(topic.dataset.topic);
    if (head) {
      const set = head.closest('details');
      if (set === current.set) set.open = !set.open;
      else {
        go({task: set.dataset.task});
        if (mobile.matches) showIndex(true);
      }
    }
    if (link) {
      const call = matches.find(c => c.entry.id === link.hash.slice(1)) || calls.find(c => c.link === link);
      select(call);
      if (matches.length && !mobile.matches) one('#ref-results a[aria-current]')?.focus({preventScroll: true});
    }
    if (copy) {
      try {
        await navigator.clipboard.writeText(copy.href);
        const label = one('span', copy);
        label.textContent = 'Copied';
        one('.ref-alert').textContent = 'Link copied';
        setTimeout(() => { label.textContent = 'Copy link' }, 1550);
      } catch {
        location.assign(copy.href);
      }
    }
  });
  function placeholder() {
    filter.placeholder = window.innerWidth < 510 ? 'Search API' : 'Search functions or calculations';
  }
  placeholder();
  window.addEventListener('resize', placeholder);
  items.forEach(item => { item.hidden = true });
  panel.classList.add('ready');
  readLocation();
  window.addEventListener('popstate', readLocation);
  window.addEventListener('hashchange', () => {
    if (location.hash.slice(1) !== state.id) readLocation();
  });
})();
