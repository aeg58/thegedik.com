// Sayfa motoru. Düğümler: 'ad' (parçalardan ad) · 'halka' · nesne kimlikleri. İki düğüm arasında k kadar yol alınır.
import * as THREE from 'three';
import { Swarm, load, rig, SHAPES } from './suru.js';
import { build } from './kaynak.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2, FOV = 22, TAN = 2 * Math.tan(FOV * Math.PI / 360), SEG = .8, HOLD = .34;
const phone = matchMedia('(max-width: 800px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement, opt = window.SECIM, canvas = $('#gl'), tour = $('.tour'), hero = $('.hero'), tag = $('.tag'), stagebox = $('.stage');
const caps = $$('.cap'), sheets = $$('dialog.proje'), featured = caps.map(c => c.dataset.id);

const quality = phone.matches ? .5 : 1, COUNT = window.HAFIF ? 30000 : 90000;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { root.classList.add('duz'); throw new Error('3B açılamadı, düz sayfa gösteriliyor'); }
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 1, 400); scene.add(cam);
for (const e of document.querySelectorAll('#more[data-zemin]')) e.dataset.zemin = window.RENK.arsiv;
const LOOK = window.RENK, field = new THREE.Color(LOOK.halka); scene.background = field;

// ---- Işık: geniş pencere, tepeden yumuşak dolgu, zeminden renk ----
{
  const s = new THREE.Scene(); s.background = new THREE.Color('#a59f94');
  const lamp = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(5, 5, -6, 6, 4, 7); lamp(1.2, 7, 7, 3, 1, 5); lamp(8, 3, 0, 8, -3, 3);
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .03).texture; scene.environmentIntensity = .56; p.dispose();
}
const sky = new THREE.HemisphereLight('#fff8ee', '#ffffff', .7), sun = new THREE.DirectionalLight('#fff0d8', 2.7); scene.add(sky, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.setScalar(quality < 1 ? 1024 : 2048); sun.shadow.radius = 4.5; sun.shadow.blurSamples = 16; sun.shadow.bias = -.0005; sun.shadow.normalBias = .018;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: .4 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

// ---- Nesneler ----
const cores = new Map();
const need = [...new Set([...window.HALKA, ...featured])], later = [...new Set($$('[data-shape]').map(e => e.dataset.shape))].filter(id => !need.includes(id));
const swarm = new Swarm({ count: COUNT, scene, shape: opt.sekil, quality }), items = new Map(); let off = 1; // 0: ad
const adres = id => (need.includes(id) ? window.YOL : './veri/ilk/') + id + '.gz';
const fetched = id => load(window.VERI[id] ?? fetch(adres(id), { priority: 'low' })).catch(() => load(fetch(adres(id), { cache: 'reload' }))); // yarıda kalan indirme bir kez daha denenir
function add(id, data) {
  const o = { id, data }, model = build(id, { quality: 1 }), holder = new THREE.Group(); holder.add(model.group); scene.add(holder);
  const { bones, solid } = rig(model.group); Object.assign(o, { model, holder, bones, solid, off, lift: 0, inv: new THREE.Matrix4(), field: new THREE.Color(LOOK[id] ?? LOOK.arsiv), deep: (window.KOYU || []).includes(id) }); off += bones.length;
  o.show = { value: 0, id }; o.body = [...new Set(bones.map(([m]) => m))]; o.body.forEach(m => core(m, o.show));
  solid.forEach(m => { if (m.material.transmission > 0) glass(m); m.userData.raw = m.material.opacity; m.userData.clear = m.material.transparent; m.material.transparent = true; });
  Object.defineProperty(o, 'solo', { get: () => o.tek ??= swarm.solo(o.data, o.off) }); // ilk bakışta hazırlanır
  items.set(id, o); return o;
}
// Ad kimseyi beklemez. Altı nesne arkadan gelir, her biri ayrı karede kurulur; hepsi hazır olunca halka açılır.
const bekle = ms => new Promise(r => setTimeout(r, ms)), kare = () => new Promise(r => document.hidden ? setTimeout(r) : requestAnimationFrame(() => setTimeout(r)));
const ringIds = window.HALKA, ring = []; let ringTex = null, hazir = false;
async function halkayiKur() {
  const gelen = need.map(fetched); gelen.forEach(p => p.catch(() => {}));
  for (let i = 0; i < need.length; i++) { const data = await gelen[i]; await kare(); add(need[i], data); }
  await kare(); ring.push(...ringIds.map((id, i) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 2.1, 10), new THREE.MeshBasicMaterial()); g.material.visible = false; g.userData.i = i; scene.add(g); return { o: items.get(id), grip: g, m: new THREE.Matrix4(), i }; }));
  ringTex = swarm.ring(ring.map(({ o }) => ({ d: o.data, off: o.off })));
  await Promise.race([renderer.compileAsync(scene, cam), bekle(1200)]).catch(() => {}); hazir = true; performance.mark('halka-hazir');
}

// Çekirdek: boncukların hemen altında duran mat yüzey. Aradaki koyu boşlukları kapatır, uçuşta tozlaşarak kaybolur.

function core(m, show) {
  const o = Array.isArray(m.material) ? m.material[0] : m.material, key = o.uuid + show.id;
  if (!cores.has(key)) {
    const c = new THREE.MeshStandardMaterial({ color: o.color ? o.color.clone().multiplyScalar(.8) : '#999', map: o.map ?? null, vertexColors: o.vertexColors, roughness: .8, side: 2 });
    c.onBeforeCompile = s => { s.uniforms.uShow = show; s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position-normal*.007;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShow;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>=uShow)discard;'); };
    c.customProgramCacheKey = () => 'cekirdek'; cores.set(key, c);
  }
  m.material = cores.get(key); m.castShadow = false; m.receiveShadow = true;
}
// Hafif cam: kırılma yerine kenar parlaması ve yansıma; içindekiler net kalır
function glass(m) {
  const o = m.material, g = new THREE.MeshPhysicalMaterial({ color: '#eefaf2', roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: 1, side: o.side, depthWrite: false, envMapIntensity: 1.5 });
  g.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.6);float gl=clamp(max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))-.95,0.,1.);diffuseColor.a*=clamp(.035+.62*rim+.55*gl,0.,.92);\n#include <opaque_fragment>'); };
  m.material = g; m.castShadow = false; m.renderOrder = 3; return g;
}
// ---- Dev yazılar sahnede durur ----
const words = new Map(), AILE = getComputedStyle(root).fontFamily, KALIN = 800; let nameTex = null;
await document.fonts.load(`${KALIN} 80px ${AILE}`).catch(() => {});
function makeWords(w, h, hangi = () => true) {
  const px = Math.min(2, devicePixelRatio || 1), small = phone.matches;
  $$('[data-word]').filter(hangi).forEach(el => {
    const key = el.dataset.key, first = key === 'halka', c = document.createElement('canvas'); c.width = Math.min(4096, w * px); c.height = c.width * h / w;
    const g = c.getContext('2d', { willReadFrequently: first }), k = c.width / w, lines = el.dataset.word.split('|'), face = s => { g.font = `${KALIN} ${s}px ${AILE}`; g.letterSpacing = `${-.055 * s}px`; }, edge = cl(w * .034, 20, 64) * k;
    let s = 100; face(s); const wide = Math.max(...lines.map(l => g.measureText(l).width)), room = first ? c.width * (small ? .92 : .56) : c.width - edge * 2;
    s = Math.min(s * room / wide, c.height * (first ? .27 : .44)); face(s); g.fillStyle = '#fff';
    const top = (small ? 74 : first ? 84 : 62) * k; lines.forEach((l, i) => g.fillText(l, !first && !small ? (c.width - g.measureText(l).width) / 2 : edge - s * .04, top + s * .74 + i * s * .9));
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    let m = words.get(key); if (m) { m.material.map.dispose(); m.material.map = map; } else { m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, alphaTest: .5, toneMapped: false })); m.material.alphaToCoverage = true; m.renderOrder = -1; cam.add(m); words.set(key, m); }
    if (first && opt.ad !== 'sade') { nameTex = nameCloud(g, c.width, c.height); if (opt.ad === 'kalici') ringTex = swarm.blend(swarm.ring(ring.map(({ o }) => ({ d: o.data, off: o.off })), COUNT - Math.floor(COUNT * .36)), nameTex, .36); }
  });
}
// Adın parçalardan kurulmuş hâli: harflerin içine eşit aralıklı, kabarık bir yüzey
function nameCloud(g, w, h) {
  const st = Math.max(1, Math.round(w / 900)), cw = Math.floor(w / st), ch = Math.floor(h / st), d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(cw * ch); let area = 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * st * w + x * st) * 4 + 3] > 127) { on[y * cw + x] = 1; area++; }
  const D = new Float32Array(cw * ch).fill(99); for (let i = 0; i < D.length; i++) if (!on[i]) D[i] = 0;
  for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) { const i = y * cw + x; D[i] = Math.min(D[i], D[i - 1] + 1, D[i - cw] + 1, D[i - cw - 1] + 1.414, D[i - cw + 1] + 1.414); }
  for (let y = ch - 2; y > 0; y--) for (let x = cw - 2; x > 0; x--) { const i = y * cw + x; D[i] = Math.min(D[i], D[i + 1] + 1, D[i + cw] + 1, D[i + cw + 1] + 1.414, D[i + cw - 1] + 1.414); }
  const s = Math.sqrt(area / COUNT * 1.1547) * .985, pts = [], cap = cw * .016, dome = i => { const t = cl((D[i] || 0) / cap); return Math.sqrt(1 - (1 - t) * (1 - t)); };
  for (let r = 0, y = s; y < ch - 2; r++, y += s * .866) for (let x = (r % 2) * s / 2 + 1; x < cw - 2; x += s) { const i = Math.round(y) * cw + Math.round(x); if (on[i]) pts.push([x, y, i]); }
  const ink = LOOK.ad.map(c => new THREE.Color(c)), ww = (eyeRing().dist + 5) * TAN * W / H;
  return swarm.cloud((n, N) => { const [x, y, i] = pts[Math.floor(n * pts.length / N) % pts.length] || [0, 0, 0], z = dome(i), nx = (dome(i - 1) - dome(i + 1)) * 3.2, ny = (dome(i + cw) - dome(i - cw)) * 3.2, l = Math.hypot(nx, ny, 1), c = ink[Math.floor((x / cw * 1.35 + y / ch * .8 + ((n * .618) % 1) * .05) * ink.length) % ink.length]; return [x / cw - .5, .5 - y / ch, .03 + z * .13, nx / l, ny / l, 1 / l, c.r ** .4545, c.g ** .4545, c.b ** .4545, .55 + .45 * z]; }, s / cw * ww, 0);
}

// ---- Görünümler ----
let W = 0, H = 0;
const n = ringIds.length, RAD = Math.max(3.4, n * .56);
function eyeRing() { const a = W / H || innerWidth / innerHeight, small = phone.matches, two = n > 8, gen = RAD * 2 + (two ? 4.6 : 3); return { t: [0, .7, -RAD], dist: small ? gen / (a * TAN * 1.0) : Math.max(gen / (.62 * a * TAN), 20), az: 0, el: two ? .88 : n > 6 ? .74 : small ? .62 : .55, cx: small ? .5 : .685, cy: small ? .56 : .59 }; }
const eyeTour = () => { const a = W / H, small = phone.matches; return { t: [0, 1, 0], dist: Math.max(2.2 / ((small ? .4 : .6) * TAN), 2.7 / ((small ? .98 : .54) * a * TAN)), az: -.18, el: .2, cx: .5, cy: small ? .5 : .595 }; };
const eyeSide = () => { const a = W / H, small = phone.matches; return { t: [0, 1.02, 0], dist: small ? 2.6 / (.6 * a * TAN) : Math.max(2.3 / (.5 * TAN), 2.7 / (.36 * a * TAN)), az: -.25, el: .2, cx: small ? .5 : .77, cy: small ? .2 : .52 }; };
const eyeFor = v => v.view === 'halka' ? eyeRing() : v.view === 'yan' ? eyeSide() : eyeTour();

// ---- Durum ----
const node = (key, view = key === 'halka' || key === 'ad' ? 'halka' : 'one') => ({ key, view }), same = (x, y) => x.key === y.key && x.view === y.view;
let a = node('halka'), b = a, k = 0, jump = null, last = 0, born = 0, d = 0, openId = null, over = -1, capOn = -2, stepOn = -1, wantAt = 0, spin = 0, lit = null;
const steps = [0, 0, 0], aim = { x: 0, y: 0, ax: 0, ay: 0 }; let stepTo = [0, 0, 0], camStep = 0, camTo = 0, origin = null;
const share = key => (a.key === key ? 1 - k : 0) + (b.key === key ? k : 0), now = () => k < .5 ? a : b;
history.scrollRestoration = 'manual';

function wanted() { // sayfanın bulunduğu yerin istediği iki düğüm
  const top = -tour.getBoundingClientRect().top / (H * SEG), m = featured.length;
  if (top < m + .2) { const r = cl(top, 0, m), i = Math.min(m - 1, Math.floor(r + 1e-4)), u = cl(r - i), e = io(cl((u - (i ? HOLD : .06)) / (1 - (i ? HOLD : .06)))); return [i ? node(featured[i - 1]) : node('halka'), node(featured[i]), e]; }
  let best = null, bd = 1e9; const mid = H * (phone.matches ? .62 : .5);
  if (lit?.isConnected && lit.matches(':hover')) best = lit; else for (const el of $$('[data-shape]')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(), y = r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0; if (y < bd) { bd = y; best = el; } }
  lit = best; const t = node(best && items.has(best.dataset.shape) ? best.dataset.shape : now().view === 'yan' ? now().key : featured[m - 1], 'yan'); return [t, t, 0];
}
const go = (to, fast) => { const from = jump ? (jump.t > .5 ? jump.b : jump.a) : now(); if (same(from, to) && !jump) { a = b = to; k = 0; return; } if (jump && same(jump.b, to)) return; if (jump) { jump.next = to; jump.v = 2.4; return; } jump = { a: from, b: to, t: same(from, to) ? 1 : 0, v: fast ? 1.5 : 1 }; };

let sirada = null; // veri gelmeden tıklanan proje; hazır olunca açılır
function enter(id, push = true) {
  if (openId) return; if (!hazir || !items.has(id)) { sirada = [id, push]; return; } sirada = null; const el = sheets.find(s => s.id === id); if (!el) return; origin = scrollY; openId = id; stepOn = -1; steps.fill(0); stepTo = [0, 0, 0]; camStep = camTo = 0; over = -1;
  el.showModal(); el.focus({ preventScroll: true }); el.scrollTop = 0; readSheet(); root.classList.add('inside'); go(node(id)); if (push) history.pushState({ id }, '', '#' + id);
}
function leave(pop = true) { if (!openId) return; const el = sheets.find(s => s.id === openId); openId = null; root.classList.remove('inside'); el.close(); scrollTo({ top: origin, behavior: 'instant' }); const [x, y, e] = wanted(); go(e < .5 ? x : y); if (!pop) return; if (history.state) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
function readSheet() {
  const el = sheets.find(s => s.id === openId); if (!el) return; const cnt = $$('.step', el).length; if (cnt < 3) return;
  const p = el.scrollTop / (el.clientHeight * 1.15), j = cl(Math.floor(p), 0, 2), u = cl(p - j); stepTo = [0, 1, 2].map(i => i < j ? 1 : i > j ? 0 : cl(u / .8)); camTo = j === 2 ? 2 : j + io(cl((u - .84) / .16));
  const on = Math.round(camTo); if (on !== stepOn) { stepOn = on; $$('.step', el).forEach((s, i) => s.classList.toggle('on', i === on)); $$('.dots button', el).forEach((s, i) => i === on ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current')); }
}
function beats() { // olay oldukça değişen kısa altyazı
  const el = sheets.find(s => s.id === openId); if (!el) return; const out = $('.beat', el), L = items.get(openId).model.beats?.[stepOn]; if (!out) return; if (!L?.length) { out.classList.remove('on'); return; }
  const p = steps[stepOn] ?? 0, i = L.reduce((q, [t], j) => p >= t - .001 ? j : q, 0), t = L[i][1]; if (out.dataset.t !== t) { out.dataset.t = t; out.classList.remove('on'); setTimeout(() => { if (out.dataset.t === t) { out.firstChild.textContent = t; out.style.setProperty('--n', i + 1); out.classList.add('on'); } }, 130); }
}

const eye = { t: new THREE.Vector3(), dist: 9, az: 0, el: .2, cx: .5, cy: .5 }, spot = new THREE.Vector3(), I4 = new THREE.Matrix4(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S3 = new THREE.Vector3();
function place(time, dt) {
  const A = eyeFor(a), B = eyeFor(b), e = jump ? ss(.12, 1, k) : k; for (const f of ['dist', 'az', 'el', 'cx', 'cy']) eye[f] = mix(A[f], B[f], e); eye.t.set(mix(A.t[0], B.t[0], e), mix(A.t[1], B.t[1], e), mix(A.t[2], B.t[2], e));
  if (d > 0 && (openId || lastOpen)) {
    const sh = items.get(openId || lastOpen).model.shots, small = phone.matches, asp = W / H, j = Math.min(sh.length - 1, Math.floor(camStep)), q = camStep - j, x = sh[j], y = sh[Math.min(sh.length - 1, j + 1)], w = io(d), fit = small ? 2.45 : Math.max(1, 1.6 / asp) * 1.32;
    spot.set(mix(x.t[0], y.t[0], q), mix(x.t[1], y.t[1], q), mix(x.t[2], y.t[2], q)); eye.t.lerp(spot, w); eye.dist = mix(eye.dist, mix(x.dist, y.dist, q) * fit, w); eye.az = mix(eye.az, mix(x.az, y.az, q), w); eye.el = mix(eye.el, mix(x.el, y.el, q), w); eye.cx = mix(eye.cx, small ? .5 : .655, w); eye.cy = mix(eye.cy, small ? .38 : .5, w);
  }
  const az = eye.az + aim.ax * .13, el = eye.el + aim.ay * .05; cam.aspect = W / H;
  cam.position.set(eye.t.x + eye.dist * Math.sin(az) * Math.cos(el), eye.t.y + eye.dist * Math.sin(el), eye.t.z + eye.dist * Math.cos(az) * Math.cos(el)); cam.lookAt(eye.t); cam.setViewOffset(W, H, (.5 - eye.cx) * W, (.5 - eye.cy) * H, W, H); cam.updateMatrixWorld(true);
  const wide = share('halka') + share('ad'), sz = mix(2.9, RAD + 3.4, wide), cz = mix(0, -RAD, wide), c = sun.shadow.camera; c.left = c.bottom = -sz; c.right = c.top = sz; c.near = .5; c.far = 40; c.updateProjectionMatrix(); sun.target.position.set(0, .6, cz); sun.position.set(-6, 10.5, cz + 6.2);
  if (!openId && wide > .5 && !calm.matches) spin += dt * .035;
  ring.forEach(r => { const two = n > 8, inner = two && r.i % 3 === 0, cnt = two ? (inner ? Math.ceil(n / 3) : n - Math.ceil(n / 3)) : n, idx = two ? (inner ? r.i / 3 : r.i - Math.ceil(r.i / 3)) : r.i, rad = two ? (inner ? RAD * .42 : RAD) : RAD, phi = idx * TAU / cnt - TAU / (cnt * 2) - Math.sin(spin * (inner ? -1 : 1)) * .32 - scrollY / H * .35, near = Math.atan2(Math.sin(phi), Math.cos(phi)); spot.set(rad * Math.sin(phi), r.o.lift * .42 * (r.o.ringOnly ?? 1), -RAD + rad * Math.cos(phi)); r.m.compose(spot, Q.setFromAxisAngle(Y, near * .2 - .12), S3.setScalar(1 + .05 * r.o.lift)); r.grip.position.copy(spot).y += 1.05; r.grip.updateMatrixWorld(); });
}
let lastOpen = null;

function feed(time) {
  const wRing = share('halka'), used = new Set();
  const update = (o, solo) => { if (used.has(o)) return; used.add(o); o.solid.forEach(m => m.material.opacity = m.userData.raw); o.model.update({ time, lift: o.lift, focus: solo ? 1 : cl(o.lift), steps: solo && (openId === o.id || (!openId && lastOpen === o.id && d > 0)) ? steps : [0, 0, 0] }); o.model.group.updateMatrixWorld(true); o.solid.forEach(m => m.userData.raw = m.material.opacity); };
  const put = (o, m) => { o.holder.matrixAutoUpdate = false; o.holder.matrix.copy(m); o.holder.updateMatrixWorld(true); };
  for (const o of items.values()) { const so = share(o.id), inRing = wRing > 0 && ringIds.includes(o.id); o.holder.visible = so > 0 || inRing; if (!o.holder.visible) continue; const solo = !ringIds.includes(o.id) || so >= wRing; put(o, solo ? I4 : ring[ringIds.indexOf(o.id)].m); update(o, solo); const s = solo ? ss(.8, 1, so) : ss(.88, 1, wRing) * ss(.6, 1, birth); const near = solo ? ss(.9, 1, so) : 0; o.show.value = near; o.body.forEach(m => { m.layers.mask = near > .01 ? 1 : 0; }); o.solid.forEach(m => { m.material.opacity = m.userData.raw * s; m.userData.show ??= true; m.layers.mask = s > .02 ? 1 : 0; }); o.at = o.holder.matrix; }
  for (const [x, w] of [[a, 'a'], [b, 'b']]) {
    if (x.key === 'halka' && opt.ad === 'kalici') name(w);
    if (x.key === 'halka') ring.forEach(r => swarm.pose(w, r.o.off, r.o.bones, M4.copy(r.m).multiply(o4(r.o))));
    else if (x.key === 'ad') name(w); else { const o = items.get(x.key); swarm.pose(w, o.off, o.bones, o4(o)); }
  }
}
const inv = new THREE.Matrix4(), o4 = o => inv.copy(o.holder.matrix).invert();
function name(w) { const m = words.get('halka'); m.updateMatrixWorld(true); const e = m.matrixWorld.elements, out = w === 'a' ? swarm.ma : swarm.mb; out.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], 0); }
const texOf = x => x.key === 'halka' ? ringTex : x.key === 'ad' ? nameTex : items.get(x.key).solo;
let birth = 0; const AD_SURE = 900; // adın tek başına durduğu en kısa süre (ms)

const tone = new THREE.Color(LOOK.halka), toneTo = new THREE.Color(LOOK.halka); let toneAt = 0; // 'canli': üstüne gelinen projenin rengi zemine karışır
function paint() {
  const colorOf = (x, out) => x.key === 'halka' || x.key === 'ad' ? out.copy(tone) : x.view === 'yan' ? out.set(lit?.closest('[data-zemin]')?.dataset.zemin ?? LOOK.arsiv) : out.copy(items.get(x.key).field);
  const deepOf = x => x.key === 'halka' || x.key === 'ad' ? !!window.ZEMIN[1] : x.view === 'one' && items.has(x.key) && items.get(x.key).deep, c = paint.c ??= new THREE.Color(); colorOf(a, field); field.lerp(colorOf(b, c), k); sky.groundColor.copy(field); floor.material.color.copy(field).multiplyScalar(.13);
  const deep = deepOf(now()); if (root.classList.contains('deep') !== deep) root.classList.toggle('deep', deep);
  const wide = share('halka') + share('ad'), depth = eye.dist + mix(2.1, 5, wide), wh = depth * TAN, ww = wh * W / H;
  words.forEach((m, key) => { const me = x => x.view !== 'yan' && (x.key === key || (key === 'halka' && x.key === 'ad')), ia = me(a), ib = me(b), g = ia && ib ? 0 : ia ? -k : ib ? 1 - k : 9; m.visible = Math.abs(g) < .98 && !(key === 'halka' && opt.ad === 'parca' && false); m.scale.set(ww, wh, 1); m.position.set(g * ww * 1.04 - (eye.cx - .5) * ww, (eye.cy - .5) * wh, -depth); m.material.color.set((key === 'halka' ? window.ZEMIN[1] : items.get(key)?.deep) ? LOOK.acik : LOOK.murekkep).lerp(field, d * .86); });
}

let res = Math.min(devicePixelRatio || 1, 1.6), slow = 0;
function pace(ms) { slow = ms > 21 && ms < 200 ? slow + 1 : Math.max(0, slow - 1); if (slow > 26 && res > .9) { res = Math.max(.9, res * .84); slow = 0; renderer.setPixelRatio(res); renderer.setSize(W, H, false); } }
let still = false, varis = Infinity, bitti = false; // varis: parçaların halkaya indiği an
const olcule = () => { W = innerWidth; H = canvas.clientHeight; renderer.setPixelRatio(res); renderer.setSize(W, H, false); }, adYazisi = el => el.dataset.key === 'halka';
function draw(t) {
  if (bitti) return; requestAnimationFrame(draw); if (document.hidden) { last = t; return; } const dt = Math.min(.05, (t - last) / 1000 || .016); pace(t - last); last = t; const time = still ? draw.hold : (draw.hold = t / 1000);
  if (innerWidth !== W || canvas.clientHeight !== H) { olcule(); makeWords(W, H, hazir ? undefined : adYazisi); }
  const ease = r => 1 - Math.exp(-dt * r), age = (t - born) / 1000; aim.ax += (aim.x - aim.ax) * ease(5); aim.ay += (aim.y - aim.ay) * ease(5);
  birth = cl((age - .1) / 1.5);
  if (jump) { jump.t = calm.matches ? 1 : cl(jump.t + dt / 1.8 * jump.v); a = jump.a; b = jump.b; k = jump.t; if (jump.t >= 1) { const nx = jump.next; a = b = jump.b; k = 0; jump = null; if (nx && !same(nx, a)) go(nx); } }
  else if (!openId && a.key !== 'ad') { const [x, y, e] = wanted(), near = e < .02 ? x : e > .98 ? y : null, on = s => same(s, a) || same(s, b); if (near) { if (same(now(), near) && (k < .03 || k > .97)) { a = b = near; k = 0; } else if (on(x) && on(y) && !same(x, y)) follow(x, y, e, ease); else go(near, true); } else if (on(x) || on(y)) follow(x, y, e, ease); else go(e < .5 ? x : y, true); }
  const deep = openId ? 1 : 0; if (openId) lastOpen = openId; d = cl(d + (deep ? dt / 1.3 : -dt / .9)); if (!d) lastOpen = null;
  for (let j = 0; j < 3; j++) { const e = stepTo[j] - steps[j]; steps[j] += Math.max(-dt * 1.1, Math.min(dt * .42, e * ease(8))); } camStep += (camTo - camStep) * ease(5);
  const slide = !openId ? 0 : 0, onRing = now().key === 'halka' && !openId, turn = (t - varis) / 1400, idle = onRing && over < 0 && turn > 0 && turn < n * 3 && !calm.matches && !still && scrollY < H * .1 ? Math.floor(turn) % n : -1;
  if (opt.zemin === 'canli') { if (over >= 0) { toneTo.set(LOOK.ton[ring[over].o.id] ?? LOOK.halka); toneAt = t; } else if (t - toneAt > 250) toneTo.set(LOOK.halka); tone.lerp(toneTo, ease(5)); }
  ring.forEach((r, i) => { const w = idle === i ? Math.sin(Math.PI * cl((turn - Math.floor(turn)) / .94)) : 0; r.o.lift += (Math.max(over === i ? 1 : 0, w) - r.o.lift) * ease(8); });
  if (phone.matches && now().view === 'yan' && !jump && !openId) return;
  place(time, dt); feed(time); paint(); swarm.set(texOf(a), texOf(b), k, time);
  if (over >= 0 && onRing) { const r = ring[over]; swarm.u.uBurst.value.set(r.grip.position.x, r.grip.position.y, r.grip.position.z, .0); }
  renderer.render(scene, cam); label(idle); beats();
  const key = openId || now().view !== 'one' ? null : now().key, ci = featured.indexOf(key); if (ci !== capOn) { capOn = ci; caps.forEach((c, i) => { c.classList.toggle('on', i === ci); c.inert = i !== ci; }); } const h0 = !openId && (now().key === 'halka' || now().key === 'ad'); hero.classList.toggle('off', !h0);
  const act = lit; if (draw.lit !== act) { draw.lit?.classList.remove('lit'); act?.classList.add('lit'); draw.lit = act; }
}
function follow(x, y, e, ease) { if (calm.matches) { a = b = e < .5 ? x : y; k = 0; return; } const cur = same(a, x) && same(b, y) ? k : same(a, x) && same(a, b) ? 0 : same(b, y) || same(a, y) ? 1 : 0; a = x; b = y; k = cur + (e - cur) * ease(10); }

// ---- Seçme ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) { if (openId || now().view === 'yan' || now().key === 'ad') return -1; if (now().view === 'one') { return -1; } ndc.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(ring.map(r => r.grip), false)[0]; return h ? h.object.userData.i : -1; }
function label(idle) { const i = over >= 0 && now().key === 'halka' ? over : idle; tag.classList.toggle('on', i >= 0); if (i < 0) return; spot.copy(ring[i].grip.position); spot.y += 1.35; spot.project(cam); tag.textContent = window.ADLAR[ringIds[i]]; tag.style.transform = `translate(${(spot.x + 1) / 2 * W}px,${(1 - spot.y) / 2 * H}px) translate(-50%,-100%)`; }
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; aim.x = e.clientX / innerWidth * 2 - 1; aim.y = e.clientY / innerHeight * 2 - 1; over = tour.contains(e.target) && !e.target.closest('a,button') ? pick(e) : -1; root.classList.toggle('hit', over >= 0); const s = e.target.closest?.('[data-shape]'); if (s) lit = s; }, { passive: true });
tour.addEventListener('click', e => { if (e.target.closest('a,button')) return; const i = pick(e); if (i >= 0) enter(ringIds[i]); });
const toProject = i => scrollTo({ top: tour.offsetTop + (i + 1.12) * SEG * H, behavior: 'smooth' });
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); enter(o.dataset.open); return; } const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); toProject(+g.dataset.go); return; } if (e.target.closest('[data-close]')) { leave(); return; }
  const x = e.target.closest('[data-next]'); if (x) { const to = x.dataset.next, el = sheets.find(s => s.id === openId), from = origin; openId = null; el.close(); d = 1; enter(to, false); origin = from; history.replaceState(history.state ? { id: to } : null, '', '#' + to); return; }
  const s = e.target.closest('.dots button'); if (s) { const el = sheets.find(s => s.id === openId); el.scrollTo({ top: el.clientHeight * 1.15 * (+s.dataset.step + .02), behavior: 'smooth' }); }
  const p = e.target.closest('[data-dur]'); if (p) { still = !still; p.textContent = still ? 'Play' : 'Pause'; }
});
sheets.forEach(el => { el.addEventListener('scroll', readSheet, { passive: true }); el.addEventListener('cancel', e => { e.preventDefault(); leave(); }); });
addEventListener('popstate', () => { const s = sheets.find(s => '#' + s.id === location.hash); if (!s) leave(false); else if (!openId) enter(s.id, false); });

const kur = halkayiKur(); kur.catch(() => { bitti = true; root.classList.remove('live'); root.classList.add('duz'); }); // veri hiç gelmezse düz sayfa
olcule(); makeWords(W, H, adYazisi); if (opt.ad !== 'sade' && nameTex && !calm.matches) { a = b = node('ad'); } else await kur;
swarm.set(texOf(a), texOf(b), 0, 0); root.classList.add('live'); born = performance.now(); last = born; requestAnimationFrame(draw);
const first = sheets.find(s => '#' + s.id === location.hash);
// Sayfa az parçalı veriyle açılır; tam veri arkadan gelir, bakılan nesne öne alınır
const kuyruk = [...need], hemen = first && later.includes(first.id);
async function netles(id) { const o = items.get(id), data = await load(fetch(window.TAM + id + '.gz', { priority: 'low' })), eski = o.tek; o.data = data; o.tek = swarm.solo(data, o.off); await bekle(400); eski?.t.forEach(t => t.dispose()); }
const bekleyen = () => { if (sirada && items.has(sirada[0])) enter(...sirada); };
(async () => {
  if (!await kur.then(() => true, () => false)) return; bekleyen();
  if (a.key === 'ad' && !hemen) { await bekle(AD_SURE - (performance.now() - born)); if (!openId && !jump) go(node('halka')); }
  varis = performance.now() + (calm.matches ? 0 : 1900);
  for (const el of $$('[data-word]')) if (!words.has(el.dataset.key)) { await kare(); makeWords(W, H, e => e === el); }
  if (!hemen) { await bekle(varis - performance.now()); await netles(kuyruk.shift()).catch(() => {}); }
  for (const kalan = [...later]; kalan.length;) { const i = Math.max(0, kalan.indexOf(sirada?.[0])), id = kalan.splice(i, 1)[0]; add(id, await fetched(id)); bekleyen(); await bekle(60); }
  kuyruk.push(...later);
  while (kuyruk.length) { const i = Math.max(0, kuyruk.findIndex(id => id === openId || id === a.key || id === b.key)); await netles(kuyruk.splice(i, 1)[0]).catch(() => {}); }
})();
if (first) enter(first.id, false); else window.ERKEN?.click();

