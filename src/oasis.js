import * as T from 'three'
import {rng,clamp,V} from './terrain.js'

const {sin,cos,sqrt,abs,PI,min,max}=Math
const tau=PI*2

// A whole shoot, rather than a leaf, survives minification in the aerial view.
// Build the coverage and vein shading in memory so the scene works offline.
function sprayMap(species){
 const n=128, data=new Uint8Array(n*n*4),rand=rng(12873)
 for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=204
 function mark(x,y,dx,dy,w,tone,stem=false){
   const len=sqrt(dx*dx+dy*dy)||1
   const x0=max(0,Math.floor(x+min(0,dx)-w)),x1=min(n-1,x+max(0,dx)+w)
   const y0=max(0,Math.floor(y+min(0,dy)-w)),y1=min(n-1,y+max(0,dy)+w)
   for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
     const t=((i-x)*dx+(j-y)*dy)/(len*len)
     if(t<0||t>1)continue
     const s=((i-x)*dy-(j-y)*dx)/len
     if(abs(s)>w*(stem?1-.48*t:sqrt(4*t*(1-t))))continue
     const k=(j*n+i)*4
     data[k]=data[k+1]=data[k+2]=min(255,tone*(s>0?1.07:.89))
     data[k+3]=255
   }
 }
 if(species==='reed'){
   for(let i=0;i<27;i++){
     const x=44+rand()*40,h=61+rand()*63,dx=(rand()-.5)*58
     const tone=166+rand()*80
     mark(x,0,dx,h,1.65,tone,true)
     for(let k=1;k<=3;k++){
       const t=k*.21
       mark(x+t*dx,t*h,(rand()-.48)*43,12+rand()*19,1.83,tone)
     }
     if(i%6===0)mark(x+.91*dx,.91*h,.12*dx,13,2.35,240)
   }
 }else{
   const willow=species==='willow'
   for(let i=0;i<(willow?8:14);i++){
     const x=64+(rand()-.5)*13,dx=(rand()-.5)*90
     const h=(111-abs(dx)*.65)*(rand()*.41+.59)
     mark(x,0,dx,h,1.37,122,true)
     for(let k=0;k<18;k++){
       const t=(k+rand())/18,d=(k%2?1:-1)*(5+rand()*11)
       mark(x+t*dx,t*h,d+dx*.1,willow?19:10,willow?2.3:5.2,139+rand()*112)
     }
   }
 }
 const tex=new T.DataTexture(data,n,n)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter
 tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}

// Fixed in world space. Each shoot leans from its supporting branch, with
// darker bases and brighter tips, and casts a cutout shadow from both sides.
function foliage(parent,species){
 const pos=[],color=[],uv=[],indices=[]
 function vertex(x,y,z,c,l,u,v){
   pos.push(x,y,z);color.push(c.r*l,c.g*l,c.b*l);uv.push(u,v)
 }
 function add(x,y,z,w,h,a,d,c){
   const i=pos.length/3,b=sin(a)*w*.5,f=cos(a)*w*.5
   const dx=cos(a)*d,dz=sin(a)*d,base=h<0?.91:.55,tip=h<0?.82:1.18
   vertex(x-b,y,z+f,c,base,0,0);vertex(x+b,y,z-f,c,base,1,0)
   vertex(x+dx-b,y+h,z+dz+f,c,tip,0,1);vertex(x+dx+b,y+h,z+dz-f,c,tip,1,1)
   indices.push(i,i+1,i+2,i+2,i+1,i+3)
 }
 function bake(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(color,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(indices);g.computeVertexNormals()
   const mat=new T.MeshStandardMaterial({map:sprayMap(species),side:T.DoubleSide,
     roughness:.91,vertexColors:true,alphaTest:.27,emissive:0x111907})
   const mesh=new T.Mesh(g,mat)
   mesh.name=species;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh)
 }
 return {add,bake}
}

export function oasis(parent,colliders,{world,height,bank}){
 const rand=rng(43812),c=new T.Color()
 const reed=foliage(parent,'reed'),leaf=foliage(parent,'poplar'),trail=foliage(parent,'willow')
 const bark=[],barkColor=[],tri=[]
 const tint=(rgb,scale=1)=>c.setHex(rgb).multiplyScalar(scale)
 function limb(p,q,r,t){
   const axis=q.clone().sub(p).normalize()
   const right=V(0,0,1).cross(axis).normalize(),front=axis.clone().cross(right)
   const start=bark.length/3
   for(let i=0;i<7;i++){
     const a=i*tau/7,k=1+rand()*.17
     const normal=right.clone().multiplyScalar(cos(a)).addScaledVector(front,sin(a))
     tint(0x756148,.54+.57*rand())
     for(const [o,w] of [[p,r],[q,t]]){
       bark.push(o.x+w*k*normal.x,o.y+w*k*normal.y,o.z+w*k*normal.z)
       barkColor.push(c.r,c.g,c.b)
     }
     const b=start+2*i,e=start+2*((i+1)%7)
     tri.push(b,e,b+1,b+1,e,e+1)
     if(i>0&&i<6)tri.push(start,e,b,start+1,b+1,e+1)
   }
 }
 function tree(u,v,h,willow=false){
   const [x,z]=world(u,v),y=height(u,v),r=h*.033
   colliders.push({x,z,r:r*1.18,kind:willow?'willow':'poplar'})
   const phase=rand()*tau
   const root=V(x,y-.15,z)
   const bend=V(x+h*.032*cos(phase),y+h*(.105+.1*rand()),z+h*.032*sin(phase))
   const crown=bend.clone().add(V((rand()-.5)*h*.13,h*(.24+rand()*.12),(rand()-.5)*h*.13))
   limb(root,bend,r*1.36,r*.9)
   limb(bend.clone().lerp(root,.12),crown,r*.94,r*.51)
   // Exposed buttresses disappear into the sand at the edge of the trunk.
   for(let i=0;i<4;i++){
     const a=phase+i*1.57,length=r*(1.81+rand())
     limb(root.clone().lerp(bend,.54),V(x+cos(a)*length,y-.073,z+sin(a)*length),r*.47,r*.23)
   }
   const tone=willow?0x82974a:[0x819947,0x7c993e,0x64854b,0x688b39][Math.floor(rand()*4)]
   for(let i=0;i<9;i++){
     const a=phase+i*2.4,d=h*(willow?.36:.29)*sqrt(i/9)
     // Lower limbs leave the trunk earlier and turn outward under their load.
     const fork=bend.clone().lerp(crown,clamp(1-i*.1+(rand()-.5)*.38))
     const joint=V(crown.x+cos(a+.35)*d*.62,y+h*(.58-.021*i+(rand()-.5)*.14),crown.z+sin(a+.35)*d*.62)
     const elbow=fork.clone().lerp(joint,.53)
     elbow.x+=cos(a+1.1)*h*.035
     elbow.z+=sin(a+1.1)*h*.035
     limb(fork,elbow,r*(.44+.15*rand()),r*.36)
     limb(elbow.clone().lerp(fork,.15),joint,r*.37,r*.22)
     for(let k=0;k<3;k++){
       const b=a+(k-1)*.84,w=h*(.066+rand()*.083)
       const tip=joint.clone().add(V(w*cos(b),h*(.28-.022*i+.13*rand()),w*sin(b)))
       limb(joint,tip,r*.29,.009)
       const size=h*(.12+rand()*.086),light=.67+.43*rand()
       for(let j=0;j<21;j++){
         const angle=j*2.4+phase+k*.74+rand()*.75,f=sqrt(rand()),radius=size*f*.77
         const X=tip.x+radius*cos(angle),Z=tip.z+radius*sin(angle)
         const Y=tip.y+size*(.82*rand()-.39-.41*f*f)
         tint(tone,light*(.65+rand()*.67))
         leaf.add(X,Y,Z,size*.91,size*(.37+.53*rand()),angle+rand()-.5,size*(.17+.45*rand()),c)
         if(willow&&j%3!==0){
           tint(0x79943e,light*(.83+rand()*.58))
           trail.add(X,Y+.11,Z,size*.54,-size*(.66+rand()*1.92),angle,size*.29,c)
         }
       }
     }
   }
 }
 // Open, uneven groups on the tongue of land between the spring and the pavilion.
 // The second coordinate is the distance from the water, not from the site origin.
 for(const [u,offset,h,w] of [
   [-12,9,5,1],[-9,12,7.8],[-9.6,16.4,5.3],[-6.1,9.2,6.3,1],
   [-3.1,12.7,8.6],[-2.9,17,6.6],[.2,20.3,4.8,1],[1,15.3,7.2],
   [3.6,8.7,6.2,1],[5,13.6,8.1],[7.4,10.6,5.6,1],[9.2,15.5,5.3],
   [12,12.6,6.8],[14.2,9,5.8,1],[16.8,12.3,5],[20.3,10,3.8,1]
 ])tree(u,bank(u,1)+offset,h,w)

 // Vary reed bed width, height and colour independently. Leave exposed banks
 // at the tips, with small openings where the water meets the footpath.
 for(const side of [-1,1]){
   for(let i=0;i<(side===1?5400:3600);i++){
     const u=rand()*97-48.5
     const lush=.55+.23*sin(.29*u+side)+.18*cos(.8*u)+.12*sin(1.67*u)
     const patch=clamp(.88+.54*cos(.21*u+side)+.65*sin(.49*u-.43))
     const width=(side===1?3.14:2.23)*clamp(lush+.27)*clamp((49-abs(u))*.26)*patch
     const d=rand()*width-.14,v=bank(u,side)+side*d
     if(lush<.13||width<.24||u<-15&&v>11.4||rand()>patch+.2)continue
     const [x,z]=world(u,v),y=height(u,v)-.063
     const h=(.48+rand()*.77)*(.57+lush*.68)*(1-.36*d/width)
     const rgb=d>width*.72?0xab9d51:side===1?0x758936:0x939544
     tint(rgb,.66+rand()*.72)
     for(let j=0;j<2;j++)reed.add(x,y,z,.34+h*.42,h*(1-.18*j),rand()*.7+i*2.4+j*1.57,.09,c)
   }
 }
 function scrub(u,v,size){
   const [x,z]=world(u,v),y=height(u,v)-.07
   const rgb=rand()<.5?0x738843:0x839552
   for(let j=0;j<16;j++){
     const a=j*2.4,r=size*.48*sqrt(rand())
     tint(rgb,.61+rand()*.6)
     leaf.add(x+r*cos(a),y,z+r*sin(a),size*.82,size*(.74+rand()*.38)-r*.62,a,r*.83,c)
   }
 }
 for(let i=0;i<310;i++){
   const u=-13.5+35*rand(),v=bank(u,1)+6.7+rand()*16
   if(v>24+1.6*sin(u*.7)||sin(u*.84+v*.48)+cos(.58*v)<-.48)continue
   scrub(u,v,.47+rand()**2*1.2)
 }
 for(let i=0;i<46;i++){
   const u=-36+rand()*69
   if(sin(u*.45)<-.25)continue
   scrub(u,bank(u,-1)-1.25,.51+rand()*.83)
 }
 for(let i=0;i<2400;i++){
   const u=-14+36*rand(),v=bank(u,1)+5.8+rand()*20
   if(v>25+2*cos(.55*u)||sin(.41*u)+cos(.65*v)<-1.16)continue
   const [x,z]=world(u,v)
   reed.add(x,height(u,v)-.04,z,.45+rand()*.46,.14+.32*rand(),rand()*tau,.13,tint(0x81953e,.68+rand()*.6))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(bark,3))
 g.setAttribute('color',new T.Float32BufferAttribute(barkColor,3))
 g.setIndex(tri);g.computeVertexNormals()
 const barkMaterial=new T.MeshStandardMaterial({roughness:1,vertexColors:true})
 barkMaterial.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 trunk;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     trunk=position;
   `)
   s.fragmentShader='varying vec3 trunk;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 grain=trunk.xz*104.+sin(5.*trunk.y+trunk.zx*7.)*1.2;
     float crack=sin(grain.x+grain.y)*cos(grain.y-.36*grain.x);
     float rough=fract(sin(dot(floor(trunk*vec3(48.,5.,48.)),vec3(12.42,5.27,19.3)))*2374.3);
     diffuseColor.rgb*=1.+(.42*(rough-.5)+.26*crack)*(1.-smoothstep(.4,2.8,length(fwidth(grain))));
   `)
 }
 const wood=new T.Mesh(g,barkMaterial)
 wood.name='Riparian trunks';wood.castShadow=wood.receiveShadow=true
 parent.add(wood)
 leaf.bake();trail.bake();reed.bake()
}
