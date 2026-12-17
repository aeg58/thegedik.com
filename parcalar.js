// Parçalar: sistemin tek sözlüğü. Her mekanizma yalnız bunlardan kurulur.
// Kil (mat) = kural / kod.  Sır (parlak) = kayıt / istek.  Kobalt = insan kararı.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const PAL = {
  ground: '#E7EBE1',
  clay: '#C7C0AA',
  clayDeep: '#95896F',
  oxblood: '#941C22', // kesinleşmiş / onaylı
  ochre: '#DA9016',   // bekliyor / kontrol edilecek
  porcelain: '#F5F1E5', // henüz bağlayıcı değil / ham
  cobalt: '#1A409A',  // bir insanın kararı
};

// ---- zaman yardımcıları (tüm hareketler bunlardan geçer) ----
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => cl((t - a) / (b - a));
export const io = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const out = x => 1 - Math.pow(1 - x, 3);
export const lerp = (a, b, k) => a + (b - a) * k;
export const hop = (k, h) => 4 * h * k * (1 - k);
// tek yumuşak aşma ile oturma (kabul hareketi)
export const settle = s => bounceOut(cl(s * 1.65));
export function bounceOut(x) {
  return x<.68 ? 1.045*(x/.68)**2 : 1+.045*(1-out((x-.68)/.32));
}
// RET hareketi: sınıra değer, ezilir, geldiği yola geri çekilir. Her mekanizmada aynı.
// döner: {k: 0..1 konum (1 = temas), squash}
export function refuse(t, t0, tIn, tBack) {
  if (t < t0) return { k: 0, squash: 0 };
  if (t < t0 + tIn) return { k: io(seg(t, t0, t0 + tIn)) * .98 + .02 * seg(t, t0, t0 + tIn), squash: 0 };
  const s = t - (t0 + tIn);
  const squash = Math.sin(Math.PI * cl(s / .24));
  return { k: 1 - io(cl((s-.12) / tBack)), squash };
}
// geçici kayıtlar döngü sonunda kile çekilir, başta büyür
export const life = (t, P, a = 0) => cl(seg(t, a, a + .45) * 1) * (1 - seg(t, P - .55, P - .05));

// Sabit stüdyo ortamının iki kanalı: yayınık ışık ve sırrın yansıması.
// Aynı fonksiyon çevrimdışı karar görselleri için de kullanılır.
export function studio(x,y,z,gloss){
  const u=2*z*x, v=2*z*y, w=2*z*z-1;
  const soft=(a,r)=>{const t=cl(.5+.5*a/r);return t*t*(3-2*t)};
  const strip=(a,r,s)=>soft(r-Math.abs(a),s);
  const L=cl(-.57*x+.69*y+.45*z), rim=(1-z)**3;
  const window=strip(u+.48,.34,.084)*strip(v-.61,.185,.065)*soft(w-.06,.19);
  const tall=strip(w-.12,.085,.083)*strip(v-.22,.45,.19)*soft(-u,.18);
  const edge=strip(w+.39,.095,.10)*strip(v-.19,.58,.26)*soft(u,.2);
  const floor=soft(-v-.49,.25)*soft(.14-w,.42);
  const back=strip(w+.87,.085,.095)*soft(v+.23,.49);
  const diffuse=.31+.55*L+.16*(1+y)+.14*cl(x-.5*z)+.047*cl(-y);
  const broad=.38*L**9+.22*cl(x*.89+y*.45)**9+.22*rim;
  const spec=gloss ? .76*window+.28*tall+.54*edge+.105*floor+.20*back+.33*rim+.15*L**10
    : broad*.21+.047*(window+edge)+.046*back;
  return [gloss ? (.42*diffuse**1.7+.52*diffuse+.12*floor+.20*rim) : diffuse, spec];
}
const tables=[];
function table(gloss){
  const n=384,data=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let x=(i+.5)*2/n-1,y=(j+.5)*2/n-1,k=Math.max(1,Math.hypot(x,y));
    const [l,s]=studio(x/k,y/k,Math.sqrt(Math.max(0,1-x*x-y*y)),gloss);
    data.set([l*180,cl(s)*255,0,255],4*(j*n+i));
  }
  const map=new THREE.DataTexture(data,n,n);
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  return map;
}
export const M={};
function coat(hex, gloss=false, opacity=1){
  const color=new THREE.Color(hex).convertLinearToSRGB();
  const m=new THREE.ShaderMaterial({
    uniforms:{ink:{value:color},lamp:{value:tables[+gloss]??=table(gloss)},power:{value:0},alpha:{value:opacity},glass:{value:opacity<.8?1:0},grain:{value:gloss?.027:.092}},
    transparent:opacity<1,depthWrite:opacity===1,
    vertexShader:`
      attribute float shade;
      varying float ao;
      varying vec3 norm;
      void main(){
        ao=shade;
        norm=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float ao;
      varying vec3 norm;
      uniform vec3 ink;
      uniform float power, alpha, glass, grain;
      uniform sampler2D lamp;
      void main(){
        vec3 n=normalize(norm);
        vec2 light=texture2D(lamp,n.xy*.5+.5).rg;
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        float grit=noise-.46-.74*step(.962,noise);
        vec3 base=ink*(light.x*1.41667+power);
        vec3 color=base+light.y*vec3(1.,.98,.94);
        float a=mix(alpha,min(1.,alpha+light.y*.89+.54*pow(1.-abs(n.z),2.)),glass);
        gl_FragColor=vec4(color*ao+grain*grit,a);
      }`
  });
  m.defaultAttributeValues.shade=[1];
  m.color=color;m.userData.gloss=gloss;m.opacity=opacity;
  m.onBeforeRender=()=>{m.uniforms.alpha.value=m.opacity;m.uniforms.power.value=m.emissiveIntensity||0;};
  return m;
}
export function initMaterials(){
  M.clay=coat(PAL.clay); M.clayDeep=coat(PAL.clayDeep);
  M.edge=coat('#e2d9be'); M.seam=coat('#514b3b');
  for(const k of ['oxblood','ochre','porcelain','cobalt']) M[k]=glaze(PAL[k]);
  M.ochre.emissive=new THREE.Color(PAL.ochre);
  M.offer=coat(PAL.porcelain,true,.52);
  M.veil=coat('#ede8d8',false,.97);
  M.glass=coat('#eaf1ec',true,.19);
}
export function glaze(c){return coat(c,true)}
export function glazeMix(a,b){
  const m=glaze(a),start=m.color.clone(),end=new THREE.Color(b).convertLinearToSRGB();
  m.emissive=new THREE.Color(PAL.ochre);
  m.userData.mix=k=>{m.color.copy(start).lerp(end,k);m.userData.k=k;};
  return m;
}
// ---- geometriler (paylaşılan) ----
const G = {};
const sphere = () => (G.sphere ||= new THREE.SphereGeometry(1, 72, 48));

// Kayıt: parlak sır boncuk
export function bead(r, mat) {
  const m = new THREE.Mesh(sphere(), mat);
  m.scale.setScalar(r); m.userData.r = r; m.position.y = r;
  return m;
}
// boncuğu x/z yönünde yuvarla (konumu ayarlar, dönüşü hız üretmez: konumdan türetir)
export function roll(m, x, z, y) {
  const r = m.userData.r;
  m.position.x = x; m.position.z = z; m.position.y = y ?? r;
  m.rotation.z = -x / r; m.rotation.x = z / r;
}
export function squash(m, s) {
  const r = m.userData.r * (m.userData.life ?? 1);
  m.rotation.set(0, 0, 0);
  m.scale.set(r * (1 - .17 * s), r * (1 + .095 * s), r * (1 + .095 * s));
}

// Lathe profilleri: her zaman saat yönü tersine (dış yüzden yukarı, içe doğru)
function lathe(pts, seg = 64) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); }

// Yuva: bir şeyi tek başına tutan çanak
export function cupGeo(ri = .34, ro = .5, h = .2) {
  const p = [[0, 0],[ro*.88,0],[ro*.957,h*.028],[ro*.99,h*.16]];
  for (let i = 1; i <= 8; i++) { const s = i / 8; p.push([ro + .006 * Math.sin(s * Math.PI), h * (.16+.84*s)]); }
  const rc = (ro - ri) / 2, cx = (ri + ro) / 2;
  for (let i = 1; i <= 12; i++) { const a = Math.PI * i / 12; p.push([cx + rc * Math.cos(a), h + rc * Math.sin(a)]); }
  for (let i = 1; i <= 14; i++) { const s = 1 - i / 14; p.push([ri * s, .035 + (h - .035) * s * s]); }
  return lathe(p,96);
}
export function cup(ri, ro, h, mat = M.clay) { return new THREE.Mesh(cupGeo(ri, ro, h), mat); }

// Disk: delikli, yuvarlak kenarlı (para, toplam)
export function discGeo(rIn, rOut, h) {
  const p = [], r = h / 2;
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 10; p.push([rOut - r + r * Math.cos(a), r + r * Math.sin(a)]); }
  for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + Math.PI * i / 10; p.push([rIn + r + r * Math.cos(a), r + r * Math.sin(a)]); }
  p.push(p[0]);
  return lathe(p, 72);
}
// Halka (eşleşme işareti)
export function ring(R, tube, mat) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 16, 64), mat);
  m.rotation.x = -Math.PI / 2; return m;
}
// Kemer: her yetki kendi kapısı
export function arch(R, tube, mat = M.clay) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 20, 56, Math.PI), mat);
  a.position.y = tube; g.add(a);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(sphere(), mat); f.scale.setScalar(tube * 1.25); f.position.set(s * R, tube, 0); g.add(f); }
  return g;
}
// Çubuk / sürgü
export function bar(len, r, mat = M.clay) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 20), mat);
  return m; // y ekseni boyunca
}
// Tabla
export function slab(w, h, d, mat = M.clay, rad = .07) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, rad), mat);
  m.position.y = h / 2;
  // Köşelerin yarıçapına dokunmadan geniş yüzeyi örnekle.
  if (w > .8 && d > .6 && mat === M.clay) {
    const r=Math.min(rad,h/2), sw=w-2*r, sd=d-2*r;
    const plane=new THREE.PlaneGeometry(sw,sd,Math.ceil(sw*32),Math.ceil(sd*32));
    plane.rotateX(-Math.PI/2);
    const top=new THREE.Mesh(plane,mat);
    top.position.y=h/2;
    const normal=m.geometry.attributes.normal,indices=[];
    for(let j=0;j<normal.count;j+=3){
      if(normal.getY(j)>.99999 && normal.getY(j+1)>.99999 && normal.getY(j+2)>.99999)continue;
      indices.push(j,j+1,j+2);
    }
    m.geometry.setIndex(indices);
    m.add(top);
  }
  return m;
}
// Örtü kubbesi
export function dome(r, mat = M.veil) {
  const p = [];
  for (let i = 0; i <= 20; i++) { const a = Math.PI / 2 * i / 20; p.push([r * Math.cos(a), r * Math.sin(a)]); }
  p.unshift([r + .03, 0]);
  return new THREE.Mesh(lathe(p), mat);
}
// İnsan düğmesi: kil yaka + kobalt başlık
export function press() {
  const g = new THREE.Group();
  const collar = new THREE.Mesh(cupGeo(.27, .38, .14), M.clay); g.add(collar);
  const capP = [[.0, 0], [.25, 0], [.29, .04], [.3, .1]];
  for (let i = 1; i <= 12; i++) { const a = Math.PI / 2 * i / 12; capP.push([.3 * Math.cos(a), .1 + .12 * Math.sin(a)]); }
  const cap = new THREE.Mesh(lathe(capP), M.cobalt);
  cap.position.y = .1; g.add(cap); g.userData.cap = cap;
  return g;
}
// Ham girdi: biçimsiz yumuşak kütle (sohbet, ekran görüntüsü)
export function blobGeo() {
  if (G.blob) return G.blob;
  let g = new THREE.IcosahedronGeometry(1, 6); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(v.x * 3.1 + 1.3) * Math.sin(v.y * 2.7 + .4) * Math.sin(v.z * 3.3 + 2.1) + .5 * Math.sin(v.x * 6.1 + v.y * 5.3);
    v.multiplyScalar(1 + .16 * n); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return (G.blob = g);
}
// Ray: iki paralel tüp
export function rail(points, gap = .14, r = .035, mat = M.clay) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const off = c.getSpacedPoints(60).map((pt, i, a) => {
      const nx = a[Math.min(i + 1, a.length - 1)].clone().sub(a[Math.max(i - 1, 0)]).normalize();
      const side = new THREE.Vector3(-nx.z, 0, nx.x).multiplyScalar(s * gap / 2);
      return pt.clone().add(side);
    });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(off), 80, r, 12), mat));
  }
  g.userData.curve = c; return g;
}

// Düz tablalardaki hareketli kayıtlar için yumuşak temas gölgesi.
// Yalnız boncuğun altındaki tepe noktaları değişir. Ek çizim geçişi yok.
export function contacts(model){
  const floors=[], drops=[];
  model.group.traverse(m=>{
    if(m.geometry?.type==='PlaneGeometry'){
      const {width:w,height:d,widthSegments:n,heightSegments:k}=m.geometry.parameters;
      const attr=m.geometry.attributes.shade;
      floors.push({attr,base:attr?.array.slice(),m,w,d,n,k});
    } else if(m.userData.r || m.userData.mobile && m.geometry===G.blob) {
      if(m.parent===model.group && !m.material.transparent)drops.push(m);
    }
  });
  return ()=>{
    for(const {attr,base,m,w,d,n,k} of floors){
      const x0=m.parent.position.x-w/2,z0=m.parent.position.z-d/2,level=m.parent.position.y+m.position.y;
      const a=attr.array;
      a.set(base);
      for(const b of drops){
        const r=b.scale.x;
        if(!b.visible||r<.005)continue;
        const gap=Math.max(0,b.position.y-r-level);
        if(gap>2*r || b.position.y<level)continue;
        const spread=r*1.55+gap*.4, power=.52/(1+gap*4/r);
        const cx=b.position.x-x0+r*.21,cz=b.position.z-z0+r*.09;
        const left=Math.max(0,Math.floor((cx-spread)*n/w)),right=Math.min(n,Math.ceil((cx+spread)*n/w));
        const first=Math.max(0,Math.floor((cz-spread)*k/d)),last=Math.min(k,Math.ceil((cz+spread)*k/d));
        for(let j=first;j<=last;j++)for(let i=left;i<=right;i++){
          const q=((i*w/n-cx)**2+(j*d/k-cz)**2)/(spread*spread);
          if(q<1)a[j*(n+1)+i]*=1-power*(1-q)**3;
        }
      }
      attr.needsUpdate=true;
    }
  };
}
