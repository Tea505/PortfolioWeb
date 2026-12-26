/*
  The black hole in the Overview, drawn live. Every pixel follows its own ray of light through the
  curved space around the hole, so it stays sharp however far you zoom in.

  The bending only depends on two things: how far from the hole you look, and how far round it the
  light has travelled. So it's worked out once, into a small table, and the graphics card looks the
  answers up. That is what keeps it light enough for old phones.

  blackHole(canvas, ready, failed) builds it in small slices, then calls ready(draw).
*/
function blackHole(canvas, ready, failed) {
  var gl = null;
  try {
    gl = canvas.getContext("webgl", { antialias: false, depth: false });
  } catch (e) {}
  var fine = gl && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  if (!fine || fine.precision < 20 || !gl.getExtension("OES_standard_derivatives")) return failed();
  gl.getExtension("EXT_shader_texture_lod");
  var later = gl.getExtension("KHR_parallel_shader_compile");

  /* ---------- the bending of light: 1/distance along each ray, and how fast it changes ---------- */
  var RAYS = 512, // looking angles, packed tightest round the edge of the shadow
    STEPS = 512, // positions along the way, over one and a half turns
    CAMERA = 26, // how far away we are, in units where the horizon is at 2
    WIDEST = 1.5,
    TURN = Math.PI * 3,
    edge = 0;
  function pull(u) {
    return 3 * u * u - u;
  }
  // the exact angle that separates falling in from getting away
  (function () {
    var lo = 0.05,
      hi = 0.6;
    for (var i = 0; i < 40; i++) {
      edge = (lo + hi) / 2;
      var u = 1 / CAMERA,
        v = u / Math.tan(edge),
        h = 0.006;
      while (u > 0 && u < 0.5) {
        v += pull(u) * h * 0.5;
        u += v * h;
        v += pull(u) * h * 0.5;
      }
      if (u > 0) lo = edge;
      else hi = edge;
    }
  })();
  var rays = new Uint8Array(RAYS * STEPS * 4);
  function trace(i) {
    var t = (i / (RAYS - 1)) * 2 - 1,
      d = Math.pow(Math.abs(t), 4),
      angle = t < 0 ? edge - d * (edge - 0.0005) : edge + d * (WIDEST - edge),
      u = 1 / CAMERA,
      v = u / Math.tan(angle),
      h = TURN / (STEPS - 1) / 5,
      done = false;
    for (var j = 0; j < STEPS; j++) {
      var o = (j * RAYS + i) * 4,
        a = Math.round(Math.max(0, Math.min(1, u * 2)) * 65535),
        b = Math.round(Math.max(0, Math.min(1, v * 0.8 + 0.5)) * 65535);
      rays[o] = a >> 8;
      rays[o + 1] = a & 255;
      rays[o + 2] = b >> 8;
      rays[o + 3] = b & 255;
      for (var s = 0; s < 5 && !done; s++) {
        var a1 = pull(u),
          v2 = v + (a1 * h) / 2,
          a2 = pull(u + (v * h) / 2),
          v3 = v + (a2 * h) / 2,
          a3 = pull(u + (v2 * h) / 2),
          v4 = v + a3 * h,
          a4 = pull(u + v3 * h);
        u += (h * (v + 2 * v2 + 2 * v3 + v4)) / 6;
        v += (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6;
        if (u > 0.5 || u < 0) {
          u = u < 0 ? 0 : 0.5;
          v = 0;
          done = true;
        }
      }
    }
  }

  /* ---------- the gas: long streaks at five sizes, wrapping round the disk ---------- */
  var AROUND = 1024,
    ACROSS = 2048,
    gas = new Uint8Array(AROUND * ACROSS),
    sizes = [
      // streaks around, per unit of distance, strength
      [14, 2.6, 0.44],
      [34, 6, 0.24],
      [80, 13, 0.14],
      [30, 27, 0.1],
      [46, 58, 0.08],
    ].map(function (z, k) {
      var c = { n: z[0], per: z[1], amt: z[2] * 255, k: k + 1, y: -1, a: null, b: null };
      c.line = new Float32Array(z[0] + 1);
      c.cell = new Uint8Array(AROUND);
      c.mix = new Float32Array(AROUND);
      for (var x = 0; x < AROUND; x++) {
        var f = (x / AROUND) * z[0];
        c.cell[x] = f;
        f -= c.cell[x];
        c.mix[x] = f * f * (3 - 2 * f);
      }
      return c;
    });
  function noise(x, y, s) {
    var n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) & 0xffffff) / 16777215;
  }
  var sum = new Float32Array(AROUND);
  function weave(y) {
    var r = 5.2 + (15.8 * y) / (ACROSS - 1),
      x;
    sum.fill(0);
    sizes.forEach(function (c) {
      var at = r * c.per,
        row = Math.floor(at),
        f = at - row;
      f = f * f * (3 - 2 * f);
      if (c.y !== row) {
        c.y = row;
        c.a = [];
        c.b = [];
        for (x = 0; x < c.n; x++) {
          c.a.push(noise(x, row, c.k));
          c.b.push(noise(x, row + 1, c.k));
        }
      }
      for (x = 0; x < c.n; x++) c.line[x] = (c.a[x] + (c.b[x] - c.a[x]) * f) * c.amt;
      c.line[c.n] = c.line[0];
      for (x = 0; x < AROUND; x++) {
        var q = c.cell[x],
          l = c.line[q];
        sum[x] += l + (c.line[q + 1] - l) * c.mix[x];
      }
    });
    gas.set(sum, y * AROUND);
  }

  /* ---------- what the graphics card runs for every pixel ---------- */
  var VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }",
    FRAGMENT = `#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
precision highp float;
uniform sampler2D map, gas;
uniform vec2 size;
uniform vec4 view;   // half width in pixels, scale, cos, sin of the tilt
uniform vec3 lens;   // critical angle, widest angle, fade
uniform float time;
const float INC = 0.115, CAM = 26.0, PI = 3.14159265;
vec2 cell(vec2 p) {
  vec4 t = texture2D(map, (p + 0.5) / 512.0);
  return vec2(dot(t.rg, vec2(65280.0, 255.0)) / 65535.0 * 0.5, (dot(t.ba, vec2(65280.0, 255.0)) / 65535.0 - 0.5) / 0.8);
}
vec2 path(float x, float a) {
  vec2 p = vec2(x, a / (3.0 * PI)) * 511.0, i = floor(p), f = p - i;
  return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + 1.0), f.x), f.y);
}
float streak(float a, float r, float t, vec2 dx, vec2 dy) {
  float u = (a + 0.62 * pow(6.0 / r, 1.5) * t) / (2.0 * PI);
  vec2 at = vec2(fract(u), (r - 5.2) / 15.8);
#ifdef GL_EXT_shader_texture_lod
  return texture2DGradEXT(gas, at, dx, dy).r;
#else
  float w = fract(u + 0.5) - 0.5;
  if (fwidth(at.x) > 0.5) at.x = w;
  return texture2D(gas, at).r;
#endif
}
void main() {
  vec2 p = gl_FragCoord.xy - vec2(size.x * 0.5, size.y * 0.6);
  p = vec2(p.x * view.z - p.y * view.w, p.x * view.w + p.y * view.z) / (view.x * view.y);
  p.y += 0.125;
  float ci = cos(INC), si = sin(INC);
  vec3 d = normalize(vec3(0.0, ci, -si) * 1.12 + vec3(1, 0, 0) * p.x + vec3(0.0, si, ci) * p.y);
  vec3 e1 = vec3(0.0, -ci, si);
  float cs = -dot(d, e1);
  vec3 e2 = d + e1 * cs;
  float sn = length(e2);
  e2 /= max(sn, 1e-6);
  float psi = atan(sn, cs), off = psi - lens.x, px = fwidth(psi);
  float x = off < 0.0 ? -pow(min(1.0, -off / (lens.x - 0.0005)), 0.25) : pow(min(1.0, off / (lens.y - lens.x)), 0.25);
  x = x * 0.5 + 0.5;
  float a0 = atan(-e1.z, e2.z);
  if (a0 < 0.0) a0 += PI;
  vec3 col = vec3(0.0);
  float through = 1.0;
  for (int k = 0; k < 3; k++) {
    float a = a0 + float(k) * PI;
    vec2 q = path(x, min(a, 3.0 * PI));
    float u = max(q.x, 1e-4), r = 1.0 / u, thin = fwidth(r);
    float inn = smoothstep(5.2, 6.1, r), out_ = pow(clamp((21.0 - r) / 11.0, 0.0, 1.0), 1.6);
    vec3 n = cos(a) * e1 + sin(a) * e2, t = -sin(a) * e1 + cos(a) * e2;
    vec3 v = normalize(-q.y / u * n + t);
    float ph = atan(n.y, n.x);
    float w = time / 8.0;
    // how far one pixel reaches across the gas, worked out without the jump where the angle wraps
    vec2 nx = dFdx(n.xy), ny = dFdy(n.xy);
    float nn = dot(n.xy, n.xy) * 2.0 * PI, shear = -0.93 * pow(6.0 / r, 1.5) / r * 38.0 / (2.0 * PI);
    vec2 dx = vec2((n.x * nx.y - n.y * nx.x) / nn + shear * dFdx(r), dFdx(r) / 15.8);
    vec2 dy = vec2((n.x * ny.y - n.y * ny.x) / nn + shear * dFdy(r), dFdy(r) / 15.8);
    float g1 = streak(ph, r, time + 40.0, dx, dy), g2 = streak(ph, r, time + 32.0, dx, dy);
    float g = mix(g1, g2, w);
    g = 0.5 + (g - 0.5) / sqrt((1.0 - w) * (1.0 - w) + w * w);
    g = max(0.0, (g - 0.34) * 2.5);
    g = g * g * 0.95 + 0.05;
    g = mix(g, 0.32, smoothstep(0.5, 3.0, thin));
    float rr = max(r, 5.0), vk = sqrt(1.0 / (rr - 2.0)), c = dot(v, vec3(n.y, -n.x, 0.0));
    float sh = sqrt(1.0 - 2.0 / rr) * sqrt(1.0 - vk * vk) / (1.0 - vk * c);
    float e = inn * out_ * pow(6.2 / rr, 1.55) * g * 4.2 * pow(sh, 3.9);
    e /= 1.0 + thin * thin * 0.06;
    float h = clamp(pow(6.0 / rr, 0.62) * sh, 0.0, 1.5);
    col += through * e * vec3(1.0, 0.10 + 0.46 * h, 0.005 + 0.27 * h * h * h);
    through *= 1.0 - inn * out_ * min(0.93, 0.35 + 0.65 * g) * 0.75;
  }
  // the last ring: light that went all the way round, never thinner than the screen can draw
  float wide = max(0.00022, px * 0.85), round_ = atan(e2.z, e2.x);
  float grain = 0.72 + 0.28 * sin(round_ * 23.0 + time * 0.785398 * 2.0) * sin(round_ * 9.0 - time * 0.785398);
  col += through * vec3(1.0, 0.55, 0.22) * (0.55 - 0.3 * e2.x) * grain * exp(-off * off / (wide * wide));
  // soft light round it all
  float glow = exp(-abs(off) * 9.0) * 0.045 + exp(-abs(p.y - 0.02) * 9.0 - p.x * p.x * 1.4) * 0.05;
  glow *= smoothstep(-0.05, 0.06, off);
  col = col * 1.55 + glow * vec3(1.0, 0.5, 0.2) / (1.0 + view.y * 0.5);
  float m = max(col.r, max(col.g, col.b)), y = 1.0 - exp(-m * 1.15);
  vec3 o = col / max(m, 1e-5) * y;
  float hot = clamp((m - 1.6) / 5.0, 0.0, 1.0);
  o = mix(o, vec3(y), hot * 0.6);
  o = pow(clamp(o, 0.0, 1.0), vec3(1.0 / 1.55)) * lens.z;
  o += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  // see-through where there's nothing, so the stars behind show; solid inside the shadow
  float solid = max(1.0 - smoothstep(-px, px, off), min(1.0, max(o.r, max(o.g, o.b)) * 1.6));
  gl_FragColor = vec4(o, max(solid, max(o.r, max(o.g, o.b))) * lens.z);
}`;

  function texture(unit, w, h, format, data, smooth) {
    var T = gl.TEXTURE_2D;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(T, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(T, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, smooth ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
    if (smooth) gl.generateMipmap(T);
  }
  function shader(type, source) {
    var s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  var program = gl.createProgram();
  shader(gl.VERTEX_SHADER, VERTEX);
  shader(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);

  function finish() {
    if (gl.isContextLost()) return failed();
    // let the driver compile in its own time where it can
    if (later && !gl.getProgramParameter(program, later.COMPLETION_STATUS_KHR))
      return setTimeout(finish, 30);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return failed();
    gl.useProgram(program);
    texture(0, RAYS, STEPS, gl.RGBA, rays, false);
    texture(1, AROUND, ACROSS, gl.LUMINANCE, gas, true);
    rays = gas = sizes = null;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var at = {};
    ["map", "gas", "size", "view", "lens", "time"].forEach(function (n) {
      at[n] = gl.getUniformLocation(program, n);
    });
    gl.uniform1i(at.map, 0);
    gl.uniform1i(at.gas, 1);
    // half: half the disk picture's width in canvas pixels at zoom 1. tilt: clockwise, in degrees.
    ready(function draw(half, zoom, tilt, fade, seconds) {
      var t = (tilt * Math.PI) / 180;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform4f(at.view, half, zoom, Math.cos(t), Math.sin(t));
      gl.uniform3f(at.lens, edge, WIDEST, fade);
      gl.uniform1f(at.time, seconds % 8);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  }
  // a few milliseconds at a time, so the page never hitches while it's being built
  var job = 0;
  (function work() {
    var until = performance.now() + 6;
    while (job < RAYS + ACROSS && performance.now() < until) {
      if (job < RAYS) trace(job);
      else weave(job - RAYS);
      job++;
    }
    if (job < RAYS + ACROSS) setTimeout(work, 4);
    else finish();
  })();
}
