import * as T from 'three'
import {tex,woodland,groundMaterial} from './natural.js'
import {prop} from './scenery.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), {PI,sin,cos,abs,hypot,min,max}=Math
export const clamp=(v,a=0,b=1)=>min(b,max(a,v)), mod=(a,n)=>(a%n+n)%n, mix=(a,b,t)=>a+(b-a)*t
export function rng(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
export function put(g,obj,x=0,y=0,z=0){g.add(obj);obj.position.set(x,y,z);return obj}
export function ball(g,c,x,y,z,r,h=r,d=r,n=12){
 const b=put(g,new T.Mesh(new T.SphereGeometry(1,n,Math.ceil(n*.66)),new T.MeshStandardMaterial({color:c})),x,y,z)
 b.scale.set(r,h,d);b.castShadow=b.receiveShadow=true;return b
}
export function box(g,c,x,y,z,w,h,d,r=0){
 const m=put(g,new T.Mesh(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c})),x,y,z)
 m.castShadow=m.receiveShadow=true;return m
}
export function dispose(g){
 const set=new Set();g.traverse(o=>{if(o.isInstancedMesh)o.dispose()
 if(o.isReflector)o.getRenderTarget().dispose()
 if(o.geometry)set.add(o.geometry)
 if(o.material)for(let m of [].concat(o.material)){set.add(m);if(m.map&&!Object.values(tex).includes(m.map))set.add(m.map)}})
 set.forEach(x=>x.dispose());g.removeFromParent()
}
// Pack small static objects by type, retaining per-vertex sRGB palette in linear space.
export function bake(g){
 g.updateMatrixWorld(true)
 let size=0,ix=0
 g.traverse(o=>{if(o.isMesh){size+=o.geometry.attributes.position.count;ix+=o.geometry.index?.count||o.geometry.attributes.position.count}})
 const pos=new Float32Array(size*3),norm=new Float32Array(size*3),col=new Float32Array(size*3),idx=new (size>65535?Uint32Array:Uint16Array)(ix)
 let i=0,j=0,t=V(),n=new T.Matrix3()
 g.traverse(o=>{
   if(!o.isMesh)return
   const {position:P,normal:N}=o.geometry.attributes,C=o.material.color,I=o.geometry.index
   n.getNormalMatrix(o.matrixWorld)
   for(let l=0;l<(I?.count||P.count);l++)idx[j++]=i+(I?I.getX(l):l)
   for(let k=0;k<P.count;k++,i++){
    t.fromBufferAttribute(P,k).applyMatrix4(o.matrixWorld).toArray(pos,i*3)
    t.fromBufferAttribute(N,k).applyNormalMatrix(n).toArray(norm,i*3)
    C.toArray(col,i*3)
   }
 })
 const geo=new T.BufferGeometry()
 for(const [key,a] of Object.entries({position:pos,normal:norm,color:col}))geo.setAttribute(key,new T.BufferAttribute(a,3))
 geo.setIndex(new T.BufferAttribute(idx,1))
 return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.66}))
}
export const homeMap={name:'松果湾',theme:'forest',mode:'home',weather:'sun',seed:713,patches:[],points:[[0,9],[0,0],[-.5,-6],[4,-13],[1,-25]],props:[
 ['windmill',6,-9,-.38,0],['cottage',-8,-8,.4,0],['barn',-6,-18,.2,0],['lighthouse',13,-19,-.3],['tree',-5.9,-4,0,0],['tree',8.1,-2,0,3],['pine',-9.4,-2],['bush',4.6,-4],['bear',3.28,-3.5,-.68],['fence',4.7,-4.6,-.22],['fence',7.15,-4.1,-.22],['fence',-5.5,-5.7,.3],['flowers',3.8,-2.6],['flowers',-3.6,-2.7],['tree',10,-11,0,1]
]}
const palette={forest:['#88b947','#d7aa70','#a8e1ee','#ffecca'],coast:['#9ac954','#84979a','#83d7fa','#ffe8ae'],town:['#70b475','#657a88','#a1bacb','#cadce6'],farm:['#bbcd54','#dfae6a','#8ad9fc','#ffebaf'],quarry:['#cd9d62','#efc483','#9cdded','#ffdb95'],snow:['#e5f6ff','#b5d5e3','#96c6e5','#e6f4ff'],blossom:['#a9cf6b','#e6ba82','#99dbed','#ffe1d5'],dusk:['#879244','#cc8852','#9279b5','#ffb27c'],night:['#458882','#7e878b','#193469','#36699a'],autumn:['#b9b04e','#d7a164','#8ed2e9','#ffe6af']}
export function route(l){
 let nodes=l.points.map(([x,z])=>V(x,0,z));let curve=nodes.length===2?new T.LineCurve3(...nodes):new T.CatmullRomCurve3(nodes)
 let path=curve.getSpacedPoints(Math.max(2,Math.ceil(curve.getLength()*2)))
 let raw=path.map(p=>[p.x,p.z])
 for(let i of [0,1]){
   let p=i?path.at(-1):path[0], dir=p.clone().sub(i?path.at(-2):path[1]).normalize()
   for(let t=1;t<=(i?3:7);t++)raw[i?'push':'unshift']([p.x+dir.x*t,p.z+dir.z*t])
 }
 const nearest=(x,z)=>{let d=1e6;for(let k=0;k<raw.length;k++){const a=x-raw[k][0],b=z-raw[k][1];d=min(d,a*a+b*b)}return Math.sqrt(d)}
 const {theme,mode,weather}=l
 const flat=['push','dig','home','water'].includes(mode), snow=theme==='snow',urban=['town','coast'].includes(theme)
 const height=(x,z)=>{
   let h=flat?.025:urban?.11:mode==='stars'?.55:.42
   let a=h*(sin(z*.28+x*.077)+.68*sin(x*.27-z*.086)+.12*cos(z*.69+x*.4))
   if(!flat&&!urban)a+=.047*sin(x*1.74+z*1.22)*cos(x*.89-z*.68)
   if(mode==='parcel'){
    a+=1.36+1.02*sin(z*.225+x*.046)+.52*sin(x*.41+z*.17)+.74*clamp((8-z)/18)
    a+=.055*cos(x*2.28-z*1.4)*sin(z*.88)
   }
   if(mode==='home')a+=clamp((-z-5)*.09)*(.5+sin(x*.19)*.5)
   return a
 }
 const surface=(x,z)=>{
   for(let [id,X,Z,rx,rz] of l.patches)if(((x-X)/rx)**2+((z-Z)/rz)**2<1)return id
   if(nearest(x,z)>3.8)return snow?'snow':theme==='quarry'?'gravel':'grass'
   return snow?'snowroad':urban?'street':'road'
 }
 return {curve,path,raw,nearest,height,surface}
}
function groundTexture(l,r,pal,items,rand){
 const cv=document.createElement('canvas'),size=cv.width=cv.height=2048, c=cv.getContext('2d'),S=size/68
 const {theme,mode}=l,street=theme==='town'||theme==='coast',snow=theme==='snow',home=mode==='home'
 c.scale(S,S);c.translate(34,34)
 const disc=(x,z,w,h,clr,rot=0)=>{c.fillStyle=clr;c.beginPath();c.ellipse(x,z,w,h,rot,0,PI*2);c.fill()}
 c.fillStyle=pal[0];c.fillRect(-34,-34,68,68)
 for(let i=0;i<5400;i++){
   let a=rand()*68-34,b=rand()*68-34
   disc(a,b,.1+rand()*1.6,.2+rand()*.85,rand()<.5?'#3b5c1e13':'#ffffba22',rand()*PI)
 }
 for(let i=0;i<19000;i++)disc(rand()*68-34,rand()*68-34,.03+rand()*.1,.024+rand()*.05,rand()<.5?'#4776363a':'#fff39154',-rand()*3)
 c.lineCap='round';c.lineJoin='round'
 const line=(w,color,offset=0,dash=[])=>{
   c.beginPath();c.setLineDash(dash)
   r.raw.forEach(([x,z],i,p)=>{
    let [X,Z]=p[i+1]||p[i],[X0,Z0]=p[i-1]||p[i],d=hypot(X-X0,Z-Z0)||1
    c.lineTo(x-offset*(Z-Z0)/d,z+offset*(X-X0)/d)
   });c.lineWidth=w;c.strokeStyle=color;c.stroke();c.setLineDash([])
 }
 line(8.36,'#4e57294f');line(8.08,street?'#fff2cd':snow?'#ffffff':'#eed18b');line(7.65,pal[1])
 if(street){
   for(let s of [-1,1])line(.098,'#fffbdf',s*3.52)
   line(.115,'#ffe184',0,[1.2,1.35])
 }else{
   for(let s of [-1,1]){line(1.25,'#95603e12',s*1.25);line(.46,'#8342230e',s*1.22);line(.26,'#ffefae24',s*1.6)}
   for(let i=0;i<r.raw.length*26;i++){
    let [x,z]=r.raw[Math.floor(rand()*r.raw.length)]
    let ang=rand()*PI*2,d=rand()*4.18
    disc(x+cos(ang)*d,z+sin(ang)*d,.05+rand()*.17,.03+rand()*.10,d>3.8?'#e9d19466':rand()<.5?'#76422424':'#fff6ba49',ang)
   }
 }
 for(let [kind,x,z,w,h] of l.patches){
  const color=({puddle:'#639eaf',ice:'#78cced',mud:'#996144',gravel:'#998571'})[kind]
  disc(x,z,w+.12,h+.12,'#55453369');disc(x,z,w,h,color)
  for(let i=0;i<60;i++){
   let a=rand()*6.28,d=rand()*.96
   disc(x+cos(a)*w*d,z+sin(a)*h*d,.05+rand()*.33,.02+rand()*.06,i%3?'#ffffff4d':'#28375033')
  }
 }
 for(const item of items){
   let {x,z,radius}=item
   if(!radius)continue
   let R=radius*1.64,grad=c.createRadialGradient(x,z,0,x,z,R)
   grad.addColorStop(0,'rgba(32,36,22,.58)');grad.addColorStop(.36,'rgba(50,43,23,.28)');grad.addColorStop(1,'rgba(29,48,28,0)')
   disc(x,z,R,R,grad)
 }
 const pixels=c.getImageData(0,0,size,size),arr=pixels.data
 for(let i=0;i<arr.length;i+=4){
    let t=(rand()+rand()-1)*(snow?9:22)
    arr[i]+=t;arr[i+1]+=t;arr[i+2]+=t
 }
 c.putImageData(pixels,0,0)
 let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}
function sprig(kind,v){
 const g=new T.Group()
 if(kind==='mushroom'){
  for(let i of [-1,1]){
   let s=i===1?.64:1
   ball(g,0xffeaba,i*.23,.28*s,i*.11,.135*s,.35*s,.135*s,8)
   ball(g,v?0xf89728:0xf25539,i*.23,.58*s,i*.11,.365*s,.275*s,.365*s,10)
   for(let j=0;j<4;j++)ball(g,0xffefd2,i*.23+s*.215*sin(j*1.65),s*.785,i*.11+s*.215*cos(j*1.65),s*.061,s*.043,s*.061,6)
  }
 }else{
  for(let i=0;i<7;i++){
   let a=i*2.4,k=.45+(i%4)*.18
   let b=ball(g,[0x599637,0xa9cf35,0x77ae36,0x67b76a][(v+i)%4],cos(a)*k*.32,k*.26,sin(a)*k*.32,.11*k,.51*k,.05*k,6)
   b.rotation.order='YXZ';b.rotation.y=PI/2-a;b.rotation.x=.89
  }
 }
 return g
}
export function landscape(l){
 const [pondX,endZ]=l.points.at(-1),pondZ=endZ-6;const group=new T.Group(),r=route(l),rand=rng(l.seed),pal=palette[l.theme],{height,nearest}=r
 const {mode,theme,weather}=l, night=theme==='night',snow=theme==='snow',coast=theme==='coast',quarry=theme==='quarry',home=mode==='home'
 let items=[],colliders=[],catalog=new Map(),anim=[],occluders=[]
 const place=(kind,x,z,yaw=0,v=0,scale=1)=>{
   let y=height(x,z),radius=0,hit=0
   if(['barn','cottage','shop','workshop','firehouse','clinic','police'].includes(kind)){radius=2.86;hit=2.62;y-=.095}
   else if(['lighthouse','windmill'].includes(kind)){radius=1.9;hit=1.42}
   else if(['tree','pine'].includes(kind)){radius=1.2;hit=.46}
   else if(['lamp','hydrant','rock','barrier','fence'].includes(kind)){hit=kind==='fence'?.67:kind==='barrier'?.9:.42;radius=.68}
   else if(kind==='boat')y=-1.05
   else if(kind!=='flowers')radius=.58
   let key=kind+v
   if(!catalog.has(key))catalog.set(key,{kind,v,poses:[]})
   let o={x,y,z,yaw,scale,radius:radius*scale}
   catalog.get(key).poses.push(o);items.push(o)
   if(hit)colliders.push({x,z,r:hit*scale,kind})
 }
 const forest=(theme==='forest'||mode==='dig')&&!!tex.loam
 for(let a of l.props)if(!forest||(!home&&['clinic','bear','fence','lamp','cottage','barrier','cone'].includes(a[0])))place(...a)
 const gap=(x,z,rad=1)=>nearest(x,z)>4+rad&&!items.some(o=>o.radius>.8&&hypot(o.x-x,o.z-z)<o.radius+rad)&&!(mode==='ducks'&&hypot(x-pondX,z-pondZ)<6)&&!(mode==='dig'&&hypot(x-l.points[0][0],z-l.points[0][1])<10)
 if(!forest)for(let i=0;i<315;i++){
   let x=rand()*64-32,z=rand()*64-32,sc=.64+rand()*1.08
   if(!gap(x,z,sc*.86)||coast&&x>22||home&&abs(x)<14&&z>-17||theme==='town'&&rand()<.46)continue
   let kind=quarry?'rock':snow||night||rand()<.46?'pine':'tree'
   place(kind,x,z,rand()*6.28,kind==='tree'?(theme==='blossom'?2:theme==='autumn'?1:rand()<.6?0:3):snow?1:0,quarry?sc*1.7:sc)
 }
 if(!forest)for(let i=0;i<r.raw.length*3;i++){
   let [x,z]=r.raw[Math.floor(rand()*r.raw.length)],a=rand()*6.28,d=3.7+rand()*3.5
   x+=cos(a)*d;z+=sin(a)*d
   if(abs(x)>32||abs(z)>32||!gap(x,z,-.35)||home&&abs(x)<4&&z>-.5)continue
   let k=snow||quarry?'rock':['bush','flowers','sprig','mushroom','sprig','bush','flowers'][Math.floor(rand()*7)]
   place(k,x,z,rand()*6.28,Math.floor(rand()*2),.4+rand()*.85)
 }
 if(home&&!forest)for(let s of [-1,1]){
   place('mushroom',s*3.1,1.3,.34,0,.95);place('sprig',s*3.42,1.75,.7,0,1.32)
   place('flowers',s*3.33,.22,-s*.5,0,1.2);place('bush',s*4.3,1,.76,0,1.35)
   place('pine',s*10,-5,0,0,1.8)
 }
 const dummy=new T.Object3D()
 for(let {kind,v,poses} of catalog.values()){
   const model=bake(['sprig','mushroom'].includes(kind)?sprig(kind,v):prop(kind,v))
   const mesh=new T.InstancedMesh(model.geometry,model.material,poses.length)
   group.add(mesh);mesh.castShadow=mesh.receiveShadow=true
   const hideable=['pine','tree','clinic','lighthouse','cottage','shop','barn','workshop','police','firehouse','windmill','lamp'].includes(kind)
   poses.forEach((o,i)=>{
     dummy.position.set(o.x,o.y,o.z);dummy.rotation.y=o.yaw;dummy.scale.setScalar(o.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
     if(hideable)occluders.push({o,i,mesh,matrix:dummy.matrix.clone(),big:kind!=='tree'&&kind!=='pine'&&kind!=='lamp'})
     if(kind==='boat'||kind==='bear')anim.push({o,i,mesh,kind})
   })
   mesh.computeBoundingSphere()
 }
 woodland(group,l,r,rand,colliders,occluders)
 const grid=forest?256:156
 const geo=new T.PlaneGeometry(68,68,grid,grid).rotateX(-PI/2),P=geo.attributes.position
 for(let i=0;i<P.count;i++){let x=P.getX(i),z=P.getZ(i);P.setY(i,height(x,z)-max(abs(x)-33,abs(z)-33,0)*2.1)}
 geo.computeVertexNormals()
 const floor=new T.Mesh(geo,groundMaterial(l,groundTexture(l,r,pal,items,rand),geo,r))
 floor.receiveShadow=true;group.add(floor)
 if(!forest){
 const water=put(group,new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:night?0x366995:0x50bfcb,roughness:.32})),0,-1.2,0)
 water.rotation.x=-PI/2
 if(mode==='ducks')ball(group,0x4abecf,pondX,height(pondX,pondZ)-.18,pondZ,5,.48,4.8,32)
 // A horizon of soft, layered mountains, separated from the toy island by a ribbon of water.
 const hills=new T.Group()
 for(let i=0;i<46;i++){
  let a=i*2.4,d=43+rand()*27,s=9+rand()*11
  let x=sin(a)*d,z=cos(a)*d
  if(coast&&x>26&&d<60)continue
  ball(hills,snow?0xb1cddd:quarry?0xc78859:[0x428875,0x61a765,0x397f69,0x78ad70][i%4],x,-6,z,s,s*(.52+rand()*.66),s,14)
 }
 for(let i=0;i<26;i++){
  let a=i*2.4,d=54+rand()*21,h=12+rand()*9
  for(let j=0;j<3;j++)ball(hills,0xfff7e7,sin(a)*d+j*3,h+(j===1?1:0),cos(a)*d,4,1.5+rand()*1.8,3,10)
 }
 group.add(bake(hills))
 }
 // Tiny flowers, chippings and irregular blade clusters along the verge.
 const blades=[],colors=[]
 function blade(x,y,z,a,w,h,c){
   let dx=cos(a)*w,dz=sin(a)*w
   blades.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dz*1.7,y+h,z-dx*1.7)
   for(let k of [.6,.78,1.12])colors.push(c.r*k,c.g*k,c.b*k)
 }
 if(!forest&&!snow&&!quarry)for(let i=0;i<12400;i++){
  let x=rand()*66-33,z=rand()*66-33
  if(i<5000){let p=r.raw[Math.floor(rand()*r.raw.length)],a=rand()*6.28,q=rand()*4.6+3.7;x=p[0]+sin(a)*q;z=p[1]+cos(a)*q}
  if(nearest(x,z)<3.84||abs(x)>32||abs(z)>32)continue
  let y=height(x,z)-.046,col=new T.Color([0x9ab742,0x668f2f,0xbfca54,0x7eab34,0xd8ce65][i%5])
  for(let j=0;j<3;j++)blade(x+rand()*.12,y,z+rand()*.11,rand()*6.28,.032+rand()*.048,.11+rand()*.26,col)
 }
 if(blades.length){
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(blades,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  let m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));group.add(m)
 }
 let fogColor=new T.Color(pal[3]).lerp(new T.Color(pal[2]),.55)
 const sky=new T.Mesh(new T.SphereGeometry(150,32,18),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{upper:{value:new T.Color(pal[2])},lower:{value:new T.Color(pal[3])},glow:{value:night?.08:1}},
   vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:`varying vec3 v;uniform vec3 upper, lower;uniform float glow;
   void main(){vec3 v1=normalize(v);float d=max(0.,dot(v1,normalize(vec3(-.43,.33,-.87))));
   gl_FragColor=vec4(mix(lower,upper,smoothstep(-.08,.46,v1.y))+glow*vec3(1.,.78,.4)*(.68*pow(d,16.)+2.*pow(d,430.)),1.);
   #include <colorspace_fragment>
   }`}))
 if(!forest)group.add(sky);else fogColor.setHex(0xd1cd99)
 let hidden=new Set(),zero=new T.Matrix4().makeScale(0,0,0)
 function animate(time,car,cam){
   for(let {o,i,mesh,kind} of anim){
    let bob=sin(time*2+o.x)
    dummy.position.set(o.x,o.y+(kind==='boat'?bob*.13:.21*max(0,bob)),o.z)
    dummy.rotation.set(0,o.yaw,bob*.065);dummy.scale.setScalar(o.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.instanceMatrix.needsUpdate=true
   }
   if(home)return
   let dx=cam.x-car.x,dz=cam.z-car.z,k=dx*dx+dz*dz
   if(k<1e-4)return
   for(let item of occluders){
    let {i,mesh,o,big}=item,ax=o.x-car.x,az=o.z-car.z,t=(ax*dx+az*dz)/k
    let hide=t>.025&&t<1.12&&(ax-t*dx)**2+(az-t*dz)**2<(big?3.6:1.4*o.scale+.5)**2&&o.y+(big?6:4)*o.scale>car.y+(cam.y-car.y)*t-.9
    if(hidden.has(item)===hide)continue
    if(hide)hidden.add(item);else hidden.delete(item)
    mesh.setMatrixAt(i,hide?zero:item.matrix);mesh.instanceMatrix.needsUpdate=true
   }
 }
 return {group,colliders,...r,animate,fogColor}
}
