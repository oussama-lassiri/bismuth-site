/* Matrix Lab. Coordinates in the plot and the exported program use the same
   parameterization. Only rotations change during playback. */
(() => {
  const tau = Math.PI * 2,
    deg = tau / 360,
    {
      sin,
      cos,
      hypot
    } = Math;
  const screen = one('#scope'),
    tube = one('#tube'),
    ctx = screen.getContext('2d', {
      alpha: false
    });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const shapes = [{
    name: 'Trefoil knot',
    u: 252,
    v: 40,
    angle: [-17, 9, -14],
    style: 'tube'
  }, {
    name: 'Radial wave',
    u: 88,
    v: 84,
    angle: [69, 24, -10],
    style: 'grid'
  }, {
    name: 'Helical coil',
    u: 255,
    v: 32,
    angle: [11, 0, 19],
    style: 'tube'
  }, {
    name: 'Hopper crystal',
    u: 128,
    v: 48,
    angle: [-49, 19, 30],
    style: 'step'
  }];
  let model = 0,
    angles = shapes[0].angle.slice(),
    running = !reduced.matches,
    power = true;
  let geometry, vertices, matrix, radius, depth, width = 0,
    height = 0,
    viewSize = 0;
  let compact = false,
    dirty = true,
    visible = false,
    frameId = 0,
    last = 0,
    lastReadout = -1;
  const lines = document.createElement('canvas'),
    glow = lines.getContext('2d');
  const grid = document.createElement('canvas'),
    base = grid.getContext('2d');
  const phosphor = document.createElement('canvas'),
    haze = phosphor.getContext('2d');
  const knobSet = [];
  const xyz = (index, u, v) => {
    if (index === 0) {
      const t = tau * u,
        a = tau * v,
        dx = cos(t) + 4 * cos(2 * t),
        dy = -sin(t) + 4 * sin(2 * t),
        dz = -3 * cos(3 * t);
      const r = hypot(dx, dy),
        l = hypot(r, dz),
        s = .66 * cos(a),
        h = .66 * sin(a);
      return [1.32 * (sin(t) + 2 * sin(2 * t) - s * dy / r - h * dx * dz / (r * l)),
        cos(t) - 2 * cos(2 * t) + s * dx / r - h * dy * dz / (r * l), -sin(3 * t) + h * r / l
      ];
    }
    if (index === 1) {
      const x = 8 * (u - .5),
        y = 7 * (v - .5),
        r = hypot(x, y);
      return [x, y, 2.4 * cos(3.2 * r) / (1 + .42 * r * r)];
    }
    if (index === 2) {
      const t = tau * 3.5 * u,
        a = tau * v,
        r = 1.65 + .54 * cos(a);
      return [(u - .5) * 7.6 + .54 * sin(a), r * cos(t), r * sin(t)];
    }
    const a = 4 * u,
      edge = Math.floor(a) % 4,
      t = 2 * (a - Math.floor(a)) - 1;
    const steps = 12 * v,
      layer = Math.floor(steps),
      f = steps - layer;
    const r = 3.1 - .215 * (layer + Math.min(1, f * 2)),
      z = 1.55 - .28 * (layer + Math.max(0, 2 * f - 1));
    return [r * [1, -t, -1, t][edge], r * [t, 1, -t, -1][edge], z];
  };

  function rotation([rx, ry, rz]) {
    const [x, y, z] = [rx * deg, ry * deg, rz * deg], a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z);
    return [c * e, b * d * e - a * f, a * d * e + b * f, c * f, b * d * f + a * e, a * d * f - b * e, -d, b * c, a * c];
  }

  function transform(coords, out, m) {
    for (let i = 0; i < coords.length; i += 3) {
      const x = coords[i],
        y = coords[i + 1],
        z = coords[i + 2];
      out[i] = x * m[0] + y * m[1] + z * m[2];
      out[i + 1] = x * m[3] + y * m[4] + z * m[5];
      out[i + 2] = x * m[6] + y * m[7] + z * m[8];
    }
  }

  function loadModel(k) {
    model = k;
    const obj = shapes[k];
    angles = obj.angle.slice();
    const points = [];
    for (let i = 0; i <= obj.u; i++)
      for (let j = 0; j <= obj.v; j++) points.push(...xyz(k, i / obj.u, j / obj.v));
    geometry = new Float64Array(points);
    vertices = new Float64Array(points.length);
    one('#model-title').textContent = obj.name;
    all('[data-model]').forEach((el, i) => el.setAttribute('aria-pressed', i === k));
    invalidate();
  }

  function gridLines() {
    const x = width / 2,
      y = height / 2,
      step = Math.round(width / 14);
    base.fillStyle = '#061d1a';
    base.fillRect(0, 0, width, height);
    const vignette = base.createRadialGradient(x, y, 0, x, y, width * .6);
    vignette.addColorStop(0, '#1a403a');
    vignette.addColorStop(.71, '#0e2b27');
    vignette.addColorStop(1, '#061312');
    base.fillStyle = vignette;
    base.fillRect(0, 0, width, height);
    base.lineWidth = 1;
    base.strokeStyle = 'rgba(151,230,193,.115)';
    base.beginPath();
    for (let i = -8; i <= 8; i++) {
      const n = i * step;
      base.moveTo(x + n, 0);
      base.lineTo(x + n, height);
      base.moveTo(0, y + n);
      base.lineTo(width, y + n);
    }
    base.stroke();
    base.strokeStyle = 'rgba(159,237,203,.24)';
    base.beginPath();
    base.moveTo(0, y);
    base.lineTo(width, y);
    base.moveTo(x, 0);
    base.lineTo(x, height);
    for (let i = -70; i <= 70; i++) {
      const n = i * step / 10,
        tick = i % 10 === 0 ? 7 : 3;
      base.moveTo(x + n, y - tick);
      base.lineTo(x + n, y + tick);
      base.moveTo(x - tick, y + n);
      base.lineTo(x + tick, y + n);
    }
    base.stroke();
    for (let i = -6; i <= 6; i++)
      for (let j = -5; j <= 5; j++) {
        const a = x + i * step,
          b = y + j * step;
        base.fillStyle = '#90c9ad4a';
        base.fillRect(a - 1, b - 1, 2, 2);
      }
  }

  function size() {
    const rect = screen.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    compact = rect.width < 425;
    const dpr = compact ? 2 : Math.min(2, Math.max(1.3, devicePixelRatio));
    width = Math.round(rect.width * dpr);
    height = Math.round(rect.height * dpr);
    for (const canvas of [screen, grid, lines]) {
      canvas.width = width;
      canvas.height = height
    }
    phosphor.width = width >> 1;
    phosphor.height = height >> 1;
    viewSize = Math.max(280, Math.round(rect.width * .83));
    depth = new Float32Array(viewSize * Math.ceil(viewSize * height / width));
    gridLines();
    invalidate();
  }
  // Rasterize the mesh into a small depth-only surface. The phosphor strokes
  // are drawn at full device resolution, with hidden segments attenuated.
  function triangle(i, j, k, s) {
    const p = vertices;
    const x0 = p[i] * s,
      y0 = p[i + 1] * s,
      z0 = p[i + 2];
    const x1 = p[j] * s,
      y1 = p[j + 1] * s,
      z1 = p[j + 2];
    const x2 = p[k] * s,
      y2 = p[k + 1] * s,
      z2 = p[k + 2];
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))),
      minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxX = Math.min(viewSize - 1, Math.ceil(Math.max(x0, x1, x2))),
      maxY = Math.min(depth.length / viewSize - 1, Math.ceil(Math.max(y0, y1, y2)));
    const a = x1 - x0,
      b = y1 - y0,
      c = x2 - x0,
      d = y2 - y0,
      det = a * d - c * b;
    if (Math.abs(det) < .01) return;
    const sign = det < 0 ? -1 : 1,
      dz1 = (z1 - z0) / det,
      dz2 = (z2 - z0) / det;
    for (let y = minY; y <= maxY; y++) {
      let m = (minX - x0) * d - (y - y0) * c,
        n = (y - y0) * a - (minX - x0) * b;
      for (let x = minX; x <= maxX; x++, m += d, n -= b) {
        if (m * sign < 0 || n * sign < 0 || (m + n) * sign > det * sign) continue;
        const z = z0 + dz1 * m + dz2 * n,
          off = y * viewSize + x;
        if (depth[off] < z) depth[off] = z;
      }
    }
  }

  function plot() {
    const {
      u,
      v,
      style
    } = shapes[model], s = viewSize / width;
    transform(geometry, vertices, matrix);
    const p = vertices;
    let x0 = 1e6,
      x1 = -1e6,
      y0 = 1e6,
      y1 = -1e6;
    for (let i = 0; i < p.length; i += 3) {
      x0 = Math.min(x0, p[i]);
      x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]);
      y1 = Math.max(y1, p[i + 1]);
    }
    radius = Math.min(.825 * width / (x1 - x0), (compact ? .735 : .84) * height / (y1 - y0));
    for (let i = 0; i < p.length; i += 3) {
      p[i] = width / 2 + radius * (p[i] - (x0 + x1) / 2);
      p[i + 1] = height / 2 - radius * (p[i + 1] - (y0 + y1) / 2);
    }
    depth.fill(-1e6);
    const dv = 3 * (v + 1);
    for (let i = 0; i < u; i++)
      for (let j = 0; j < v; j++) {
        const o = i * dv + 3 * j;
        triangle(o, o + dv, o + 3, s);
        triangle(o + 3, o + dv, o + dv + 3, s);
      }
    glow.clearRect(0, 0, width, height);
    glow.lineCap = 'round';
    glow.lineJoin = 'round';
    const paths = Array.from({
      length: 10
    }, () => new Path2D());

    function strip(i, stride, n, emphasis) {
      let prev = -1;
      for (let a = 0; a < n; a++, i += stride) {
        const j = i + stride;
        const x = (p[i] + p[j]) * .5,
          y = (p[i + 1] + p[j + 1]) * .5,
          z = (p[i + 2] + p[j + 2]) * .5;
        const ix = Math.floor(x * s + .5),
          iy = Math.floor(y * s + .5);
        const inside = depth[iy * viewSize + ix] - z < .16;
        const shade = inside ? Math.min(4, Math.max(1, Math.round(2.7 + z * .63))) : 0;
        const idx = shade + emphasis;
        const path = paths[idx];
        if (idx !== prev) path.moveTo(p[i], p[i + 1]);
        path.lineTo(p[j], p[j + 1]);
        prev = idx;
      }
    }
    for (let i = 0; i <= u; i++) {
      if ((style === 'step' || (compact && style === 'tube')) && i % 2) continue;
      strip(i * dv, 3, v, style === 'step' ? (i % 32 === 0 ? 5 : 0) : 5);
    }
    for (let j = 0; j <= v; j++) {
      if ((style === 'tube' || style === 'grid') && j % 2) continue;
      strip(j * 3, dv, u, style === 'step' && j % 2 === 0 ? 5 : 0);
    }
    const opacity = [.045, .16, .22, .28, .39, .075, .46, .62, .79, .98];
    for (let k = 0; k < 10; k++) {
      glow.strokeStyle = `rgba(153,255,199,${opacity[k]})`;
      glow.lineWidth = Math.max(.68, Math.min(width / 780, 1.9)) * (k < 5 ? .8 : 1.04);
      glow.stroke(paths[k]);
    }
    ctx.drawImage(grid, 0, 0);
    haze.clearRect(0, 0, phosphor.width, phosphor.height);
    haze.drawImage(lines, 0, 0, phosphor.width, phosphor.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .44;
    ctx.filter = 'blur(8px)';
    ctx.drawImage(phosphor, 0, 0, width, height);
    ctx.filter = 'blur(2px)';
    ctx.globalAlpha = .32;
    ctx.drawImage(phosphor, 0, 0, width, height);
    ctx.restore();
    ctx.drawImage(lines, 0, 0);
    const scale = Math.min(1.4, width / 755),
      tx = 47 * scale,
      ty = height - 45 * scale;
    ctx.lineWidth = 1.25 * scale;
    ctx.font = `${12*scale}px Plex,monospace`;
    ctx.strokeStyle = '#9ddfbb';
    ctx.fillStyle = '#acecc7';
    ['X', 'Y', 'Z'].forEach((letter, i) => {
      const x = matrix[i] * 21 * scale,
        y = -matrix[i + 3] * 21 * scale;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + x, ty + y);
      ctx.stroke();
      ctx.fillText(letter, tx + x * 1.49 - 3 * scale, ty + y * 1.49 + 4 * scale);
    });
  }
  const readout = one('#matrix-lcd');
  for (let i = 0; i < 9; i++) readout.appendChild(document.createElement('span'));

  function updateReadings() {
    matrix.forEach((v, i) => readout.children[i].textContent = (Math.abs(v) < .0005 ? 0 : v).toFixed(3));
    angles.forEach((v, i) => {
      const val = Math.round((((v + 180) % 360) + 360) % 360 - 180);
      knobSet[i].style.setProperty('--pos', v + 'deg');
      knobSet[i].setAttribute('aria-valuenow', val);
      knobSet[i].setAttribute('aria-valuetext', val + ' degrees');
      one('output', knobSet[i].parentNode).textContent = val + '°';
    });
  }

  function animate(now) {
    frameId = 0;
    if (!visible || !power) return;
    const moving = running && !document.querySelector('dialog[open]');
    if (moving && last && now - last < 33) {
      frameId = requestAnimationFrame(animate);
      return
    }
    if (moving && last) angles[1] = (angles[1] + Math.min(72, now - last) * .008) % 360;
    last = moving ? now : 0;
    if (dirty || moving) {
      matrix = rotation(angles);
      plot();
      if (dirty || now - lastReadout > 70) {
        updateReadings();
        lastReadout = now
      }
      dirty = false;
    }
    if (moving) frameId = requestAnimationFrame(animate);
  }

  function invalidate() {
    dirty = true;
    if (!frameId && visible && power) frameId = requestAnimationFrame(animate);
  }

  function play(run) {
    running = run;
    last = 0;
    const btn = one('#transport');
    btn.classList.toggle('paused', !run);
    one('span', btn).textContent = run ? 'Pause' : 'Play';
    btn.setAttribute('aria-label', run ? 'Pause rotation' : 'Play rotation');
    one('#motion').textContent = run ? 'Run' : 'Hold';
    invalidate();
  }

  function drag(element, apply) {
    let start = null;
    element.addEventListener('pointerdown', e => {
      if (!power || e.button !== 0) return;
      play(false);
      element.setPointerCapture(e.pointerId);
      start = [e.clientX, e.clientY, ...angles];
    });
    element.addEventListener('pointermove', e => {
      if (start && element.hasPointerCapture(e.pointerId)) {
        apply(e.clientX - start[0], e.clientY - start[1], start.slice(2));
        invalidate();
      }
    });
    element.onlostpointercapture = () => start = null;
  }

  function useKeys(el, action) {
    el.addEventListener('keydown', e => {
      if (!power) return;
      if (e.key === ' ') {
        e.preventDefault();
        play(!running);
        return
      }
      if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      play(false);
      action(e.key, (e.shiftKey ? 10 : 1) * (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1));
      invalidate();
    });
  }
  drag(screen, (dx, dy, a) => {
    angles[0] = a[0] + dy * .53;
    angles[1] = a[1] + dx * .53
  });
  useKeys(screen, (k, v) => {
    if (k === 'Home' || k === 'End') angles = shapes[model].angle.slice();
    else angles[k === 'ArrowUp' || k === 'ArrowDown' ? 0 : 1] += v
  });
  ['X', 'Y', 'Z'].forEach((axis, i) => {
    const holder = document.createElement('div');
    holder.className = 'encoder';
    holder.innerHTML = `<div role="slider" tabindex="0" aria-label="Rotate around ${axis} axis" aria-valuemin="-180" aria-valuemax="180" class="dial"><i><b></b></i></div><div><b>${axis}</b><output></output></div>`;
    one('#dial-bank').appendChild(holder);
    const dial = one('.dial', holder);
    knobSet.push(dial);
    drag(dial, (dx, dy, a) => angles[i] = a[i] + (dx - dy) * 1.5);
    useKeys(dial, (key, v) => angles[i] = key === 'Home' ? 0 : key === 'End' ? 180 : angles[i] + v);
    dial.ondblclick = () => {
      play(false);
      angles[i] = 0;
      invalidate()
    };
  });

  function thumbnail(el, i) {
    const c = el.getContext('2d');
    el.width = 112;
    el.height = 68;
    c.lineWidth = 2.3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#1f2421';
    if (i === 3) {
      for (let k = 0; k < 5; k++) {
        c.beginPath();
        const r = 42 - 8 * k;
        c.moveTo(56 - r, 27);
        c.lineTo(56, 27 - r * .52);
        c.lineTo(56 + r, 27);
        c.lineTo(56, 27 + r * .52);
        c.closePath();
        c.stroke();
      }
      c.beginPath();
      c.moveTo(14, 27);
      c.lineTo(14, 40);
      c.lineTo(56, 62);
      c.lineTo(98, 40);
      c.lineTo(98, 27);
      c.moveTo(56, 49);
      c.lineTo(56, 62);
      c.stroke();
      return;
    }
    for (let j = 0; j < (i === 1 ? 10 : 5); j++) {
      c.beginPath();
      for (let t = 0; t <= 100; t++) {
        const [x, y, z] = xyz(i, t / 100, j / (i === 1 ? 9 : 5));
        c.lineTo(56 + x * 10, 34 - y * (i === 0 ? 8 : 6) - z * (i === 1 ? 7 : 5));
      }
      c.stroke();
    }
  }
  all('[data-model]').forEach((el, i) => {
    thumbnail(one('canvas', el), i);
    el.onclick = () => loadModel(i);
  });
  one('#transport').onclick = () => play(!running);
  one('#zero').onclick = () => {
    play(false);
    loadModel(model)
  };
  one('#power').onclick = () => {
    power = !power;
    one('#power').setAttribute('aria-pressed', String(power));
    one('#power').setAttribute('aria-label', power ? 'Turn display off' : 'Turn display on');
    one('.machine').classList.toggle('off', !power);
    all('.machine button:not(#power)').forEach(el => el.disabled = !power);
    [...knobSet, screen].forEach(el => el.tabIndex = power ? 0 : -1);
    last = 0;
    invalidate();
  };

  function downloadFile(blob, file) {
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.download = file;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  one('#print').onclick = () => screen.toBlob(blob => downloadFile(blob, 'bismuth-' + model + '.png'));
  one('#source').onclick = () => {
    play(false);
    matrix = rotation(angles);
    updateReadings();
    one('#selected-frame').textContent = shapes[model].name + ' · ' + (geometry.length / 3).toLocaleString('en-US') + ' vertices';
    one('#program').innerHTML = highlight(rustProgram(model, shapes[model], matrix));
    one('#frame-url').hidden = true;
    one('#code-sheet').showModal();
  };
  one('#explain').onclick = () => {
    play(false);
    matrix = rotation(angles);
    updateReadings();
    const v = geometry.slice(0, 3),
      out = new Float64Array(3);
    transform(v, out, matrix);
    const column = values => {
      const rows = Array.from(values, x =>
        `<mtr><mtd>${x < 0 ? '<mo>−</mo>' : ''}<mn>${Math.abs(x).toFixed(3)}</mn></mtd></mtr>`);
      return `<math><mo>[</mo><mtable>${rows.join('')}</mtable><mo>]</mo></math>`;
    };
    one('#one-point').innerHTML = `<small>First vertex</small>${column(v)}<small>After rotation</small>${column(out)}`;
    one('#instruction-sheet').showModal();
  };
  one('#save-rust').onclick = () => downloadFile(new Blob([one('#program').textContent], {
    type: 'text/plain'
  }), 'main.rs');
  all('[data-shut]').forEach(b => b.onclick = () => b.closest('dialog').close());
  all('dialog').forEach(el => {
    el.addEventListener('close', () => {
      last = 0;
      invalidate()
    });
    el.addEventListener('click', e => {
      if (e.target === el) el.close()
    });
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    invalidate()
  }).observe(tube);
  new ResizeObserver(size).observe(tube);
  reduced.onchange = () => {
    if (reduced.matches) play(false)
  };
  // The fragment preserves all three angles with JS number round-trip precision.
  // Restoring a shared pose always starts paused, including on an autoplay device.
  const slugs = ['knot', 'wave', 'helix', 'crystal'];
  const link = one('#frame-link'),
    field = one('#frame-url');
  let feedback;
  link.onclick = async () => {
    const url = new URL(location.href);
    url.hash = 'view/' + [slugs[model], ...angles].join('/');
    field.value = url.href;
    try {
      await navigator.clipboard.writeText(field.value);
      one('span', link).textContent = 'Link copied';
      clearTimeout(feedback);
      feedback = setTimeout(() => one('span', link).textContent = 'Copy view link', 1600);
    } catch {
      field.hidden = false;
      field.select();
    }
  };

  function restore() {
    const [mode, slug, ...values] = location.hash.split('/');
    const which = slugs.indexOf(slug),
      pose = values.map(Number);
    if (mode !== '#view' || which < 0 || values.length !== 3 || values.some(v => !v) ||
      pose.some(v => !Number.isFinite(v) || Math.abs(v) > 1e6)) return false;
    loadModel(which);
    angles = pose;
    play(false);
    return true;
  }
  window.addEventListener('hashchange', () => {
    if (restore()) one('.machine').scrollIntoView()
  });
  if (!restore()) {
    loadModel(0);
    play(running)
  }
  size();
})();

// Keep these functions paired with xyz(). The integration check runs each generated
// program and compares transformed coordinates with the canvas calculations.
function rustProgram(index, shape, matrix) {
  const formulas = [
    `    let t = TAU * u;
    let (sa, ca) = (TAU * v).sin_cos();
    let dx = t.cos() + 4.0 * (2.0 * t).cos();
    let dy = -t.sin() + 4.0 * (2.0 * t).sin();
    let dz = -3.0 * (3.0 * t).cos();
    let r = dx.hypot(dy);
    let len = r.hypot(dz);
    let (s, h) = (0.66 * ca, 0.66 * sa);
    [
        1.32 * (t.sin() + 2.0 * (2.0*t).sin() - s*dy/r - h*dx*dz/(r*len)),
        t.cos() - 2.0 * (2.0*t).cos() + s*dx/r - h*dy*dz/(r*len),
        -(3.0*t).sin() + h*r/len,
    ]`,
    `    let x = 8.0 * (u - 0.5);
    let y = 7.0 * (v - 0.5);
    let r = x.hypot(y);
    [x, y, 2.4 * (3.2*r).cos() / (1.0 + 0.42*r*r)]`,
    `    let t = TAU * 3.5 * u;
    let (s, c) = (TAU * v).sin_cos();
    let r = 1.65 + 0.54 * c;
    [(u - 0.5) * 7.6 + 0.54 * s, r*t.cos(), r*t.sin()]`,
    `    let edge = (4.0 * u).floor() as usize % 4;
    let t = 2.0 * (4.0 * u).fract() - 1.0;
    let layer = (12.0 * v).floor();
    let f = (12.0 * v).fract();
    let r = 3.1 - 0.215 * (layer + (2.0*f).min(1.0));
    let z = 1.55 - 0.28 * (layer + (2.0*f - 1.0).max(0.0));
    [r*[1.0, -t, -1.0, t][edge], r*[t, 1.0, -t, -1.0][edge], z]`
  ];
  const rows = [0, 3, 6].map(i => '        ' + matrix.slice(i, i + 3).map(v => v.toFixed(16)).join(', ') + ',').join('\n');
  return `// Bismuth Matrix Lab — ${shape.name}
use bismuth::{gemm_f64, Layout::RowMajor, Transpose::NoTrans};
${(index===0||index===2)?'use std::f64::consts::TAU;\n':''}
fn point(u: f64, v: f64) -> [f64; 3] {
${formulas[index]}
}

fn main() {
    // Rotation captured from the display, in row-major order.
    let rotation = [
${rows}
    ];
    let (nu, nv) = (${shape.u}, ${shape.v});
    let n = (nu + 1) * (nv + 1);
    let mut points = vec![0.0; 3 * n];
    for i in 0..=nu {
        for j in 0..=nv {
            let p = point(i as f64 / nu as f64, j as f64 / nv as f64);
            for axis in 0..3 {
                points[axis * n + i * (nv + 1) + j] = p[axis];
            }
        }
    }

    // One 3 × 3 transform times a 3 × n matrix of points.
    let mut out = vec![0.0; 3 * n];
    gemm_f64(RowMajor, NoTrans, NoTrans, 3, n, 3,
             1.0, &rotation, 3, &points, n, 0.0, &mut out, n);

    // Check every coordinate against its three-term dot product.
    for axis in 0..3 {
        for i in 0..n {
            let expected: f64 = (0..3)
                .map(|k| rotation[3 * axis + k] * points[k * n + i])
                .sum();
            assert!((out[axis * n + i] - expected).abs() < 1e-12);
        }
    }
    println!("{} vertices", n);
    println!("first = {:?}", [out[0], out[n], out[2*n]]);
}
`;
}