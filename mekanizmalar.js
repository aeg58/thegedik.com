// Mekanizmalar: her unsur bir mekanizma. Hepsi aynı sözleşme:
//   build() -> { group, update(t, ctx), period, key }
// update(t) zamanın SAF fonksiyonudur: aynı t aynı kareyi verir (azaltılmış hareket = t:key).
import * as THREE from 'three';
import { PAL, M, cl, seg, io, out, lerp, hop, settle, bounceOut, refuse, life,
  bead, roll, squash, cup, discGeo, ring, arch, bar, slab, dome, press, blobGeo, rail, glazeMix } from './parcalar.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function lifeScale(m, k) { m.userData.life = k; m.scale.setScalar(m.userData.r * Math.max(k, .0001)); m.visible = k > .001; }
function pulse(mat, t) { if (mat.emissive) mat.emissiveIntensity = .06 + .1 * (.5 + .5 * Math.sin(t * 2.4)); }

// Torna ve tabla altlıkları, kuralın sınırlarını birbirine bağlar.
function deck(parent,x,z,w,d) {
  const face=slab(w,.135,d,M.clay,.063), inset=slab(w-.075,.07,d-.075,M.clayDeep,.034);
  face.position.set(x,-.0675,z); inset.position.set(x,-.151,z);
  parent.add(face,inset);
}
function rim(parent,x,y,z,r,mat=M.clayDeep) {
  const line=ring(r,.012,mat);line.position.set(x,y,z);parent.add(line);
}
function channel(parent,x,z,len,across=false) {
  for(const side of [-1,1]){
    const line=bar(len,.016,M.clayDeep);
    if(across)line.rotation.z=Math.PI/2;
    else line.rotation.x=Math.PI/2;
    line.position.set(x+(across?0:.09)*side,.002,z+(across?.09:0)*side);
    parent.add(line);
  }
}
// Tek parça, altı çanaklı torna işi. Profildeki oluklar ve dikey yivler geometridir.
function hero(){
  const g=new THREE.Group(), wheel=new THREE.Group();g.add(wheel);
  const tau=Math.PI*2, radius=1.72, zero=.32;
  function turn(profile,mat,fluted=false){
    const count=fluted?720:192;
    const geo=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),count);
    if(fluted){
      const pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++){
        const a=Math.floor(i/profile.length)*tau/count;
        const depth=profile[i%profile.length][2]||0;
        const r=profile[i%profile.length][0]-depth*(.5+.5*Math.cos(a*120));
        pos.setX(i,r*Math.sin(a));pos.setZ(i,r*Math.cos(a));
      }
      geo.computeVertexNormals();
    }
    wheel.add(new THREE.Mesh(geo,mat));
  }
  turn([[.99,-.43],[2.34,-.43],[2.4,-.42],[2.45,-.38],[2.46,-.34],[2.46,-.28],[2.44,-.26],[.99,-.26],[.99,-.43]],M.clayDeep);
  turn([[.96,-.28],[2.43,-.28],[2.44,-.21],[.96,-.21],[.96,-.28]],M.seam);
  turn([[.96,-.22],[2.42,-.22],[2.47,-.205],[2.496,-.165],[2.50,-.135,.015],[2.5,-.103,.04],[2.50,.18,.04],[2.5,.217,.015],[2.496,.248],[2.465,.27],[.96,.27],[.96,-.22]],M.clay,true);
  turn([[.93,-.39],[.96,-.42],[1.05,-.42],[1.05,.26],[.93,.26],[.914,.21],[.914,-.36],[.93,-.39]],M.clayDeep);
  turn([[.93,.24],[2.44,.24],[2.5,.254],[2.513,.29],[2.513,.328],[2.497,.364],[2.469,.394],...Array.from({length:44},(_,i)=>[2.41-1.39*i/43,.412]),[.962,.394],[.928,.36],[.915,.313],[.915,.266],[.93,.24]],M.clay);
  for(const [r,y,d,mat] of [[2.449,-.26,.016,M.edge],[2.493,.252,.014,M.edge],[2.38,.412,.008,M.clayDeep],[1.055,.412,.009,M.clayDeep],[.917,.145,.018,M.edge],[.915,.095,.014,M.seam]]){
    const line=ring(r,d,mat);line.position.y=y;wheel.add(line);
  }
  const seats=[M.oxblood,M.porcelain,M.ochre,M.oxblood,M.porcelain,M.cobalt].map((mat,i)=>{
    const a=zero+i*tau/6,x=radius*Math.sin(a),z=radius*Math.cos(a);
    const seat=new THREE.Group();seat.position.set(x,.409,z);wheel.add(seat);
    const lip=cup(.545,.64,.092);seat.add(lip);
    const inner=ring(.544,.022,M.seam);inner.position.y=.092;seat.add(inner);
    const outer=ring(.641,.012,M.edge);outer.position.y=.071;seat.add(outer);
    const b=bead(.54,mat);seat.add(b);
    return b;
  });
  return {group:g,period:18,key:2.7,
    update(t,{reduced}){
      wheel.rotation.y=reduced?0:.072*Math.sin(t*tau/18);
      seats.forEach((b,i)=>{
        const s=(t+25-i*3)%18;
        const k=s<1?io(s):1-bounceOut(seg(s,1.14,2.2));
        b.position.y=.386+(reduced?0:.58*k);
      });
    }};
}
// ---------------- P1 U1: bir salon, bir saat ----------------
function hall() {
  const g = new THREE.Group(), P = 9;
  deck(g,0,0,4.18,1.17);
  for(const x of [-1.2,1.2]) channel(g,x,0,1.38,true);
  const c = cup(.36, .52, .2); g.add(c);
  rim(g,0,.065,0,.525);rim(g,0,.11,0,.525,M.edge);
  const collar = ring(.5, .05, M.edge); collar.position.y = .2; g.add(collar);
  const offers = [0, 1, 2].map(i => { const b = bead(.2, M.offer); g.add(b); return b; });
  const A = bead(.28, M.oxblood), B = bead(.28, M.oxblood); g.add(A, B);
  const seat = .36;
  return {
    group: g, period: P, key: 4.92,
    update(t, ctx) {
      offers.forEach((o, i) => {
        const a = i * 2.1 + .3 + (ctx.reduced ? 0 : t * .35);
        o.position.set(Math.cos(a) * .23, .96 + .18 * i + (ctx.reduced ? 0 : .05 * Math.sin(t * 1.3 + i)), Math.sin(a) * .23);
      });
      // A: gelir, yuvaya oturur
      const la = life(t, P);
      let x = lerp(-1.75, -.62, io(seg(t, .5, 1.8)));
      let y = .28;
      const kh = seg(t, 1.8, 2.25);
      if (t > 1.8) { x = lerp(-.62, 0, out(kh)); y = lerp(.28, seat, kh) + hop(kh, .32); }
      if (t > 2.25) { y = seat - .025 * Math.sin(Math.PI * cl((t - 2.25) * 4)); }
      roll(A, x, 0, y); lifeScale(A, la);
      // yuva içeride tekrar kontrol edilir: yaka kalkar
      const lk = settle(cl(t - 2.35)) * (1 - seg(t, P - .6, P - .1));
      collar.position.y = .2 + .07 * lk; collar.scale.setScalar(1 - .04 * lk);
      // B: aynı yuvaya gelir, RET
      const r = refuse(t, 3.6, 1.2, 1.4);
      roll(B, lerp(1.75, .78 - .045*r.squash, r.k), 0); lifeScale(B, la); squash(B, r.squash);
    }
  };
}

// ---------------- P1 U2: paranın kendi kapıları ----------------
function money() {
  const g = new THREE.Group(), P = 10;
  deck(g,-1.13,0,3.27,2.4);
  const kinds = [M.ochre, M.oxblood, M.porcelain, M.cobalt]; // kapora, ödeme, düzeltme, iade
  const lanes = kinds.map((mat, i) => {
    const x = -2.3 + i * .78;
    channel(g,x,0,2.08);
    const a = arch(.3, .078); a.position.set(x, 0, 0); g.add(a);
    const gem = bead(.075, mat); gem.position.set(x, .3 + .065 * 2 - .02, 0); g.add(gem);
    const gate = bar(.46, .045, M.clayDeep); gate.rotation.z = Math.PI / 2; gate.position.set(x, .17, 0); g.add(gate);
    const b = bead(.16, mat); g.add(b);
    return { x, gate, b, t0: .5 + i * .95 };
  });
  // ödenmiş tutar yığını + sözleşme toplamı plakası
  const sx = 1.35;
  const pedestal=new THREE.Mesh(discGeo(.05,.61,.15),M.clay);
  pedestal.position.set(sx,-.15,0);g.add(pedestal);
  rim(g,sx,0,0,.465);
  const post = bar(1.25, .045); post.position.set(sx, .68, 0); g.add(post);
  const foot = cup(.12, .3, .08); foot.position.set(sx, 0, 0); g.add(foot);
  const dg = discGeo(.07, .42, .13);
  for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(dg, M.oxblood); d.position.set(sx, .085 + i * .135, 0); g.add(d); }
  const top = .085 + 3 * .135 + .13;
  const plate = new THREE.Mesh(discGeo(.07, .56, .1), M.porcelain); plate.userData.mobile=true; plate.position.set(sx, 1.3, 0); g.add(plate);
  return {
    group: g, period: P, key: 6.9,
    update(t) {
      for (const L of lanes) {
        const k = io(seg(t, L.t0, L.t0 + 1.7));
        const z = lerp(.95, -.85, k);
        roll(L.b, L.x, z); lifeScale(L.b, life(t, P, L.t0 - .45));
        const near = cl(1 - Math.abs(z - .05) / .7);
        L.gate.position.y = .17 + .42 * out(near);
      }
      // plaka iner; ödenmişin altına inemez, üstünde seker
      const yd = lerp(1.3, .2, io(seg(t, 4.6, 6.1)));
      let y = Math.max(yd, top);
      const hit = 4.6 + 1.5 * (1 - Math.cbrt((top-.2)/4.4));
      if (t > hit && yd <= top) { const s = t - hit; y = top + .046 * Math.sin(Math.PI * cl(s * 3)); }
      y = lerp(y, 1.3, io(seg(t, 8.4, 9.6)));
      plate.position.y = y;
    }
  };
}

// ---------------- P1 U3: her rol kendi payını görür ----------------
function roles() {
  const g = new THREE.Group(), P = 9;
  deck(g,0,.46,3.34,1.91);
  const tray = slab(3.1, .14, .9); g.add(tray);
  const xs = [-1.08, -.36, .36, 1.08];
  for(const x of xs)rim(g,x,.14,0,.19);
  const fields = xs.map((x, i) => { const b = bead(i === 2 ? .2 : .19, i === 2 ? M.oxblood : M.porcelain); b.position.set(x, .14 + b.userData.r, 0); g.add(b); return b; });
  const veil = dome(.45); veil.userData.mobile=true; veil.position.set(.36, 2, 0); g.add(veil);
  const stations = [-1.25, 1.25].map(x => { const c = cup(.17, .27, .1); c.position.set(x, 0, .95); g.add(c); return c; });
  const lane = rail([[-1.25, .02, .95], [0, .02, 1.0], [1.25, .02, .95]], .12, .022); g.add(lane);
  const viewer = bead(.17, M.cobalt); g.add(viewer);
  return {
    group: g, period: P, key: 4.6,
    update(t) {
      const k = io(seg(t, 1.2, 2.8)) * (1 - io(seg(t, 6.6, 8.1)));
      roll(viewer, lerp(-1.25, 1.25, k), .95 + .05 * Math.sin(k * Math.PI), .17 + .06);
      const down = Math.min(1,bounceOut(seg(t, 2.9, 3.7))) * (1 - io(seg(t, 5.9, 6.5)));
      veil.position.y = lerp(.92, .14, down);
      veil.visible = down > .001;
      veil.material.opacity = .97 * cl(down * 3);
    }
  };
}

// ---------------- P2 U1: YZ okur, kod karar verir ----------------
function reader() {
  const g = new THREE.Group(), P = 10;
  deck(g,-.08,0,4.46,1.71);
  const rollers = [-1, 1].map(s => {
    const r = bar(.9, .205); r.position.set(-.3, .62, s * .42);
    for (let i = 0; i < 4; i++) { const gr = new THREE.Mesh(new THREE.TorusGeometry(.198, .018, 10, 48), M.clayDeep); gr.rotation.x = Math.PI / 2; gr.position.y = -.33 + i * .22; r.add(gr); }
    const latch=new THREE.Mesh(discGeo(.038,.19,.071),M.clayDeep);
    latch.position.y=.59;r.add(latch);
    const notch=slab(.21,.028,.045,M.edge);notch.position.y=.66;r.add(notch);
    g.add(r); return r; });
  const blob = new THREE.Mesh(blobGeo(), M.porcelain); g.add(blob);
  const next = new THREE.Mesh(blobGeo(), M.porcelain); g.add(next);
  blob.userData.mobile=next.userData.mobile=true;
  const lifeScale2 = (m, k) => { m.scale.multiplyScalar(Math.max(k, .001)); m.visible = k > .01; };
  const tray = slab(1.0, .1, 1.45); tray.position.x = 1.45; g.add(tray);
  const zs = [-.4, 0, .4], jit = [.16, -.12, .09];
  const fields = zs.map(() => { const b = bead(.15, M.ochre); g.add(b); return b; });
  const comb = new THREE.Group();
  const spine = bar(1.35, .07); spine.rotation.x = Math.PI / 2; comb.add(spine);
  for (const z of [-.6, -.2, .2, .6]) { const tth = bar(.22, .045); tth.position.set(0, -.18, z); comb.add(tth); }
  comb.position.set(1.45, 1.6, 0); g.add(comb);
  return {
    group: g, period: P, key: 6.6,
    update(t, ctx) {
      for (const r of rollers) r.rotation.y = 0;
      const spin = seg(t, 1.6, 3.0);
      rollers[0].rotation.y = spin * 6; rollers[1].rotation.y = -spin * 6;
      // biçimsiz girdi silindirlere girer
      const k = io(seg(t, .4, 2.0));
      const sq = seg(t, 1.9, 2.8);
      const x = lerp(-1.7, -.3, k) + sq * .4;
      const wob = ctx.reduced ? 0 : Math.sin(t * 5) * .04;
      blob.position.set(x, .42 * (1 - sq * .4), 0);
      blob.scale.set(.42 * (1 + wob) * (1 + sq * .5), .38 * (1 - wob), .42 * (1 - sq * .85));
      blob.rotation.y = t * .4;
      const nx = io(seg(t, 5.2, 6.4));
      next.position.set(lerp(-1.9, -1.35, nx), .36, 0);
      next.scale.set(.34 * (1 + wob), .32 * (1 - wob), .34);
      next.rotation.y = -t * .3;
      lifeScale2(next, life(t, P, 5.0) * (t > 5.0 ? 1 : 0));
      const lb = life(t, P) * (1 - seg(t, 2.55, 2.85));
      blob.visible = lb > .01; blob.scale.multiplyScalar(Math.max(lb, .001));
      // alanlar çıkar, tablaya düzensiz düşer
      fields.forEach((b, i) => {
        const t0 = 2.55 + i * .22;
        const kk = out(seg(t, t0, t0 + .9));
        const comb_k = io(seg(t, 4.4, 5.2));
        const xx = lerp(.1, 1.45 + jit[i], kk), zz = lerp(0, zs[i], kk);
        roll(b, lerp(xx, 1.45, comb_k), zz, .1 + .15 + hop(kk, .35));
        lifeScale(b, life(t, P, t0 - .2) * (t > t0 ? 1 : 0));
      });
      pulse(M.ochre, t);
      // kod: kil tarak iner ve hizalar
      const down = io(seg(t, 4.2, 5.0)) * (1 - io(seg(t, 7.6, 8.4)));
      comb.position.y = lerp(1.65, .58, down);
    }
  };
}

// ---------------- P2 U2: kesin ya da kontrol ----------------
function check() {
  const g = new THREE.Group(), P = 11;
  deck(g,-.45,0,2.58,1.51);
  const board = slab(2.5, .16, 1.45); board.position.x = -.45; g.add(board);
  const holes = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const x = -.45 + (c - 1.5) * .56, z = (r - .5) * .66;
    const h = cup(.15, .21, .05, M.clayDeep); h.position.set(x, .16, z); g.add(h);
    const rg = ring(.215, .03, M.clay); rg.position.set(x, .2, z); g.add(rg);
    holes.push({ x, z, rg });
  }
  const side = cup(.18, .3, .12); side.position.set(1.55, 0, 0); g.add(side);
  const A = bead(.15, glazeMix(PAL.porcelain, PAL.oxblood)); g.add(A);
  const B = bead(.15, glazeMix(PAL.porcelain, PAL.ochre)); g.add(B);
  const one = 6, two = [1, 2];
  return {
    group: g, period: P, key: 9.8,
    update(t, ctx) {
      for (const h of holes) { h.rg.position.y = .2; h.rg.material = M.clay; }
      // A: tek eşleşme
      const hA = holes[one];
      const upA = out(seg(t, 1.3, 1.7)) * (1 - seg(t, 3.0, 3.4));
      hA.rg.position.y = .2 + .07 * upA;
      const a1 = io(seg(t, .3, 1.2)), a2 = io(seg(t, 1.8, 2.3)), a3 = bounceOut(seg(t, 2.3, 2.9));
      const ax = lerp(lerp(-1.75, -.45, a1), hA.x, a2), az = lerp(0, hA.z, a2);
      const ay = lerp(lerp(1.2, 1.0, a1), .29, a3);
      roll(A, ax, az, ay); lifeScale(A, life(t, P));
      A.material.userData.mix(seg(t, 2.6, 3.0));
      // B: iki eşleşme -> bekletilir, kontrole ayrılır
      const upB = out(seg(t, 5.9, 6.3)) * (1 - seg(t, 8.0, 8.4));
      for (const i of two) holes[i].rg.position.y = .2 + .07 * upB;
      const b1 = io(seg(t, 4.8, 5.7));
      const sway = seg(t, 6.3, 7.9);
      const mid = (holes[1].x + holes[2].x) / 2;
      let bx = lerp(-1.75, mid, b1) + (ctx.reduced ? 0 : Math.sin(sway * Math.PI * 3) * .28 * Math.sin(sway * Math.PI));
      let bz = lerp(0, holes[1].z, b1), by = 1.0;
      const b2 = io(seg(t, 8.0, 8.9));
      bx = lerp(bx, 1.55, b2); bz = lerp(bz, 0, b2); by = lerp(by, .27, b2) + hop(b2, .3);
      roll(B, bx, bz, by-.02*Math.sin(Math.PI*seg(t,8.9,9.22))); lifeScale(B, life(t, P, 4.4));
      B.material.userData.mix(seg(t, 7.5, 7.9));
      if (B.material.userData.k > .5) pulse(B.material, t); else B.material.emissiveIntensity = 0;
    }
  };
}

// ---------------- P2 U3: biri evet demeden hiçbir şey çıkmaz ----------------
function approve() {
  const g = new THREE.Group(), P = 12;
  deck(g,0,.38,3.86,2.17);
  channel(g,-.5,0,1.48,true);channel(g,1.1,0,.87,true);
  const home = cup(.25, .37, .12); home.position.set(-1.3, 0, 0); g.add(home);
  const GX = -.55;
  const pivot=cup(.075,.14,.07,M.clayDeep);pivot.position.set(GX,0,-.48);g.add(pivot);
  rim(g,-1.05,.005,.95,.43);
  // bariyer: tek direk, kol direğin çevresinde döner
  const post = bar(.4, .07, M.clayDeep); post.position.set(GX, .27, -.48); g.add(post);
  const gate = new THREE.Group(); gate.position.set(GX, 0, -.48); g.add(gate);
  const arm = bar(.9, .05, M.clayDeep); arm.userData.mobile=true; arm.rotation.x = Math.PI / 2; arm.position.set(0, .3, .5); gate.add(arm);
  const tipStop = bead(.06, M.clay); tipStop.position.set(GX, .06, .48); g.add(tipStop);
  const btn = press(); btn.position.set(-1.05, 0, .95); g.add(btn);
  const dest = cup(.25, .37, .12); dest.position.set(.3, 0, 0); g.add(dest);
  const src = cup(.13, .22, .1); src.position.set(1.55, 0, 0); g.add(src);
  const studs = [0, 1, 2, 3, 4].map(i => { const s = bead(.055, M.clay); s.position.set(.75 + i * .2, .055, .62); g.add(s); return s; });
  const order = bead(.22, glazeMix(PAL.ochre, PAL.oxblood)); order.material.emissive = new THREE.Color(PAL.ochre); g.add(order);
  const label = bead(.11, M.porcelain); g.add(label);
  const tries = [5.0, 6.1, 7.2];
  const seatY = .27;
  return {
    group: g, period: P, key: 9.4,
    update(t) {
      // erken deneme: RET
      const r = refuse(t, .5, .8, .9);
      let x = lerp(-1.3, GX - .27 + .037*r.squash, r.k);
      // insan basar
      const pd = seg(t, 2.2, 2.45) * (1 - seg(t, 2.55, 2.9));
      btn.userData.cap.position.y = .1 - .07 * out(pd);
      const open = io(seg(t, 2.5, 3.0)) * (1 - io(seg(t, P - .6, P - .1)));
      gate.rotation.y = open * Math.PI / 2;
      const go = io(seg(t, 3.0, 4.3));
      x = lerp(x, .3, go);
      const inCup = 1 - Math.min(1, Math.abs(x + 1.3) / .3, Math.abs(x - .3) / .3);
      roll(order, x, 0, lerp(.22, seatY, Math.max(0, inCup)) + hop(seg(t, 3.0, 3.35), .06) + hop(seg(t, 3.95, 4.3), .1) - .022*Math.sin(Math.PI*seg(t,4.3,4.56)));
      order.material.userData.mix(seg(t, 2.55, 3.0));
      order.material.emissiveIntensity = order.material.userData.k < .5 ? .06 + .1 * (.5 + .5 * Math.sin(t * 2.4)) : 0;
      lifeScale(order, life(t, P)); squash(order, r.squash);
      // etiket: arka planda, gelene ya da iş bırakana dek tekrar
      let lx = 1.55, ly = .2;
      tries.forEach((t0, i) => {
        const k = seg(t, t0, t0 + .8);
        if (k > 0 && k < 1) {
          if (i < 2) { const kk = k < .5 ? k * 2 : 2 - k * 2; lx = lerp(1.55, 1.15, out(kk)); ly = .2 + hop(k, .45); }
          else { lx = lerp(1.55, .81, io(k)); ly = lerp(.2,.13,k) + hop(k, .55); }
        }
        if (i === 2 && k >= 1) { lx = .81; ly = .11 + .02 * (1 - settle(t - t0 - .8)); }
        studs[i].material = t > t0 ? M.ochre : M.clay;
      });
      for (let i = 3; i < 5; i++) studs[i].material = M.clay;
      if (t > tries[2] + .8) studs.forEach((s, i) => { if (i < 3) s.material = M.oxblood; });
      roll(label, lx, 0, ly); lifeScale(label, life(t, P, 4.6));
    }
  };
}

// P3–6. Küçük kabartmalar da modelin parçası. Aynı yüzeydeki sabit
// ayrıntıları malzemeye göre birleştir, hareketli parçaları ayrı tut.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function place(g,obj,x,y,z) {
  obj.position.set(x,y,z);g.add(obj);return obj;
}
function block(g,x,y,z,w,h,d,mat=M.clay,r=.045) {
  return place(g,new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,r),mat),x,y,z);
}
function puck(g,x,y,z,r,h,mat=M.clay) {
  return place(g,new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,48),mat),x,y,z);
}
function ink(g,x,z,w,d,y=.01,mat=M.seam) {
  return block(g,x,y,z,w,.032,d,mat,.014);
}
function relief(g) {
  const batches=new Map();
  for(const m of [...g.children]){
    if(!m.isMesh || m.userData.mobile)continue;
    m.updateMatrix();
    const geom=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    if(!batches.has(m.material))batches.set(m.material,[]);
    batches.get(m.material).push(geom.applyMatrix4(m.matrix));
    g.remove(m);
  }
  for(const [mat,parts] of batches)g.add(new THREE.Mesh(mergeGeometries(parts),mat));
  return g;
}
function moving(obj) {
  obj.traverse(m=>{if(m.isMesh)m.userData.mobile=true;});return obj;
}
function dot(g,x,y,z,r,mat) {return place(g,bead(r,mat),x,y,z);}
function stamp(g,x,y,z,r,mat=M.seam) {return puck(g,x,y,z,r,.04,mat);}
function crescent(g,x,y,z,r) {
  const outline=new THREE.Shape();
  outline.moveTo(0,-1);
  outline.bezierCurveTo(-1.45,-.98,-1.28,1.44,.55,.79);
  outline.bezierCurveTo(-.35,.64,-.56,-.45,0,-1);
  const geo=new THREE.ExtrudeGeometry(outline,{depth:.09,bevelThickness:.035,bevelSize:.035,bevelSegments:3});
  const moon=place(g,new THREE.Mesh(geo,M.seam),x,y,z);
  moon.scale.setScalar(r);moon.rotation.x=-Math.PI/2;
  moon.rotation.z=-.58;
}
function paper(g,x,y,z,w,d,mat=M.porcelain) {
  const p=place(g,new THREE.Group(),x,y,z);
  block(p,0,-.048,0,w,.096,d,mat,.044);
  return p;
}
function lines(p,n,width,dz,mat=M.clayDeep) {
  for(let i=0;i<n;i++) {
    const short=i===n-1?width*.31:0;
    ink(p,-short/2,(i-(n-1)/2)*dz,width-short,.045,.007,mat);
  }
}
function path(g,pts,gap=.15) {
  const track=rail(pts,gap,.025,M.clayDeep);g.add(track);
  return track.userData.curve;
}
function push(btn,t,start){
  btn.userData.cap.position.y=.1-.085*io(seg(t,start,start+.22))*(1-io(seg(t,start+.34,start+.64)));
}
function sink(t,end) {return -.025*Math.sin(Math.PI*seg(t,end,end+.3));}
function travel(b,c,k,base,lift=0) {
  const pt=c.getPoint(k);
  roll(b,pt.x,pt.z,base+hop(k,lift));
}

// P3 · Her eski adres son sayfaya doğrudan bağlı.
function redirect() {
  const g=new THREE.Group(),P=9;
  deck(g,0,0,3.94,2.36);
  const target=place(g,cup(.29,.44,.16),1.32,0,0);
  rim(g,1.32,.16,0,.295,M.seam);
  const page=paper(g,1.34,.65,-.53,.87,1.05);
  page.rotation.x=1.04;lines(page,4,.56,.15);relief(page);
  const routes=[-.76,0,.76].map((z,i)=>{
    place(g,cup(.204,.315,.105,M.clayDeep),-1.5,0,z);
    const c=path(g,[[-1.5,.035,z],[-.87,.035,z],[-.05,.035,z*.54],[.64,.035,0],[target.position.x,.035,0]]);
    const b=bead(.193,glazeMix(PAL.porcelain,PAL.oxblood));g.add(b);
    return {c,b,start:i*2.1};
  });
  return {group:g,period:P,key:4.97,update(t){
    for(const {c,b,start} of routes){
      const s=t-start,k=io(seg(s,.85,3.04));
      travel(b,c,k,.217+.073*(1-seg(k,0,.23))+.076*seg(k,.73,1)
        +.6*(1-bounceOut(seg(s,.05,.75)))+sink(s,3.04)
        +.1*Math.sin(Math.PI*seg(k,0,.21))+.15*Math.sin(Math.PI*seg(k,.69,1)));
      lifeScale(b,life(s,Math.min(P-start,4.45)));
      b.material.userData.mix(seg(k,.79,.98));
    }
  }};
}

// Dört kabartmalı editör paneli. Başlık önce değişir, adres onayı bekler.
function editor(){
  const g=new THREE.Group(),P=8;
  deck(g,0,0,3.94,2.16);
  const rack=place(g,new THREE.Group(),0,.55,-.56);rack.rotation.x=.88;
  block(rack,0,-.137,0,3.8,.17,1.27);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.89;
    block(rack,x,.005,0,.77,.115,1,M.porcelain);
    if(i===0){
      ink(rack,x-.23,0,.05,.78,.066);
      ink(rack,x+.05,.21,.32,.043,.066,M.clayDeep);
    } else if(i===1){
      stamp(rack,x,.07,-.144,.137);
      ink(rack,x,.15,.45,.16,.07);
    } else if(i===2){
      for(let j=0;j<4;j++)ink(rack,x,j*.15-.24,j===3?.31:.48,.055,.07);
    } else {
      ink(rack,x,-.18,.54,.064,.07);
      for(const side of [-1,1]){
        ink(rack,x+.16*side,-.28,.054,.18,.07);
        for(const z of [.03,.23])stamp(rack,x+side*.13,.07,z,.048);
      }
    }
  }
  relief(rack);
  const title=moving(block(rack,-1.29,.082,-.135,.345,.056,.11,M.oxblood));
  const btn=place(g,press(),-.22,0,.58);
  for(const x of [-1.36,1.26])place(g,cup(.235,.35,.113,x<0?M.clayDeep:M.clay),x,0,.58);
  const c=path(g,[[-1.36,.035,.58],[-.81,.035,.21],[.56,.035,.21],[1.26,.035,.58]]);
  const address=bead(.221,glazeMix(PAL.oxblood,PAL.ochre));g.add(address);
  return {group:g,period:P,key:3.28,update(t){
    const change=io(seg(t,.45,1.35))*(1-io(seg(t,7.44,7.94)));
    title.scale.x=1+.42*change;title.position.z=-.135+.122*change;
    const wait=seg(t,1.18,1.53)*(1-seg(t,3.83,4.15));
    address.material.userData.mix(wait);
    address.material.emissiveIntensity=wait*(.11+.085*Math.sin(t*2.4));
    push(btn,t,3.54);
    const k=io(seg(t,4.17,5.94));
    travel(address,c,k,.29+sink(t,5.94),.56);lifeScale(address,life(t,P));
  }};
}

// Yapılandırılmış sayfa ve ondan ayrılan iki farklı yayın.
function metadata(){
  const g=new THREE.Group(),P=8;
  deck(g,0,0,3.92,2.21);
  const page=paper(g,-1.18,.66,-.12,1.31,1.84);
  page.rotation.x=.72;
  ink(page,0,-.61,.96,.114,.017,M.seam);
  const nodes=[];
  for(let i=0;i<3;i++){
    const z=(i-1)*.39+.102;
    ink(page,.154,z,.59,.07);stamp(page,-.369,.009,z,.139,M.clayDeep);
    nodes.push(dot(page,-.369,.105,z,.127,M.oxblood));
  }
  const docs=[-1,1].map(s=>{
    const track=path(g,[[-.62,.036,0],[-.09,.036,0],[.45,.036,s*.524],[1.32,.036,s*.524]]);
    const doc=paper(g,0,0,0,1.25,.87);
    if(s===1)lines(doc,4,.904,.141,M.seam);
    else{
      ink(doc,0,0,.786,.037);
      ink(doc,0,0,.036,.38);
      for(const x of [-.392,0,.392]){
        ink(doc,x,.092,.036,.19);
        stamp(doc,x,.041,.2,.096,M.oxblood);
      }
      stamp(doc,0,.041,-.2,.106,M.oxblood);
    }
    moving(relief(doc));return {doc,track,s};
  });
  return {group:g,period:P,key:5.73,update(t){
    nodes.forEach((b,i)=>{
      const s=t-i*.47;
      b.position.y=.103+.31*(1-bounceOut(seg(s,.34,1.04)));
      lifeScale(b,life(s,P-i*.47));
    });
    docs.forEach(({doc,track,s})=>{
      const u=t-(s===1?1.1:0),k=io(seg(u,2,3.75)),p=track.getPoint(k);
      doc.position.set(p.x,.171+hop(k,.23)+sink(u,3.75),p.z);
      doc.scale.setScalar(Math.max(.001,io(seg(u,2.47,3.46))*(1-io(seg(t,7.37,7.96)))));
    });
  }};
}

// P4 · Bir çeyrek dönüş bir okuma. Gece ayrı kanaldan çizelge gelir.
function readonly(){
  const g=new THREE.Group(),P=9;
  deck(g,0,0,4.25,2.04);
  place(g,cup(.536,.68,.17),-1.29,0,-.104);
  puck(g,-1.29,.142,-.104,.535,.092,M.porcelain);
  const ticks=place(g,new THREE.Group(),-1.29,.19,-.104);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    ink(ticks,.444*Math.sin(a),-.444*Math.cos(a),i%3?.028:.061,i%3?.064:.136).rotation.y=-a;
  }
  relief(ticks);
  const hand=place(g,new THREE.Group(),-1.29,.22,-.104);
  moving(block(hand,0,0,-.17,.066,.046,.43,M.oxblood));
  dot(g,-1.29,.261,-.104,.088,M.oxblood);
  const file=paper(g,1.35,.25,-.14,1.08,1.36);
  for(const x of [-.31,.31])block(g,1.35+x,.077,-.14,.19,.154,1.12,M.clayDeep);
  crescent(file,0,.016,-.375,.24);
  ink(file,0,-.095,.844,.062,.016,M.oxblood);
  for(const x of [-.389,-.13,.13,.389])ink(file,x,.214,.027,.576);
  for(let j=0;j<4;j++)ink(file,0,.019+.16*j,.79,.027);
  relief(file);
  place(g,cup(.358,.511,.116),0,0,.43);
  const routes=[-1,1].map(s=>path(g,[[s*.98,.025,.349],[s*.731,.025,.601],[s*.49,.025,.64],[0,-.04,.43]]));
  const beads=[0,1,2,3].map(()=>dot(g,0,0,0,.146,M.porcelain));
  const sheet=paper(g,0,0,0,.52,.56);
  for(let i=-1;i<=1;i++)ink(sheet,0,i*.14,.4,.027);
  for(const x of [-.109,.109])ink(sheet,x,0,.024,.374);
  moving(relief(sheet));
  return {group:g,period:P,key:7.16,update(t){
    hand.rotation.y=0;
    beads.forEach((b,i)=>{
      const s=t-i*1.94;
      hand.rotation.y-=Math.PI*.5*io(seg(s,0,.7));
      const k=io(seg(s,.73,2.24));
      travel(b,routes[0],k,.213+sink(s,2.24),.18);
      lifeScale(b,life(s,Math.min(3.23,P-i*1.94),.53));
    });
    const k=io(seg(t,6.2,7.65)),pt=routes[1].getPoint(k);
    sheet.position.set(pt.x,.321+hop(k,.27)+sink(t,7.65),pt.z);
    sheet.scale.setScalar(Math.max(.001,life(t,P,5.91)));
  }};
}

// Her istifin çevresindeki sabit halka kendi kuralının beklediği seviyedir.
function deduction(){
  const g=new THREE.Group(),P=8;
  deck(g,0,0,4.18,1.81);
  const amounts=[3,5,4].map((n,i)=>{
    const x=i*1.05-1.48,expected=[3,3,4][i]*.158+.081;
    place(g,cup(.364,.472,.081),x,0,-.11);
    place(g,bar(expected,.052,M.clayDeep),x,expected/2,-.536);
    place(g,ring(.388,.042,M.seam),x,expected,-.11);
    const stack=place(g,new THREE.Group(),x,.081,-.11);
    const mat=glazeMix(PAL.porcelain,i===1?PAL.ochre:PAL.oxblood);
    for(let j=0;j<n;j++)place(stack,new THREE.Mesh(discGeo(.062,.319,.15),mat),0,j*.158,0);
    moving(stack);
    return {stack,mat};
  });
  const flag=place(g,new THREE.Group(),-.43,0,-.11);
  place(flag,bar(.486,.038,M.clayDeep),0,.235,0);
  block(flag,.159,.418,0,.335,.208,.075,M.ochre,.035);moving(flag);
  const btn=place(g,press(),1.564,0,.285);
  btn.scale.setScalar(.941);
  return {group:g,period:P,key:5.42,update(t){
    amounts.forEach(({stack,mat},i)=>{
      const u=t-.99*i,k=bounceOut(seg(u,.37,1.45));
      stack.scale.set(1,.06+.94*k,1);
      const check=seg(u,1.36,1.77)*(1-seg(t,7.34,7.95));
      mat.userData.mix(check);
      mat.emissiveIntensity=i===1?check*(.1+.074*Math.sin(t*2.4)):0;
      stack.scale.multiplyScalar(Math.max(.001,life(t,P,.99*i)));
    });
    flag.position.y=.081+5*.158;
    flag.scale.setScalar(Math.max(.001,io(seg(t,2.81,3.42))*(1-io(seg(t,7.32,7.94)))));
  }};
}

// Üç kayıt kapalı kalır. İlk basışta yanıt görünür, ikinci basış yolu açar.
function reply(){
  const g=new THREE.Group(),P=9;
  deck(g,0,0,4.09,2.03);
  for(let i=0;i<3;i++){
    const x=-1.414+i*.974;
    place(g,cup(.269,.386,.091),x,0,-.477);
    dot(g,x,.281,-.477,.228,M.oxblood);
    place(g,dome(.392,M.glass),x,.085,-.477);
  }
  const btn=place(g,press(),-1.413,0,.47);
  const preview=place(g,new THREE.Group(),-.426,0,.45);
  block(preview,0,.066,0,1.045,.127,.755,M.clayDeep,.062);
  const msg=paper(g,-.426,.238,.45,.904,.583);
  block(msg,-.244,-.053,.274,.185,.083,.185,M.porcelain).rotation.y=.785;
  lines(msg,3,.583,.111,M.seam);moving(relief(msg));
  channel(g,.708,.45,1.288,true);
  place(g,cup(.254,.385,.127),1.465,0,.45);
  const gate=moving(block(g,.32,.257,.45,.093,.53,.58,M.clayDeep));
  const b=dot(g,0,0,0,.227,M.oxblood);
  return {group:g,period:P,key:4.34,update(t){
    push(btn,t,t<3.8?1:4.08);
    const show=io(seg(t,1.4,2.2))*(1-io(seg(t,4.68,5.29)));
    msg.scale.setScalar(Math.max(.001,show));msg.rotation.x=show*.59;
    msg.position.y=.227+.293*show;
    gate.scale.y=1-.98*io(seg(t,4.57,5.18))*(1-io(seg(t,7.76,8.52)));
    gate.position.y=.265*gate.scale.y;
    const k=io(seg(t,5.24,6.72));
    roll(b,lerp(-.426,1.465,k),.45,lerp(.481,.277,k)+hop(k,.173)+sink(t,6.72));
    lifeScale(b,life(t,P,4.76));
  }};
}

// P5 · Marka rengi yok. Çağrının üzerindeki mühür yalnız bir kapıya uyar.
function brand(){
  const g=new THREE.Group(),P=8;
  deck(g,0,0,3.39,2.637);
  const lanes=[-1,1].map((side,i)=>{
    const x=side*.794;
    channel(g,x,0,2.31);
    place(g,arch(.539,.107),x,0,-.09);
    const seal=place(g,new THREE.Group(),x,.727,-.078);
    seal.rotation.x=1.147;
    puck(seal,0,0,0,.225,.112,M.clayDeep);
    if(i)block(seal,0,.066,0,.191,.055,.191,M.edge).rotation.y=.7854;
    else stamp(seal,0,.066,0,.123,M.edge);
    relief(seal);
    const stop=moving(block(g,x,.247,-.09,.931,.137,.123,M.clayDeep));
    place(g,cup(.256,.364,.111),x,0,-.889);
    const b=dot(g,x,.237,.95,.237,i?M.porcelain:glazeMix(PAL.porcelain,PAL.oxblood));
    return {x,stop,b};
  });
  const badge=place(g,new THREE.Group(),0,0,0);
  badge.rotation.x=.68;
  moving(puck(badge,0,0,0,.114,.048,M.seam));
  return {group:g,period:P,key:4.72,update(t){
    const [yes,no]=lanes,k=io(seg(t,1.08,3.34));
    const lift=io(seg(t,.44,1.14))*(1-io(seg(t,2.74,3.45)));
    yes.stop.position.y=.246+.433*lift;
    yes.b.material.userData.mix(seg(k,.786,1));
    const z=lerp(.935,-.889,k);
    roll(yes.b,yes.x,z,.246+.06*seg(k,.67,1)+hop(seg(k,.6,1),.114)+sink(t,3.34));
    lifeScale(yes.b,life(t,P));
    badge.position.set(yes.x,yes.b.position.y+.175,z+.142);
    badge.scale.setScalar(Math.max(.001,life(t,P)));
    const r=refuse(t,3.41,1.19,1.34);
    const front=-.09+.0615+.237*(1-.17*r.squash);
    roll(no.b,no.x,lerp(.941,front,r.k),.239+.021*r.squash);
    lifeScale(no.b,life(t,P,2.97));squash(no.b,r.squash);no.b.rotation.y=Math.PI/2;
  }};
}

// İki bağımsız ray. Yalnız okuma rayının ortasında bağlantı parçası var.
function keys(){
  const g=new THREE.Group(),P=7;
  const lane=.61,end=2.2,gap=.52,r=.238;
  const radius=.035,offset=.119,level=.014;
  const track=place(g,new THREE.Group(),0,0,0);
  function rails(left,right,z,mat){
    for(const side of [-1,1]){
      const runner=bar(right-left-2*radius,radius,mat);
      runner.rotation.z=Math.PI/2;
      place(track,runner,(left+right)/2,level,z+side*offset);
    }
  }
  for(const z of [-lane,lane]){
    for(const side of [-1,1]){
      const x=side*(gap+end)/2;
      deck(g,x,z,end-gap,1.055);
      rails(x-(end-gap)/2+radius,x+(end-gap)/2-radius,z,M.clayDeep);
    }
  }
  // Üstte rayları birleştiren parça, altta aynı genişlikte açık bir aralık.
  const bridge=place(g,slab(2*gap,.182,.976),0,-.091,-lane);
  bridge.traverse(m=>{m.material=M.clayDeep;});
  rails(-gap-3*radius,gap+3*radius,-lane,M.edge);
  block(track,0,.006,0,2*end-.04,.35,.157,M.clayDeep,.055);
  const stop=gap+.17;
  block(track,(gap+stop)/2,.16,lane,stop-gap,.32,.84,M.clayDeep,.049);
  relief(track);

  const reads=[0,1].map(()=>dot(g,0,0,-lane,r,M.oxblood));
  const write=dot(g,0,0,lane,r,M.porcelain);
  const start=1.81,impact=3.2;
  // Merkez yüksekliği, boncuğun iki raya da değdiği kesitten gelir.
  const height=level+Math.sqrt((r+radius)**2-offset**2);
  return {group:g,period:P,key:impact+.12,update(t){
    reads.forEach((b,i)=>{
      const s=t-i*1.53, target=start-i*.76;
      const k=io(seg(s,.47,2.92));
      const x=lerp(-start,target+.058,k)-.058*out(seg(s,2.92,3.28));
      lifeScale(b,life(s,P-i*1.53));
      roll(b,x,-lane,height*b.userData.life);
    });
    const {k,squash:compression}=refuse(t,1.63,impact-1.63,1.48);
    lifeScale(write,life(t,P,1.07));
    squash(write,compression);
    write.position.set(lerp(start,stop+write.scale.x,k),height*write.scale.y/r,lane);
  }};
}

// Şablonun her alanı hesaba taşınır. Okuma yakası alanları sırayla geri alır.
function readback(){
  const g=new THREE.Group(),P=10;
  deck(g,0,0,3.89,2.19);
  block(g,0,.115,-.536,3.59,.231,.902,M.clayDeep,.106);
  const collar=moving(place(g,ring(.315,.054,M.edge),0,.395,0));
  const fields=[.158,.249,.192,.223].map((r,i)=>{
    const x=(i-1.5)*.871;
    place(g,cup(r+.008,r+.098,.1),x,.23,-.54);
    place(g,cup(r+.008,r+.093,.1,M.clayDeep),x,0,.534);
    rim(g,x,.11,.534,r+.102,M.edge);
    place(g,ring(r,.021,M.seam),x,.055,.534);
    const stored=dot(g,x,0,0,r,glazeMix(PAL.porcelain,PAL.oxblood));
    const copy=dot(g,x,0,0,r,glazeMix(PAL.porcelain,PAL.oxblood));
    return {x,r,stored,copy};
  });
  return {group:g,period:P,key:6.83,update(t){
    let cursor=0;
    fields.forEach(({x,r,stored,copy},i)=>{
      const s=t-i*.148,k=io(seg(s,.53,2.28));
      roll(stored,x,lerp(.534,-.54,k),r+.064+.23*k+hop(k,.448)+sink(s,2.28));
      lifeScale(stored,life(s,P-.148*i));
      stored.material.userData.mix(seg(k,.813,1));
      const u=t-i*1.28,v=io(seg(u,3.05,4.111));
      roll(copy,x,lerp(-.54,.534,v),r+.294-.23*v+hop(v,.453)+sink(u,4.111));
      lifeScale(copy,life(u,P-i*1.28,3.04));
      copy.material.userData.mix(seg(u,4.06,4.4));
      if(i>0)cursor+=io(seg(u,2.923,3.45));
    });
    collar.position.set(-1.3065+.871*cursor,.165+.145*Math.sin(Math.PI*(cursor%1)),.534);
    collar.scale.setScalar(Math.max(.001,life(t,P,2.69)));
  }};
}

// P6 · Metin satırları ve anlam ağı aynı anda okunur.
// Sonuçların derecesini, renk yerine üç basamağın yüksekliği taşır.
function search(){
  const g=new THREE.Group(),P=8;
  deck(g,0,0,4.54,2.069);
  const probes=[-1,1].map(s=>{
    const face=paper(g,-1.711,.133,.499*s,.823,.744);
    if(s<0)lines(face,4,.566,.124,M.seam);
    else{
      for(const a of [-.74,.74])ink(face,0,0,.593,.035).rotation.y=a;
      for(const x of [-.214,.214])for(const z of [-.182,.182])stamp(face,x,.029,z,.078);
      stamp(face,0,.036,0,.088,M.oxblood);
    }
    relief(face);
    const c=path(g,[[-1.321,.038,s*.5],[-.914,.038,s*.501],[-.586,.038,s*.341],[-.275,-.04,0]]);
    return {b:dot(g,0,0,0,.147,M.porcelain),c};
  });
  place(g,cup(.268,.406,.121),-.275,0,0);
  const grades=[.801,.469,.145].map((h,i)=>{
    const x=.509+.66*i;
    puck(g,x,h/2,0,.284,h);
    rim(g,x,.055,0,.285);
    place(g,cup(.186,.285,.082),x,h,0);
    return {x,h,b:dot(g,0,0,0,.177,M.oxblood)};
  });
  return {group:g,period:P,key:4.98,update(t){
    const k=io(seg(t,.45,2.192));
    for(const {b,c} of probes){
      travel(b,c,k*.708,.19+sink(t,2.192),.109);lifeScale(b,life(t,P));
    }
    grades.forEach(({b,h,x},i)=>{
      const s=t-i*.81,u=io(seg(s,2.04,3.318));
      roll(b,lerp(-.275,x,u),.39*Math.sin(u*Math.PI)*i,.257+(h-.029)*u+hop(u,.646)+sink(s,3.318));
      lifeScale(b,life(t,P,1.887+.81*i));
    });
  }};
}

// Gece derlemesi. Bir ray kitaba girer, diğeri sınırda sona erer.
function compile(){
  const g=new THREE.Group(),P=8;
  deck(g,0,0,4.177,2.178);
  for(let i=0;i<3;i++){
    const page=paper(g,-1.46,.121+i*.112,0,.933,1.396);
    page.rotation.y=(i-1)*.14;
    if(i===2){
      crescent(page,.061,.009,-.272,.275);
      for(let j=0;j<3;j++)ink(page,-.042,j*.155+.125,.572,.046);
    }
    relief(page);
  }
  const z=-.49;
  channel(g,.149,z,2.234,true);channel(g,.114,.49,2.156,true);
  const book=place(g,new THREE.Group(),1.469,0,z);
  block(book,0,.067,0,1.027,.134,.909,M.clayDeep);
  block(book,0,.22,0,.942,.211,.848,M.porcelain);
  block(book,0,.366,0,1.031,.114,.931,M.clay);
  block(book,-.454,.223,0,.158,.414,.915,M.clayDeep);
  relief(book);
  place(g,cup(.216,.307,.085),1.54,.425,z);
  block(g,1.039,.31,.5,.185,.621,.954,M.clayDeep,.072);
  for(let i=-1;i<=1;i++)block(g,1.044,.616,.5+.218*i,.109,.024,.115,M.edge);
  const pass=dot(g,0,0,0,.205,glazeMix(PAL.porcelain,PAL.oxblood));
  const outOfBounds=dot(g,0,0,0,.218,M.porcelain);
  return {group:g,period:P,key:4.21,update(t){
    const k=io(seg(t,.46,2.77));
    roll(pass,lerp(-.98,1.54,k),z,.223+(.461*seg(k,.51,1))+hop(seg(k,.361,1),.396)+sink(t,2.77));
    lifeScale(pass,life(t,P));pass.material.userData.mix(seg(k,.861,1));
    const r=refuse(t,2.467,1.623,1.671);
    roll(outOfBounds,lerp(-.875,.7285+.218*.17*r.squash,r.k),.49,.226+.02*r.squash);
    lifeScale(outOfBounds,life(t,6.58,1.924));squash(outOfBounds,r.squash);
  }};
}

// Yalnız sayım. Üç tamburda başka sayı veya başarı işareti yok.
// Sır çizgileri tamburun silindirik yüzeyini izler.
function tests(){
  const g=new THREE.Group(),P=7;
  deck(g,0,0,3.981,1.648);
  const axle=place(g,bar(3.79,.135,M.clayDeep),0,.805,0);axle.rotation.z=Math.PI/2;
  for(const s of [-1,1]){
    block(g,s*1.625,.483,0,.309,.962,1.449,M.clay,.13);
    const cheek=puck(g,s*1.625,.822,0,.715,.315);cheek.rotation.z=Math.PI/2;
    const hub=puck(g,s*1.804,.822,0,.319,.072,M.clayDeep);hub.rotation.z=Math.PI/2;
    const pin=puck(g,s*1.854,.822,0,.19,.07,M.edge);pin.rotation.z=Math.PI/2;
  }
  const glyphs=[
    [[[.153,.339],[-.033,.308],[-.171,.121],[-.201,-.131],[-.114,-.311],[.085,-.341],[.205,-.207],[.167,-.036],[.019,.026],[-.167,-.046]]],
    [[[.108,-.352],[.108,.068]],[[.039,.349],[-.232,-.117],[.229,-.117]]],
    [[[-.167,.265],[-.052,.351],[.139,.303],[.173,.149],[.082,.025],[-.036,.005],[.123,-.029],[.198,-.197],[.091,-.335],[-.089,-.333],[-.188,-.249]]]
  ];
  const wheels=glyphs.map((strokes,i)=>{
    const drum=place(g,new THREE.Group(),i*.948-.948,.812,0);
    const body=puck(drum,0,0,0,.703,.864,M.oxblood);
    body.rotation.z=Math.PI/2;
    for(const s of [-1,1]){
      const rim=place(drum,ring(.686,.046,M.clayDeep),s*.442,0,0);
      rim.rotation.set(0,Math.PI/2,0);
    }
    for(const stroke of strokes){
      const flat=stroke.map(([x,y])=>V(x,y,0));
      const c=i===1?new THREE.CurvePath():new THREE.CatmullRomCurve3(flat);
      if(i===1)for(let j=1;j<flat.length;j++)c.add(new THREE.LineCurve3(flat[j-1],flat[j]));
      const points=c.getPoints(64).map(({x,y})=>V(x,.71*Math.sin(y/.71),.71*Math.cos(y/.71)));
      drum.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),72,.059,12),M.porcelain));
      for(const p of [points[0],points.at(-1)])place(drum,new THREE.Mesh(new THREE.SphereGeometry(.059,16,12),M.porcelain),...p);
    }
    moving(relief(drum));return drum;
  });
  return {group:g,period:P,key:3.71,update(t){
    wheels.forEach((drum,i)=>{
      const s=t-i*.536;
      const turn=bounceOut(seg(s,.21,1.84));
      drum.rotation.x=-.46-2.13*(1-turn)+(2*Math.PI-2.13)*io(seg(t,5.88,6.998));
    });
  }};
}
export const MECH = { hero, hall, money, roles, reader, check, approve, redirect, editor, metadata, readonly, deduction, reply, brand, keys, readback, search, compile, tests };

// Ortografik stüdyo. Açılar radyan, boyutlar kararın tam hareket alanını kapsar.
export const angles={
  hero:[.8,-.09,.38],hall:[.47,-.32,0],money:[.52,.32,0],roles:[.61,-.39,0],
  reader:[.47,-.44,0],check:[.71,-.35,0],approve:[.62,.37,0],
  redirect:[.64,-.34,0],editor:[.58,.26,0],metadata:[.69,-.28,0],
  readonly:[.73,.31,0],deduction:[.48,-.36,0],reply:[.65,.31,0],
  brand:[.68,-.37,0],keys:[.76,-.31,0],readback:[.68,-.3,0],
  search:[.62,.34,0],compile:[.67,-.31,0],tests:[.46,-.32,0]
};
export function pose(id,model,x=0,y=0){
  const [tilt,turn,roll]=angles[id];
  model.group.rotation.set(tilt+y,turn+x,roll,'ZXY');
  model.group.updateMatrixWorld(true);
}
