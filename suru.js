// Sürü 2: on binlerce parça ekran kartında uçar. Her parça kaynak modeldeki bir yüzeye bağlıdır; model oynayınca parça da oynar.
import * as THREE from 'three';

const W = 256; // parça dokularının eni
export const SHAPES = {
  boncuk: { geo: () => { const g = new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI * .74); return g; }, r: .64, len: .56, soft: .5 },
  mozaik: { geo: () => { const g = tile(); return g; }, r: .47, len: .34, soft: .62 },
  cubuk: { geo: () => { const g = new THREE.CapsuleGeometry(1, 2.4, 2, 7); g.translate(0, .6, 0); return g; }, r: .47, len: .47, soft: .36 },
};
function tile() { // köşesi kırık kare: seramik mozaik
  const s = .86, b = [[-s, -s], [s, -s], [s, s], [-s, s]], P = [], N = [], I = []; const v = (x, y, z, nx, ny, nz) => { P.push(x, y, z); const l = Math.hypot(nx, ny, nz); N.push(nx / l, ny / l, nz / l); return P.length / 3 - 1; };
  const top = b.map(([x, z]) => v(x, 1, z, x * .25, 1, z * .25)), low = b.map(([x, z]) => v(x * 1.16, .45, z * 1.16, x, .35, z)), foot = b.map(([x, z]) => v(x * 1.16, -.7, z * 1.16, x, 0, z));
  I.push(top[0], top[2], top[1], top[0], top[3], top[2]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(top[i], top[j], low[i], top[j], low[j], low[i], low[i], low[j], foot[i], low[j], foot[j], foot[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

export async function load(url) {
  const r = await url; if (!r.ok) throw new Error('Veri gelmedi: ' + r.url); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [n, bones] = new Uint32Array(b, 0, 2), gap = new Float32Array(b, 8, 1)[0]; let o = 16; const f = c => { const a = new Float32Array(b, o, c); o += c * 4; return a; }, u16 = () => { const a = new Uint16Array(b, o, n); o += n * 2; return a; }, u8 = () => { const a = new Uint8Array(b, o, n); o += n; return a; };
  const lo = f(bones * 3), hi = f(bones * 3), P = [u16(), u16(), u16(), u16()], B = Array.from({ length: 8 }, u8), pos = new Float32Array(n * 4), nrm = new Uint8Array(n * 4), rgb = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const e = P[3][i], k = i * 4; for (let c = 0; c < 3; c++) { const q = e * 3 + c; pos[k + c] = lo[q] + P[c][i] / 65535 * (hi[q] - lo[q]); } pos[k + 3] = e; for (let c = 0; c < 4; c++) { nrm[k + c] = B[c][i]; rgb[k + c] = B[4 + c][i]; } }
  return { n, bones, gap, pos, nrm, rgb };
}
const isBody = m => m.isMesh && (m.userData.role ?? 'body') !== 'solid' && !(m.material.transparent && (m.material.opacity < .6 || m.material.transmission));
export function rig(group) { // pişiricideki sırayla aynı
  const bones = [], solid = []; group.traverse(m => { if (!m.isMesh) { if (m.isLight) m.visible = false; return; } if (!isBody(m)) { solid.push(m); m.castShadow = m.receiveShadow = !m.material.transparent; return; } m.layers.disableAll(); m.castShadow = false; if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) bones.push([m, i]); else bones.push([m, -1]); });
  return { bones, solid };
}

const TEX = (d, w, h, type = THREE.UnsignedByteType) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, type); t.needsUpdate = true; return t; };
const COMMON = /* glsl */`
uniform sampler2D a0,a1,a2,b0,b1,b2,ma,mb; uniform float uK,uT,uRa,uRb,uR,uLen,uCalm,uWave,uN,uStep; uniform vec2 uOne; uniform vec4 uBurst;
flat varying vec4 vInk; varying vec3 vFlat;
vec3 h3(float n){return fract(sin(vec3(n,n+1.7,n+4.3)*vec3(12.9898,78.233,37.719))*43758.5453);}
mat4 bone(sampler2D m,float b){int i=int(b+.5)*3;ivec2 q=ivec2(i%1536,i/1536);vec4 x=texelFetch(m,q,0),y=texelFetch(m,q+ivec2(1,0),0),z=texelFetch(m,q+ivec2(2,0),0);return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.);}
struct P{vec3 p,n,c;float ao,r;};
P take(sampler2D t0,sampler2D t1,sampler2D t2,sampler2D m,ivec2 q){P o;vec4 A=texelFetch(t0,q,0),B=texelFetch(t1,q,0),C=texelFetch(t2,q,0);mat4 M=bone(m,A.w);mat3 N=mat3(M);float s=pow(abs(determinant(N)),.33333);o.p=(M*vec4(A.xyz,1.)).xyz;vec3 n=B.xyz*2.-1.;vec3 k=vec3(dot(N[0],N[0]),dot(N[1],N[1]),dot(N[2],N[2]));o.n=normalize(N*(n/max(k,vec3(1e-8)))+vec3(0.,1e-6,0.));o.c=C.rgb;o.ao=C.a;o.r=B.w*1.9921875*smoothstep(.0,.12,s);return o;}
vec3 curl(vec3 p){return vec3(sin(p.y*1.7+p.z*1.1+uT*.3)+cos(p.z*2.3),sin(p.z*1.6+p.x*1.3)+cos(p.x*2.1+uT*.2),sin(p.x*1.8+p.y*1.2)+cos(p.y*1.9-uT*.25))*.5;}
// A'dan B'ye akış: ortak bir girdap, komşu parçalar birlikte uçar
vec3 path(vec3 a,vec3 b,float e,vec3 h){float w=sin(3.14159*e);vec3 p=mix(a,b,e);float t=w*(1.15+.5*h.x)*(1.-2.*step(.5,h.z)*.0);float c=cos(t),s=sin(t);p.xz=mat2(c,-s,s,c)*(p.xz-uOne)*(1.+.34*w*h.y)+uOne;p.y+=w*(.22+.42*h.x);p+=curl(p*.9+h*.6)*w*.36;return p;}
void piece(out vec3 pos,out vec3 up,out float rad,out float len,out vec3 ink,out float ao){
  int id=gl_InstanceID*int(uStep);ivec2 q=ivec2(id%${W},id/${W});float u=(float(id)+.5)/uN;vec3 h=h3(float(id)*.173);
  P A=take(a0,a1,a2,ma,q);float k=uK;pos=A.p;up=A.n;ink=A.c;ao=A.ao;rad=A.r*uRa;float st=1.;
  if(k>.0005){P B=take(b0,b1,b2,mb,q);float d=mix(h.x,u,.55)*uWave;float e=clamp((k*(1.+uWave)-d),0.,1.);e=e*e*e*(e*(e*6.-15.)+10.);
    pos=path(A.p,B.p,e,h);vec3 v=path(A.p,B.p,min(1.,e+.02),h)-path(A.p,B.p,max(0.,e-.02),h);float fly=sin(3.14159*e);float sp=length(v);
    vec3 rest=normalize(mix(A.n,B.n,smoothstep(.35,.65,e))+vec3(0.,1e-5,0.));up=normalize(mix(rest,v/max(sp,1e-5),smoothstep(0.,.35,fly)*step(1e-4,sp)));
    ink=mix(A.c,B.c,smoothstep(.25,.75,e));ao=mix(mix(A.ao,B.ao,e),1.,fly);rad=mix(A.r*uRa,B.r*uRb,e)*(1.-.22*fly);st=1.+fly*min(1.6,sp*7.);}
  // İmleç yaklaşınca parçalar hafifçe kabarır
  float near=uBurst.w*exp(-dot(pos-uBurst.xyz,pos-uBurst.xyz)*9.);pos+=up*near*.09;rad*=1.+near*.25;
  len=rad*uLen*st;rad*=uR;
}
mat3 basis(vec3 y){vec3 a=abs(y.y)>.93?vec3(0.,0.,1.):vec3(0.,1.,0.);vec3 x=normalize(cross(a,y));return mat3(x,y,cross(x,y));}
`;

export class Swarm {
  constructor({ count, scene, shape = 'cubuk', quality = 1 }) {
    this.count = count; const rows = Math.ceil(count / W); this.rows = rows;
    this.boneMax = 4096; this.ma = new Float32Array(1536 * 8 * 4); this.mb = new Float32Array(1536 * 8 * 4);
    this.u = { a0: { value: null }, a1: { value: null }, a2: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, ma: { value: TEX(this.ma, 1536, 8, THREE.FloatType) }, mb: { value: TEX(this.mb, 1536, 8, THREE.FloatType) }, uK: { value: 0 }, uT: { value: 0 }, uRa: { value: .02 }, uRb: { value: .02 }, uR: { value: .5 }, uLen: { value: .5 }, uCalm: { value: 0 }, uN: { value: count }, uStep: { value: 1 }, uWave: { value: .75 }, uSoft: { value: .4 }, uOne: { value: new THREE.Vector2() }, uBurst: { value: new THREE.Vector4() } };
    this.mat = new THREE.MeshPhysicalMaterial({ roughness: .4, clearcoat: .5, clearcoatRoughness: .25, sheen: .25, sheenRoughness: .6 });
    this.mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON)
        .replace('#include <beginnormal_vertex>', 'vec3 cP,cU,cI;float cR,cL,cA;piece(cP,cU,cR,cL,cI,cA);mat3 cB=basis(cU);vec3 objectNormal=normalize(cB*vec3(normal.x*cL,normal.y*cR,normal.z*cL));vInk=vec4(cI,cA);vFlat=normalize(normalMatrix*cU);')
        .replace('#include <begin_vertex>', 'vec3 transformed=cP+cB*vec3(position.x*cR,position.y*cL,position.z*cR);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec4 vInk;varying vec3 vFlat;uniform float uSoft;')
        .replace('#include <color_fragment>', 'vec3 ink=pow(vInk.rgb,vec3(2.2));float ao1=vInk.a;ink*=mix(vec3(.30,.24,.27),vec3(1.),smoothstep(.0,.72,ao1));diffuseColor.rgb=ink;')
        // Parçanın kendi yönü ile nesnenin yüzeyi karışır: biçim okunur, ışıltı kalır
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vFlat),uSoft));');
    };
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.depth.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, { uStep: { value: 3 } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON).replace('#include <begin_vertex>', 'vec3 cP,cU,cI;float cR,cL,cA;piece(cP,cU,cR,cL,cI,cA);mat3 cB=basis(cU);{cR*=1.62;cL*=1.3;ivec2 q0=ivec2(gl_InstanceID*3%256,gl_InstanceID*3/256);float w0=uK<.4?texelFetch(a0,q0,0).w:texelFetch(b0,q0,0).w;if(w0<.5){cR=0.;cL=0.;}}vInk=vec4(0.);vFlat=vec3(0.);vec3 transformed=cP+cB*vec3(position.x*cR,position.y*cL,position.z*cR);'); };
    this.mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), this.mat, count); const one = new THREE.Matrix4(); for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.customDepthMaterial = this.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    // Gölgede her üç parçadan biri yeter
    this.mesh.onBeforeShadow = () => { this.mesh.count = Math.floor(count / 3); }; this.mesh.onAfterShadow = () => { this.mesh.count = count; }; this.form(shape);
  }
  form(name) { const s = SHAPES[name]; this.shape = name; this.mesh.geometry?.dispose(); this.mesh.geometry = s.geo(); this.u.uR.value = s.r; this.u.uLen.value = s.len; this.u.uSoft.value = s.soft; }
  // Tek nesne: verinin eşit aralıklı alt kümesi
  solo(d, off = 0) {
    const { count: n, rows } = this, p = new Float32Array(W * rows * 4), a = new Uint8Array(W * rows * 4), c = new Uint8Array(W * rows * 4), st = d.n / n;
    for (let i = 0; i < n; i++) { const j = Math.min(d.n - 1, Math.floor(i * st)) * 4, k = i * 4; p[k] = d.pos[j]; p[k + 1] = d.pos[j + 1]; p[k + 2] = d.pos[j + 2]; p[k + 3] = d.pos[j + 3] + off; for (let q = 0; q < 4; q++) { a[k + q] = d.nrm[j + q]; c[k + q] = d.rgb[j + q]; } }
    return { t: [TEX(p, W, rows, THREE.FloatType), TEX(a, W, rows), TEX(c, W, rows)], r: d.gap * Math.sqrt(Math.max(1, st)) };
  }
  // Halka: aynı parçalar m nesneye bölünür
  ring(list, n = this.count) { // [{d, off}]
    const { rows } = this, m = list.length, p = new Float32Array(W * rows * 4), a = new Uint8Array(W * rows * 4), c = new Uint8Array(W * rows * 4); let gap = 0; list.forEach(({ d }) => gap += d.gap * Math.sqrt(d.n / (n / m)) / m);
    for (let i = 0; i < n; i++) { const o = i % m, { d, off } = list[o], j = Math.min(d.n - 1, Math.floor(Math.floor(i / m) * d.n / Math.ceil(n / m))) * 4, k = i * 4, f = d.gap * Math.sqrt(d.n / (n / m)) / gap; p[k] = d.pos[j]; p[k + 1] = d.pos[j + 1]; p[k + 2] = d.pos[j + 2]; p[k + 3] = d.pos[j + 3] + off; a[k] = d.nrm[j]; a[k + 1] = d.nrm[j + 1]; a[k + 2] = d.nrm[j + 2]; a[k + 3] = Math.min(255, d.nrm[j + 3] * f); for (let q = 0; q < 4; q++) c[k + q] = d.rgb[j + q]; }
    return { t: [TEX(p, W, rows, THREE.FloatType), TEX(a, W, rows), TEX(c, W, rows)], r: gap };
  }
  // Serbest nokta bulutu (ör. ad): [{x,y,z,nx,ny,nz,r,g,b,ao}]
  cloud(f, gap, bone) { const { count: n, rows } = this, p = new Float32Array(W * rows * 4), a = new Uint8Array(W * rows * 4), c = new Uint8Array(W * rows * 4); for (let i = 0; i < n; i++) { const v = f(i, n), k = i * 4; p.set([v[0], v[1], v[2], bone], k); a.set([(v[3] * .5 + .5) * 255, (v[4] * .5 + .5) * 255, (v[5] * .5 + .5) * 255, 128], k); c.set([v[6] * 255, v[7] * 255, v[8] * 255, (v[9] ?? 1) * 255], k); } return { t: [TEX(p, W, rows, THREE.FloatType), TEX(a, W, rows), TEX(c, W, rows)], r: gap }; }
  // İki bulutu tek sürüde birleştirir: parçaların f kadarı ikinciye gider
  blend(A, B, f) {
    const g = (x, i) => x.t[i].image.data, n = this.count, out = [0, 1, 2].map(i => i ? new Uint8Array(g(A, i).length) : new Float32Array(g(A, 0).length)); let q = 0, r = 0; const nb = Math.floor(n * f), gb = Math.sqrt(n / nb);
    for (let i = 0; i < n; i++) { const b = Math.floor((i + 1) * f) > Math.floor(i * f), src = b ? B : A, j = b ? Math.min(n - 1, Math.floor(q++ * n / nb)) : r++; for (let t = 0; t < 3; t++) for (let c = 0; c < 4; c++) out[t][i * 4 + c] = g(src, t)[j * 4 + c]; out[1][i * 4 + 3] = Math.min(255, out[1][i * 4 + 3] * (b ? gb * B.r / A.r : 1)); }
    return { t: [TEX(out[0], W, this.rows, THREE.FloatType), TEX(out[1], W, this.rows), TEX(out[2], W, this.rows)], r: A.r };
  }
  // Kemik matrisleri: yerleşim × model parçası
  pose(which, off, bones, place) {
    const out = which === 'a' ? this.ma : this.mb, M = Swarm.m, I = Swarm.i;
    for (let b = 0; b < bones.length; b++) { const [m, i] = bones[b]; M.copy(m.matrixWorld); if (i >= 0) { m.getMatrixAt(i, I); M.multiply(I); } M.premultiply(place); let e = M.elements, k = (off + b) * 12, hid = !m.visible; for (let p = m.parent; p && !hid; p = p.parent) hid = !p.visible; if (hid) { out.fill(0, k, k + 12); continue; } out[k] = e[0]; out[k + 1] = e[4]; out[k + 2] = e[8]; out[k + 3] = e[12]; out[k + 4] = e[1]; out[k + 5] = e[5]; out[k + 6] = e[9]; out[k + 7] = e[13]; out[k + 8] = e[2]; out[k + 9] = e[6]; out[k + 10] = e[10]; out[k + 11] = e[14]; }
  }
  set(A, B, k, time) {
    const u = this.u; [u.a0.value, u.a1.value, u.a2.value] = A.t; [u.b0.value, u.b1.value, u.b2.value] = B.t; u.uRa.value = A.r; u.uRb.value = B.r; u.uK.value = k; u.uT.value = time; u.ma.value.needsUpdate = true; u.mb.value.needsUpdate = true;
  }
}
Swarm.m = new THREE.Matrix4(); Swarm.i = new THREE.Matrix4();
