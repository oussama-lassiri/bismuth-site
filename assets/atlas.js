// The existing Matrix Lab links still open the same view.
(() => {
  function labLink() {
    if (/^#(lab$|scope$|view\/)/.test(location.hash)) {
      location.replace('./lab/' + location.hash);
      return true;
    }
  }
  window.addEventListener('hashchange', labLink);
  if (labLink()) return;
  const programs = all('[data-program]');
  const choices = one('#tasks');

  function selectTask(value) {
    const i = Number(value);
    choices.value = String(i);
    programs.forEach((b, k) => {
      b.setAttribute('aria-pressed', String(i === k));
      one('#sample-' + k).hidden = i !== k;
    });
  }
  choices.onchange = () => selectTask(choices.value);
  programs.forEach(b => b.onclick = () => selectTask(b.dataset.program));
  const {
    w,
    h,
    bits
  } = window.PLATES;
  const decoded = atob(bits),
    size = w * h;
  const fields = ['Folded surface', 'Circular wave', 'Standing wave'].map((name, k) => {
    const data = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      const n = (size * k + i) * 2;
      const raw = decoded.charCodeAt(n) + decoded.charCodeAt(n + 1) * 256;
      data[i] = (raw >= 32768 ? raw - 65536 : raw) / 32767;
    }
    return {
      name,
      data
    };
  });
  const canvas = one('#surface'),
    ctx = canvas.getContext('2d', {
      alpha: true
    });
  const sheet = one('#math-sheet'),
    slider = one('#height-control'),
    play = one('#animate-plot');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const prev = new Float32Array(size),
    values = new Float32Array(size),
    xs = new Float32Array(size),
    ys = new Float32Array(size);
  const xknots = new Float32Array(w);
  for (let i = 0; i < w; i++) xknots[i] = i / (w - 1) * 1.38 - .19;
  let shape = 0,
    amplitude = 1,
    W = 0,
    H = 0,
    ratio = 1,
    compact = false,
    ongoing = false,
    visible = true;
  let time = 0,
    animation = 0,
    lastTime = 0,
    tween = 1,
    frame = 0,
    redraw = true;
  values.set(fields[0].data);
  // Let the first fold settle into place once. Any action ends the entrance.
  let entrance = 0;

  function stopEntrance() {
    entrance = 0;
    invalidate()
  }
  one('.atlas').addEventListener('pointerdown', stopEntrance, {
    once: true
  });
  one('.atlas').addEventListener('keydown', stopEntrance, {
    once: true
  });

  function invalidate() {
    redraw = true;
    if (!frame && visible) frame = requestAnimationFrame(render);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    if (!W || !H) return;
    compact = W < 740;
    ratio = Math.min(2.4, 2650 / W, Math.max(1.6, window.devicePixelRatio));
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    measureLabels();
    invalidate();
  }
  const tour = one('.walkthrough'),
    probe = one('.probe'),
    intro = one('#cover-intro');
  let step = 0,
    mode = 2,
    inspected = false,
    remembered;

  function showStep(next) {
    if (next === 1) window.cinema.showPlot();
    if (next === 4) {
      sheet.showModal();
      crossSection();
      return
    }
    const enter = next > 0;
    entrance = 0;
    if (!step && enter) {
      remembered = {
        amplitude,
        animation
      };
      if (ongoing) toggle();
      animation = 0;
      adjust(100);
      inspected = true;
    } else if (!enter && remembered) {
      animation = remembered.animation;
      adjust(remembered.amplitude * 100);
    }
    step = next;
    intro.hidden = enter;
    tour.hidden = !enter;
    measureLabels();
    one('.atlas').classList.toggle('story', enter);
    one('#inspect').setAttribute('aria-expanded', String(enter));
    one('#inspect span').textContent = enter ? 'See Rust source' : 'Behind the math';
    all('#tour-copy>div').forEach((el, i) => {
      el.hidden = i !== step - 1
    });
    one('#step-back').disabled = step <= 1;
    one('#step-next span').textContent = ['', 'Fit the curves', 'Fill the surface', 'Explore a slice'][step];
    one('#step-count').textContent = step + ' of 3';
    play.disabled = enter;
    one('#cycle-style').disabled = step > 0 && step < 3;
    if (!step && location.hash === '#interpolation') history.replaceState(null, '', location.pathname + location.search);
    all('#paint button').forEach(el => {
      el.disabled = step > 0 && step < 3
    });
    if (!media.matches && canvas.animate) canvas.animate([{
      opacity: .25,
      transform: 'translateY(6px)'
    }, {
      opacity: 1,
      transform: 'translateY(0)'
    }], {
      duration: 380,
      easing: 'ease-out'
    });
    invalidate();
    one('.atlas').scrollIntoView({
      block: 'start',
      behavior: media.matches ? 'instant' : 'smooth'
    });
    if (!enter) one('#inspect').focus({
      preventScroll: true
    });
    else one('#step-next').focus({
      preventScroll: true
    });
  }
  one('#inspect').onclick = () => showStep(step ? 4 : 1);
  one('#leave-tour').onclick = () => showStep(0);
  one('#step-next').onclick = () => showStep(step + 1);
  one('#step-back').onclick = () => showStep(step - 1);
  document.addEventListener('keydown', e => {
    if (step && e.key === 'Escape' && !one('dialog[open]')) showStep(0);
  });
  all('#paint button').forEach(el => el.onclick = () => {
    mode = Number(el.dataset.style);
    all('#paint button').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    invalidate();
  });
  one('#cycle-style').onclick = () => {
    const modes = all('#paint button');
    const chosen = modes[(modes.findIndex(el => Number(el.dataset.style) === mode) + 1) % modes.length];
    chosen.click();
    one('#cycle-style').title = 'Drawing style · ' + chosen.title;
    one('#cycle-style').setAttribute('aria-label', 'Drawing style is ' + chosen.title + '. Change style');
  };

  function columns() {
    const blue = '#1635ed';
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = step === 2 ? blue : '#b9c5f8';
    ctx.lineWidth = step === 2 ? 1.6 : .8;
    for (let i = 0; i < w; i += 12) {
      ctx.beginPath();
      for (let j = 0; j < h; j += step === 2 ? 1 : 9) {
        const n = j * w + i;
        ctx.lineTo(xs[n], ys[n]);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1.2;
    ctx.fillStyle = step === 2 ? '#ff4c1a' : blue;
    ctx.strokeStyle = '#f8f9fc';
    for (let j = 0; j < h; j += 9)
      for (let i = 0; i < w; i += 12) {
        const n = j * w + i;
        ctx.beginPath();
        ctx.arc(xs[n], ys[n], compact ? 2.45 : 3.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
  }

  function positionProbe() {
    probe.hidden = compact || inspected || step !== 0 || ongoing || amplitude < .4;
    if (probe.hidden) return;
    const px = W * .69;
    let py = H;
    for (let j = 0; j < h; j++) {
      const n = j * w,
        i = Math.round((px - xs[n]) / (xs[n + 1] - xs[n]));
      if (i >= 0 && i < w) py = Math.min(py, ys[n + i]);
    }
    probe.style.left = px + 'px';
    probe.style.top = Math.max(85, py + 18) + 'px';
  }


  function project() {
    const a = amplitude * (1 - entrance * .12);
    for (let j = 0; j < h; j++) {
      const v = j / (h - 1),
        k = j * w;
      const sway = animation * .055 * Math.sin(v * 4 + time) + entrance * .032 * Math.sin(v * 4 - 3 * entrance);
      for (let i = 0; i < w; i++) {
        const x = xknots[i],
          n = k + i,
          z = values[n];
        const u = x + .19 * (.5 - v) + sway;
        const roll = animation * .065 * Math.sin(10 * x + time * 1.35 + v * 5) * (.6 + x * .45);
        if (step) {
          const q = i / (w - 1),
            cx = .5 + (.82 * q - .41) + .16 * (.5 - v);
          xs[n] = W * (compact ? cx : .437 + cx * .54);
          ys[n] = H * (compact ? .505 + .48 * (.44 + .37 * v - .23 * q - a * .53 * z) : .44 + .37 * v - .23 * q - a * .53 * z);
          continue;
        }
        const y = .813 - .252 * u + (.128 + .285 * u) * (v - .4) - a * (z * .81 + roll);
        xs[n] = W * (compact ? (u - .72) * 1.75 + .56 : u);
        ys[n] = H * (compact ? (.47 + y * .52) : y);
      }
    }
  }
  // Walk the projected mesh back to front in each pixel column.
  // The last strip covering a pixel is the one closest to the viewer.
  let bitmap, ink, tints;
  const shade = new Float32Array(size);

  const palette = new Uint32Array(512);
  const colors = [
    [248, 249, 252],
    [210, 221, 255],
    [117, 141, 255],
    [40, 71, 252],
    [22, 45, 238],
    [9, 28, 186],
    [6, 17, 100],
    [4, 12, 52]
  ];
  for (let n = 0; n < 512; n++) {
    const t = n / 512 * (colors.length - 1),
      k = Math.floor(t),
      a = t - k;
    const c = colors[k].map((v, i) => Math.round(v + (colors[k + 1][i] - v) * a));
    palette[n] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0];
  }
  // Keep the entire mesh below the text on small displays. Adjust the
  // orthographic projection as one plane, without flattening individual peaks.
  let avoid = [];

  function measureLabels() {
    const rect = canvas.getBoundingClientRect();
    const title = one('#book-title').getBoundingClientRect();
    const button = one('.cover-copy a').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(one('.cover-copy p'));
    const lines = [title, ...range.getClientRects(), button].filter(b => b.width);
    avoid = lines.map(r => [r.right - rect.x + 20, r.bottom - rect.y + Math.min(25, H * .029)]);
  }

  function frameDrawing() {
    let low = H,
      high = 0;
    const inset = H * (compact ? .516 : .03),
      bottom = H * (compact ? .984 : .974);
    for (let i = 0; i < size; i++) {
      if (xs[i] < -10 || xs[i] > W + 10) continue;
      low = Math.min(ys[i], low);
      high = Math.max(ys[i], high);
    }
    const offset = Math.min(low, inset);
    const fit = (bottom - inset) / (Math.max(high, bottom) - offset);
    let shear = 0;
    for (let i = 0; i < size; i++) {
      const y = ys[i] = inset + (ys[i] - offset) * fit;
      if (step || xs[i] < 0 || xs[i] > W * .75) continue;
      for (const [right, base] of avoid) {
        if (xs[i] < right && y < base) shear = Math.max(shear, (base - y) / (.90 - xs[i] / W));
      }
    }
    if (!shear) return;
    let top = inset;
    high = bottom;
    for (let i = 0; i < size; i++) {
      const y = ys[i] += shear * (.90 - xs[i] / W);
      if (xs[i] < -10 || xs[i] > W + 10) continue;
      high = Math.max(high, y);
      top = Math.min(top, y);
    }
    let zoom = (bottom - inset) / (high - top);
    for (let i = 0; i < size; i++) {
      if (xs[i] < 0 || xs[i] > W * .75) continue;
      for (const [right, base] of avoid) {
        if (xs[i] < right && high > ys[i]) zoom = Math.min(zoom, (bottom - base) / (high - ys[i]));
      }
    }
    for (let i = 0; i < size; i++) ys[i] = bottom + (ys[i] - high) * zoom;
  }

  function draw() {
    project();
    frameDrawing();
    positionProbe();
    if (step === 1 || step === 2) {
      columns();
      return
    }
    const pw = canvas.width,
      ph = canvas.height;
    if (!bitmap || bitmap.width !== pw || bitmap.height !== ph) {
      bitmap = ctx.createImageData(pw, ph);
      ink = new Uint32Array(bitmap.data.buffer);
      tints = new Int8Array(pw * ph);
      let seed = 123456;
      for (let i = 0; i < tints.length; i++) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        tints[i] = (seed & 255) - 128;
      }
    }
    const pitch = (xs[1] - xs[0]) * (pw / W),
      ystep = ph / H,
      xstep = pw / W,
      scale = 1 / pitch;
    const thickness = .48 * ratio;
    ink.fill(0);
    for (let i = w; i < size - w; i++) {
      const dx = (ys[i + 1] - ys[i - 1]) * W / (2 * pitch * H) * xstep;
      const dz = (ys[i + w] - ys[i - w]) * (h - 1) / (2 * H) + .19 * dx;
      const x = dx * .68,
        z = (dz - .44) * 1.12;
      const d = (.74 - .55 * x - .39 * z) / Math.sqrt(1 + x * x + z * z);
      shade[i] = Math.min(.94, Math.max(0, .665 - .86 * d));
    }
    shade.copyWithin(0, w, 2 * w);
    shade.copyWithin(size - w, size - 2 * w, size - w);

    for (let x = 0; x < pw; x++) {
      let previous = 0,
        p0 = 0,
        light0 = 0,
        seen = false;
      for (let j = 0; j < h; j++) {
        const offset = j * w,
          u = (x - xs[offset] * xstep) * scale,
          i = Math.floor(u),
          t = u - i;
        if (i < 0 || i > w - 2) continue;
        const n = offset + i;
        const y = (ys[n] + (ys[n + 1] - ys[n]) * t) * ystep;
        const light = shade[n] + (shade[n + 1] - shade[n]) * t;
        if (seen) {
          const end = Math.min(ph, Math.floor(Math.max(previous, y) + .5)),
            start = Math.max(0, Math.floor(Math.min(previous, y) + .5));
          const gap = previous - y,
            inv = 1 / gap;
          let off = start * pw + x;
          const norm = Math.sqrt(1 + ((ys[n] - ys[n + 1]) * ystep * scale) ** 2);
          for (let yy = start; yy < end; yy++, off += pw) {
            const f = (yy + .5 - y) * inv;
            const sh = light + (light0 - light) * f;
            const uv = u + (p0 - u) * f;
            const fiber = Math.abs(uv - Math.round(uv)) * pitch;
            const line = Math.abs(gap) * Math.min(f, 1 - f) / norm;
            const noise = tints[off] / 128;
            let density;
            if (mode === 0) {
              density = sh * .77 + .015 + Math.max(0, Math.min(1, thickness + .45 - line)) * .46 + Math.max(0, Math.min(1, thickness * .64 + .38 - fiber)) * .23 + noise * .048;
            } else if (mode == 3) {
              const ring = Math.abs(f - .5) * Math.abs(gap) / norm;
              density = .04 + .56 * sh + Math.min(1, Math.max(0, (ratio * .71 - ring))) * .49 + noise * .105;
            } else {
              const s = fiber / pitch,
                q = Math.abs(f - .5),
                dist = Math.sqrt(s * s + q * q);
              density = sh * .36 + .033 + Math.max(0, Math.min(1, ratio * 2.7 * (.211 + sh * .367 - dist))) * .55 + noise * .123;
            }
            ink[off] = palette[Math.max(0, Math.min(511, density * 511 | 0))];
          }

        }
        seen = true;
        previous = y;
        light0 = light;
        p0 = u;
      }
    }
    ctx.putImageData(bitmap, 0, 0);
  }

  function render(now) {
    frame = 0;
    if (!visible || !W || !H) return;
    const run = ongoing && !step && !one('dialog[open]');
    if (!redraw && now - lastTime < 31) {
      frame = requestAnimationFrame(render);
      return
    }
    const dt = lastTime ? Math.min(70, now - lastTime) : 16;
    lastTime = now;
    if (tween < 1) {
      tween = media.matches ? 1 : Math.min(1, tween + dt / 740);
      const blend = tween * tween * (3 - 2 * tween);
      for (let i = 0; i < size; i++) values[i] = prev[i] + (fields[shape].data[i] - prev[i]) * blend;
    }
    if (entrance) entrance = Math.max(0, entrance - dt / 810);
    if (run) {
      time += dt * .0014;
      animation = Math.min(1, animation + dt * .001)
    }
    draw();
    redraw = false;
    if (run || tween < 1 || entrance > 0) frame = requestAnimationFrame(render);
  }

  function change(index) {
    inspected = true;
    entrance = 0;
    shape = (index + fields.length) % fields.length;
    prev.set(values);
    tween = 0;
    one('#fig-title').textContent = fields[shape].name;
    one('#fig-no').textContent = '0' + (shape + 1);
    invalidate();
  }

  function adjust(v) {
    slider.value = String(v);
    amplitude = Number(slider.value) / 100;
    slider.style.setProperty('--val', slider.value / slider.max * 100 + '%');
    one('#height-value').textContent = amplitude.toFixed(2);
    invalidate();
  }

  function toggle() {
    ongoing = !ongoing;
    play.setAttribute('aria-pressed', String(ongoing));
    play.setAttribute('aria-label', ongoing ? 'Pause the surface' : 'Animate the surface');
    invalidate();
  }
  slider.oninput = () => {
    inspected = true;
    adjust(slider.value)
  };
  one('#prev-plot').onclick = () => change(shape - 1);
  one('#next-plot').onclick = () => change(shape + 1);
  play.onclick = toggle;
  let drag;
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    inspected = true;
    probe.hidden = true;
    canvas.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      a: amplitude * 100,
      touch: e.pointerType === 'touch'
    };
  };
  canvas.onpointermove = e => {
    if (drag) adjust(Math.round(drag.a + (drag.touch ? (e.clientX - drag.x) * .55 : (drag.y - e.clientY) * .45)))
  };
  canvas.onlostpointercapture = () => drag = null;
  canvas.onkeydown = e => {
    if (e.key === 'ArrowRight') change(shape + 1);
    else if (e.key === 'ArrowLeft') change(shape - 1);
    else if (e.key === 'ArrowUp') adjust(+slider.value + 5);
    else if (e.key === 'ArrowDown') adjust(+slider.value - 5);
    else if (e.key === ' ' && !step) toggle();
    else return;
    e.preventDefault();
  };
  const slice = one('#section-plot'),
    row = one('#section-row');

  function crossSection() {
    const g = slice.getContext('2d'),
      width = slice.clientWidth,
      height = slice.clientHeight;
    slice.width = 2 * width;
    slice.height = 2 * height;
    g.scale(2, 2);
    const idx = (+row.value - 1) * 9 * w;
    one('#row-value').textContent = row.value;
    row.style.setProperty('--val', ((+row.value - 1) / 16 * 100) + '%');
    const x = i => 12 + (width - 24) * i / (w - 1),
      y = i => height * .62 - fields[shape].data[idx + i] * height * .85;
    g.beginPath();
    g.strokeStyle = '#ced3e2';
    g.moveTo(0, height * .62);
    g.lineTo(width, height * .62);
    g.stroke();
    g.beginPath();
    g.strokeStyle = '#1f3cee';
    g.lineWidth = 2;
    for (let i = 0; i < w; i++) g.lineTo(x(i), y(i));
    g.stroke();
    for (let i = 0; i < w; i += 12) {
      g.beginPath();
      g.arc(x(i), y(i), 3, 0, Math.PI * 2);
      g.fillStyle = '#0c1527';
      g.fill();
    }
  }

  one('#close-math').onclick = () => sheet.close();
  sheet.onclick = e => {
    if (e.target === sheet) sheet.close()
  };
  row.oninput = crossSection;
  new ResizeObserver(() => {
    if (sheet.open) crossSection()
  }).observe(slice);
  all('dialog').forEach(d => d.addEventListener('close', invalidate));
  media.onchange = () => {
    if (media.matches) {
      stopEntrance();
      if (ongoing) toggle()
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate()
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(() => {
    measureLabels();
    invalidate()
  }).observe(intro);
  document.fonts.ready.then(() => {
    measureLabels();
    invalidate()
  });
  adjust(100);
  resize();

  document.addEventListener('leave-plot', () => {
    if (step) showStep(0);
    if (ongoing) toggle();
  });
  one('#back-film').onclick = () => {
    if (ongoing) toggle();
    window.cinema.showFilm();
  };
  document.addEventListener('open-plot', () => showStep(1));
  document.addEventListener('themechange', () => {
    invalidate();
    if (sheet.open) crossSection();
  });
  function linkedTour() {
    if (!step && location.hash === '#interpolation') showStep(1)
  }
  window.addEventListener('hashchange', linkedTour);
  linkedTour();
})();