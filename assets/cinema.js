// Scene studio. Video is the zero-setup path. Only a live scene allocates WebGL.
(() => {
  const {
    forms,
    motions,
    palettes,
    transitions,
    create,
    proof
  } = Sculpt;
  const lists = {
    form: forms,
    motion: motions,
    color: palettes.map(p => p[0]),
    blend: transitions
  };
  const notes = {
    form: 'Choose a shape to switch from film to live 3D.',
    motion: 'Motion controls how the shape moves.',
    color: 'Each palette changes the metal, reflections and edges.',
    blend: 'Choose a transition to try it on the next shape.'
  };
  const header = one('header');

  function raiseHeader() {
    header.classList.toggle('raised', window.scrollY > 24)
  }
  window.addEventListener('scroll', raiseHeader, {
    passive: true
  });
  raiseHeader();
  const page = one('.atlas'),
    cinema = one('#cinema'),
    film = one('#film'),
    stage = one('#sculpture');
  const studio = one('#scenes'),
    bank = one('#bank'),
    open = one('#studio-open'),
    play = one('#film-play');
  const tempo = one('#tempo'),
    endless = one('#endless'),
    seek = one('#seek-film'),
    notice = one('#scene-notice');
  const narrow = matchMedia('(max-width:739px) and (min-height:570px), (max-aspect-ratio: 1/1)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const dataSaver = navigator.connection?.saveData;
  const TAU = Math.PI * 2,
    length = 18,
    hold = 10;
  const initial = {
    form: 0,
    motion: 0,
    color: 0,
    blend: 0
  };
  let state = {
      ...initial
    },
    live = false,
    playing = !still.matches && !dataSaver,
    flow = false,
    shown = true,
    visible = true;
  let renderer, frame = 0,
    last = 0,
    clock = 0,
    elapsed = 0,
    speed = 1,
    bankKey = 'form',
    active = true,
    spin = [0, 0, 0];
  let previewTimer, noticeTimer, angle = [0, 0, 0],
    pauseTimer, low = 0,
    quality = 1;
  let reelReady = false,
    failed = false,
    request = 0,
    returnAt = 0,
    reading = false;
  const wrap = t => (t % length + length) % length;

  function message(text) {
    clearTimeout(noticeTimer);
    notice.textContent = text;
    noticeTimer = setTimeout(() => notice.textContent = '', 2600);
  }

  function updateTrack(input, pct) {
    input.style.setProperty('--pos', pct + '%');
  }
  let priorStamp = '';

  function timeline() {
    const t = live ? clock : (film.currentTime || 0);
    const loop = flow ? hold : length;
    const value = flow ? elapsed : t;
    seek.value = Math.round(value / loop * 1800);
    updateTrack(seek, Math.min(100, value / loop * 100));
    const stamp = value.toFixed(1) + ' of ' + loop + ' seconds';
    if (priorStamp !== stamp) {
      seek.setAttribute('aria-valuetext', stamp);
      priorStamp = stamp
    }
  }

  function labels() {
    const name = live ? forms[state.form] : 'Folded surface';
    one('#scene-name').textContent = name;
    play.setAttribute('aria-label', playing ? 'Pause scene' : 'Play scene');
    play.title = play.getAttribute('aria-label');
    play.classList.toggle('paused', !playing);
    endless.setAttribute('aria-pressed', String(flow));
    endless.title = flow ? 'Keep this scene' : 'Change scenes every 10 seconds at normal speed';
    cinema.classList.toggle('live', live);
    cinema.style.setProperty('--pigment', live ? '#' + palettes[state.color][2] : '#203bee');
    if (bankKey === 'form' && bank.children.length) one('#studio-note').textContent = live ? 'Drag to rotate. Try Endless to keep changing scenes.' : notes.form;
    stage.tabIndex = live ? 0 : -1;
    stage.setAttribute('aria-hidden', String(!live));
    stage.setAttribute('aria-label', name + ', ' + lists.color[state.color] + ', ' + motions[state.motion] + '. Drag or use arrow keys to rotate.');
    one('#speed').textContent = Number(speed.toFixed(2)) + '×';
    tempo.value = Math.round(speed * 100);
    updateTrack(tempo, (speed - .25) / 1.75 * 100);
    for (const b of all('#bank button')) {
      b.setAttribute('aria-pressed', String((live || bankKey === 'blend') && state[bankKey] === Number(b.dataset.slot)));
    }
    timeline();
  }

  function requestDraw() {
    if (!frame && shown && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!shown || !visible || document.hidden) return;
    const delta = last ? Math.min(.066, (now - last) / 1000) : 0;
    last = now;
    const dt = playing && active ? delta * speed : 0;
    if (live) {
      clock = wrap(clock + dt);
      for (let i = 0; i < 3; i++) angle[i] = (angle[i] + spin[i] * dt * TAU / length) % TAU;
      spin = renderer.draw(delta, clock * TAU / length, angle);
      // A software GL implementation may need fewer pixels. Geometry stays constant.
      if (dt && delta > .031) low++;
      else low = Math.max(0, low - 1);
      if (low > 13 && quality > .56) {
        quality = Math.max(.56, quality * .8);
        renderer.scale(quality);
        low = 0;
      }
    }
    if (flow && dt) {
      elapsed += dt;
      if (elapsed >= hold) shuffle(true);
    }
    if (live || flow) timeline();
    if ((live && renderer.transitioning()) || ((live || flow) && playing && active)) requestDraw();
    else last = 0;
  }

  function loadFilm() {
    const night = document.documentElement.dataset.theme === 'dark';
    const src = night ? (narrow.matches ? film.dataset.portrait : film.dataset.night) :
      (narrow.matches ? film.dataset.tall : film.dataset.wide);
    if (film.getAttribute('src') === src) return;
    if (reelReady) returnAt = film.currentTime;
    reelReady = false;
    film.classList.remove('ready');
    film.muted = true;
    film.src = src;
    film.playbackRate = speed;
  }

  function sync() {
    const token = ++request;
    active = shown && visible && !document.hidden && !one('dialog[open]');
    clearTimeout(pauseTimer);
    if (!playing || !active || live) {
      if (live && playing && active && !still.matches) pauseTimer = setTimeout(() => film.pause(), 850);
      else film.pause();
    } else if (!failed) {
      loadFilm();
      film.playbackRate = speed;
      film.play().catch(e => {
        if (token !== request || e.name === 'AbortError' || live) return;
        playing = false;
        labels();
      });
    } else {
      choose(initial);
      return;
    }
    last = 0;
    requestDraw();
  }
  film.onloadedmetadata = () => {
    if (returnAt) {
      film.currentTime = wrap(returnAt);
      returnAt = 0
    }
    film.playbackRate = speed;
  };
  film.onloadeddata = () => {
    reelReady = true;
    film.classList.add('ready')
  };
  film.ontimeupdate = () => {
    if (!live && !flow) timeline()
  };
  if (film.requestVideoFrameCallback) {
    function tick() {
      if (shown && !live && !flow) timeline();
      film.requestVideoFrameCallback(tick);
    }
    film.requestVideoFrameCallback(tick);
  }
  film.onerror = () => {
    failed = true;
    if (!live && shown) {
      choose(initial);
      message('Film unavailable. Showing a live scene.')
    }
  };
  function updateReel() {
    if (!live && film.hasAttribute('src') && !failed) {
      loadFilm();
      sync()
    }
    requestDraw();
  };
  narrow.addEventListener('change', updateReel);
  document.addEventListener('themechange', updateReel);

  function mountRenderer(fallback = false) {
    const canvas = one('#form-view');
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      canvas.replaceWith(canvas.cloneNode(false));
      mountRenderer(true);
      renderer.select(state, true);
      requestDraw();
    }, {
      once: true
    });
    renderer = create(canvas, fallback);
  }

  function choose(next) {
    const wasLive = live;
    if (!renderer) mountRenderer();
    if (!wasLive) {
      angle = [0, 0, 0];
      spin = [0, 0, 0];
      clock = film.currentTime || 0
    }
    live = true;
    state = {
      ...next
    };
    elapsed = 0;
    renderer.select(state, !wasLive || still.matches);
    // Populate the first frame before the video starts to fade.
    if (!wasLive) spin = renderer.draw(0, clock * TAU / length, angle);
    labels();
    sync();
  }

  function other(key) {
    const n = lists[key].length;
    return (state[key] + 1 + Math.floor(Math.random() * (n - 1))) % n;
  }
  let bag = [],
    pinTransition = false;

  function shuffle(auto = false) {
    if (!bag.length) {
      bag = Object.keys(forms).map(Number);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    if (bag.length > 1 && bag.at(-1) === state.form) bag.unshift(bag.pop());
    const next = bag.pop();
    choose({
      form: next === state.form && live ? other('form') : next,
      color: other('color'),
      motion: other('motion'),
      blend: pinTransition ? state.blend : other("blend")
    });
    if (!auto) message(forms[state.form] + ' · ' + lists.color[state.color]);
  }

  function pauseFlow() {
    flow = false;
    elapsed = 0;
  }

  function original() {
    pauseFlow();
    pinTransition = false;
    live = false;
    state = {
      ...initial
    };
    speed = 1;
    clock = 0;
    if (!failed && film.hasAttribute('src')) {
      loadFilm();
      film.currentTime = 0;
      film.playbackRate = 1;
    }
    if (failed) {
      playing = false;
      film.classList.remove('ready')
    }
    labels();
    sync();
  }
  // A direct manipulation changes the very same camera angles used by playback.
  let drag;
  stage.onpointerdown = e => {
    if (!live || e.button !== 0 || !e.isPrimary) return;
    stage.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId
    };
  };
  stage.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const gain = 5 / Math.max(stage.clientWidth, 1);
    angle[0] += (e.clientX - drag.x) * gain;
    angle[1] += (e.clientY - drag.y) * gain;
    drag.x = e.clientX;
    drag.y = e.clientY;
    requestDraw();
  };
  stage.onlostpointercapture = () => drag = null;
  stage.onkeydown = e => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    angle[e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? 0 : 1] +=
      e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -.16 : .16;
    requestDraw();
  };

  function togglePlay() {
    playing = !playing;
    labels();
    sync();
  }
  play.onclick = togglePlay;
  one('#shuffle').onclick = () => shuffle();
  endless.onclick = () => {
    flow = !flow;
    elapsed = 0;
    if (flow) {
      playing = true;
      if (!live) shuffle(true);
      message('Endless on · a new scene every ' + Number((hold / speed).toFixed(1)) + ' s');
    } else message('Keeping this scene');
    labels();
    sync();
  };
  tempo.oninput = () => {
    speed = Number(tempo.value) / 100;
    film.playbackRate = speed;
    labels();
  };
  seek.oninput = () => {
    const fraction = Number(seek.value) / 1800;
    if (flow) elapsed = fraction * hold;
    else if (live) clock = fraction * length;
    else if (!failed) {
      loadFilm();
      if (film.readyState) film.currentTime = fraction * length;
      else returnAt = fraction * length;
    }
    updateTrack(seek, fraction * 100);
    requestDraw();
  };
  one('#original').onclick = original;

  function lineArt(key, index) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '-40 -26 80 52');
    svg.setAttribute('aria-hidden', 'true');
    const paths = [];
    for (let i = 0; i < 6; i++) {
      let d = '';
      for (let j = 0; j <= 60; j++) {
        const s = j / 60,
          t = s * TAU,
          f = i / 5,
          w = f - .5;
        let x = (s - .5) * 60,
          y = w * 30;
        if (key === 'motion') {
          const a = t + .48 * f;
          x = (19 + 4 * f) * Math.cos(a);
          y = (8 + f * 10) * Math.sin(t);
          if (index === 0) {
            x += 20 * w;
            y += 9 * w
          }
          if (index === 1) {
            x *= Math.cos(Math.PI * f * .85);
            y = 18 * Math.sin(a)
          }
          if (index === 2) {
            x *= .37 + f * .65;
            y *= .54 + f * .46
          }
          if (index === 3) {
            x = 25 * Math.cos(2 * t + f);
            y = 19 * Math.sin(t)
          }
          if (index === 4) {
            x = (s - .5) * 61;
            y = 11 * Math.sin(t + f) + w * 16
          }
          if (index === 5) {
            x = 26 * Math.cos(t);
            y = Math.sin(t) * 9 + 20 * Math.cos(t) * w
          }
          if (index === 6) {
            x = (s - .5) * 60;
            y = 14 * Math.sin(t * 3) * Math.sin(t / 2) ** 6 + w * 13
          }
          if (index === 7) {
            x = 20 * Math.cos(t + 2 * f);
            y = 18 * Math.sin(t)
          }
        } else {
          if (index === 0) y *= Math.cos(t / 2);
          if (index === 1) y += 7 * Math.sin(t - 2 * f);
          if (index === 2) {
            x = (4 + s * 17) * Math.cos(2 * t + f);
            y = (4 + s * 17) * Math.sin(2 * t + f)
          }
          if (index === 3) {
            x = 26 * Math.cos(t);
            y = (3 + f * 16) * Math.sin(t)
          }
          if (index === 4) {
            x = 55 * s - 26;
            y = (1 - s) * 4 * w + s * 38 * w
          }
          if (index === 5) y += Math.cos(t * 2 + f * 4) * 7;
        }
        d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      paths.push('<path d="' + d + '"/>');
    }
    svg.innerHTML = paths.join('');
    return svg;
  }

  function showBank(key) {
    bankKey = key;
    for (const b of all('[data-bank]')) b.setAttribute('aria-pressed', String(key === b.dataset.bank));
    bank.replaceChildren();
    bank.dataset.type = key;
    bank.setAttribute('aria-label', one('[data-bank="' + key + '"]').textContent);
    one('#studio-note').textContent = notes[key];
    lists[key].forEach((label, i) => {
      const b = document.createElement('button');
      b.dataset.slot = i;
      b.title = label;
      if (key === 'form') {
        const c = document.createElement('canvas');
        c.setAttribute('aria-hidden', 'true');
        proof(c, i);
        b.append(c);
      } else if (key === 'color') {
        const sample = document.createElement('i');
        const [dark, mid, light, trim] = palettes[i].slice(1).map(hex => '#' + hex);
        sample.style.background = 'linear-gradient(124deg,' + [dark, mid + ' 36%', light + ' 61%', trim + ' 63% 68%', mid + ' 77%', dark].join(',') + ')';
        b.append(sample);
      } else b.append(lineArt(key, i));
      b.append(document.createTextNode(label));
      b.onclick = () => {
        if (key !== 'blend') pauseFlow();
        const next = {
          ...state,
          [key]: i
        };
        if (key === 'blend') {
          pinTransition = true;
          next.form = live ? (state.form + 1) % forms.length : state.form;
        }
        choose(next);
      };
      bank.append(b);
    });
    labels();
    bank.scrollLeft = 0;
  }
  for (const b of all('[data-bank]')) b.onclick = () => showBank(b.dataset.bank);

  function edit(value, focus = true) {
    studio.hidden = !value;
    cinema.classList.toggle('editing', value);
    one('#cover-intro').hidden = value;
    open.setAttribute('aria-expanded', String(value));
    one('#studio-open span').textContent = value ? 'Done' : 'Scene studio';
    if (value) {
      if (!bank.children.length) showBank(bankKey);
      one('#bank [aria-pressed=true]')?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'instant'
      });
      if (focus) one('.studio-head h2').focus({
        preventScroll: true
      });
    } else if (focus) open.focus({
      preventScroll: true
    });
    if (!value && location.hash === '#scenes') history.replaceState(null, '', location.pathname + location.search);
    if (value) page.scrollIntoView({
      block: 'start',
      behavior: 'instant'
    });
    requestDraw();
  }
  open.onclick = () => edit(studio.hidden);
  one('#hide-studio').onclick = () => edit(false);
  let clean = false;

  function focusMode(value) {
    clean = value;
    if (value && !studio.hidden) edit(false, false);
    page.classList.toggle('solo', value);
    document.body.classList.toggle('watching', value);
    one('#cover-intro').hidden = value;
    one('header').inert = value;
    for (const node of all('main > :not(.atlas), footer')) node.inert = value;
    page.classList.toggle('awake', value);
    clearTimeout(previewTimer);
    if (value) previewTimer = setTimeout(() => page.classList.remove('awake'), 2400);
    if (value) {
      page.scrollIntoView({
        block: 'start',
        behavior: 'instant'
      });
      one('#leave-focus').focus({
        preventScroll: true
      });
    } else one('#focus-scene').focus({
      preventScroll: true
    });
    requestDraw();
  }
  one('#focus-scene').onclick = () => focusMode(true);
  one('#leave-focus').onclick = () => focusMode(false);
  page.onpointerdown = page.onpointermove = () => {
    if (!clean) return;
    page.classList.add('awake');
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => page.classList.remove('awake'), 1800);
  };
  document.addEventListener('keydown', e => {
    if (!shown || one('dialog[open]')) return;
    if (e.key === 'Escape') {
      if (clean) focusMode(false);
      else if (!studio.hidden) edit(false);
    }
    if (clean && e.code === 'Space' && e.target !== one('#leave-focus')) {
      e.preventDefault();
      togglePlay()
    }
  });

  function showFilm() {
    shown = true;
    cinema.hidden = false;
    page.classList.add('cinematic');
    document.body.classList.add('has-film');
    one('#landscape').hidden = true;
    one('.plot-nav').hidden = true;
    one('#cover-intro').hidden = false;
    if (reading) {
      page.scrollIntoView({
        block: 'start',
        behavior: 'instant'
      });
      one('#film-math').focus({
        preventScroll: true
      });
    }
    reading = false;
    labels();
    sync();
  }

  function showPlot() {
    if (!shown) return;
    if (clean) focusMode(false);
    edit(false, false);
    shown = false;
    reading = true;
    page.classList.remove('cinematic');
    document.body.classList.remove('has-film');
    cinema.hidden = true;
    one('#landscape').hidden = false;
    one('.plot-nav').hidden = false;
    sync();
  }
  window.cinema = {
    showPlot,
    showFilm
  };
  one('#film-math').onclick = () => document.dispatchEvent(new Event('open-plot'));
  one('#copy-scene').onclick = async () => {
    const url = new URL(location.href);
    const fields = [live ? state.form : -1, state.motion, state.color, state.blend, Math.round(speed * 100)];
    if (live) fields.push(Math.round(clock * 1000), ...angle.map(r => Math.round((r % TAU) * 1000)));
    url.hash = 'scene/' + fields.join('/');
    try {
      await navigator.clipboard.writeText(url.href);
      message('Scene link copied');
    } catch {
      location.hash = url.hash;
      message('Copy the link in your address bar');
    }
  };

  function leavePlot() {
    document.dispatchEvent(new Event('leave-plot'));
    showFilm();
  }

  function follow() {
    if (location.hash === '#scenes') {
      if (!shown) leavePlot();
      edit(true);
      return;
    }
    if (!/^#scene\/-?\d{1,2}(\/\d{1,3}){4}(\/\d{1,5}(\/-?\d{1,4}){3})?$/.test(location.hash)) return;
    const [form, motion, color, blend, rate, time, ...camera] = location.hash.slice(7).split('/').map(Number);
    if (form < -1 || form >= forms.length || motion >= motions.length || color >= palettes.length || blend >= transitions.length || rate < 25 || rate > 200) return;
    if (!shown) leavePlot();
    speed = rate / 100;
    pinTransition = true;
    pauseFlow();
    if (form < 0) {
      live = false;
      labels();
      sync()
    } else {
      choose({
        form,
        motion,
        color,
        blend
      });
      if (time !== undefined) {
        clock = wrap(time / 1000);
        angle = camera.map(r => r / 1000);
        spin = renderer.draw(0, clock * TAU / length, angle);
      }
    }
    page.scrollIntoView({
      block: 'start',
      behavior: 'instant'
    });
  }
  window.addEventListener('hashchange', follow);
  still.onchange = () => {
    if (still.matches) {
      playing = false;
      pauseFlow();
      labels();
      sync()
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync()
  }).observe(cinema);
  new ResizeObserver(requestDraw).observe(stage);
  document.addEventListener('visibilitychange', sync);
  for (const d of all('dialog')) new MutationObserver(sync).observe(d, {
    attributes: true,
    attributeFilter: ['open']
  });
  if (location.hash === '#interpolation') showPlot();
  else {
    follow();
    if (!live) {
      labels();
      sync()
    }
  }
})();
