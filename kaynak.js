// Surface models for Swarm. All dimensions are in the model's local frame.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ids = ['hall','parcel','book','jar','desk','memory'];
export const extra = ['graph','globe','rocket','battery','chart','chip'];

const {PI,sin,cos,sqrt,abs,max,min} = Math, TAU=2*PI, V=T.Vector3;
const ink=0x192639, paper=0xfff5d9, brass=0xf2ac43, sea=0x096564, coral=0xe54040;
// Story colours: amber waits, green is accepted, red is refused, blue is a person.
const amber=0xffb01c, green=0x0fae63, red=0xf02a3c, blue=0x2a6cf5, skin=0xf8b483;
const teal=0x12a59c, mist=0xc6ede4, slate=0x33506b, violet=0x8a5be0, sun=0xffd23c;
const mix=(a,b,k)=>a+(b-a)*k, clamp=x=>max(0,min(1,x));
function ease(p,a=0,b=1){const u=clamp((p-a)/(b-a));return u*u*(3-2*u)}
const ramp=(p,a,b)=>clamp((p-a)/(b-a));
const windowed=(p,a,b,c,d)=>ease(p,a,b)*(1-ease(p,c,d));
const polar=(a,r,y)=>[r*sin(a),y,r*cos(a)];
const shot=(y,z,dist,az=0,el=.12,x=0)=>({t:[x,y,z],dist,az,el});

function place(p,o,x=0,y=0,z=0){
  p.add(o);o.position.set(x,y,z);return o;
}
function group(p,x,y,z,solid=p.userData.role==='solid'){
  const g=place(p,new T.Group(),x,y,z);
  if(solid)g.userData.role='solid';
  return g;
}
const prop=(p,x,y,z)=>group(p,x,y,z,true);
function show(o,k){o.scale.setScalar(k);o.visible=k>0;return o}
// Props are lacquered. Their colour is lifted a little above the pigment, because
// a face that looks at the camera is half turned away from the sun.
const GLOSS=1.2,hue=new T.Color(),hue2=new T.Color();
function tint(o,a,b=a,k=0){
  const m=o.isMesh?o:o.userData.face;
  m.material.color.copy(hue.set(a)).lerp(hue2.set(b),k).multiplyScalar(GLOSS);return o;
}
// Variance shadow maps let every receiver cast as well, so a clear pane would darken
// whatever stands behind it. See-through parts therefore refuse to receive.
function lucid(o){
  if(o.material.transparent)Object.defineProperty(o,'receiveShadow',{get:()=>false,set(){}});
  return o;
}
function mesh(p,geo,c,x,y,z,density=1){
  const solid=p.userData.role==='solid'||c.isMaterial;let mat=c;
  if(!c.isMaterial){
    mat=solid?new T.MeshPhysicalMaterial({roughness:.37,clearcoat:.6,clearcoatRoughness:.22,side:T.DoubleSide})
      :new T.MeshStandardMaterial({color:c,roughness:.5,metalness:c===brass?.46:.035,side:T.DoubleSide});
    mat.vertexColors=!!geo.attributes.color;mat.userData.plain=true;
  }
  const m=place(p,new T.Mesh(geo,mat),x,y,z);
  if(solid&&!c.isMaterial)tint(m,c);
  m.userData.role=solid?'solid':'body';m.userData.density=density;
  return lucid(m);
}
const isSolid=(p,c)=>p.userData.role==='solid'||c.isMaterial;
function box(p,c,x,y,z,w,h,d,r=0,n=1){
  return mesh(p,r?new RoundedBoxGeometry(w,h,d,isSolid(p,c)?(r>.018?4:2):1,min(r,w*.499,h*.499,d*.499)):new T.BoxGeometry(w,h,d),c,x,y,z,n);
}
function ball(p,c,x,y,z,rx,ry=rx,rz=rx,n=1){
  const o=mesh(p,new T.SphereGeometry(1,rx>.09?28:14,rx>.09?18:10),c,x,y,z,n);
  o.scale.set(rx,ry,rz);return o;
}
function cyl(p,c,x,y,z,r,h,top=r,N=32,n=1){
  return mesh(p,new T.CylinderGeometry(top,r,h,N),c,x,y,z,n);
}
// Solid discs have a rounded rim, like a button.
function disc(p,c,x,y,z,r,h=.025,N=40,n=1){
  let o;
  if(isSolid(p,c)){
    const b=min(h*.42,r*.3,.035),q=h/2;
    o=mesh(p,new T.LatheGeometry([[0,-q],[r-b*1.5,-q],[r-b,-q],[r-b*.29,-q+b*.29],[r,-q+b],[r,q-b],[r-b*.29,q-b*.29],[r-b,q],[r-b*1.5,q],[0,q]]
      .map(a=>new T.Vector2(...a)),max(N,r>.1?48:24)),c,x,y,z,n);
  }else o=cyl(p,c,x,y,z,r,h,r,N,n);
  o.rotation.x=PI/2;return o;
}
function ring(p,c,x,y,z,r,t,flat=false,n=1,arc=TAU){
  const o=mesh(p,new T.TorusGeometry(r,t,isSolid(p,c)?14:10,isSolid(p,c)&&r>.1?64:48,arc),c,x,y,z,n);
  if(flat)o.rotation.x=PI/2;return o;
}
function rod(p,c,a,b,r,top=r,n=1){
  const v=new V(...a),d=new V(...b).sub(v),m=v.addScaledVector(d,.5);
  const o=cyl(p,c,...m,r,d.length(),top,isSolid(p,c)?20:12,n);
  o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());return o;
}
function wire(p,c,pts,r,n=1,closed=false){
  const path=new T.CatmullRomCurve3(pts.map(a=>new V(...a)),closed);
  return mesh(p,new T.TubeGeometry(path,max(16,pts.length*4),r,isSolid(p,c)?14:10,closed),c,0,0,0,n);
}
function lathe(p,c,points,n=1){
  return mesh(p,new T.LatheGeometry(points.map(a=>new T.Vector2(...a)),80),c,0,0,0,n);
}
// Parametric sheets. Split vertices at colour boundaries so a sampled check
// stays a check all the way to the edge, even on a curved surface.
function sheet(p,c,cols,rows,point,n=1){
  const pos=[],colors=[],idx=[],paint=typeof c==='function',tone=new T.Color();
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=pos.length/3;
    if(paint)tone.set(c((i+.5)/cols,(j+.5)/rows,i,j));
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(...point((i+a)/cols,(j+b)/rows));
      if(paint)colors.push(tone.r,tone.g,tone.b);
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(paint)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return mesh(p,geo,paint?0xffffff:c,0,0,0,n);
}
// `bevel` rounds the rim inwards, so the outline keeps its size.
function cut(p,c,x,y,z,points,d=.025,bevel=0){
  const shape=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:3});
  return mesh(p,geo,c,x,y,z);
}
function line(p,c,x,y,z,w,h=.032,a=0){
  const o=box(p,c,x,y,z,w,h,.034,.014);o.rotation.z=a;return o;
}
// The outer group is free for show(); the size lives one level below.
function sized(p,x,y,z,s){
  const g=group(p,x,y,z),i=group(g);i.scale.setScalar(s);return [g,i];
}
function mark(p,x,y,z,size,kind='tick',c=paper){
  const [g,i]=sized(p,x,y,z,size);
  if(kind==='tick'){
    cut(i,c,0,0,.03,[[-.56,.01],[-.37,.2],[-.13,-.035],[.36,.46],[.56,.26],[-.13,-.43]],.05,.05);
  }else if(kind==='cross'){
    for(const s of [-1,1])box(i,c,0,0,.05,1.02,.25,.14,.06).rotation.z=s*PI/4;
  }else if(kind==='ask'){
    wire(i,c,[[-.28,.23,.03],[-.2,.39,.03],[.05,.43,.03],[.25,.3,.03],[.21,.12,.03],[.01,-.03,.03],[0,-.17,.03]],.092);
    for(const [x,y] of [[-.28,.23],[0,-.17]])ball(i,c,x,y,.03,.092);
    ball(i,c,0,-.41,.03,.115);
  }else if(kind==='dots'){
    for(const d of [-1,0,1])ball(i,c,.32*d,0,.02,.115,.115,.09);
  }else{
    cut(i,c,0,0,.03,[[-.52,.13],[.03,.13],[.03,.37],[.54,0],[.03,-.37],[.03,-.13],[-.52,-.13]],.05,.05);
  }
  return g;
}
// A pale collar keeps every sign readable on any object behind it.
function badge(p,x,y,z,r,c,kind='tick',m=paper){
  const g=group(p,x,y,z);
  disc(g,paper,0,0,-.012,r*1.14,.055);g.userData.face=disc(g,c,0,0,.012,r,.07);
  mark(g,0,0,.048,r*1.32,kind,m);return g;
}
function card(p,x,y,z,w,h,c=paper){
  const g=prop(p,x,y,z);
  g.userData.face=box(g,c,0,0,0,w,h,.07,.03);return g;
}
// A light panel with a coloured rim, leaning back into the light.
function board(p,x,y,z,w,h,rim=teal,c=paper,tilt=-.075){
  const g=prop(p,x,y,z);g.rotation.x=tilt;
  box(g,rim,0,0,-.016,w+.085,h+.085,.09,.043);
  g.userData.face=box(g,c,0,0,.018,w,h,.075,.032);return g;
}
function picture(p,x,y,z,s=1){
  const [g,i]=sized(prop(p,x,y,z),0,0,0,s);
  box(i,paper,0,0,0,.48,.38,.06,.027);
  box(i,0x7fd6f2,0,.012,.024,.417,.29,.03,.012);
  disc(i,sun,.105,.074,.05,.056,.035);
  cut(i,green,0,0,.034,[[-.207,-.126],[-.207,-.07],[-.065,.081],[.04,-.038],[.116,.019],[.207,-.064],[.207,-.126]],.014,.006);
  return g.parent;
}
// A peg doll. The origin is the sole, the height is .6.
function person(p,x,y,z,c=blue,s=1,hair=ink){
  const [g,i]=sized(p,x,y,z,s);
  mesh(i,new T.LatheGeometry([[0,0],[.13,0],[.158,.014],[.17,.05],[.166,.12],[.128,.25],[.09,.335],[.06,.365],[0,.375]].map(a=>new T.Vector2(...a)),40),c,0,0,0);
  ball(i,skin,0,.462,0,.118,.122,.112);
  ball(i,hair,0,.505,-.028,.126,.1,.112);
  for(const d of [-1,1])ball(i,ink,.042*d,.462,.107,.015,.019,.011);
  return g;
}
// The shoulder is the local origin and the arm points along +x.
function arm(p,x,y,z,c,len){
  const g=group(p,x,y,z);
  ball(g,c,0,0,0,.062);rod(g,c,[0,0,0],[len-.05,0,0],.06,.048);ball(g,skin,len,0,0,.066);return g;
}
// The fingertip is the local origin. Positive rotation points left.
function hand(p,x,y,z,a=0,s=1){
  const [g,i]=sized(prop(p,x,y,z),0,0,0,s);g.parent.rotation.z=a;
  box(i,blue,.052,-.343,0,.216,.136,.12,.04);
  box(i,paper,.052,-.279,0,.2,.03,.108,.014);
  box(i,skin,.052,-.212,0,.192,.184,.1,.045);
  for(let k=0;k<4;k++){
    const h=k?.1-k*.012:.2;
    box(i,skin,k*.047,-.2+h/2,.012,.053,h,.08,.026);
  }
  box(i,skin,-.049,-.203,.012,.068,.137,.084,.031).rotation.z=.67;
  return g.parent;
}
function lens(p,x,y,z,r,c=coral,a=-.8){
  const g=group(p,x,y,z),clear=new T.MeshStandardMaterial({color:0xeafcff,roughness:.08,transparent:true,opacity:.07,depthWrite:false});
  mesh(g,new T.CircleGeometry(r,48),clear,0,0,.01);
  ring(g,ink,0,0,0,r,r*.135);ring(g,sun,0,0,r*.06,r*.93,r*.055);
  const d=[sin(-a),-cos(a)];
  rod(g,c,[d[0]*r*1.06,d[1]*r*1.06,0],[d[0]*r*2,d[1]*r*2,0],r*.17,r*.2);
  ball(g,c,d[0]*r*2,d[1]*r*2,0,r*.2);return g;
}
// An open or crossed-out eye, .1 wide at size .1.
function eye(p,x,y,z,s,crossed=false){
  const [g,i]=sized(p,x,y,z,s),rim=k=>{
    const pts=[];for(let j=0;j<24;j++){const a=TAU*j/24;pts.push([.5*k*cos(a),k*.3*sin(a)*(1-.25*cos(a)**2)])}return pts;
  };
  cut(i,ink,0,0,-.02,rim(1.16),.04,.02);cut(i,0xffffff,0,0,.03,rim(.94),.03,.02);
  disc(i,crossed?slate:teal,0,0,.1,.19,.06);disc(i,ink,0,0,.14,.095,.05);
  if(crossed){
    rod(i,paper,[-.5,-.42,.17],[.5,.42,.17],.115);rod(i,red,[-.53,-.445,.27],[.53,.445,.27],.085);
  }
  return g;
}
function moon(p,x,y,z,r,c=sun){
  const pts=[];
  for(let i=0;i<=32;i++){let a=.97+(TAU-1.94)*i/32;pts.push([r*cos(a),r*sin(a)])}
  for(let i=1;i<28;i++){let a=-PI/2-PI*i/28;pts.push([r*(cos(.97)+.84*cos(a)),r*sin(.97)*sin(a)])}
  return cut(p,c,x,y,z,pts,.03,.012);
}
function gauge(p,x,y,z,r,clock=false,rim=brass){
  const g=prop(p,x,y,z);
  disc(g,ink,0,0,0,r,.08,64);
  ring(g,rim,0,0,.042,r*.91,r*.085);
  disc(g,paper,0,0,.042,r*.86,.026,64);
  const count=clock?12:32;
  for(let i=0;i<count;i++){
    const a=TAU*i/count,big=i%(clock?3:4)===0;
    line(g,(!clock&&i>2&&i<7)?red:ink,.678*r*sin(a),.678*r*cos(a),.063,r*(big?.206:.103),r*(big?.069:.035),PI/2-a);
  }
  const needle=group(g,0,0,.083);
  rod(needle,clock?ink:red,[0,-.18*r,0],[0,.665*r,0],.066*r,.031*r);
  disc(g,rim,0,0,.104,r*.119,.027);
  return needle;
}
// A link follows two moving endpoints without rebuilding its geometry.
function link(p,c,r){
  const o=cyl(p,c,0,0,0,r,1,r,16),up=new V(0,1,0),d=new V();
  return (a,b,k=1)=>{
    o.position.set(...a);d.set(...b).sub(o.position);
    const l=d.length();o.position.addScaledVector(d,.5);o.scale.set(1,max(l*k,1e-4),1);o.visible=l*k>1e-3;
    if(l)o.quaternion.setFromUnitVectors(up,d.normalize());
    return o;
  };
}

// Everything that never moves relative to its neighbours becomes one mesh. The timeline
// itself tells which nodes move, so no part has to be declared static by hand.
function fuse(root,update,stories){
  const nodes=[],moved=new Set();root.traverse(o=>{if(o!==root)nodes.push(o)});
  const read=o=>{
    const {position:p,quaternion:q,scale:s,material:m}=o,c=m?.color,e=m?.emissive;
    return [+o.visible,p.x,p.y,p.z,q.x,q.y,q.z,q.w,s.x,s.y,s.z,c?.r??0,c?.g??0,c?.b??0,m?.opacity??1,e?.r??0];
  };
  const states=[{},{time:1.7,focus:1},{time:3.1,lift:1,focus:1},{time:.8,lift:1}];
  if(stories)for(let j=0;j<3;j++)for(let k=1;k<=42;k++)states.push({time:1,focus:1,steps:[0,1,2].map(i=>i<j?1:i===j?k/42:0)});
  let rest;
  for(const s of states){
    update(s);
    if(!rest){rest=nodes.map(read);continue}
    nodes.forEach((o,i)=>{if(!moved.has(o)&&read(o).some((v,j)=>abs(v-rest[i][j])>1e-9))moved.add(o)});
  }
  update({});
  const bins=new Map(),gone=[];
  for(const o of nodes){
    if(!o.isMesh||moved.has(o))continue;
    const m=new T.Matrix4();let a=o,seen=true;
    for(;a!==root&&!moved.has(a);a=a.parent){a.updateMatrix();m.premultiply(a.matrix);seen&&=a.visible}
    if(!seen){gone.push(o);continue}
    const plain=o.material.userData.plain,{role,density}=o.userData;
    const key=[nodes.indexOf(a),role,density,o.renderOrder,plain?'':o.material.uuid].join();
    if(!bins.has(key))bins.set(key,{a,plain,list:[]});
    bins.get(key).list.push([o,m]);
  }
  for(const {a,plain,list} of bins.values()){
    if(list.length<2)continue;
    const [first]=list[0],geos=list.map(([o,m])=>{
      const g=o.geometry.clone().applyMatrix4(m),n=g.attributes.position.count,old=g.attributes.color;
      for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
      if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i));
      if(plain){
        const {r,g:gg,b}=o.material.color,rgb=new Float32Array(3*n);
        for(let i=0;i<n;i++){rgb[3*i]=r*(old?old.getX(i):1);rgb[3*i+1]=gg*(old?old.getY(i):1);rgb[3*i+2]=b*(old?old.getZ(i):1)}
        g.setAttribute('color',new T.BufferAttribute(rgb,3));
      }
      gone.push(o);return g;
    });
    const mat=first.material;if(plain){mat.vertexColors=true;mat.color.setRGB(1,1,1);mat.metalness=.035}
    const o=lucid(new T.Mesh(mergeGeometries(geos),mat));
    Object.assign(o.userData,first.userData);o.renderOrder=first.renderOrder;a.add(o);
  }
  gone.forEach(o=>o.removeFromParent());
  for(const o of nodes.reverse())if(!o.isMesh&&!o.children.length)o.removeFromParent();
}

export function build(id){
  const group=new T.Group();group.name=id;
  const factory={hall,parcel,book,jar,desk,memory,graph,globe,rocket,battery,chart,chip}[id];
  if(!ids.includes(id)&&!extra.includes(id))throw new RangeError('Unknown model '+id);
  const scenes=[],life=[];
  function story(name,x,y,z){
    const g=prop(group,x,y,z);g.name=name;show(g,0);scenes.push(g);return g;
  }
  // One act per story: a function of its own progress, 0 while another story plays.
  const {shots,beats=[],acts=[]}=factory(group,story,life);
  function update({time=0,lift=0,focus=0,steps=[0,0,0]}={}){
    const index=steps[2]>0?2:steps[1]>0?1:steps[0]>0?0:-1;
    scenes.forEach((g,i)=>show(g,i===index?ease(steps[i],0,.075):0));
    const awake=.23+.77*focus, idle=index<0?1:0;
    for(const fn of life)fn(time*idle,lift*idle,awake*idle);
    acts.forEach((act,i)=>act(i===index?steps[i]:0));
  }
  fuse(group,update,acts.length);
  return {group,update,shots,beats};
}

function jar(root,story,life){
  const rind=0x3cb043,skinny=0x72d650,lime=0xd0f56b,flesh=0xf2ffba,carrot=0xffa63d,chili=0xff2f41,garlic=0xffffff,cloth=0xd8172b;
  // Enamel kitchen scale, weighing pan and mechanical pointer.
  box(root,sea,0,.158,0,1.82,.316,1.31,.127);
  for(const s of [-1,1]){
    box(root,paper,s*.61,.159,.651,.29,.063,.032,.014,2);
    disc(root,sea,s*.713,.16,.673,.027,.021);
  }
  lathe(root,paper,[[.344,.31],[.351,.354],[.704,.358],[.762,.405],[.76,.434],[.717,.445],[.54,.445]]);
  ring(root,sea,0,.418,0,.756,.019,true,2);
  const needle=gauge(root,0,.284,.768,.277);
  needle.rotation.z=-.62;
  life.push((t,l,f)=>needle.rotation.z=-.62+.08*f*sin(2*t)+l*.72);
  const glass=prop(root);
  const clear=new T.MeshPhysicalMaterial({color:0xe2fff1,transmission:.977,thickness:.035,
    ior:1.455,roughness:.045,clearcoat:1,clearcoatRoughness:.046,envMapIntensity:1.28,
    specularIntensity:1,transparent:true,opacity:.96,depthWrite:false});
  const shell=lathe(glass,clear,[[0,.447],[.516,.447],[.578,.456],[.62,.488],[.641,.547],[.645,.64],
    [.645,1.501],[.639,1.568],[.62,1.633],[.55,1.711],[.532,1.761],[.532,1.861],
    [.514,1.884],[.492,1.86],[.496,1.742],[.59,1.607],[.618,1.521],[.617,.582],[.593,.526],[.543,.501],[0,.501]]);
  shell.renderOrder=4;
  // Only the surface of the brine is drawn. A tinted volume greys the vegetables.
  const brine=new T.MeshStandardMaterial({color:0xf4ffb0,transparent:true,opacity:.3,roughness:.1,depthWrite:false});
  const top=mesh(glass,new T.CircleGeometry(.6,64),brine,0,1.541,0);top.rotation.x=-PI/2;top.renderOrder=2;
  const glint=new T.MeshStandardMaterial({color:0xe1fff4,roughness:.1,transparent:true,opacity:.76,depthWrite:false});
  for(const [y,r,t] of [[.49,.601,.021],[.54,.631,.009],[1.736,.543,.015],[1.833,.532,.019]])
    ring(glass,glint,0,y,0,r,t,true).renderOrder=6;
  ring(glass,0xe5df77,0,1.543,0,.608,.014,true);
  for(const [a,y,h,r] of [[-1.11,.68,.72,.012],[-.995,1.21,.24,.006],[1.245,.613,.65,.009],[1.13,1.385,.156,.013]]){
    wire(glass,glint,[polar(a,.648,y),polar(a,.648,y+h*.61),polar(a+.019,.645,y+h)],r).renderOrder=6;
  }
  // The centre is packed in depth. Keep a clear front window for the cut faces.
  for(const [x,y,z,lean,h] of [[-.378,1.036,.079,.19,.927],[.137,1.025,.124,-.105,.965],[-.082,.973,-.33,-.35,.895],[.38,.946,-.193,.19,.825]]){
    const g=group(root,x,y,z);g.rotation.z=lean;
    const radius=v=>.139*Math.pow(max(0,sin(PI*v)),.315)*(1+.067*cos(TAU*v));
    const point=(a,v)=>[radius(v)*sin(a)+.049*sin(PI*v),h*(v-.5),radius(v)*cos(a)];
    sheet(g,(u,v)=>cos(5*TAU*u)>.35?skinny:rind,40,22,(u,v)=>point(TAU*u,v),2.2);
    for(let i=0;i<29;i++){
      const a=i*2.4,v=.093+.815*i/28;
      ball(g,i%3?lime:skinny,...point(a,v),.022,.026,.022,3);
    }
  }
  for(const [x,y,z,a,h] of [[-.159,.99,.205,-.18,.91],[.367,1.035,.186,.265,.86],[-.324,.932,-.297,-.26,.785],[.085,1.007,-.114,.14,.945]]){
    const g=group(root,x,y,z);g.rotation.z=a;g.rotation.y=.34;
    box(g,carrot,0,0,0,.124,h,.127,.027,2.6);
    box(g,0xffc061,-.027,0,.061,.034,h*.872,.012,0,2);
  }
  for(const [x,y,z,a,tilt,r] of [[-.262,1.2,.383,-.36,-.12,.202],[.133,.768,.456,.2,-.02,.205],[.3,1.262,.352,.44,-.16,.198],[-.31,.735,.352,-.42,.06,.168]]){
    const g=group(root,x,y,z);g.rotation.set(tilt,a,.43+a);
    const wave=a=>r+.006*cos(12*a);
    sheet(g,rind,60,1,(u,v)=>polar(TAU*u,wave(TAU*u),.09*(v-.5)),3).rotation.x=PI/2;
    for(const d of [-1,1]){
      const side=group(g,0,0,d*.045);if(d<0)side.rotation.y=PI;
      // Rind, crisp flesh and a paler heart; the seeds sit on the heart.
      sheet(side,(u,v)=>v>.86?rind:v>.57?lime:flesh,60,7,(u,v)=>{
        const a=TAU*u,q=v*wave(a);return [q*cos(a),q*sin(a),.003*(1-v)];
      },3.4);
      for(let i=0;i<6;i++){
        const a=i*PI/3,q=r*.39;
        ball(side,skinny,q*sin(a),q*cos(a),.004,.03,.052,.009,4).rotation.z=-a;
        ball(side,garlic,q*sin(a),q*cos(a),.012,.019,.039,.012,4).rotation.z=-a;
      }
    }
  }
  for(const [x,y,z,a] of [[.044,1.21,.47,-.48],[-.351,.776,.304,.57],[.36,.98,-.298,.54]]){
    const g=group(root,x,y,z);g.rotation.z=a;
    sheet(g,chili,26,20,(u,v)=>{
      const r=.083*max(0,sin(PI*v))**.46*(.32+1.17*v);
      return [r*sin(TAU*u)-.139*(1-v)**3,.495*v-.247,r*cos(TAU*u)];
    },3);
    ball(g,rind,0,.224,0,.065,.04,.058,3);
    wire(g,rind,[[0,.23,0],[.022,.292,0],[.092,.316,0]],.022,3);
  }
  for(const [x,y,z,a] of [[-.103,.646,.475,-.48],[.352,.655,.362,.65],[-.445,1.382,-.06,.21],[.012,1.397,-.36,.9]]){
    const g=group(root,x,y,z);g.rotation.z=a;
    sheet(g,garlic,22,14,(u,v)=>{
      const r=.122*max(0,sin(PI*v))**.51*(1.48-1.16*v);
      return [r*sin(TAU*u)+.066*v*v,.245*(v-.5),r*.82*cos(TAU*u)];
    },2.6);
  }
  for(const [x,y,z,a] of [[.439,.851,.293,.12],[-.463,.884,.191,.15],[-.064,1.02,-.45,-.38]]){
    const g=group(root,x,y,z);g.rotation.z=a;
    wire(g,rind,[[0,0,0],[.044,.27,0],[.008,.571,0]],.021,3);
    for(let i=0;i<5;i++)for(const s of [-1,1]){
      const y=.143+i*.081,x=.04-i*.006;
      wire(g,lime,[[x,y,0],[x+s*.082,y+.07,.019],[x+s*.117,y+.146,.01]],.016,3);
      rod(g,lime,[x+s*.066,y+.049,.014],[x+s*.075,y+.147,.029],.017,.008,3);
    }
  }
  const bubbles=[];
  for(let i=0;i<23;i++){
    const r=.015+.018*(.5+.5*sin(77*i)),a=2.4*i;
    const g=prop(glass,...polar(a,.585,0));
    ring(g,glint,0,0,0,r,.005).renderOrder=5;
    ball(g,paper,-r*.47,r*.57,0,r*.3);g.rotation.y=a;bubbles.push(g);
  }
  life.push((t,l,f)=>bubbles.forEach((o,i)=>{
    const q=(i*.618034+t*(.074+.02*(i%3))*(1+l))%1;
    o.position.y=.575+.935*q;show(o,windowed(q,0,.08,.9,1));
  }));
  // Bias-cut gingham over the domed lid and a fluted, scalloped skirt.
  const check=(i,j)=>[cloth,0xf46253,paper][(i&1)+(j&1)];
  sheet(root,(u,v,i,j)=>check(i>>1,j>>1),22,22,(u,v)=>{
    const x=2*u-1,z=2*v-1;
    return [.562*x*sqrt(1-z*z/2),1.968+.111*sqrt(max(0,(1-x*x)*(1-z*z))),.562*z*sqrt(1-x*x/2)];
  },2);
  const hem=(u,v)=>{
    const a=u*TAU,r=.562+.108*v*v+.037*v*sin(16*a);
    return polar(a,r,1.968-.263*v+.036*v*v*sin(8*a+.5));
  };
  sheet(root,(u,v,i,j)=>check(i>>2,j>>1),128,6,hem,2.6);
  wire(root,paper,Array.from({length:128},(_,i)=>hem(i/128,1)),.018,3,true);
  ring(root,sea,0,1.874,0,.593,.027,true,2);
  const metal=new T.MeshStandardMaterial({color:0xf2f3ea,metalness:.62,roughness:.19});
  ring(glass,metal,0,1.662,0,.611,.023,true);
  for(const s of [-1,1]){
    wire(glass,metal,[[s*.601,1.659,0],[s*.643,1.838,0],[s*.503,1.91,.347],[s*.189,1.868,.592],[s*.151,1.663,.688]],.026);
    ball(glass,metal,s*.615,1.66,0,.055);
  }
  box(glass,sea,0,1.65,.667,.358,.123,.073,.031);
  rod(glass,metal,[-.215,1.674,.712],[.215,1.674,.712],.039);
  wire(glass,metal,[[-.14,1.67,.725],[-.113,1.494,.747],[0,1.475,.75],[.113,1.494,.747],[.14,1.67,.725]],.026);

  const scan=story('Quarter-hour readings',0,1.029,.82);
  const clock=gauge(scan,-.83,.03,0,.32,true,amber);
  const beam=group(scan);
  const haze=new T.MeshStandardMaterial({color:0x9dfff2,emissive:0x55f0dc,emissiveIntensity:.6,transparent:true,opacity:.3,depthWrite:false});
  mesh(beam,new T.PlaneGeometry(1.3,.17),haze,0,.085,0);
  const bar0=box(beam,0x4ff5df,0,0,0,1.34,.06,.05,.025);bar0.material.emissive.set(0x18c9b4);
  for(const s of [-1,1])ball(beam,paper,.68*s,0,0,.055);
  const notes=Array.from({length:4},()=>{
    const g=card(scan,0,0,.05,.52,.235);
    line(g,teal,-.11,.045,.04,.2,.04);line(g,ink,-.14,-.04,.04,.14,.04);
    badge(g,.14,0,.055,.078,green);return g;
  });
  const audit=story('Deductions and rule',0,.862,.9);
  board(audit,-.05,0,0,1.27,.72,teal);
  box(audit,ink,-.05,-.262,.085,1.14,.036,.05,.018);
  const bars=[],checks=[];
  for(let i=0;i<3;i++){
    const x=-.05+(i-1)*.4,h=[.33,.43,.25][i],H=i===2?.5:h;
    box(audit,0x8fb6c8,x-.075,-.245+h/2,.095,.125,h,.07,.03);
    const b=group(audit,x+.075,-.245,.095);
    bars.push(box(b,amber,0,H/2,0,.125,H,.07,.03));
    checks.push(i===2?group(audit,x+.075,.24,.1):badge(audit,x,h-.13,.125,.085,green));
  }
  rod(checks[2],ink,[0,-.02,0],[0,.35,0],.02);
  cut(checks[2],red,.012,0,-.02,[[0,.35],[.27,.255],[0,.155]],.03,.012);
  const viewer=person(audit,.89,-.4,.1,blue,1.22),look=lens(audit,.425,.17,.24,.13,blue,-1.12);
  const reply=story('Read only and reply',0,1.0,.8);
  const pane=new T.MeshStandardMaterial({color:0xe8fffa,roughness:.05,transparent:true,opacity:.14,depthWrite:false});
  const shield=group(reply,0,.25,.04);
  mesh(shield,new RoundedBoxGeometry(1.24,.43,.03,3,.014),pane,0,0,0);
  for(const s of [-1,1]){
    rod(shield,0xd9fff6,[-.62,.225*s,0],[.62,.225*s,0],.022);
    rod(shield,0xd9fff6,[.62*s,-.225,0],[.62*s,.225,0],.022);
    for(const d of [-1,1])ball(shield,0xd9fff6,.62*s,.225*d,0,.034);
    // Two slanted reflections say: this is glass.
    rod(shield,glint,[-.59,.115-.045*s,.022],[-.505+.045*s,.2,.022],.009).renderOrder=6;
  }
  const tag=group(shield,-.375,0,-.075);tag.rotation.z=.22;
  cut(tag,amber,0,0,0,[[-.165,.1],[.075,.1],[.165,0],[.075,-.1],[-.165,-.1]],.03,.014);
  disc(tag,paper,.088,0,.045,.027,.03);line(tag,ink,-.045,.03,.045,.14,.034);line(tag,ink,-.065,-.035,.045,.1,.034);
  const label=card(shield,0,.015,-.075,.27,.2);box(label,coral,0,-.12,.01,.33,.045,.09,.018);
  for(let k=0;k<5;k++)line(label,ink,-.085+.042*k,.012,.038,.12,k%2?.014:.024,PI/2);
  for(let k=0;k<3;k++){
    const x=.375+[-.077,.077,0][k],y=[-.075,-.075,.069][k];
    box(shield,0xd48b4c,x,y,-.075,.142,.135,.12,.02);box(shield,paper,x,y,-.012,.034,.132,.01,.004);
  }
  // Left, right and above: every hand ends with its fingertip on the glass.
  const reach=[[-.47,-.02,-1.33],[.47,-.02,1.33],[.02,.12,PI]].map(([x,y,a])=>{
    const h=hand(shield,x,y,.05,a,1.42),stop=group(shield,x,y,.045);
    ring(stop,red,0,0,0,.082,.02);ring(stop,paper,0,0,-.004,.108,.012);
    return {h,stop,x,y};
  });
  const mail=prop(reply,0,-.38,.15),letter=card(mail,0,0,-.062,.52,.34,0xffffff);
  line(letter,teal,0,.1,.04,.34,.034);line(letter,ink,-.05,.035,.04,.24,.034);
  box(mail,paper,0,0,0,.62,.37,.07,.03);
  for(const s of [-1,1])line(mail,blue,.143*s,.052,.04,.36,.04,s*.6);
  const seal=badge(mail,0,-.02,.07,.1,green);
  const cursor=hand(reply,.12,-.55,.29,.36,1.05),pulse=ring(reply,blue,.12,-.43,.24,.1,.017);
  const trail=group(reply,.5,-.2,.12);
  for(let k=0;k<3;k++)line(trail,paper,[-.03,-.09,.03][k],[.09,0,-.09][k],0,.24,.034,.62);
  return {
    shots:[shot(.99,.46,5.2,-.054,.091),shot(.97,.6,5.1,.05,.1),shot(.97,.56,5.2,-.05,.1)],
    beats:[
      [[0,'A reading every quarter turn'],[.2,'Each pass leaves a note'],[.66,'Four readings. Nothing in the jar moves.']],
      [[0,'Deductions sit beside the rule'],[.24,'Two pairs match'],[.5,'One deduction is larger. A person checks it.']],
      [[0,'Price, shelf label and stock stay behind glass'],[.42,'One click previews a reply'],[.6,'A second click sends it']]],
    acts:[p=>{
      const q=4*ramp(p,.09,.71),part=q%1;
      clock.rotation.z=-PI/2*(Math.floor(q)+ease(part,0,.34));
      beam.position.y=mix(.5,-.5,ease(part,.26,.82));show(beam,windowed(part,.18,.28,.8,.92));
      notes.forEach((o,j)=>{const k=ease(q,j+.7,j+1);show(o,k);o.position.set(mix(.62,.93,k),.4-j*.262-.12*(1-k),.05)});
    },p=>{
      bars.forEach((o,j)=>{
        const k=ease(p,.1+j*.13,.24+j*.14),done=ease(p,.24+j*.14,.27+j*.14);
        o.parent.scale.y=max(k,1e-4);tint(o,amber,j===2?red:green,done);show(checks[j],ease(p,.25+j*.14,.33+j*.14));
      });
      const come=ease(p,.55,.66);show(viewer,come);viewer.position.x=1.02-.13*come;
      show(look,ease(p,.62,.7));look.position.x=mix(.68,.425,ease(p,.64,.74));
    },p=>{
      const near=ease(p,.07,.24),away=ease(p,.52,.6);
      reach.forEach(({h,stop,x,y})=>{
        const back=.24*(1-near)+.04*windowed(p,.24,.28,.3,.36)+.3*away,a=h.rotation.z;
        h.position.set(x+sin(a)*back,y-cos(a)*back,.05+.12*(1-near));show(h,ease(p,.03,.12)*(1-away));
        show(stop,ease(p,.235,.27)*(1+.35*windowed(p,.235,.27,.28,.34))*(1-away));
      });
      const click=windowed(p,.42,.45,.47,.52)+windowed(p,.6,.63,.64,.67),send=ease(p,.68,.75);
      show(mail,ease(p,.33,.4)*(1-.22*send));mail.position.set(.9*send,-.38+.44*send,.15);mail.rotation.z=.16*send;
      letter.position.y=.27*windowed(p,.45,.5,.63,.67);
      show(seal,ease(p,.64,.68));show(trail,ease(p,.71,.75));
      show(cursor,windowed(p,.35,.41,.67,.71));cursor.position.set(.12,-.55+.12*click,.29);show(pulse,click);
    }]
  };
}

function hall(root,story,life){
  const wine=0xaf163b,rose=0xff7963;
  const roof=group(root,0,1.465,0);
  function canopy(u,v){
    const a=TAU*u,r=.052+1.105*v,t=sin(PI*16*u)**2;
    return polar(a,r,.539-.291*v-.248*v*v+.053*t*v);
  }
  const stripe=u=>Math.floor(u*16)%2?wine:paper;
  sheet(roof,stripe,128,14,canopy);
  sheet(roof,stripe,128,4,(u,v)=>{
    const [x,y,z]=canopy(u,1);return [x,y-(.081+.152*sin(PI*16*u)**2)*v,z];
  },1.55);
  wire(roof,brass,Array.from({length:160},(_,i)=>{
    const [x,y,z]=canopy(i/160,1);return [x,y-.081-.152*sin(PI*16*i/160)**2,z];
  }),.022,2,true);
  lathe(roof,brass,[[.121,.513],[.102,.569],[.04,.599],[.034,.638],[0,.684]],2);
  ball(roof,wine,0,.664,0,.059,.059,.059,2);
  const lights=[],guests=[];
  for(let i=0;i<7;i++){
    const a=PI*(.375+i*1.25/6),[x,,z]=polar(a,1.052,0);
    const post=group(root,x,0,z);
    lathe(post,paper,[[.088,0],[.088,.09],[.059,.145],[.044,.216],[.039,1.266],[.073,1.35],[.073,1.5]],1.5);
    for(const y of [.137,1.264])cyl(post,brass,0,y,0,.071,.071,.071,16,2);
    const cord=t=>[x*t,1.583-.206*t-.327*sin(PI*t),z*t];
    wire(root,ink,Array.from({length:9},(_,j)=>cord(j/8)),.017,2);
    for(let j=1;j<=4;j++){
      const [bx,by,bz]=cord(.21+.165*j);
      lights.push(ball(prop(root),brass,bx,by-.036,bz,.043,.056,.043));
    }
  }
  const chandelier=group(root,0,1.277,0);
  rod(chandelier,brass,[0,0,0],[0,.678,0],.024);
  ring(chandelier,brass,0,0,0,.236,.024,true,2);
  for(let i=0;i<8;i++){
    const pt=polar(i*PI/4,.236,0);
    rod(chandelier,brass,pt,[0,.268,0],.016);
    lights.push(ball(prop(chandelier),paper,pt[0],-.047,pt[2],.044,.062,.044));
  }
  const stage=group(root,0,0,-.57);
  lathe(stage,brass,[[.474,0],[.474,.072],[.439,.079],[.428,.156],[0,.156]]);
  ring(stage,wine,0,.126,0,.426,.038,true,2);
  for(const s of [-1,1]){
    rod(stage,brass,[s*.395,.156,-.141],[s*.395,.703,-.141],.035);
    const g=group(stage,s*.123,.152,.071);
    cyl(g,s<0?paper:ink,0,.191,0,s<0?.179:.095,.382,.071,24,3);
    ball(g,skin,0,.49,0,.098,.113,.099,3);
    ball(g,s<0?wine:ink,0,.554,-.022,.109,.077,.107,3);
    rod(g,s<0?paper:ink,[-s*.075,.345,0],[-s*.121,.251,.1],.044,.033,3);
    ball(g,s<0?rose:paper,-s*.066,.345,.066,.041,.042,.036,3);
  }
  ring(stage,brass,0,.703,-.141,.395,.036,false,2,PI);
  for(let j=0;j<13;j++){
    const a=j*PI/12;ball(stage,j%2?rose:paper,.398*cos(a),.703+.398*sin(a),-.124,.064,.062,.054,2);
  }
  for(const [j,[x,z]] of [[-.695,-.114],[.695,-.114],[-.506,.531],[.506,.531]].entries()){
    const table=group(root,x,0,z);
    cyl(table,brass,0,.153,0,.069,.301,.046,12);
    cyl(table,paper,0,.316,0,.254,.049,.251,32,1.7);
    sheet(table,paper,40,3,(u,v)=>polar(TAU*u,.25+.024*v+.013*v*sin(10*TAU*u),.316-v*(.099+.023*cos(5*TAU*u))),1.6);
    cyl(table,sea,0,.39,0,.052,.099,.034,12,2);
    for(let k=0;k<3;k++)ball(table,k?wine:rose,...polar(k*TAU/3,.042,.477),.049,.051,.046,2);
    for(let k=0;k<4;k++){
      const a=k*PI/2+.47*(j%2?1:-1),seat=group(table,...polar(a,.358,0));seat.rotation.y=a;
      box(seat,sea,0,.186,0,.172,.06,.16,.021,2);
      box(seat,sea,0,.288,.084,.169,.167,.043,.02,2).rotation.x=-.13;
      for(const s of [-1,1])rod(seat,brass,[s*.064,.002,0],[s*.054,.177,0],.021,.021,2);
      box(seat,wine,0,.352,-.19,.055,.023,.099,.008,2);
      const guest=group(seat,0,.205,-.03);
      cyl(guest,[rose,ink,sea,wine][(j+k)%4],0,.093,0,.081,.17,.063,12,2);
      ball(guest,skin,0,.226,0,.063,.073,.065,2);
      ball(guest,ink,0,.264,0,.071,.049,.067,2);guests.push(guest);
    }
  }
  life.push((t,l,f)=>{
    chandelier.rotation.y=.17*sin(t)*f+.71*l;
    roof.rotation.y=.044*f*sin(t*.93)+.28*l;
  });
  const cal=story('One evening',0,.62,1.04);
  board(cal,0,0,0,.98,.74,wine);
  box(cal,wine,0,.285,.05,.98,.17,.07,.03);
  for(const s of [-1,1]){rod(cal,ink,[.33*s,.33,.075],[.33*s,.47,.055],.03);ball(cal,ink,.33*s,.33,.08,.042)}
  moon(cal,.012,.285,.09,.066);
  box(cal,0xffdf9d,0,-.085,.056,.87,.47,.03,.013);
  const bids=[-1,1].map(s=>{
    const g=card(cal,s*.215,-.085,.11,.37,.34,amber);mark(g,0,0,.03,.24,'dots');return g;
  });
  const booked=card(cal,0,0,.13,.8,.4,green);mark(booked,0,0,.03,.33);
  const retry=prop(cal,0,0,.24);box(retry,paper,0,0,-.012,.53,.37,.06,.029);
  const tile=box(retry,green,0,0,.012,.47,.31,.07,.03);
  const yes=mark(retry,0,0,.045,.23),no=mark(retry,0,0,.045,.24,'cross');

  const bank=story('Four slots and a paid floor',0,.79,.97);
  board(bank,-.36,0,0,1.24,.4,teal);
  const kinds=[[teal,40],[amber,4],[0xff7361,3],[violet,6]],coins=[];
  // Coins and slots share one outline: circle, square, triangle, hexagon.
  const plate=(p,c,r,z,d,n)=>{
    if(n>9)return disc(p,c,0,0,z,r,d);
    const q=r*(n===3?1.25:n===4?1.2:1.06),a0=n===4?PI/4:n===3?-PI/2:0;
    return cut(p,c,0,n===3?r*.22:0,z-d/2+.012,Array.from({length:n},(_,i)=>[q*cos(a0+i*TAU/n),q*sin(a0+i*TAU/n)]),d-.024,.012);
  };
  kinds.forEach(([c,n],j)=>{
    const x=-.36+(j-1.5)*.295,slot=group(bank,x,-.005,.055);
    plate(slot,c,.135,0,.035,n);plate(slot,ink,.105,.012,.035,n);
    const gate=group(slot,0,.1,.03);const lid=group(gate,0,-.1,0);plate(lid,c,.1,0,.03,n);
    line(lid,paper,0,0,.02,.1,.024);
    const coin=group(bank,x,.4,.2);
    plate(coin,c,.12,0,.07,n);plate(coin,paper,.07,.02,.05,n);
    coins.push({coin,gate,x});
  });
  board(bank,.69,.07,0,.42,.8,green);
  const paid=group(bank,.69,0,.1);
  for(let j=0;j<4;j++)box(paid,green,0,-.255+j*.092,0,.31,.085,.13,.03);
  mark(paid,0,-.12,.075,.2);
  const bar=group(bank,.69,0,.12);
  box(bar,wine,0,0,0,.46,.095,.13,.04);
  const push=hand(bar,.03,.055,.03,PI,1.05);
  const bump=group(bank,.69,.105,.14);
  for(const s of [-1,1])for(const a of [-.5,0,.5])line(bump,red,s*(.3+.035*cos(a)),.17*sin(a),0,.09,.032,s*a);

  const privacy=story('Branch visibility',.09,.76,.98);
  board(privacy,0,0,0,1.06,.78,teal);
  const bust=group(privacy,-.38,.19,.09);
  ball(bust,blue,0,-.045,0,.085,.06,.04);ball(bust,skin,0,.06,0,.055,.06,.05);ball(bust,ink,0,.09,-.012,.059,.043,.05);
  line(privacy,ink,.06,.275,.062,.56,.075);line(privacy,slate,-.05,.165,.062,.34,.055);
  for(const y of [.055,-.17])line(privacy,mist,0,y,.056,.96,.022);
  const date=group(privacy,-.38,-.06,.075);
  box(date,0xffffff,0,0,0,.17,.16,.05,.02);box(date,wine,0,.055,.012,.17,.06,.05,.018);
  for(const s of [-1,1])disc(date,ink,.035*s,-.025,.03,.018,.02);
  for(let j=0;j<3;j++)line(privacy,teal,-.13+.2*j,-.06,.062,.15,.08);
  box(privacy,ink,-.38,-.24,.075,.2,.05,.045,.02);
  for(const s of [-1,1])line(privacy,ink,-.38+.06*s,-.3,.07,.1,.034,s*1.32);
  for(let j=0;j<4;j++)disc(privacy,amber,-.17+.13*j,-.27,.07,.045,.045);
  const sees=eye(privacy,.44,.22,.075,.17);
  // The shutter rolls down over the name row and nothing else.
  const roller=group(privacy,0,.335,.12);box(roller,slate,0,.01,0,1.04,.06,.075,.03);
  const slats=group(roller,0,-.01,0);
  for(let j=0;j<5;j++)box(slats,j%2?0xf4fbff:0x5a86a8,0,-.03-j*.051,0,.99,.054,.045,.015);
  const hidden=group(privacy,0,.215,.2);
  disc(hidden,paper,0,0,-.03,.148,.05);ring(hidden,red,0,0,-.01,.148,.018);eye(hidden,0,0,0,.2,true);
  const visitors=[teal,violet].map(c=>{
    const g=person(privacy,-.78,-.47,.16,c,1.24,c===teal?ink:0x7b3f22);
    rod(g,ink,[-.22,0,.1],[-.22,.86,.1],.018);
    cut(g,c,-.22,0,.08,[[0,.86],[.24,.76],[0,.66]],.035,.012);return g;
  });
  // The same pennant stands on the booking: this branch.
  rod(privacy,ink,[.44,.4,0],[.44,.72,0],.02);cut(privacy,teal,.44,0,-.02,[[0,.72],[.26,.62],[0,.52]],.035,.012);
  return {
    shots:[shot(.96,.617,5.2,.06,.15),shot(.97,.8,5.2,-.035),shot(.97,.8,5.2,.06)],
    beats:[
      [[0,'Two offers share one evening'],[.15,'One booking fills it. Guests take their seats.'],[.46,'A second booking is sent back']],
      [[0,'Deposit, payment, correction, refund'],[.22,'Each coin fits only its own slot'],[.54,'The total stops at the amount already paid']],
      [[0,'This branch sees the whole booking'],[.28,'Someone from another branch steps up'],[.51,'Only the name is covered']]],
    acts:[p=>{
      const land=ease(p,.15,.3),hit=ease(p,.47,.58),back=ease(p,.61,.74),full=ease(p,.29,.38);
      bids.forEach(g=>show(g,1-ease(p,.24,.31)));
      show(booked,ease(p,.15,.2));booked.position.set(0,-.085+.72*(1-land),.13+.05*(1-land));
      show(retry,ease(p,.46,.5));
      retry.position.set(.36+.5*(1-hit)+.52*back,.02+.55*(1-hit)+.47*back,.24);
      retry.rotation.z=-.16*(1-hit)-.18*back;
      tint(tile,green,red,p<.585?0:1);yes.visible=p<.585;no.visible=p>=.585;
      cal.rotation.z=.035*sin(5*PI*ramp(p,.575,.7))*(1-ramp(p,.575,.7));
      guests.forEach((g,j)=>{
        const k=ease(p,.3+.011*(j%4),.42+.011*(j%4));
        show(g,k);g.position.y=.205+.19*(1-k);
      });
      lights.forEach(o=>{
        o.material.color.set(brass).lerp(hue.set(0xfff8b6),full);
        o.scale.set(.043+.017*full,.056+.022*full,.043+.017*full);
        o.material.emissive.set(0xffbd3d).multiplyScalar(.08+1.38*full);
      });
    },p=>{
      coins.forEach(({coin,gate,x},j)=>{
        const t=[.09,.15,.37,.42][j],q=ease(p,t,t+.14),stray=j===2?windowed(p,.2,.28,.31,.37):0;
        // The triangle tries its neighbour first. That gate stays shut.
        coin.position.set(x+.295*stray,mix(.4,-.005,q)-.255*stray+.03*abs(sin(3*PI*ramp(p,.28,.31)))*(j===2?1:0),mix(.2,.115,ease(q,.5,1)));
        coin.rotation.z=j===2?.3*sin(4*PI*ramp(p,.265,.33)):0;
        show(coin,j===3?ease(p,.35,.41):1);
        gate.scale.y=max(1e-4,1-ease(q,.35,.75));gate.visible=q<.75;
      });
      const drop=ramp(p,.54,.64),rest=ramp(p,.64,.75);
      bar.position.y=mix(.47,.112,drop*drop)+.075*abs(sin(2*PI*rest))*(1-rest);
      show(push,ease(p,.4,.5));show(bump,ease(p,.64,.67)*(1+.3*windowed(p,.64,.67,.68,.75)));
    },p=>{
      const leave=ease(p,.27,.36),come=ease(p,.32,.46),close=ease(p,.51,.65);
      show(visitors[0],1-leave);visitors[0].position.set(-.78-.3*leave,-.47,.16);
      show(visitors[1],come);visitors[1].position.set(-1.05+.27*come,-.47+.1*abs(sin(2*PI*come)),.16);
      show(sees,windowed(p,.07,.14,.3,.36));
      show(roller,ease(p,.47,.52));slats.scale.y=max(1e-4,close);show(hidden,ease(p,.64,.72));
    }]
  };
}

function parcel(root,story,life){
  const kraft=0xd78443,rose=0xcd2356,teal=0x009990;
  for(const s of [-1,1]){
    const x=1.07*s;
    rod(root,brass,[x,.103,-.788],[x,.103,.233],.051);
    for(const z of [-.69,.171])disc(root,ink,x,.071,z,.071,.08,20,2).rotation.set(0,PI/2,0);
    rod(root,brass,[x,.111,-.31],[x,2.039,-.31],.049);
    cyl(root,ink,x,.37,-.31,.065,.524,.065,20);
    ball(root,brass,x,2.054,-.31,.091,.091,.091,2);
  }
  rod(root,ink,[-1.07,2.042,-.31],[1.07,2.042,-.31],.052);
  rod(root,brass,[-1.07,.236,-.31],[1.07,.236,-.31],.03);
  for(let i=0;i<3;i++){
    const g=group(root,(i-1)*.661,2.042,-.31),fabric=[teal,rose,brass][i],trim=i===2?ink:paper;
    wire(g,brass,[[0,-.185,0],[0,-.083,0],[.074,.011,0],[.021,.081,0],[-.073,.046,0],[-.074,-.02,0]],.021,2);
    wire(g,kraft,[[-.245,-.326,0],[0,-.174,0],[.245,-.326,0]],.031,2);
    const len=[1.027,1.225,1.117][i];
    function fabricPoint(u,v){
      const a=TAU*u,fold=.027*v*v*cos(10*a);
      const r=.202+.107*v-.108*sin(PI*min(1,v*1.64))+.026*sin(PI*min(1,v*6))+fold;
      return [r*sin(a),-.273-v*len+.022*v*cos(5*a)-.093*max(0,cos(2*a))*(1-v)**17,
        (r*.523+fold)*cos(a)];
    }
    sheet(g,(u,v)=>v>.923&&v<.978?trim:v>.31&&v<.378?ink:
      i===2&&v>.45&&Math.floor(u*16)%2?paper:fabric,64,32,fabricPoint,1.26);
    for(const s of [-1,1]){
      const end=[s*.305,i===1?-.557:-.653,0];
      rod(g,fabric,[s*.162,-.327,0],end,.102,.072,1.45);
      rod(g,trim,end,[s*.316,end[1]-.062,0],.076,.072,2);
      box(g,trim,s*.076,-.366,.098,.085,.182,.036,.012,2).rotation.z=-s*.733;
    }
    for(let j=0;j<3;j++){
      const [,y,z]=fabricPoint(0,.161+j*.062);
      ball(g,brass,0,y,z,.025,.026,.022,3);
    }
    if(i===1)for(let k=0;k<4;k++)for(let j=0;j<6;j++){
      const u=(j-2.66+.36*(k%2))*.059,[x,y,z]=fabricPoint(u,.477+k*.119);
      ball(g,paper,x,y,z+.003,.036,.036,.021,2.5).rotation.y=u*TAU;
    }
    life.push((t,l,f)=>g.rotation.z=(.016*f+.053*l)*sin(t*1.63+i*.87)+.02*l*(i-1));
  }
  const pack=group(root,0,0,.428),flaps=[];
  for(const s of [-1,1]){
    box(pack,kraft,0,.266,s*.357,1.019,.532,.044,.015);
    box(pack,kraft,.487*s,.266,0,.044,.532,.682,.012);
    const end=group(pack,.501*s,.529,0);
    box(end,kraft,-.144*s,0,0,.289,.038,.674,.011);
    const top=group(pack,0,.552,.359*s);
    box(top,0xf4b669,0,0,-.18*s,1.012,.039,.358,.011);
    box(top,paper,0,.021,-.18*s,.156,.012,.358,0,2);
    flaps.push([end,top,s]);
  }
  box(pack,teal,0,.431,0,.922,.132,.667,.064);
  box(pack,paper,0,.253,.383,.156,.505,.015,0,2);
  const plaque=card(pack,0,.262,.425,.64,.33);
  for(let j=0;j<5;j++)line(plaque,ink,-.236+j*.05,0,.036,.17,j%2?.02:.034,PI/2);
  const status=disc(plaque,amber,.16,0,.05,.125,.06);
  // Amber: the hands of a clock. Green: a tick.
  const wait=group(plaque,.16,0,.092);
  rod(wait,ink,[0,-.012,0],[0,.078,0],.014);rod(wait,ink,[-.01,0,0],[.056,-.026,0],.014);
  const seal=mark(plaque,.16,0,.08,.175);

  const form=story('Messages to order',0,.98,.98);
  const pad=board(form,0,0,0,.98,.9,teal,mist);
  box(pad,amber,0,.47,.06,.34,.11,.08,.035);box(pad,ink,0,.52,.05,.15,.06,.07,.028);
  const rows=[.25,.0,-.25],yShot=.15;
  for(const y of rows)box(pad,0x9ed9cd,-.19,y,.052,.53,.205,.02,.009);
  box(pad,0x9ed9cd,.305,yShot,.052,.34,.33,.02,.009);
  const scraps=rows.map((y,j)=>{
    const c=j===1?0xffdf8e:0xffffff,g=card(pad,0,0,.1,.51,.19,c);
    line(g,ink,-.03,.036,.04,.36,.036);line(g,teal,-.08,-.036,.04,.26,.036);
    const tail=cut(g,c,-.14,-.085,-.02,[[-.07,.02],[-.1,-.1],[.06,.02]],.04,.01);return [g,tail];
  });
  const photo=picture(pad,0,0,.12,.72);
  const band=group(form,0,0,.24);
  const glow=new T.MeshStandardMaterial({color:0x9dfff2,emissive:0x55f0dc,emissiveIntensity:.6,transparent:true,opacity:.35,depthWrite:false});
  mesh(band,new T.PlaneGeometry(1.2,.16),glow,0,.09,-.01);
  box(band,0x35e6d6,0,0,0,1.26,.07,.06,.03).material.emissive.set(0x18c9b4);
  for(const d of [-1,1])box(band,slate,.64*d,0,0,.1,.15,.1,.035);
  const review=badge(pad,.305,-.225,.13,.15,amber,'ask');

  const list=story('Place matching',0,1.0,.98);
  function pin(p,x,y,z,c,s){
    const [g,i]=sized(p,x,y,z,s);
    disc(i,c,0,.031,0,.088,.05);cut(i,c,0,0,-.014,[[-.082,.012],[0,-.13],[.082,.012]],.028,.01);
    disc(i,paper,0,.031,.026,.036,.03);return g;
  }
  const field=board(list,-.58,0,0,.42,.56,blue);
  pin(field,0,.1,.075,coral,1.55);line(field,ink,0,-.13,.062,.28,.055);
  const detail=line(field,teal,0,-.21,.062,.28,.055);
  const entries=[.31,0,-.31].map((y,j)=>{
    const row=card(list,.4,y,.02,.78,.235);row.rotation.x=-.075;
    pin(row,-.29,0,.05,coral,.72);line(row,ink,-.03,.038,.04,.28,.045);
    line(row,[violet,teal,slate][j],-.03,-.042,.04,.28,.045);return row;
  });
  const strings=entries.map(()=>link(list,amber,.024));
  const query=badge(list,-.165,0,.16,.15,amber,'ask'),chosen=badge(list,.68,0,.09,.1,green);

  const send=story('Release the box',0,0,.72);
  const clerk=person(send,-.97,0,.06,blue,1.5);clerk.rotation.y=.5;
  const arm1=arm(send,-.84,.56,.16,blue,.35);
  lathe(send,paper,[[0,0],[.19,0],[.195,.03],[.15,.06],[.125,.1],[.125,.28],[.18,.35],[.195,.39],[.18,.42],[0,.42]]).position.set(-.47,0,.16);
  const button=group(send,-.47,.42,.16);
  mesh(button,new T.LatheGeometry([[0,-.02],[.16,-.02],[.162,.04],[.148,.08],[.11,.112],[.055,.13],[0,.134]].map(a=>new T.Vector2(...a)),40),blue,0,0,0);
  ring(send,amber,-.47,.425,.16,.172,.026,true);
  const wave=ring(send,blue,-.47,.5,.16,.21,.016,true),spark=ball(send,blue,0,0,0,.055);
  const trolley=group(send,0,0,0);
  box(trolley,slate,0,.075,0,.9,.05,.62,.02);
  const wheels=[];
  for(const x of [-.32,.32])for(const z of [-.27,.27]){
    const w=group(trolley,x,.052,z);disc(w,ink,0,0,0,.052,.05);line(w,amber,0,0,.026,.07,.022);wheels.push(w);
  }
  const wind=group(send,0,.36,.2);
  for(let k=0;k<3;k++)line(wind,0xffffff,[0,-.05,.02][k],[.13,0,-.13][k],0,[.2,.28,.18][k],.036);
  function closeBox(k){
    for(const [end,top,s] of flaps){
      end.rotation.z=-s*2.291*(1-ease(k,0,.52));top.rotation.x=s*(s>0?3.436:2.362)*(1-ease(k,.398,1));
    }
  }
  closeBox(0);
  return {
    shots:[shot(.98,.6,5.2,-.047),shot(.98,.6,5.2,.04),shot(.94,.5,5.3,.06,.17)],
    beats:[
      [[0,'Messages and a photo drop in'],[.27,'A reader turns them into a form'],[.6,'The form needs review']],
      [[0,'One field names a place'],[.12,'Several entries could match'],[.56,'Exactly one entry matches']],
      [[0,'The box waits with an amber label'],[.17,'A person presses the blue button'],[.4,'Green label. The lid closes, the box leaves.']]],
    acts:[p=>{
      // The reader sorts each message at the moment it passes over it.
      const scan=mix(.56,-.56,ramp(p,.28,.58)),when=y=>.28+.3*(.56-y)/1.12;
      scraps.forEach(([g,tail],j)=>{
        const drop=ease(p,.05+j*.045,.18+j*.045),k=ease(p,when(rows[j])-.01,when(rows[j])+.07);
        g.position.set(mix([-.33,.24,-.27][j],-.19,k),mix([.29,-.02,-.29][j],rows[j],k)+.9*(1-drop),mix(.16+.02*j,.085,k));
        g.rotation.z=[.3,-.36,.24][j]*(1-k)+.5*(1-drop);show(g,ease(p,.03+j*.045,.08+j*.045));show(tail,1-k);
      });
      const down=ease(p,.17,.28),k=ease(p,when(yShot)-.01,when(yShot)+.07);
      photo.position.set(mix(.4,.305,k),mix(-.2,yShot,k)+.9*(1-down),mix(.24,.09,k));photo.rotation.z=-.4*(1-k);show(photo,ease(p,.15,.2));
      band.position.y=scan;show(band,windowed(p,.25,.29,.58,.62));show(review,ease(p,.6,.69)*(1+.25*windowed(p,.63,.68,.69,.75)));
    },p=>{
      const more=ease(p,.52,.58),match=ease(p,.57,.66);
      entries.forEach((g,j)=>{
        const on=ease(p,.12+j*.07,.2+j*.07),own=j===1;
        tint(g,paper,0xffc44d,on);if(match>0)tint(g,0xffc44d,own?0x8df0b8:0xf1e6cd,match);
        const o=strings[j]([-.345,0,.07],[.03,.31-.31*j,.05],on*(own?1:1-match));tint(o,amber,own?green:amber,match);
        g.position.z=.02+.05*(own?match:0)-.05*(own?0:match);
      });
      show(detail,more);show(query,windowed(p,.3,.38,.54,.6));
      show(chosen,ease(p,.63,.71)*(1+.25*windowed(p,.66,.7,.71,.75)));
    },p=>{
      const active=ease(p,0,.075),press=windowed(p,.18,.28,.56,.66),held=windowed(p,.24,.28,.56,.6);
      const done=p>=.4,close=ease(p,.44,.58),go=ease(p,.59,.74);
      arm1.rotation.z=mix(.95,-.02,press);clerk.rotation.z=-.05*press;
      button.position.y=.42-.055*held;show(wave,windowed(p,.27,.3,.34,.4)*(1+.35*ramp(p,.27,.4)));
      const fly=ramp(p,.29,.4),x0=.3*active,s=1-.16*active;
      spark.position.set(mix(-.47,x0+.134,fly),mix(.5,.32,fly)+.3*sin(PI*fly),mix(.2,.42,fly));
      const lit=fly>0&&fly<1?.055:0;spark.scale.setScalar(max(lit,1e-4));spark.visible=lit>0;
      closeBox(close);tint(status,done?green:amber);wait.visible=!done;show(seal,ease(p,.4,.45)*(1+.4*windowed(p,.41,.45,.46,.52)));
      pack.scale.setScalar(s);pack.position.set(x0+.46*go,.1*active,.428+.3*active);
      trolley.position.set(pack.position.x,0,pack.position.z-.72);
      wheels.forEach(w=>w.rotation.z=-.46*go/.052);
      wind.position.x=pack.position.x-.62;show(wind,ease(p,.62,.7));
    }]
  };
}

function book(root,story,life){
  const cover=0x442345,bark=0x9c4827,honey=0xd88439,leaf=0x0d8661;
  const page=(s,u,v)=>[s*(.016+1.094*u),.254+.172*sin(u*PI*.927)+.063*u+.015*sin(v*PI),1.481*(v-.5)];
  for(const s of [-1,1]){
    box(root,cover,s*.588,.061,0,1.178,.122,1.59,.046);
    sheet(root,paper,40,10,(u,v)=>page(s,u,v));
    for(const side of [0,1]){
      sheet(root,(u,v,i,j)=>[paper,honey,paper][j],32,3,(u,v)=>{
        const [x,y,z]=page(s,u,side);return [x,mix(.106,y,v),z];
      },1.6);
    }
    sheet(root,(u,v,i,j)=>j===1?honey:paper,10,3,(u,v)=>{
      const [x,y,z]=page(s,1,u);return [x,mix(.109,y,v),z];
    });
    for(let i=0;i<3;i++){
      sheet(root,i===2?coral:honey,24,1,(u,v)=>{
        const [x,y,z]=page(s,.218+(.66-.073*i)*u,.732+.091*i+.037*v);return [x,y+.012,z];
      },2.5);
    }
    sheet(root,(u,v)=>v<.44?leaf:brass,16,8,(u,v)=>{
      const [x,y,z]=page(s,.477+.401*u,.197+v*.389);return [x,y+.011,z];
    });
  }
  disc(root,cover,0,.131,0,.131,1.634);
  ring(root,brass,0,.134,.811,.11,.023,false,2);
  sheet(root,coral,6,24,(u,v)=>[-.55+.168*u+.062*v,.442-.355*ease(v,.311,.79),.457+.544*v-.102*(1-abs(2*u-1))*v],3);
  const tree=group(root,0,0,-.162);
  // A continuous water-storing trunk with buttress roots and a sudden fork.
  function bole(a,v){
    const r=.282+.179*(1-v)**5+.073*v**4+(.023+.049*(1-v)**4)*cos(8*a+v);
    return [r*sin(a)+.036*sin(6*v),.322+.959*v,r*.882*cos(a)];
  }
  sheet(tree,(u,v)=>cos(8*TAU*u+v)<-.57?cover:bark,80,28,(u,v)=>bole(TAU*u,v),1.32);
  for(let j=0;j<8;j++){
    const a=j*PI/4;
    wire(tree,honey,[polar(a,.531,.401),bole(a,.147),bole(a-.048,.432),bole(a-.105,.85)],.034,2);
  }
  ball(tree,bark,0,1.249,0,.331,.172,.298);
  const ends=[[-.907,1.54,.025],[-.698,1.728,-.282],[-.543,1.603,.318],[-.351,1.884,.029],
    [.013,1.764,.296],[.21,1.905,-.228],[.501,1.662,.282],[.716,1.76,-.248],[.886,1.512,.105]];
  ends.forEach(([x,y,z],i)=>{
    const s=Math.sign(x),elbow=[x*.739,1.268+.061*sin(i),z*.597],tip=[x,y,z];
    wire(tree,bark,[[.119*s,1.009,0],[.26*s,1.18,z*.261],elbow,[.945*x,y-.141,z],tip],.085,1.4);
    const fork=[x-.139*s,y+.04,z-.191];
    wire(tree,bark,[elbow,[x*.828,y-.148,z-.124],fork],.042,1.8);
    for(let j=0;j<2;j++){
      const g=group(tree,...(j?fork:tip));g.rotation.y=(i%3-1)*.526+j*1.82;
      const w=j?.199:.243;
      for(const d of [-1,1]){
        const curl=(u,v)=>[d*u*w,.132*sin(1.61*u)+.055*sin(PI*u)+.046*(v-.5)**2,(v-.5)*.326];
        sheet(g,(u,v)=>u>.797?brass:(i+j)%3===0?leaf:paper,12,6,curl,2.1);
        wire(g,leaf,[curl(0,1),curl(.371,1),curl(.723,1),curl(1,1)],.024,2);
      }
      life.push((t,l,f)=>g.rotation.z=.116*sin(i*4.8)+.042*f*sin(1.56*t+i)+l*.173*s);
    }
  });
  const routes=story('Three old paths',0,.9,.9);
  const paths=[],sign=0xffbe2e;
  rod(routes,ink,[-.9,-.56,0],[-.9,.5,0],.036);ball(routes,ink,-.9,.5,0,.05);
  for(let j=0;j<3;j++){
    const y=(1-j)*.31;
    cut(routes,sign,-.91,y,.036,[[-.24,.12],[.16,.12],[.29,0],[.16,-.12],[-.24,-.12]],.05,.02);
    mark(routes,-.9,y,.095,.25,'arrow',ink);
    paths.push({y,sections:Array.from({length:8},()=>link(routes,paper,.045)),tip:ball(routes,paper,0,0,0,.07)});
  }
  // The outline of the old place stays behind, empty.
  const ghost=group(routes,.14,0,.03);
  for(const s of [-1,1]){
    for(let k=0;k<3;k++)line(ghost,paper,(k-1)*.16,.3*s,0,.1,.034);
    for(let k=0;k<4;k++)line(ghost,paper,.24*s,(k-1.5)*.155,0,.1,.034,PI/2);
  }
  const destination=board(routes,0,0,.1,.44,.56,violet);
  picture(destination,0,.075,.075,.82);line(destination,ink,0,-.15,.062,.32,.05);line(destination,slate,-.04,-.215,.062,.24,.04);
  const found=badge(destination,.21,-.27,.11,.13,green);
  const edit=story('Picture and address',0,.93,.86);
  board(edit,0,0,0,1.0,.86,violet);
  box(edit,0xcfe9e4,0,.1,.056,.66,.49,.02,.009);
  // An address bar: a globe and a path in two parts.
  const address=box(edit,0xe4dcf2,0,-.29,.06,.86,.135,.05,.024);
  disc(edit,teal,-.345,-.29,.09,.043,.035);line(edit,ink,-.2,-.29,.092,.17,.042);
  line(edit,ink,-.075,-.29,.092,.1,.03,1.15);line(edit,ink,.12,-.29,.092,.27,.042);
  const dragged=picture(edit,0,0,.1,1.28),palm=hand(edit,0,0,.24,.3,1.45);
  const ask=group(edit,.33,-.29,.1),asks=group(ask,.2,.23,.05);
  box(asks,paper,0,0,-.014,.45,.42,.06,.029);box(asks,amber,0,0,.014,.39,.36,.075,.034);
  cut(asks,paper,0,0,-.03,[[-.17,-.1],[-.24,-.3],[-.02,-.18]],.03,.01);mark(asks,0,0,.045,.3,'ask');
  const index=story('Page hierarchy',0,1.0,.97);
  const target=board(index,0,.42,0,.5,.42,violet);
  picture(target,0,.02,.07,.86);
  const treeLinks=[],leaves=[];
  for(const s of [-1,1]){
    const x=s*.5;
    treeLinks.push(wire(index,ink,[[0,.2,0],[0,.08,0],[x*.8,.075,0],[x,-.06,0]],.03));
    leaves.push(card(index,x,-.09,.03,.34,.19));
    for(const d of [-1,1]){
      const end=x+d*.225;
      treeLinks.push(wire(index,ink,[[x,-.13,0],[x,-.26,0],[end,-.28,0],[end,-.41,0]],.027));
      leaves.push(card(index,end,-.45,.03,.27,.17));
    }
  }
  leaves.forEach((g,j)=>{line(g,ink,0,.03,.038,j%3?.16:.22,.034);line(g,slate,-.02,-.03,.038,j%3?.12:.18,.03)});
  const glass=lens(index,0,0,.24,.33,coral,-.75);
  const hit=badge(index,-.29,.24,.3,.14,green);
  return {
    shots:[shot(.99,.716,5.1,.05,.17),shot(.99,.7,5.1,-.06,.16),shot(.99,.75,5.15,.03,.15)],
    beats:[
      [[0,'Three signs point to one page'],[.15,'The page moves'],[.4,'All three paths bend to the new page']],
      [[0,'An editor picks up a new picture'],[.2,'The picture slides onto the page'],[.6,'Change the address too?']],
      [[0,'A tree sits beneath the page'],[.12,'Its branches light up'],[.42,'The magnifier finds the page first']]],
    acts:[p=>{
      const move=ease(p,.16,.36);
      destination.position.set(.14+.72*move,.24*move,.1+.16*sin(PI*move));destination.rotation.z=-.12*sin(PI*move);
      show(ghost,ease(p,.18,.24));show(found,ease(p,.67,.74));
      paths.forEach(({sections,tip,y},j)=>{
        const bend=ease(p,.4+j*.06,.56+j*.06),end=mix(-.14,.62,bend),aim=.24+(1-j)*.07;
        const pt=t=>[mix(-.62,end,t),y+(aim-y)*ease(t,.12,.95)*bend,.02+.06*sin(PI*t)*bend];
        const on=ease(p,.54+j*.06,.58+j*.06);
        sections.forEach((draw,k)=>tint(draw(pt(k/8),pt((k+1)/8),1.05),paper,0x25d27f,on));
        tip.position.set(...pt(1));tint(tip,paper,0x25d27f,on);
      });
    },p=>{
      const drag=ease(p,.2,.58),lift=sin(PI*drag);
      dragged.position.set(mix(-.8,0,drag),mix(.42,.1,drag)+.05*lift,mix(.2,.095,drag));dragged.rotation.z=.26*(1-drag);
      palm.position.set(dragged.position.x+.16,dragged.position.y-.06,.27);show(palm,ease(p,.02,.09)*(1-ease(p,.6,.67)));
      show(ask,ease(p,.6,.71)*(1+.14*windowed(p,.66,.7,.71,.75)));tint(address,0xe4dcf2,0xffd27a,ease(p,.6,.68));
    },p=>{
      const lit=j=>j%3===0?ease(p,.12,.24):ease(p,.24,.36);
      treeLinks.forEach((o,j)=>tint(o,ink,0x25d27f,lit(j)));
      leaves.forEach((g,j)=>tint(g,paper,0xa9f2c8,lit(j)));
      const find=ease(p,.44,.66);
      glass.position.set(mix(-.78,0,find),mix(-.2,.42,find)+.1*sin(PI*find),.26);show(glass,ease(p,.38,.46));
      show(hit,ease(p,.66,.74));
    }]
  };
}

function desk(root,story,life){
  const wood=0xa74d2f,mint=0x6bd7b6;
  // One bent metal housing. The sloping deck shares an edge with the bridge.
  const profile=[[-.77,0],[.75,0],[.75,.337],[-.192,.928],[-.192,1.742],[-.77,1.742]];
  const casing=sheet(root,(u,v,i,j)=>[ink,ink,sea,sea,brass,ink][j],1,6,(u,v)=>{
    const [z,y]=profile[Math.round(v*6)%6];return [(u-.5)*1.891,y,z];
  });
  casing.name='Folded steel';
  for(const s of [-1,1]){
    const cheek=cut(root,wood,s*.939,0,0,profile.map(([z,y])=>[-z,y]),.112);
    cheek.rotation.y=PI/2;if(s<0)cheek.position.x-=.112;
    box(root,brass,s*.989,1.724,-.485,.122,.059,.606,.021,2);
    for(const y of [1.039,1.622])disc(root,brass,s*.994,y,-.186,.037,.042,16,2);
    const x=s*.461;
    ring(root,ink,x,1.328,-.191,.369,.048,false,2);
    const needle=gauge(root,x,1.328,-.122,.381);
    life.push((t,l,f)=>needle.rotation.z=s*.52+f*.217*sin(t*1.614+s)+l*.644*s);
    for(let i=0;i<5;i++)box(root,i===4?coral:paper,s*(.115+.088*i),.171,.753,.058,.093,.037,.013,2);
    wire(root,s===1?coral:brass,[[s*.731,1.737,-.511],[s*.788,1.963,-.42],[s*1.074,1.991,-.332],
      [s*1.168,1.672,-.29],[s*1.173,.989,.33],[s*1.126,.431,.813],[s*.835,.247,.944],[s*.682,.19,.761]],.062,1.58);
    disc(root,brass,s*.676,.184,.771,.102,.081,24,2);
  }
  const deck=group(root,0,.634,.279);deck.rotation.x=-1.011;
  for(let i=0;i<7;i++){
    const x=-.804+i*.195;
    box(deck,ink,x,.014,.012,.083,.736,.031,.014,1.6);
    for(let j=0;j<6;j++)box(deck,paper,x+.067,-.296+.119*j,.024,.043,.031,.025,0,2);
    const knob=group(deck,x,0,.072);
    box(knob,[coral,paper,brass,mint][i%4],0,0,0,.151,.143,.102,.031,2.5);
    box(knob,ink,0,0,.055,.115,.034,.019,0,3);
    life.push((t,l,f)=>knob.position.y=.196*sin(i*2.17+.72)+.045*f*sin(t*1.72+i)+.056*l*cos(i));
  }
  for(let i=0;i<3;i++){
    const y=.322-i*.314;
    disc(deck,ink,.694,y,.038,.137,.07,28,2);
    disc(deck,i?paper:coral,.694,y,.115,.116,.122,28,2);
    box(deck,ink,.694,y,.179,.035,.193,.024,0,2).rotation.z=.77-i*.91;
  }
  const brands=[violet,0xff6a35,teal];
  const plugs=story('Coloured sockets',0,.8,.98);
  board(plugs,0,0,0,1.5,.47,amber);
  for(let j=0;j<3;j++){
    const x=(j-1)*.49;
    disc(plugs,brands[j],x,0,.075,.2,.07);disc(plugs,ink,x,0,.1,.135,.05);
    for(const d of [-1,1])disc(plugs,paper,x+.055*d,0,.128,.024,.02);
  }
  function plug(c,cord){
    const g=group(plugs,0,0,.17);
    const pins=group(g);for(const s of [-1,1])rod(pins,0xffd98a,[s*.055,-.08,0],[s*.055,.06,0],.024);
    box(g,c,0,-.17,0,.3,.25,.14,.055);box(g,cord,0,-.31,0,.13,.07,.11,.03);
    wire(g,cord,[[0,-.32,0],[0,-.38,.02],[.05,-.44,.03],[.15,-.47,.03]],.04);return {g,pins};
  }
  const {g:blank}=plug(0xe3e6ea,0x9aa4ad),{g:match,pins}=plug(teal,0x0b6f69);
  const rejected=badge(blank,0,-.17,.12,.12,red,'cross'),accepted=badge(plugs,.7,.24,.2,.14,green);
  const patch=story('Read and write',0,.87,.98);
  board(patch,0,0,0,1.6,.76,coral);
  const flows=[],mint2=0x3ed3a6;
  for(let j=0;j<2;j++){
    const y=j?-.19:.19,c=j?amber:mint2;
    disc(patch,c,-.64,y,.085,.145,.08);
    disc(patch,c,.64,y,.075,.125,.07);disc(patch,ink,.64,y,.1,.075,.04);
    if(!j){rod(patch,c,[-.55,y,.1],[.4,y,.1],.05);box(patch,c,.46,y,.1,.2,.18,.13,.045);for(const s of [-1,1])rod(patch,slate,[.5,y+.04*s,.12],[.63,y+.04*s,.12],.02)}
  }
  eye(patch,-.64,.19,.14,.17);
  const pen=group(patch,-.64,-.19,.16);pen.rotation.z=-.7;
  box(pen,ink,0,.02,0,.05,.13,.05,.012);box(pen,coral,0,.1,0,.052,.04,.052,.012);
  mesh(pen,new T.ConeGeometry(.032,.06,16),paper,0,-.073,0).rotation.x=PI;
  const lead=link(patch,amber,.05),write=group(patch,.4,-.19,.1);
  box(write,amber,0,0,0,.2,.18,.13,.045);
  for(const s of [-1,1])rod(write,slate,[.09,.04*s,0],[.21,.04*s,0],.02);
  for(let j=0;j<3;j++){const g=group(patch,0,.19,.17),q=badge(g,0,0,0,.085,green,'arrow');q.rotation.z=PI;flows.push(g)}
  const order=badge(patch,0,-.19,.19,.11,0xff9500,'arrow'),blocked=badge(patch,0,-.19,.2,.13,red,'cross');
  const returnTrip=story('Returned form',0,.86,.94);
  const page=board(returnTrip,0,0,.07,.86,.88,teal);
  box(page,mist,0,.31,.055,.8,.16,.04,.016);line(page,teal,-.1,.31,.075,.42,.055);
  box(page,amber,0,.46,.06,.3,.11,.08,.035);
  const ticks=[];
  for(let i=0;i<4;i++){
    const y=.135-.158*i;
    line(page,ink,-.115,y,.062,[.46,.4,.48,.34][i],.052);
    ring(page,slate,.28,y,.06,.055,.012);
    ticks.push(badge(page,.28,y,.085,.066,green));
  }
  const [direction,arrow]=sized(returnTrip,-.05,0,0,1);mark(arrow,0,0,0,.52,'arrow',amber);
  return {
    shots:[shot(.97,.75,5.1,.05,.13),shot(.97,.75,5.1,-.035,.13),shot(.97,.75,5.1,.06,.13)],
    beats:[
      [[0,'Three colours, three sockets'],[.24,'A plug without a colour is refused'],[.42,'A coloured plug fits its own socket']],
      [[0,'Reading and writing use separate cables'],[.26,'The write cable is unplugged'],[.54,'Writing stops. Reading still flows.']],
      [[0,'A finished form goes out'],[.29,'It comes back'],[.43,'Every field gets a green tick']]],
    acts:[p=>{
      const up=ease(p,.1,.24),off=ease(p,.34,.46);
      blank.position.set(mix(0,-.5,off),mix(-.3,-.09,up)-.19*off+.02*sin(8*PI*ramp(p,.24,.32)),.17+.06*off);
      blank.rotation.z=.36*off;show(rejected,ease(p,.24,.28)*(1+.35*windowed(p,.24,.28,.29,.34)));
      const come=ease(p,.42,.63);show(match,ease(p,.4,.46));
      // The pins vanish into the socket; its coloured ring stays visible around the plug.
      const dock=ease(come,.45,1);pins.position.y=-.13*ease(come,.7,1);
      match.position.set(mix(.74,.49,ease(come,0,.5)),mix(-.3,.15,dock),mix(.2,.16,dock));match.rotation.z=-.3*(1-ease(come,0,.5));
      show(accepted,ease(p,.63,.7)*(1+.25*windowed(p,.66,.7,.71,.75)));
    },p=>{
      const pull=ease(p,.26,.38),travel=ramp(p,.16,.54),stop=ease(p,.54,.58);
      write.position.set(.42-.3*pull,-.19-.03*pull,.1+.05*pull);write.rotation.z=-.22*pull;
      lead([-.55,-.19,.1],[write.position.x-.07,-.19-.012*pull,.1+.05*pull]);
      flows.forEach((g,j)=>{
        const u=(j/3+min(p,.75)*2)%1;g.position.x=.42-.87*u;show(g,windowed(u,0,.1,.9,1));
      });
      const x=mix(-.44,.1,travel);order.position.x=x;blocked.position.x=.12;
      show(order,ease(p,.13,.18)*(1-stop));show(blocked,stop*(1+.35*windowed(p,.54,.58,.6,.68)));
    },p=>{
      const out=windowed(p,.09,.22,.28,.41),home=p>.26;
      page.position.set(.72*out,.2*out,.07-.1*out);show(page,1-.52*out);page.rotation.y=.5*out;
      show(direction,windowed(p,.13,.2,.34,.4));direction.rotation.z=home?PI:0;
      ticks.forEach((g,j)=>show(g,ease(p,.43+j*.075,.49+j*.075)));
    }]
  };
}

// Each side of a slip is a single draw. Turn on the crisp checked reverse
// only as it comes into view, or green leaks through the sampled paper.
const fresh=0x1fd673;
function slipGeometry(c){
  const pos=[],rgb=[],tint=new T.Color();
  function rect(x,y,z,w,h,color,a=0){
    tint.set(color);
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      const dx=u*w/2,dy=v*h/2;
      pos.push(x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),z);
      rgb.push(tint.r,tint.g,tint.b);
    }
  }
  if(c===fresh){
    rect(0,0,-.012,.186,.153,fresh);
    rect(.039,.083,-.009,.074,.046,0xd8ffe6);
    rect(-.012,-.004,-.022,.112,.038,0xffffff,-.76);
    rect(.042,-.021,-.022,.07,.037,0xffffff,.78);
  }else{
    rect(0,0,.012,.174,.143,c);
    rect(-.039,.078,.009,.074,.046,brass);
    rect(-.016,.017,.021,.105,.033,0x932341);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();return geo;
}
function memory(root,story,life){
  const berry=0x932341,peach=0xffac85,rose=0xe85362;
  const brain=group(root);brain.rotation.y=-.22;brain.scale.set(.941,.94,1);
  lathe(brain,berry,[[.129,0],[.127,.14],[.143,.242],[.194,.391],[.236,.491],[.215,.724]]).position.x=.112;
  for(let i=-2;i<=2;i++){
    wire(brain,peach,[[.112+.045*i,.024,.097],[.126+.043*i,.191,.108],[.093+.059*i,.383,.162],[-.018+.074*i,.599,.186]],.024,2);
  }
  const curve=(pts,closed=false)=>new T.CatmullRomCurve3(pts.map(p=>new V(...p)),closed);
  const outline=curve([[-1.017,1.18],[-.968,1.511],[-.819,1.708],[-.631,1.817],[-.47,1.946],[-.213,1.996],
    [-.087,1.962],[.075,2.018],[.357,1.955],[.538,1.866],[.713,1.774],[.913,1.543],[1.012,1.304],
    [.994,1.038],[.838,.914],[.506,.876],[.226,.729],[-.04,.62],[-.304,.61],[-.456,.745],[-.416,.921],
    [-.64,.872],[-.889,.917]],true);
  const folds=[
    [[-.851,1.286],[-.734,1.533],[-.506,1.647],[-.373,1.782],[-.205,1.76],[-.176,1.539],[-.306,1.389]],
    [[-.797,1.101],[-.628,1.142],[-.53,1.393],[-.401,1.44],[-.414,1.241],[-.493,1.143]],
    [[-.236,1.207],[-.047,1.37],[.03,1.56],[-.011,1.748],[.131,1.831],[.289,1.736]],
    [[.142,1.321],[.252,1.481],[.339,1.63],[.496,1.636],[.628,1.493],[.58,1.369]],
    [[-.287,.827],[-.164,1.001],[.064,1.038],[.243,1.139],[.404,1.303],[.438,1.409]],
    [[.464,1.102],[.636,1.127],[.769,1.354],[.849,1.166]]
  ];
  const poly=outline.getPoints(144),mid=1.301;
  function depth(x,y){
    const dy=y-mid;let reach=0;
    for(let j=1;j<poly.length;j++){
      const a=poly[j-1],b=poly[j],dx=b.x-a.x,ey=b.y-a.y,det=x*ey-dy*dx;
      if(abs(det)<1e-8)continue;
      const u=(a.x*dy-(a.y-mid)*x)/det;
      if(u>=0&&u<=1)reach=max(reach,(a.x*ey-(a.y-mid)*dx)/det);
    }
    return .192+.361*sqrt(max(0,1-1/max(1,reach)**2));
  }
  const slips=[],geos=[slipGeometry(peach),slipGeometry(paper),slipGeometry(fresh)];
  function fold(path,s,rim=false){
    const len=path.getLength(),radius=rim?.124:.106;
    mesh(brain,new T.TubeGeometry(path,Math.ceil(len*26),radius,12,rim),rose);
    if(!rim)for(const u of [0,1])ball(brain,rose,...path.getPoint(u),radius);
    const count=Math.round(len/.208);
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,pt=path.getPointAt(t),along=path.getTangentAt(t);
      const normal=rim?new V(pt.x,(pt.y-mid)*1.7,s*.763):new V(.52*pt.x,1.24*(pt.y-mid),s);
      normal.addScaledVector(along,-normal.dot(along)).normalize();
      if(along.x*s<0)along.negate();
      const across=new V().crossVectors(normal,along),frame=group(brain,...pt.addScaledVector(normal,radius+.012));
      frame.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(along,across,normal));
      const slip=group(frame),featured=!rim&&j%3===1;
      const face=mesh(featured?prop(slip):slip,geos[featured?1:0],0xffffff,0,0,0,2.65);
      const reverse=mesh(prop(slip),geos[2],0xffffff);show(reverse,0);
      slips.push({slip,face,reverse,x:pt.x});
    }
  }
  for(const s of [-1,1]){
    sheet(brain,berry,112,15,(u,v)=>{
      const p=outline.getPoint(u),r=cos(v*PI/2);
      return [p.x*r,mix(mid,p.y,r),s*(.159+.337*sin(v*PI/2))];
    });
    sheet(brain,berry,112,3,(u,v)=>{
      const p=outline.getPoint(u),k=.913+.087*v;return [p.x*k,mix(mid,p.y,k),s*.163*v];
    });
    fold(curve(outline.points.map(p=>[p.x,p.y,s*.179]),true),s,true);
    for(const pts of folds)fold(curve(curve(pts).getPoints(31).map(p=>[p.x,p.y,s*depth(p.x,p.y)])),s);
    for(const [a,b] of [[.008,.195],[.208,.417],[.431,.585],[.596,.799],[.816,.986]]){
      const path=curve(Array.from({length:25},(_,j)=>{
        const u=j/24,p=outline.getPoint(mix(a,b,u)),k=.902+.036*sin(3*PI*u);
        return [p.x*k,mix(mid,p.y,k),s*(.357+.041*cos(4*PI*u))];
      }));
      mesh(brain,new T.TubeGeometry(path,35,.096,10),0xc23256);
    }
  }
  ball(brain,berry,.554,.59,0,.391,.259,.395);
  for(let i=-2;i<=2;i++){
    const a=i*.491,r=cos(a);
    wire(brain,i%2?rose:peach,Array.from({length:28},(_,j)=>{
      const t=TAU*j/28;return [.551+.361*r*cos(t),.588+.228*sin(a)+.083*r*cos(t),.382*r*sin(t)];
    }),.049,1.7,true);
  }
  life.push((t,l,f)=>{
    brain.rotation.y=-.22+.043*f*sin(.935*t)+l*.142;
    brain.scale.z=1+.032*f*sin(1.64*t)+l*.09;
  });
  const search=story('Two searches',0,1.0,.92);
  // Rain in two spellings: the same drop twice, or a drop beside its cloud.
  function word(p,x,kind){
    const g=card(p,x,0,0,.235,.25);
    if(kind==='drop'){
      const pts=[[0,.095]];for(let j=0;j<=16;j++){const a=.42-(PI+.84)*j/16;pts.push([.062*cos(a),-.028+.062*sin(a)])}
      cut(g,blue,0,0,.034,pts,.02,.01);
    }else{
      for(const [cx,cy,r] of [[-.045,-.012,.042],[.012,.022,.055],[.056,-.014,.038]])disc(g,0x3b8dff,cx*1.15,cy*1.15,.05,r*1.15,.04);
      box(g,0x3b8dff,.004,-.037,.05,.15,.05,.04,.018);
    }
    return g;
  }
  const looks=[-1,1].map(s=>{
    const pair=group(search,.62*s,.56,0),same=s<0;
    for(const d of [-1,1])word(pair,d*.142,!same&&d>0?'cloud':'drop');
    const tie=group(pair,0,0,.06);
    if(same)for(const d of [-1,1])line(tie,ink,0,.024*d,0,.075,.026);
    else{rod(tie,coral,[-.075,0,0],[.075,0,0],.02);for(const d of [-1,1])ball(tie,coral,.075*d,0,0,.036)}
    const g=lens(search,0,0,.13,.33,same?coral:violet,same?.7:-.7);
    return {g,s,tie};
  });
  const results=[],posts=[];
  for(let j=0;j<3;j++){
    const x=(j-1)*.43;
    posts.push(link(search,amber,.035));
    const g=board(search,x,0,.05,.31,.25,[green,amber,slate][j]);
    for(let k=0;k<3;k++)box(g,k<3-j?teal:0xe5dcc2,(k-1)*.085,0,.066,.06,.16,.04,.016);
    results.push(g);
  }
  const night=story('Night filing',0,0,0);
  const sky=group(night,0,0,.62);
  disc(sky,0x131a4a,0,0,0,.3,.06,64);ring(sky,0x8fa0ff,0,0,.01,.3,.02);
  moon(sky,-.02,0,.035,.2);
  for(const [x,y,r] of [[.14,.13,.02],[.2,-.02,.014],[.09,-.05,.013]])ball(sky,0xffffff,x,y,.045,r);
  // The allowed area: a low fence around the foot of the brain.
  const fence=group(night),lap=(a,y,k=1)=>[1.17*k*sin(a),y,.98*k*cos(a)];
  for(let j=0;j<34;j++){
    const a=j*TAU/34,g=group(fence,...lap(a,0));g.rotation.y=Math.atan2(.98*sin(a),1.17*cos(a));
    cut(g,j%2?amber:paper,0,0,-.02,[[-.05,0],[.05,0],[.05,.29],[0,.36],[-.05,.29]],.04,.014);
  }
  for(const y of [.1,.23])wire(fence,0xffffff,Array.from({length:48},(_,j)=>lap(j*TAU/48,y,.985)),.022,1,true);
  const loose=[[-.86,1.28,.95],[-.38,.86,1.12],[.84,1.4,.9],[.42,.84,1.0]].map((at,j)=>{
    const rogue=j===3,g=card(night,0,0,0,.36,.27,rogue?0xffffff:paper);
    box(g,rogue?coral:amber,-.08,.145,0,.15,.06,.055,.02);
    line(g,ink,-.01,.035,.04,.23,.036);line(g,rogue?coral:teal,-.05,-.045,.04,.15,.036);return {g,at,rogue};
  });
  const alarm=badge(night,0,0,0,.12,red,'cross'),home=badge(night,0,0,0,.115,green);
  const tests=story('Wave of checks',0,.46,.98);
  const wheel=group(tests);
  disc(wheel,teal,0,0,-.02,.385,.09);disc(wheel,paper,0,0,.02,.335,.07);
  for(let j=0;j<16;j++){
    const a=j*TAU/16;line(wheel,j%4?slate:coral,.27*sin(a),.27*cos(a),.062,j%4?.07:.1,j%4?.03:.045,PI/2-a);
  }
  for(let j=0;j<8;j++){const a=j*TAU/8;ball(wheel,amber,.36*sin(a),.36*cos(a),.035,.025)}
  cut(tests,red,0,.4,.05,[[-.085,.075],[.085,.075],[0,-.085]],.05,.02);
  const finish=badge(tests,0,0,.09,.2,green);
  const sweep=group(tests,0,.86,-.2);
  const veil=new T.MeshStandardMaterial({color:0xb8ffd8,emissive:0x4dffa6,emissiveIntensity:.5,transparent:true,opacity:.32,depthWrite:false});
  mesh(sweep,new T.PlaneGeometry(.2,1.5),veil,-.1,0,0);
  box(sweep,0xeafff2,0,0,0,.06,1.56,.05,.025).material.emissive.set(0x1fd673).multiplyScalar(.45);
  for(const d of [-1,1])ball(sweep,fresh,0,.78*d,0,.06);
  return {
    shots:[shot(1.0,.7,5.2,-.042),shot(.93,.6,5.4,.05,.17),shot(.96,.45,5.4,-.05)],
    beats:[
      [[0,'Two searches run at once'],[.12,'One finds the same word, one the same meaning'],[.38,'Strong, medium and weak matches rise']],
      [[0,'At night, loose cards find their folds'],[.28,'One card lands outside the fence'],[.55,'It is put back inside']],
      [[0,'A wave of tests crosses the brain'],[.2,'Every card turns to its green side'],[.68,'The counter stops']]],
    acts:[p=>{
      looks.forEach(({g,s,tie},j)=>{
        const k=ease(p,.1+j*.04,.28+j*.04);
        g.position.set(mix(.6*s,.62*s,k),mix(.82,.56,k),.13+.12*(1-k));g.rotation.z=-.4*s*(1-k);show(g,ease(p,.05,.12));
        show(tie,ease(p,.28+j*.04,.35+j*.04));
      });
      results.forEach((g,j)=>{
        const k=ease(p,.38+j*.07,.56+j*.07),y=mix(-.78,[.02,-.26,-.54][j],k);
        g.position.y=y;show(g,ease(p,.36+j*.07,.42+j*.07));posts[j]([(j-1)*.43,-.86,0],[(j-1)*.43,y-.1,0],k);
      });
    },p=>{
      const u=ease(p,.04,.7);sky.position.set(mix(-.8,.76,u),1.76+.12*sin(PI*u),.66);
      loose.forEach(({g,at:[x,y,z],rogue},j)=>{
        if(!rogue){
          const k=ease(p,.09+j*.05,.23+j*.05);
          g.position.set(mix(x,[-.55,-.2,.55][j],k),mix(y,[1.35,1.2,1.4][j],k)+.12*sin(PI*k),mix(z,.42,k));
          g.rotation.z=[.3,-.22,-.3][j]*(1-k);show(g,1-ease(k,.55,1));return;
        }
        // Over the fence, onto the floor outside, and back the same way.
        const o=ease(p,.28,.42),b=ease(p,.55,.68),k=o-b;
        g.position.set(mix(x,1.0,k),mix(y,.2,k)+.34*sin(PI*k),mix(z,1.2,k));
        g.rotation.set(-.32*k,0,mix(-.12,-.3,k)+.12*b);g.scale.setScalar(1);
        alarm.position.set(1.1,.45,1.26);home.position.set(x+.17,y+.13,z+.07);
      });
      show(alarm,windowed(p,.41,.46,.54,.58)*(1+.35*windowed(p,.41,.46,.47,.52)));show(home,ease(p,.68,.74));
    },p=>{
      const q=ramp(p,.19,.72);
      slips.forEach(({slip,face,reverse,x})=>{
        const start=.86*clamp((x+1.12)/2.24),u=ease(q,start,start+.13);
        slip.rotation.y=u*PI;slip.position.z=.054*sin(PI*u);
        show(face,u<.5?1:0);show(reverse,u>=.5?1:0);
      });
      wheel.rotation.z=-TAU*2*(1-(1-ramp(p,.1,.7))**2);
      sweep.position.x=mix(-1.14,1.14,clamp(q/.93));show(sweep,windowed(p,.1,.17,.69,.74));
      show(finish,ease(p,.69,.75));
    }]
  };
}

function icon(y=1,az=-.17,el=.19){
  return {shots:[shot(y,0,6.14,az,el)]};
}
function graph(root,_,life){
  // Nine nodes in depth. The way from flag to flag is one thick bright line.
  const nodes=[[-.86,.2,.42],[-.92,1.12,-.2],[-.3,.72,.5],[-.02,.17,-.42],
    [-.4,1.72,.05],[.2,1.2,.12],[.62,.42,.4],[1.0,1.02,-.3],[.78,1.6,.3]];
  const path=[0,2,5,8],link=0x24506e;
  for(const [i,j] of [[0,1],[0,3],[1,2],[1,4],[2,3],[2,4],[3,6],[4,5],[5,6],[5,7],[6,7],[7,8],[4,8],[0,2],[2,5],[5,8]]){
    const lit=path.includes(i)&&path.indexOf(j)===path.indexOf(i)+1;
    rod(root,lit?sun:link,nodes[i],nodes[j],lit?.094:.046,undefined,lit?1.6:1.2);
  }
  nodes.forEach(([x,y,z],j)=>{
    const lit=path.includes(j),g=group(root,x,y,z),r=lit?.2:.15;
    ball(g,lit?paper:teal,0,0,0,r,r,r,1.4);
    if(lit){
      ring(g,coral,0,0,0,r*1.02,.036,true,2);
      life.push((t,l,f)=>show(g,1+.04*f*sin(2*t-j)+.07*l));
    }
  });
  [[-.86,.2,.42,0x14a45c],[.78,1.6,.3,coral]].forEach(([x,y,z,c],j)=>{
    rod(root,ink,[x,y+.15,z],[x,y+.6,z],.034,.034,2);
    const g=group(root,x,y+.6,z),s=j?-1:1;
    cut(g,c,0,0,-.03,[[0,0],[s*.38,-.13],[0,-.27]],.06).userData.density=2;
    life.push((t,l,f)=>g.rotation.y=s*(.16*f*sin(1.7*t+j)+.4*l));
  });
  return icon(1.05);
}
function globe(root,_,life){
  const sphere=group(root,0,.99,0);sphere.rotation.z=-.19;
  const earth=group(sphere);
  // Rasterise coastlines in longitude/latitude directly on one skin.
  const globePoint=(lon,lat,r)=>{
    const a=(lon-19)*PI/180,b=lat*PI/180;
    return [r*sin(a)*cos(b),r*sin(b),r*cos(a)*cos(b)];
  };
  const regions=[];
  function continent(pts,c){regions.push({pts,c})}
  const land=0x69c66a;
  continent([[-17,14],[-9,29],[-6,36],[10,37],[21,32],[32,31],[43,12],[52,11],[44,1],[40,-13],[32,-27],[19,-35],[12,-18],[8,-4],[10,4],[-6,5]],land);
  continent([[-10,36],[-9,44],[-1,46],[-5,51],[9,55],[6,60],[21,71],[35,68],[38,61],[65,68],[98,77],[126,71],[170,67],[153,55],[138,53],[124,39],[122,25],[105,17],[103,3],[93,18],[81,20],[76,7],[66,23],[57,26],[55,17],[44,13],[34,29],[37,37],[26,40],[23,35],[14,44],[7,44],[2,37]],land);
  continent([[-168,66],[-144,71],[-117,68],[-91,72],[-70,61],[-53,51],[-72,42],[-81,25],[-94,28],[-82,10],[-102,19],[-125,46],[-132,57],[-155,55]],land);
  continent([[-81,7],[-67,12],[-51,4],[-35,-6],[-42,-23],[-53,-34],[-67,-55],[-73,-39],[-71,-18],[-81,-5]],land);
  continent([[113,-23],[127,-13],[139,-17],[145,-11],[154,-28],[145,-39],[126,-32],[115,-35]],land);
  continent([[-57,60],[-72,76],[-41,83],[-15,76],[-29,66]],paper);
  continent([[-8,51],[-5,59],[0,58],[2,51]],land);
  continent([[44,-24],[46,-14],[51,-12],[48,-25]],land);
  sheet(earth,(u,v)=>{
    const x=u*360-180,y=v*180-90;
    for(const {pts,c} of regions){
      let inside=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const [a,b]=pts[i],[d,e]=pts[j];
        if((b>y)!==(e>y)&&x<a+(d-a)*(y-b)/(e-b))inside=!inside;
      }
      if(inside)return c;
    }
    return y< -73?paper:0x1163ac;
  },144,72,(u,v)=>globePoint(u*360-180,v*180-90,.99));
  const orbit=group(sphere);orbit.rotation.z=.55;
  ring(orbit,brass,0,0,0,1.125,.018,true,2);
  const turn=group(orbit),plane=group(turn,0,0,1.101);
  plane.rotation.z=.264;
  for(const s of [-1,1]){
    const wing=group(plane);wing.rotation.x=s*.33;
    cut(wing,paper,0,0,0,[[.324,0],[-.234,.214*s],[-.14,0]],.03).userData.density=3;
    cut(wing,coral,0,0,.029,[[.31,0],[-.196,.058*s],[-.135,0]],.014).userData.density=3;
  }
  life.push((t,l,f)=>{
    earth.rotation.y=.23*sin(t*.492)*f+.461*l;
    turn.rotation.y=-.417+.405*sin(t*.81)*f+.413*l;
  });
  return icon(1,.085,.133);
}
function rocket(root,_,life){
  const blueBlack=0x14324b;
  lathe(root,paper,[[.25,.29],[.318,.473],[.352,.727],[.349,1.263],[.326,1.441],[.297,1.584]]);
  lathe(root,coral,[[.297,1.584],[.269,1.699],[.188,1.886],[.096,2.041],[.018,2.137],[0,2.148]],1.35);
  for(const [r,y,h,c] of [[.348,1.462,.084,blueBlack],[.357,.681,.119,coral],[.314,.431,.082,blueBlack]]){
    cyl(root,c,0,y,0,r,h,r,44,1.6);
  }
  for(let j=0;j<4;j++){
    const fin=group(root);fin.rotation.y=j*PI/2+.218;
    cut(fin,coral,0,0,-.053,[[.245,.94],[.563,.69],[.759,.219],[.736,0],[.579,0],[.445,.306],[.224,.348]],.106);
    box(fin,blueBlack,.658,.047,0,.177,.094,.122,.021,2);
  }
  lathe(root,blueBlack,[[.286,.111],[.246,.202],[.184,.311],[.25,.374]]);
  ring(root,brass,0,.117,0,.278,.034,true,2);
  disc(root,blueBlack,0,1.181,.326,.237,.097,40,2);
  ring(root,brass,0,1.181,.389,.196,.039,false,2);
  ball(root,0x47ceeb,0,1.181,.39,.164,.164,.063,2);
  ball(root,paper,-.062,1.235,.442,.037,.064,.014,3).rotation.z=-.644;
  const flame=group(root,0,.186,0);
  cyl(flame,brass,0,-.074,0,.051,.145,.194,24,2);
  life.push((t,l,f)=>flame.scale.y=.54+.17*f*sin(5*t)+.461*l);
  return icon(1,-.256,.12);
}
function battery(root,_,life){
  const body=group(root,-.214,0,0);
  lathe(body,ink,[[.496,0],[.559,.068],[.559,.224]]);
  lathe(body,ink,[[.559,1.694],[.559,1.771],[.542,1.86],[.486,1.911],[.171,1.911]]);
  sheet(body,ink,12,1,(u,v)=>polar(2.48+u*(TAU-4.96),.559,.224+1.47*v));
  cyl(body,brass,0,2.005,0,.237,.187,.22,48);
  for(const y of [.111,1.795])ring(body,brass,0,y,0,.549,.049,true);
  for(let i=0;i<4;i++){
    const y=.224+i*.387,g=group(body,0,y,0);
    sheet(g,[sea,0x1dbf87,0x7edb68,brass][i],48,3,(u,v)=>polar((u-.5)*4.961,.572,.308*v),1.6);
    if(i<3)sheet(body,ink,48,1,(u,v)=>polar((u-.5)*4.96,.559,y+.308+.079*v));
    else{
      const gap=group(body,0,y+.309,0);
      sheet(gap,ink,48,1,(u,v)=>polar((u-.5)*4.96,.559,-.309*v));
      life.push((t,l,f)=>{
        g.scale.y=.671+.121*f*sin(2*t)+l*.19;gap.scale.y=1-g.scale.y;
      });
    }
  }
  const tube=group(root,.562,.092,.321);tube.rotation.z=-.119;
  ball(tube,paper,0,.268,0,.321);
  cyl(tube,paper,0,.987,0,.141,1.371,.141,32);
  ball(tube,paper,0,1.655,0,.142);
  ball(tube,coral,0,.268,.237,.216,.216,.105,2);
  const mercury=group(tube,0,.293,.133);
  cyl(mercury,coral,0,.584,0,.061,1.168,.061,24,2);
  for(let j=0;j<6;j++)box(tube,ink,.108,.656+.177*j,.133,.096,.039,.056,.014,2);
  life.push((t,l,f)=>mercury.scale.y=.879+.051*f*sin(1.83*t)+.183*l);
  return icon();
}
function chart(root,_,life){
  const o=group(root,0,.06,0),lo=-1.05,w=2.1;
  // A small floor grid and three axes.
  box(o,paper,0,-.02,0,w+.1,.08,w-.3,.03);
  for(let i=1;i<=4;i++){
    rod(o,0x4aa88f,[lo+i*w/5,.036,-.88],[lo+i*w/5,.036,.88],.03);
    rod(o,0x4aa88f,[lo,.036,.9-i*.36],[-lo,.036,.9-i*.36],.03);
  }
  for(const end of [[1.08,.04,.9],[lo,2.02,-.9],[lo,.04,.94]]){
    rod(o,ink,[lo,.04,-.9],end[0]>0?[1.08,.04,-.9]:end,.044);
    ball(o,coral,...(end[0]>0?[1.08,.04,-.9]:end),.07);
  }
  // Three clusters, well apart in height, depth and colour.
  for(const [x,y,z,c,r] of [[-.52,.52,.42,coral,.3],[.6,.86,.2,violet,.32],[.02,1.6,-.36,amber,.31]]){
    const g=group(o,x,y,z);
    for(let j=0;j<18;j++){
      const a=j*2.39996,v=1-2*(j+.5)/18,q=r*sqrt(1-v*v);
      ball(g,c,q*sin(a),r*v,q*cos(a),.086+.018*cos(4*j));
    }
    ball(g,c,0,0,0,r*.72);
    life.push((t,l,f)=>g.rotation.y=.174*f*sin(1.211*t+x)+l*.819);
  }
  return icon(1.05,.32,.22);
}
function chip(root,_,life){
  const pcb=group(root,0,1.0985,0);pcb.rotation.x=-.31;
  box(pcb,ink,0,0,0,1.697,1.697,.324,.089);
  box(pcb,sea,0,0,.175,1.464,1.464,.094,.044);
  for(let side=0;side<4;side++){
    const g=group(pcb);g.rotation.z=side*PI/2;
    for(let i=-4;i<=4;i++){
      const x=i*.166;
      wire(g,brass,[[x,.827,0],[x,.944,0],[x,1.021,-.131],[x,1.102,-.151]],.041,1.7);
      wire(g,brass,[[x,.699,.225],[x,.568,.225],[x*.596,.423,.225]],.019,2);
    }
  }
  box(pcb,brass,0,0,.252,.911,.911,.124,.056);
  const die=group(pcb,0,0,.321);
  box(die,ink,0,0,0,.793,.793,.058,.027);
  for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)
    box(die,x===y?0x45c7c2:0x255097,x*.229,y*.229,.061,.191,.191,.066,.019,2);
  life.push((t,l,f)=>die.position.z=.321+.018*f*(1+sin(1.81*t))+.123*l);
  return icon(1,-.303,.224);
}
