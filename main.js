import * as THREE from 'three';
import { M, initMaterials, contacts } from './parcalar.js';
import { MECH, pose } from './mekanizmalar.js';
import { baked } from './isik.js';

const canvas = document.querySelector('#gl');
const control = document.querySelector('#motion');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 900px)');
const stages = Array.from(document.querySelectorAll('[data-mech]'), el => ({
  el, art:el.querySelector('.art'), id:el.dataset.mech, x:0, y:0, ax:0, ay:0, t:0, live:false
}));
let lastScroll=-1;
let renderer, paused=false, lost=false, frame=0, last=0, width=0, height=0, ratio=0;
const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,60);
camera.position.z=18;
const quiet=()=>paused || preference.matches;
function prepare(stage) {
  const model=MECH[stage.id]();
  const {box,shade}=baked[stage.id];
  const values=Uint8Array.from(atob(shade),char=>char.charCodeAt(0));
  let index=0;
  model.group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    // Aynı kalıptan çıkan parçaların çevreleri ve oklüzyonları farklı.
    const geom=mesh.geometry;
    if(geom.userData.cast) mesh.geometry=geom.clone();
    geom.userData.cast=true;
    const count=geom.attributes.position.count;
    mesh.geometry.setAttribute('shade',new THREE.BufferAttribute(values.subarray(index,index+count),1,true));
    index+=count;
  });
  if(index!==values.length)throw Error('Gölge ve model uyuşmuyor: '+stage.id);
  const scene=new THREE.Scene();
  scene.add(model.group);
  Object.assign(stage,{model,scene,box,shade:contacts(model)});
}
function schedule() {
  if(!frame&&!document.hidden&&!lost&&!quiet())frame=requestAnimationFrame(draw);
}
function posters() {
  cancelAnimationFrame(frame);frame=0;
  canvas.hidden=true;
  for(const stage of stages){
    stage.el.classList.remove('live');
    stage.live=false;
  }
}
function motion() {
  document.documentElement.classList.toggle('still',quiet());
  control.setAttribute('aria-pressed', String(paused));
  control.hidden=preference.matches || lost || !renderer;
  const enabled=!quiet() && !lost && !!renderer;
  for(const {el} of stages) {
    el.tabIndex=enabled ? 0 : -1;
    el.setAttribute('aria-hidden',String(!enabled));
  }
  if(quiet()||lost)posters();else schedule();
}
function draw(now) {
  frame=0;
  if(document.hidden||quiet()||lost)return;
  if(mobile.matches && now-last<30 && canvas.style.transform && scrollY===lastScroll && width===canvas.clientWidth){
    schedule();return;
  }
  if(!renderer){
    try {
      renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
      renderer.setClearColor(0,0);renderer.autoClear=false;
      initMaterials();
      motion();
    } catch {
      lost=true;posters();return;
    }
  }
  canvas.hidden=false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const dpr=Math.min(devicePixelRatio||1,mobile.matches?1.7:2);
  if(width!==w||height!==h||ratio!==dpr){
    ratio=dpr;width=w;height=h;
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  }
  // Tuval belgeye bağlıdır. Kaydırma ile yeni kare arasındaki sürede de
  // aynı piksel önceki metin satırıyla birlikte taşınır.
  const offset=scrollY;lastScroll=offset;
  const viewport=Math.min(innerHeight,h);
  const visible=[];
  for(const stage of stages){
    const r=stage.art.getBoundingClientRect();
    if(!r.width||r.right<=0||r.left>=w||r.bottom<=0||r.top>=viewport){
      if(stage.live){stage.el.classList.remove('live');stage.live=false;}
      continue;
    }
    visible.push([stage,r]);
  }
  const dt=Math.min(.065,(now-last)/1000);
  last=now;
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
  for(const [stage,r] of visible){
    if(!stage.model)prepare(stage);
    const {model,id,scene,box}=stage;
    if(!stage.live){stage.t=0;stage.ax=stage.ay=0;}
    const f=1-Math.exp(-dt*5);
    stage.ax+=(stage.x-stage.ax)*f;
    stage.ay+=(stage.y-stage.ay)*f;
    const t=stage.t%model.period;
    M.ochre.emissiveIntensity=.06+.05*Math.sin(t*2.4);
    model.update(t,{reduced:false});
    stage.shade();
    pose(id,model,stage.ax,stage.ay);
    const [cx,cy,bw,bh]=box;
    const scale=Math.min(r.width/bw,r.height/bh)*(id==='hero'?.978:.93);
    camera.left=cx-r.width/(2*scale);camera.right=2*cx-camera.left;
    camera.bottom=cy-r.height/(2*scale);camera.top=2*cy-camera.bottom;
    camera.updateProjectionMatrix();
    renderer.setViewport(r.left,h-r.bottom,r.width,r.height);
    renderer.setScissor(r.left,h-r.bottom,r.width,r.height);
    renderer.render(scene,camera);
    if(!stage.live)stage.el.classList.add('live');
    stage.live=true;stage.t+=dt;
  }
  canvas.style.transform='translate3d(0,'+offset+'px,0)';
  if(visible.length)schedule();
}
for(const stage of stages){
  const {el}=stage;
  const caption=el.parentElement.querySelector('h1,h2,h3');
  el.setAttribute('role','button');
  el.setAttribute('aria-label',caption.textContent);
  el.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}
  });
  el.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||quiet())return;
    const r=el.getBoundingClientRect();
    stage.x=((e.clientX-r.left)/r.width-.5)*.126;
    stage.y=((e.clientY-r.top)/r.height-.5)*.084;
  });
  el.addEventListener('pointerleave',()=>{stage.x=stage.y=0;});
  el.addEventListener('click',()=>{stage.t=0;schedule();});
}
control.addEventListener('click',()=>{paused=!paused;motion();});
preference.addEventListener('change',motion);
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
document.addEventListener('visibilitychange',()=>{if(document.hidden)posters();else schedule();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;motion();});
canvas.addEventListener('webglcontextrestored',()=>{lost=false;width=0;motion();});
motion();
