/* Three small WebGL2 scenes, no libraries.
   Water : ripples the reflection in a still photo of the pond.
   Aisle : rebuilds the bridge interior in 3D from one photo and a close-up of its far end, so you can walk down it.
   Pano  : 360 degree viewer. */
(() => {
  const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

  async function stage(canvas, frag, alpha) {
    const gl = canvas.getContext('webgl2', { alpha: !!alpha, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const side = gl.getExtension('KHR_parallel_shader_compile'), prog = gl.createProgram();
    const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, frag);
    gl.attachShader(prog, v); gl.attachShader(prog, f);
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    // asking for the result too early freezes the page, so wait until the driver says it is done
    if (side) while (!gl.isContextLost() && !gl.getProgramParameter(prog, side.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 24));
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(f) || gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const loc = {};
    const u = n => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(prog, n)));
    return {
      gl,
      f: (n, ...v) => gl['uniform' + v.length + 'f'](u(n), ...v),
      fv3: (n, a) => gl.uniform3fv(u(n), a),
      tex(unit, name, src, { mips, repeat } = {}) {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        if (mips) gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(u(name), unit);
        return t;
      },
      bind(unit, name, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(name), unit); },
      size(maxDpr) {
        const d = Math.min(devicePixelRatio || 1, maxDpr);
        const w = Math.max(1, Math.round(canvas.clientWidth * d)), h = Math.max(1, Math.round(canvas.clientHeight * d));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        return [w, h];
      },
      draw() { gl.drawArrays(gl.TRIANGLES, 0, 3); }
    };
  }

  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  /* ---------- Water ---------- */
  const WATER = `#version 300 es
precision highp float;
uniform sampler2D I, K; uniform vec2 R, Q, F; uniform float T, W, Y; uniform vec3 D[8];
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 s = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  float k = max(R.x/Q.x, R.y/Q.y);            // same maths as object-fit: cover
  vec2 uv = (s - (R - Q*k)*F) / (Q*k);
  float m = texture(K, uv).r;
  float glint = 0.;
  if (m > .002) {
    float d = max(uv.y - Y, .004);            // distance down from the far shore
    vec2 w = vec2((uv.x - .5) / (d + .22), .42 / (d + .1));
    float a = n(w*vec2(9., 7.) + vec2(T*.22, T*.9)) - .5;
    float b = n(w*vec2(21., 15.) - vec2(T*.3, -T*1.5)) - .5;
    vec2 off = vec2(a*.6 + b*.5, a + b*.6) * (.0035 + d*.016);
    for (int i = 0; i < 8; i++) {
      float age = T - D[i].z; if (age < 0. || age > 5.) continue;
      vec2 q = (uv - D[i].xy) * vec2(Q.x/Q.y, 2.6) / (.35 + d*1.8);
      float r = length(q), ring = r - age*.13;
      float e = exp(-ring*ring*900.) * exp(-age*.9);
      float v = sin(ring*150.) * e;
      off += normalize(q + 1e-4) * v * vec2(.010, .012); glint += v;
    }
    uv += off * m;
    glint = (glint*.30 + (a*b)*.35) * m;
  }
  vec3 c = texture(I, uv).rgb + glint*.5;
  c = clamp(c, 0., 1.);
  if (W > .5) {                               // lift the white sky out so the page shows through
    float al = 1. - min(c.r, min(c.g, c.b));
    al = smoothstep(.0, .06, al) * al;
    o = vec4(clamp(c - (1. - al), 0., 1.), al);
  } else o = vec4(c, 1.);
}`;

  function mask(points, blur, w = 512, h = 342) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.filter = `blur(${blur}px)`; x.fillStyle = '#fff'; x.beginPath();
    points.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * w, b * h)); x.fill();
    return c;
  }

  async function Water(host, { points, horizon, knock, blur = 2 }) {
    const canvas = host.querySelector('canvas'), img = host.querySelector('img');
    const s = await stage(canvas, WATER, knock); if (!s) return null;
    await img.decode().catch(() => {});
    if (!img.naturalWidth) return null;
    const src = await load(img.currentSrc || img.src);
    s.tex(0, 'I', src); s.tex(1, 'K', mask(points, blur));
    s.f('Q', src.naturalWidth, src.naturalHeight); s.f('W', knock ? 1 : 0); s.f('Y', horizon);
    const drops = new Float32Array(24).fill(-99); let di = 0, t0 = performance.now(), now = 0;
    const pos = () => getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const drop = (cx, cy) => {
      const r = canvas.getBoundingClientRect(), [fx, fy] = pos();
      const k = Math.max(r.width / src.naturalWidth, r.height / src.naturalHeight);
      const iw = src.naturalWidth * k, ih = src.naturalHeight * k;
      drops.set([(cx - r.left - (r.width - iw) * fx) / iw, (cy - r.top - (r.height - ih) * fy) / ih, now], di * 3);
      di = (di + 1) % 8;
    };
    let lx = 0, ly = 0;
    host.closest('section').addEventListener('pointermove', e => {
      if (Math.hypot(e.clientX - lx, e.clientY - ly) < 46) return; lx = e.clientX; ly = e.clientY; drop(lx, ly);
    }, { passive: true });
    host.closest('section').addEventListener('pointerdown', e => drop(e.clientX, e.clientY), { passive: true });
    return {
      frame(t) {
        if (s.gl.isContextLost()) { host.classList.remove('live'); return; }   // phones can drop the graphics; the photo is still underneath
        now = (t - t0) / 1000; const [w, h] = s.size(1.5), [fx, fy] = pos();
        s.f('R', w, h); s.f('F', fx, fy); s.f('T', now); s.fv3('D', drops); s.draw();
        host.classList.add('live');
      }
    };
  }

  /* ---------- Aisle ----------
     Every ray is intersected with a simple model of the bridge (two walls, pitched roof,
     aisle, raised benches, far wall). The hit point is projected back into the photo to find
     its color. At the photographer's position the result is the photo itself; moving the
     camera forward gives true parallax. Units are 1000 to the photo's width. */
  const AISLE = `#version 300 es
precision highp float;
uniform sampler2D A, B, C; uniform vec2 R, M, foc; uniform float c, hh, day, bloom, tpu, near2, bob, g;
out vec4 o;
// measured from the photo: vanishing point, photo size, walls, floor, bench tops, aisle, eaves, ridge, last bench
const vec2 VP = vec2(485.8, 388.), PS = vec2(1000., 807.2);
const vec2 C0 = vec2(280.3, 246.6), CS = vec2(418.5, 337.8);   // where the close-up of the far end sits in the full picture
const float WL = 125., WR = 125., FL = 54., BN = 45., AL = 22., AR = 31., EV = 62., RG = 88., LB = .85;
float lum(vec3 v){ return dot(v, vec3(.3, .59, .11)); }
vec3 ph(vec2 p, float l){
  vec3 v = textureLod(A, clamp(p, vec2(2.), PS - 2.) / PS, l).rgb;
  vec2 e = min(p - C0, C0 + CS - p);
  float w = smoothstep(2., 16., min(e.x, e.y));               // inside the close-up, use its finer detail
  if (w > 0.) v = mix(v, textureLod(C, (p - C0) / CS, max(0., l + near2)).rgb, w);
  return v;
}
float el(vec2 p, vec2 q, vec2 r){ return 1. - smoothstep(.66, 1.12, length((p - q) / r)); }
vec3 fill(vec2 p, vec2 d, float x, float l){    // borrow roof boards from either side of the ridge
  return mix(ph(p + vec2(-d.x, d.y), l), ph(p + d, l), smoothstep(x - 11., x + 11., p.x));
}
vec3 base(vec2 p, float l){                    // the photo with its chandeliers painted out
  vec3 v = ph(p, l);
  v = mix(v, fill(p, vec2(135., 34.), 491., l), el(p, vec2(510., 70.), vec2(98., 118.)));
  v = mix(v, fill(p, vec2(52., 11.), 490., l), el(p, vec2(494., 270.), vec2(40., 36.)));
  v = mix(v, fill(p, vec2(38., 0.), 489., l), el(p, vec2(490., 328.), vec2(26., 27.)));
  return v;
}
void lamp(inout vec3 col, vec2 s, vec2 q0, vec2 r, float z, float hit){
  float t = z - c; if (t < .03 || t > hit) return;
  vec2 q = VP + (vec2(0., bob) + s*t) / z;
  float m = el(q, q0, r) * smoothstep(.10, .30, t);
  vec3 a = ph(q, 0.), b = base(q, 0.);
  vec3 d = a - b;
  if (z > .9) d *= mix(1., (1. - smoothstep(.02, .2, day)) * smoothstep(-.12, -.02, a.r - a.b), smoothstep(331., 337., q.y));   // lamps seen through the doorway fade as the view changes
  col = max(col + d * m, 0.);
  col += vec3(1., .72, .42) * .16 * exp(-dot((q - q0)/r, (q - q0)/r)*1.1) * smoothstep(.10, .30, t);
}
void main(){
  float asp = R.x / R.y;
  vec2 uv = gl_FragCoord.xy / R;
  vec2 s = vec2((uv.x - .5)*2.*hh*asp, ((1. - uv.y) - .45)*2.*hh) + M;
  float ax = max(abs(s.x), .001), W = s.x < 0. ? WL : WR;
  float tb = max(1. - c, .0005), t = tb; int face = 0;
  float tw = W / ax; if (tw < t) { t = tw; face = 1; }
  float dr = (RG - EV)/W*ax - s.y; if (dr > 0.) { float x = (RG + bob)/dr; if (x < t) { t = x; face = 2; } }
  if (s.y > 0.) {
    float AH = s.x < 0. ? AL : AR, q = (BN - bob)/s.y; int f = 3;
    if (c + q > LB) { q = (FL - bob)/s.y; f = 4; }        // past the last bench there is only floor
    else if (ax*q < AH) { q = (FL - bob)/s.y; f = 4; if (ax*q > AH) { q = AH/ax; f = 5; } }
    if (q < t) { t = q; face = f; }
  }
  float z = c + t;
  vec2 p = VP + (vec2(0., bob) + s*t) / z;
  float lod = max(0., log2(t/z * 2.*hh/R.y * tpu + 1e-4));
  vec3 col = base(p, lod);

  // the light outside, spilling in
  vec2 q = s*g / vec2(1000., 1454.5) + foc;
  vec3 outd = texture(B, clamp(q, .002, .998)).rgb;
  vec3 sun = vec3(1., .92, .80);
  float spill = pow(clamp(z, 0., 1.), 7.) * day;
  float blue = smoothstep(.02, .22, col.b - max(col.r, col.g*.72));      // blue hour turns to daylight as you walk
  col = mix(col, vec3(.80, .80, .62)*(.30 + 1.15*lum(col) + .25*smoothstep(560., 330., p.y)), blue * day * (face == 0 ? .0 : .85));
  float eye = mix(1., .46, smoothstep(.40, .88, c));   // the room falls darker as you near the light
  col *= eye;
  if (face == 4) {                              // the runner catches the light; the boards beside it stay in shade
    float lane = 1. - smoothstep(AL - 4., AL + 14., abs(s.x*t));
    col = mix(col*.62, col, lane) + sun*spill*mix(.05, .45, lane);
  } else col += sun*col*spill*.7;
  if (face == 0) {
    vec2 e = smoothstep(vec2(401., 335.), vec2(404., 338.), p) * (1. - smoothstep(vec2(572., 442.), vec2(575., 445.), p));
    vec2 d = min(p - vec2(402., 336.), vec2(574., 480.) - p);
    float ring = 1. - smoothstep(9., 17., min(d.x, d.y));       // the string lights stay up around the frame
    float op = e.x*e.y*(1. - ring * smoothstep(.34, .62, col.r/eye) * smoothstep(-.02, .06, (col.r - col.b)/eye) * (1. - smoothstep(.52, .74, c)));
    col = mix(col, outd*(.35 + .75*day), op * smoothstep(0., .25, day));
  }
  lamp(col, s, vec2(490., 328.), vec2(23., 24.), .94, t + .02);
  lamp(col, s, vec2(494., 270.), vec2(37., 33.), .585, t);
  lamp(col, s, vec2(510., 70.), vec2(92., 112.), .22, t);

  // halo around the doorway
  vec2 dr2 = max(abs(s*tb - vec2(2., 1.)) - vec2(86., 53.), 0.);
  col += sun * exp(-length(dr2)/(8. + 30.*day)) * .26 * day * (1. - smoothstep(.8, .97, c));
  if (c > .97) col = mix(col, outd*1.08, smoothstep(.97, .985, c));
  col = mix(col, vec3(.933, .949, .973), bloom);
  o = vec4(col, 1.);
}`;

  async function Aisle(pin, { near, close, far }) {
    const canvas = pin.querySelector('canvas');
    const s = await stage(canvas, AISLE, false); if (!s) return null;
    const [a, c2, b] = await Promise.all([load(near), load(close), load(far)]);
    s.tex(0, 'A', a, { mips: true }); s.tex(1, 'B', b); s.tex(2, 'C', c2, { mips: true });
    s.f('tpu', a.naturalWidth / 1000); s.f('near2', Math.log2(c2.naturalWidth / 418.5 / (a.naturalWidth / 1000)));
    return {
      frame(p, mx, my) {
        if (s.gl.isContextLost()) { pin.classList.remove('live'); return; }
        const [w, h] = s.size(1.75), asp = w / h;
        const S = (x, y, v) => { v = Math.min(1, Math.max(0, (v - x) / (y - x))); return v * v * (3 - 2 * v); };
        const hh = Math.min(346, 458 / asp), hw = hh * asp, tall = asp < 1;
        const c = .985 * Math.min(1, Math.max(0, p / .78));
        s.f('R', w, h); s.f('hh', hh); s.f('c', c);
        s.f('M', mx * hw * .05, my * hh * .03);
        s.f('bob', Math.sin(c * 44) * .7 * (1 - S(.8, .97, c)));
        s.f('day', S(.05, .72, p)); s.f('bloom', S(.93, 1, p));
        // how much of the couple's photo shows: faces first, then the whole picture
        const end = Math.min(470, 545 * asp), door = 85 / (1 - c), k = S(.5, .82, p);
        const half = Math.pow(Math.pow(hw, -4) + Math.pow(door, -4), -.25);
        s.f('g', (tall ? 285 + (end - 285) * k : end * (.6 + .4 * S(.1, .85, p))) / half);
        s.f('foc', tall ? .5 + .035 * k : .5, tall ? .285 + .13 * k : .29);
        s.draw(); pin.classList.add('live');
      }
    };
  }

  /* ---------- 360 ---------- */
  const PANO = `#version 300 es
precision highp float;
uniform sampler2D A, B; uniform vec2 R, V, V2; uniform float f, mixv;
out vec4 o;
vec3 look(sampler2D t, vec2 v, float fo){
  vec2 s = (gl_FragCoord.xy*2. - R) / R.y * fo;
  vec3 d = normalize(vec3(s, 1.));
  float cp = cos(v.y), sp = sin(v.y);
  d = vec3(d.x, d.y*cp + d.z*sp, d.z*cp - d.y*sp);
  float yaw = atan(d.x, d.z) + v.x;
  return textureLod(t, vec2(fract(yaw/6.2831853 + .5), .5 - asin(clamp(d.y, -1., 1.))/3.14159265), 0.).rgb;
}
void main(){
  vec3 a = look(A, V, f);
  if (mixv > 0.) a = mix(a, look(B, V2, f*(1. - .28*(1. - mixv))), smoothstep(0., 1., mixv));
  o = vec4(a, 1.);
}`;

  async function Pano(canvas) {
    const s = await stage(canvas, PANO, false); if (!s) return null;
    return {
      max: s.gl.getParameter(s.gl.MAX_TEXTURE_SIZE),
      upload: img => s.tex(2, 'A', img, { repeat: true }),
      free: t => t && s.gl.deleteTexture(t),
      frame({ a, b, v, v2, fov, mix }) {
        if (s.gl.isContextLost()) { canvas.style.visibility = 'hidden'; canvas.parentElement.style.background = 'center / cover url(assets/pano/bridge-sm.webp)'; return; }
        const [w, h] = s.size(1.75);
        s.bind(0, 'A', a); s.bind(1, 'B', b || a);
        s.f('R', w, h); s.f('V', v[0], v[1]); s.f('V2', v2 ? v2[0] : v[0], v2 ? v2[1] : v[1]);
        s.f('f', fov); s.f('mixv', b ? mix : 0); s.draw();
      }
    };
  }

  window.Keeler = { Water, Aisle, Pano, load };
})();
