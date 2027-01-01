// Hücre motoru: ekranı harf kutularına böler, sahnenin yazdığı hücreleri tek bir shader ile çizer.
// Her kare yalnızca küçük bir veri dokusu yüklenir; çizim ekran kartında biter.

export const GLYPHS =
  ' .·:;,-+=*~^<>/\\|()[]{}#%&@!?_\'"`$' +
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ' +
  '∫∂∑∏√∞≈≠≤≥±×÷πθλμσφωΔΩαβγεδξψ∇∈∀∃→←↑↓°²³' + 'çğıöşüÇĞİÖŞÜ−';
const INDEX = new Map([...GLYPHS].map((c, i) => [c, i]));
export const glyph = (c) => INDEX.get(c) ?? 0;
export const glyphs = (s) => Uint8Array.from([...s], glyph);

const ATLAS = 16;

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uData, uAtlas;
uniform vec2 uRes, uCell, uGrid;
uniform vec3 uRamp[4], uBg, uInk;
uniform vec4 uZone;   // saatin durduğu yer: merkez, yarı boyut (px)
uniform vec2 uZoneA;  // kısma miktarı, yumuşaklık
uniform vec4 uWave;   // merkez, yarıçap, güç
uniform float uLight, uFloor, uFoot;
out vec4 o;
vec3 ramp(float t){
  t = clamp(t,0.,1.)*3.;
  return t<1. ? mix(uRamp[0],uRamp[1],t) : t<2. ? mix(uRamp[1],uRamp[2],t-1.) : mix(uRamp[2],uRamp[3],t-2.);
}
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y);
  vec2 g = px/uCell, c = floor(g), f = px-c*uCell;
  float zd = box(px-uZone.xy, uZone.zw, min(uZone.z,uZone.w)*.6);
  float veil = 1.-uZoneA.x*(1.-smoothstep(0.,uZoneA.y,zd));
  // alt kenar: kontrollerin arkasında sahne sakinleşir
  veil *= 1.-uFloor*smoothstep(uRes.y-uFoot*2.1,uRes.y-uFoot*.95,px.y);
  vec3 col = uBg;
  // ortam ışığı: sahnenin kendi renginden taşan yumuşak parıltı
  vec2 uv = g/uGrid;
  vec4 m = textureLod(uData, uv, 3.), n = textureLod(uData, uv, 4.5);
  col += ramp(m.g/max(m.a,.04))*m.a*m.b*.055*veil + ramp(n.g/max(n.a,.04))*n.a*.06*veil;
  if(c.x<uGrid.x && c.y<uGrid.y){
    vec4 d = texelFetch(uData, ivec2(c), 0);
    float a = d.a*veil;
    float w = uWave.w*exp(-pow((length(px-uWave.xy)-uWave.z)/(uCell.x*9.),2.));
    float tone = d.g/max(d.a,.001) + w*.5;
    a = min(1., a*(1.+w*1.4));
    if(a>.004){
      int i = int(d.r*255.+.5);
      vec2 cell = vec2(i%${ATLAS}, i/${ATLAS})*uCell + f;
      float ink = texelFetch(uAtlas, ivec2(cell), 0).r;
      vec3 k = ramp(tone);
      float fill = clamp(d.b+w*.3,0.,1.);
      float gap = max(1., uCell.x*.05);
      float s = box(f-uCell*.5, uCell*.5-gap, uCell.x*.19);
      float tile = (1.-smoothstep(-.6,.6,s))*fill;
      // kutunun üstü ışığı alır, altı gölgede kalır
      vec3 tk = k*(1.06-.20*f.y/uCell.y);
      col = mix(col, tk, tile*a);
      float lum = dot(k,vec3(.3,.6,.1));
      vec3 gk = mix(k, mix(k*.16, uInk, .55), smoothstep(.25,.6,fill));
      gk = mix(gk, k*2.1, smoothstep(.25,.6,fill)*(1.-smoothstep(.10,.24,lum)));
      col = mix(col, gk, ink*a);
    }
  }
  col += (hash(px)-.5)*.009;
  o = vec4(col*uLight,1.);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Bir ders renginden dört basamak: gölge grisi, derin ton, rengin kendisi, kâğıt beyazı.
export function rampOf(color) {
  if (!color) return [[.2, .2, .2], [.36, .355, .345], [.62, .61, .59], [.953, .945, .929]];
  const c = hex(color);
  return [[.215, .212, .208], mix(c, [.07, .07, .07], .58), c, [.965, .949, .925]];
}

export class Cells {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    this.ok = !!gl;
    this.ramp = rampOf(null).flat();
    this.rampTo = this.ramp.slice();
    this.zone = { x: 0, y: 0, w: 1, h: 1, amt: 0, to: 0 };
    this.floor = { amt: 0, to: 0 };
    this.wave = null;
    this.light = 0; this.lightTo = 1;
    this.cols = this.rows = 0;
    this.base = 10;
    if (!gl) return;
    this.build();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
    canvas.addEventListener('webglcontextrestored', () => { this.ok = true; this.build(); this.dpr = 0; this.resize(); });
  }

  build() {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = this.prog = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p); gl.useProgram(p);
    this.u = {};
    for (const n of ['uData', 'uAtlas', 'uRes', 'uCell', 'uGrid', 'uRamp', 'uBg', 'uInk', 'uZone', 'uZoneA', 'uWave', 'uLight', 'uFloor', 'uFoot'])
      this.u[n] = gl.getUniformLocation(p, n);
    gl.bindVertexArray(gl.createVertexArray());
    this.data = gl.createTexture(); this.atlas = gl.createTexture();
    gl.uniform1i(this.u.uData, 0); gl.uniform1i(this.u.uAtlas, 1);
    gl.uniform3f(this.u.uBg, .066, .066, .068); gl.uniform3f(this.u.uInk, .075, .075, .075);
  }

  // Yazı tipi yüklendikten sonra çağrılır.
  resize() {
    const { canvas } = this;
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (!w || !h || (w === this.w && h === this.h && dpr === this.dpr && !this.stale)) return false;
    this.stale = false;
    Object.assign(this, { w, h, dpr });
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    // Büyük ekranda hücre de biraz büyür; hücre sayısı ve işlemci yükü sınırlı kalır.
    const css = this.base * Math.max(1, Math.min(1.7, w / 1500));
    this.cw = Math.max(5, Math.round(css * dpr)); this.ch = Math.round(this.cw * 1.3);
    this.cols = Math.ceil(canvas.width / this.cw); this.rows = Math.ceil(canvas.height / this.ch);
    const n = this.cols * this.rows;
    this.G = new Uint8Array(n);                       // istenen harf
    this.T = new Float32Array(n); this.F = new Float32Array(n); this.A = new Float32Array(n); // istenen ton, dolgu, görünürlük
    this.t = new Float32Array(n); this.f = new Float32Array(n); this.a = new Float32Array(n); // ekrandaki
    this.g = new Uint8Array(n);
    this.px = new Uint8ClampedArray(n * 4);
    this.noise = new Float32Array(n);
    let s = 1234567;
    for (let i = 0; i < n; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; this.noise[i] = ((s >>> 8) & 0xffff) / 65536; }
    if (this.ok) this.drawAtlas();
    return true;
  }

  drawAtlas() {
    const { gl, cw, ch } = this;
    const c = document.createElement('canvas');
    c.width = cw * ATLAS; c.height = ch * ATLAS;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${Math.round(cw * 1.02)}px "Etut Mono", ui-monospace, Consolas, monospace`;
    [...GLYPHS].forEach((g, i) => {
      x.save(); x.beginPath(); x.rect((i % ATLAS) * cw, (i / ATLAS | 0) * ch, cw, ch); x.clip();
      x.fillText(g, (i % ATLAS + .5) * cw, ((i / ATLAS | 0) + .53) * ch); x.restore();
    });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }

  clear() { this.A.fill(0); this.F.fill(0); }

  put(x, y, g, tone, fill, alpha = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    const i = y * this.cols + x;
    this.G[i] = g; this.T[i] = tone < 0 ? 0 : tone > 1 ? 1 : tone; this.F[i] = fill; this.A[i] = alpha > 1 ? 1 : alpha;
  }

  setColor(color, now = false) { this.rampTo = rampOf(color).flat(); if (now) this.ramp = this.rampTo.slice(); }
  ripple(x, y) { this.wave = { x, y, t: 0 }; }

  present(dt) {
    const { gl } = this;
    const n = this.cols * this.rows, { G, T, F, A, g, t, f, a, px } = this;
    const up = 1 - Math.exp(-dt * 11), down = 1 - Math.exp(-dt * 4.5), mid = 1 - Math.exp(-dt * 8);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const ta = A[i];
      let ca = a[i];
      if (ta > 0) {
        if (ca < .02) { t[i] = T[i]; f[i] = F[i]; }
        g[i] = G[i]; t[i] += (T[i] - t[i]) * mid; f[i] += (F[i] - f[i]) * mid;
      }
      ca += (ta - ca) * (ta > ca ? up : down);
      if (ca < .004) ca = 0;
      a[i] = ca;
      px[j] = g[i]; px[j + 1] = t[i] * ca * 255; px[j + 2] = f[i] * 255; px[j + 3] = ca * 255;
    }
    const ease = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < 12; i++) this.ramp[i] += (this.rampTo[i] - this.ramp[i]) * ease;
    this.zone.amt += (this.zone.to - this.zone.amt) * ease;
    this.floor.amt += (this.floor.to - this.floor.amt) * ease;
    this.light += (this.lightTo - this.light) * (1 - Math.exp(-dt * 2.4));
    if (!this.ok) return;
    const { u, canvas, dpr, zone } = this;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform2f(u.uCell, this.cw, this.ch);
    gl.uniform2f(u.uGrid, this.cols, this.rows);
    gl.uniform3fv(u.uRamp, this.ramp);
    gl.uniform4f(u.uZone, (zone.x + zone.w / 2) * dpr, (zone.y + zone.h / 2) * dpr, zone.w / 2 * dpr, zone.h / 2 * dpr);
    gl.uniform2f(u.uZoneA, zone.amt, 130 * dpr);
    gl.uniform1f(u.uFloor, this.floor.amt); gl.uniform1f(u.uFoot, 96 * dpr);
    if (this.wave) {
      const w = this.wave; w.t += dt;
      const k = w.t / 2.4;
      if (k >= 1) this.wave = null;
      gl.uniform4f(u.uWave, w.x * dpr, w.y * dpr, (1 - Math.pow(1 - k, 2)) * Math.hypot(canvas.width, canvas.height) * .8, Math.max(0, 1 - k));
    } else gl.uniform4f(u.uWave, 0, 0, 0, 0);
    gl.uniform1f(u.uLight, this.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
