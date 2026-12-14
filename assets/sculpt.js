// A shared parametric grid keeps neighboring vertices connected during a change of form.
// The small line proofs and the Canvas fallback use exactly the same geometry as the GPU.
window.Sculpt = (() => {
  const {
    sin,
    cos,
    sqrt,
    abs,
    PI,
    hypot,
    pow,
    max,
    min
  } = Math, TAU = 2 * PI;
  const forms = ['Trefoil', 'Orbit', 'Bloom', 'Nautilus', 'Möbius', 'Ripple', 'Helix', 'Clove', 'Infinity', 'Crown', 'Supercube', 'Ribbon', 'Lattice', 'Vortex', 'Pearl', 'Quatrefoil'];
  const motions = ['Drift', 'Tumble', 'Breathe', 'Twist', 'Tide', 'Orbit', 'Pulse', 'Precess'];
  const transitions = ['Melt', 'Sweep', 'Spiral', 'Echo', 'Fan', 'Ripple'];
  const palettes = [
    ['Cobalt', '030f54', '1238e9', '9be2ff', 'ffcc74'],
    ['Copper', '440e12', 'c84017', 'ffd590', 'a6feff'],
    ['Lagoon', '002b38', '007e8a', '93ffdc', 'eed879'],
    ['Iris', '280361', '8234dc', 'e7beff', '5cffe7'],
    ['Mercury', '111420', '4d5a71', 'f2faff', 'accaff'],
    ['Rose', '490c27', 'e83465', 'ffbba8', 'ffe99a'],
    ['Amber', '4b1b04', 'e98a0a', 'fff393', 'ff7253'],
    ['Pine', '062719', '1b7959', 'a8f3ae', 'ecd394'],
    ['Glacier', '06244d', '008bd8', 'bafffb', 'ffd7b0'],
    ['Orchid', '3a103d', 'b426a0', 'fface9', '79e4ff'],
    ['Indigo', '100938', '373093', '908bfc', 'ff9984'],
    ['Graphite', '07080c', '262d37', '9ea5b3', 'fafefb'],
    ['Ochre', '442318', 'a1532a', 'fcd995', 'f9eed1'],
    ['Citrus', '17260c', '7da014', 'f5ff94', '77f8ca'],
    ['Coral', '530c1b', 'fb542f', 'ffc2a3', 'ffe383'],
    ['Ultraviolet', '241168', '3b57ed', 'e690ff', 'feac94']
  ];
  const colors = palettes.map(row => row.slice(1).flatMap(s => s.match(/../g).map(c => parseInt(c, 16) / 255)));
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const power = (a, n) => Math.sign(a) * pow(abs(a), n);

  function center(k, t) {
    switch (k) {
      case 0:
        return [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -1.23 * sin(3 * t), .78];
      case 1:
        return [1.32 * cos(t), 1.26 * sin(t), .27 * sin(3 * t), .63 + .14 * cos(3 * t)];
      case 6:
        return [1.08 * cos(2 * t), .68 * (t - PI), 1.08 * sin(2 * t), .51 + .054 * sin(3 * t)];
      case 8:
        return [1.92 * cos(t), 1.15 * sin(2 * t), .78 * sin(t), .54];
      case 11:
        return [1.78 * cos(t), .95 * sin(3 * t + .5), 1.12 * sin(2 * t), .32];
      case 12:
        return [(1.2 + .49 * cos(5 * t)) * cos(2 * t), (1.2 + .49 * cos(5 * t)) * sin(2 * t), .75 * sin(5 * t), .37];
      default:
        return [(1.55 + .58 * cos(4 * t)) * cos(3 * t), (1.55 + .58 * cos(4 * t)) * sin(3 * t), .81 * sin(4 * t), .39];
    }
  }

  function section(k, t) {
    const [x, y, z, r] = center(k, t), a = center(k, t - .001), b = center(k, t + .001);
    let dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    let d = hypot(dx, dy, dz);
    dx /= d;
    dy /= d;
    dz /= d;
    const c = hypot(dx, dy),
      nx = -dy / c,
      ny = dx / c;
    return v => {
      if (k === 11) v = v * .54 + .92 * sin(2 * t);
      const h = r * cos(v),
        g = r * sin(v) * (k === 11 ? 2.45 : 1);
      return [x + nx * h - dz * ny * g, y + ny * h + dz * nx * g, z + c * g];
    };
  }

  function column(k, u) {
    const t = TAU * u;
    switch (k) {
      case 2:
        return v => {
          let b = v * .5,
            r = sin(b) * (1 + .29 * cos(6 * t + 1.9 * sin(2 * b)) * sin(b));
          return [r * cos(t), r * sin(t), .68 * cos(b) + .17 * r * sin(6 * t + b * 3)]
        };
      case 3:
        return v => {
          const a = t * 2.35,
            r = .095 + u * u * 1.05,
            q = r * (1 + .58 * cos(v));
          return [q * cos(a), q * sin(a), .58 * r * sin(v) + 1.2 * u - .56]
        };
      case 4:
        return v => {
          const m = (v / PI - 1) * .65,
            r = 1.04 + m * cos(t * .5);
          return [r * cos(t), r * sin(t) * .67 + m * sin(t * .5) * .8, r * sin(t) * .74 - m * sin(t * .5) * .67]
        };
      case 5:
        return v => {
          let r = v / TAU,
            a = .32 * sin(13 * r - 1.2 * cos(t * 3)) * r + .21 * cos(10 * r);
          return [r * cos(t), .59 * r * sin(t) + a, .82 * r * sin(t) - a * .42]
        };
      case 7:
        return v => {
          let b = v * .5,
            r = sin(b) * (.88 + .21 * sin(11 * t + 4 * b) * sin(b));
          return [r * cos(t), cos(b), r * sin(t)]
        };
      case 9:
        return v => {
          let r = 1 + .22 * cos(v) + .15 * cos(7 * t);
          return [r * cos(t), .44 * sin(v) + .48 * cos(5 * t) + .33 * r * sin(t), r * sin(t)]
        };
      case 10:
        return v => {
          const p = x => power(x, .32),
            r = p(sin(v * .5));
          return [r * p(cos(t)), p(cos(v * .5)), r * p(sin(t))]
        };
      case 13:
        return v => {
          const b = v * .5,
            r = .68 + .41 * sin(4 * t + b * 3) * sin(b),
            w = t + b * 1.32;
          return [r * cos(w) * sin(b), r * sin(w) * sin(b), .8 * cos(b)]
        };
      case 14:
        return v => {
          let b = v * .5,
            r = sin(b) * (.98 + .038 * sin(18 * b));
          return [r * cos(t), cos(b), r * sin(t)]
        };
      default:
        return section(k, t);
    }
  }

  function build(form, W, H) {
    const data = new Float32Array((W + 1) * (H + 1) * 3),
      start = [10, 10, 10],
      end = [-10, -10, -10];
    let i = 0;
    for (let x = 0; x <= W; x++) {
      const point = column(form, x / W);
      for (let y = 0; y <= H; y++) {
        const xyz = point(y * TAU / H);
        for (let l = 0; l < 3; l++) {
          start[l] = min(start[l], xyz[l]);
          end[l] = max(end[l], xyz[l]);
          data[i++] = xyz[l];
        }
      }
    }
    const offset = start.map((a, i) => (a + end[i]) / 2);
    let r = 0;
    for (i = 0; i < data.length; i += 3) {
      const x = data[i] -= offset[0],
        y = data[i + 1] -= offset[1],
        z = data[i + 2] -= offset[2];
      r = max(r, x * x + y * y + z * z);
    }
    const scale = .915 / sqrt(r);
    for (i = 0; i < data.length; i++) data[i] *= scale;
    return data;
  }

  function proof(canvas, id) {
    const ctx = canvas.getContext('2d'),
      W = 72,
      H = 16,
      a = build(id, W, H);
    canvas.width = 156;
    canvas.height = 106;
    ctx.translate(78, 53);
    ctx.scale(53, -53);
    ctx.strokeStyle = '#1b316e';
    ctx.lineWidth = .023;
    for (let i = 0; i <= W; i += 2) {
      ctx.beginPath();
      for (let j = 0; j <= H; j++) {
        const n = (i * (H + 1) + j) * 3,
          x = a[n],
          y = a[n + 1],
          z = a[n + 2];
        ctx.lineTo(x * .95 + z * .31, y * .94 + z * .34);
      }
      ctx.stroke();
    }
  }

  // Local time on a common surface domain. Every transition starts at 0 and ends at 1.
  function weight(mode, u, v, f) {
    if (f >= 1 || f <= 0) return f;
    let delay = 0;
    if (mode === 1) delay = u;
    if (mode === 2) delay = .5 + .5 * sin(TAU * (u + v));
    if (mode === 3) delay = abs(u * 2 - 1);
    if (mode === 4) delay = v;
    if (mode === 5) delay = .5 + .5 * cos(TAU * (3 * u + 2 * v));
    return smooth(mode ? f * 1.78 - .78 * delay : f);
  }

  function gpu(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'low-power'
    });
    if (!gl) return;
    const program = gl.createProgram();

    function attach(type, src) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec3 position;
      layout(location=1) in vec2 st;
      layout(location=2) in vec3 vertexNormal;
      out vec3 viewNormal;
      out vec3 pos;
      out vec2 uv;
      void main(){
        float lens=1.0-position.z*.135;
        gl_Position=vec4(position.xy,-position.z*.6,lens);
        pos=position;uv=st;viewNormal=vertexNormal;
      }`);
    attach(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in vec3 viewNormal;
      in vec3 pos;
      in vec2 uv;
      uniform vec3 ink[4];
      uniform float phase;
      out vec4 frag;
      float bell(float v){return exp(-v*v);}
      void main(){
        vec3 n=normalize(dot(viewNormal,viewNormal)<1.e-16?cross(dFdx(pos),dFdy(pos)):viewNormal);
        vec3 eye=normalize(vec3(-pos.xy*.135,1.));
        if(dot(n,eye)<0.)n=-n;
        vec3 r=reflect(-eye,n);
        float s=uv.x*126.+uv.y*2.;
        float width=max(.0001,fwidth(s));
        float a=fract(s);
        float grooves=1.-smoothstep(.15,.83,width);
        float edge=(1.-smoothstep(.045,.07+width*.62,abs(a-.26)))*grooves;
        float fin=sin(s*6.283185)*grooves;
        float side=clamp(dot(n,normalize(vec3(-.72,.88,.34)))*.5+.5,0.,1.);
        float glare=r.x*.55+r.y*.7+.27*sin(phase)+.12*sin(pos.z*5.+phase);
        float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        vec3 body=mix(ink[0]*.37,ink[1],smoothstep(.09,.84,side));
        body*=.865+.135*fin;
        body+=ink[1]*.19*(1.+sin(r.y*6.+phase));
        float shine=.65*bell(glare*3.4)+.48*bell((glare-.08)*21.);
        float band=bell((r.x*.6-r.y*.43+.21*sin(phase+pos.y*3.)+.32)*10.);
        body=mix(body,ink[2],.54*shine+.62*rim+.27*edge);
        body+=ink[2]*(.27*edge*(shine+side)+.19*shine*shine);
        body=mix(body,ink[3],band*(.28+edge*.65));
        body*=clamp(.81+.25*pos.z+.08*pos.y,.42,1.);
        frag=vec4(body,1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const color = gl.getUniformLocation(program, 'ink[0]'),
      phase = gl.getUniformLocation(program, 'phase');
    const W = 224,
      H = 88,
      st = [],
      tri = [];
    for (let i = 0; i <= W; i++) {
      for (let j = 0; j <= H; j++) {
        st.push(i / W, j / H);
        if (i === W || j === H) continue;
        let a = i * (H + 1) + j,
          b = a + H + 1;
        tri.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
    for (let i = 1; i >= 0; i--) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      if (i) gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(st), gl.STATIC_DRAW);
      else gl.bufferData(gl.ARRAY_BUFFER, st.length * 6, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(i, 3 - i, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(i);
    }
    // Average tangents across neighboring cells before shading. Weld a seam only if
    // both parameter endpoints coincide (open surfaces keep their own edge normals).
    const normals = new Float32Array(st.length * 3 / 2);

    function aligned(p, i, j) {
      return abs(p[i] - p[j]) + abs(p[i + 1] - p[j + 1]) + abs(p[i + 2] - p[j + 2]) < .0001;
    }

    function normalField(p) {
      const step = 3 * (H + 1);
      for (let x = 0; x <= W; x++) {
        for (let y = 0; y <= H; y++) {
          const n = x * step + 3 * y;
          let l = n - step,
            r = n + step,
            up = n - 3,
            down = n + 3;
          if (x === 0) l = aligned(p, n, n + W * step) ? n + (W - 1) * step : n;
          if (x === W) r = aligned(p, n, n - W * step) ? n - (W - 1) * step : n;
          if (y === 0) up = aligned(p, n, n + H * 3) ? n + (H - 1) * 3 : n;
          if (y === H) down = aligned(p, n, n - H * 3) ? n - (H - 1) * 3 : n;
          const ax = p[r] - p[l],
            ay = p[r + 1] - p[l + 1],
            az = p[r + 2] - p[l + 2];
          const bx = p[down] - p[up],
            by = p[down + 1] - p[up + 1],
            bz = p[down + 2] - p[up + 2];
          normals[n] = ay * bz - az * by;
          normals[n + 1] = az * bx - ax * bz;
          normals[n + 2] = ax * by - ay * bx;
        }
      }
    }
    const position = gl.getParameter(gl.ARRAY_BUFFER_BINDING),
      light = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, light);
    gl.bufferData(gl.ARRAY_BUFFER, normals.byteLength, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(2);
    return {
      W,
      H,
      draw(p, c, t) {
        normalField(p);
        gl.bindBuffer(gl.ARRAY_BUFFER, light);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, normals);
        gl.bindBuffer(gl.ARRAY_BUFFER, position);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, p);
        gl.uniform3fv(color, c);
        gl.uniform1f(phase, t);
        gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
      }
    };
  }

  // On systems without hardware acceleration, draw the same vertices as engraved contours.
  function etched(canvas) {
    const W = 100,
      H = 36,
      ctx = canvas.getContext('2d');
    return {
      W,
      H,
      draw(p, c) {
        const scale = canvas.width / 2;
        ctx.setTransform(scale, 0, 0, -scale, scale, scale);
        ctx.clearRect(-1, -1, 2, 2);
        ctx.lineWidth = 1.4 / scale;
        ctx.strokeStyle = 'rgb(' + Array.from(c.slice(3, 6), n => Math.round(n * 210)).join(',') + ')';
        for (let mode = 0; mode < 2; mode++) {
          for (let i = 0; i <= (mode ? W : H); i++) {
            ctx.beginPath();
            for (let j = 0; j <= (mode ? H : W); j++) {
              const l = ((mode ? i : j) * (H + 1) + (mode ? j : i)) * 3,
                s = 1 / (1 - .135 * p[l + 2]);
              ctx.lineTo(p[l] * s, p[l + 1] * s);
            }
            ctx.stroke();
          }
        }
      }
    };
  }

  function create(canvas, force2d = false) {
    let output = force2d ? null : gpu(canvas);
    if (!output) {
      if (!canvas.getContext('2d')) {
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas = fresh;
      }
      output = etched(canvas);
    }
    const {
      W,
      H
    } = output;
    const src = build(0, W, H),
      coords = new Float32Array(src.length),
      pose = new Float32Array(src.length);
    const fromInk = new Float32Array(colors[0]),
      ink = fromInk.slice(),
      motion = new Float32Array(motions.length),
      priorMotion = motion.slice();
    motion[0] = 1;
    let dest = src.slice(),
      config = null,
      f = 1,
      quality = 1;

    function select(next, instant = false) {
      const changed = !config || config.form !== next.form;
      const snap = instant || !config;
      if (changed) dest = build(next.form, W, H);
      src.set(coords);
      fromInk.set(ink);
      priorMotion.set(motion);
      config = {
        ...next
      };
      f = snap ? 1 : 0;
    }

    function draw(delta, t, angle) {
      f = min(1, f + delta / 1.48);
      const ease = smooth(f),
        m = config.motion;
      for (let i = 0; i < ink.length; i++) ink[i] = fromInk[i] * (1 - ease) + colors[config.color][i] * ease;
      for (let i = 0; i < motion.length; i++) motion[i] = priorMotion[i] * (1 - ease) + (m === i ? ease : 0);
      if (f === 1) coords.set(dest);
      else
        for (let i = 0; i < coords.length; i += 3) {
          const n = i / 3;
          const a = weight(config.blend, Math.floor(n / (H + 1)) / W, (n % (H + 1)) / H, f);
          for (let k = i; k < i + 3; k++) coords[k] = src[k] + (dest[k] - src[k]) * a;
        }
      // Continuous angular velocities for the multi-turn modes avoid a jump at 2π.
      const [drift, tumble, breath, twist, tide, orbit, pulse, precess] = motion;
      const yaw = .36 + .51 * sin(t) * drift + .25 * sin(2 * t) * breath + angle[0];
      const pitch = .29 + .21 * cos(t) * drift + .33 * sin(t) * tide + angle[1];
      const roll = .19 * drift * sin(t) + .36 * precess * cos(t) + angle[2];
      const ax = cos(pitch),
        bx = sin(pitch),
        ay = cos(yaw),
        by = sin(yaw),
        az = cos(roll),
        bz = sin(roll);
      for (let i = 0; i < pose.length; i += 3) {
        let x = coords[i],
          y = coords[i + 1],
          z = coords[i + 2];
        let k = 1 - .075 * breath * (1 - cos(t * 2)) - .041 * pulse * (1 + sin(y * 14 + t * 4));
        x *= k;
        y *= k;
        z *= k;
        if (twist > .0001 || precess > .0001) {
          let a = twist * .97 * y * sin(2 * t) + precess * .52 * sin(t + 4 * z),
            s = sin(a),
            c = cos(a),
            tmp = x;
          x = c * x - s * z;
          z = c * z + s * tmp;
        }
        if (tide > .0001) y += .087 * tide * sin(x * 5 + z * 2 + t * 2);
        let rx = ay * x + by * z,
          rz = ay * z - by * x,
          ry = ax * y - bx * rz;
        pose[i] = az * rx - bz * ry;
        pose[i + 1] = bz * rx + az * ry;
        pose[i + 2] = bx * y + ax * rz;
      }
      const size = Math.round(min(1360, canvas.clientWidth * min(max(window.devicePixelRatio || 1, 1.35), 2)) * quality);
      if (size > 0 && canvas.width !== size) canvas.width = canvas.height = size;
      output.draw(pose, ink, t);
      return [tumble + orbit, .72 * tumble, precess + .3 * orbit];
    }
    return {
      select,
      draw,
      transitioning: () => f < 1,
      scale: n => quality = n
    };
  }
  return {
    forms,
    motions,
    transitions,
    palettes,
    proof,
    create
  };
})();
