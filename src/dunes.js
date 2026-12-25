// The axes of the spring are rotated relative to the driving grid.
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {clamp,rng,put,box,bake,dispose} from './terrain.js'
import {sandMaterial} from './earth.js'

const {cos,sin,sqrt,abs,min,max,hypot,PI,pow}=Math
const ca=cos(.91),sa=sin(.91),waterLevel=-.28
const world=(u,v)=>[ca*u+sa*v-32,-sa*u+ca*v-9]
function bank(u,side){
 const t=u/21
 return 10.4*t*t-4.4+side*5.6*pow(max(0,1-t*t),.79)
}
// Distance to a continuous curved polyline, including the two end caps.
// Projecting on the nearest segment prevents vertical steps at either horn.
const banks=[]
for(const side of [-1,1])for(let i=0;i<40;i++){
 const a=-21+i*1.05,b=bank(a,side),du=1.05,dv=bank(a+du,side)-b
 banks.push([a,b,du,dv,1/(du*du+dv*dv)])
}
function shore(u,v){
 if(abs(u)>140||abs(v)>140)return hypot(u,v)-22
 let best=1e5
 for(let i=0;i<banks.length;i++){
   const p=banks[i],x=u-p[0],z=v-p[1],t=clamp((x*p[2]+z*p[3])*p[4])
   best=min(best,(x-t*p[2])**2+(z-t*p[3])**2)
 }
 return abs(u)<21&&v>bank(u,-1)&&v<bank(u,1)?-sqrt(best):sqrt(best)
}
function campus(u,v){
 const a=abs(u+24.6)-8,b=abs(v-5)-10
 return hypot(max(0,a),max(0,b))+min(0,max(a,b))
}
function basin(u,v){
 return waterLevel+min(.285,max(-1.64,.28*shore(u,v)))
}
export function subsoil(x,z){
 const u=(x+32)*ca-(z+9)*sa,v=(x+32)*sa+(z+9)*ca
 const d=min(shore(u,v)-1.1,campus(u,v))
 return d>4?-3:basin(u,v)-min(3.005,max(0,d)*.81)
}
// Long asymmetric slopes joined at curving slip faces. Round the interdune
// valleys without rounding off the knife edges on top.
const valley=(a,b,r)=>max(a,b)+max(0,r-abs(a-b))**2/(4*r)
const slip=(d,wind,lee)=>d>0?wind*d:-lee*d
export function duneHeight(x,z){
 const u=(x+32)*ca-(z+9)*sa,v=(x+32)*sa+(z+9)*ca
 const shoreDist=shore(u,v),buffer=min(shoreDist-1.4,campus(u,v))
 if(buffer<=0)return basin(u,v)
 const front=14.78-.289*hypot(x-15,.5)-slip(z+10.65-2.65*sin(x*.074),.47,.537)
 const east=21.6-.162*hypot(z+14,4)-slip(x-52-8.1*sin(.05*z),.536,.387)
 const south=16.7-.10*hypot(x+10,5)-slip(z-52+7*sin(.048*x-.75),.36,.50)
 const north=24.1-.133*hypot(x+14,6)-slip(z+68-10.6*sin(.039*x+.25),.431,.55)
 const west=22.8-.145*hypot(z+12,4)-slip(x+84+8.7*cos(z*.047),.41,.56)
 let h=valley(valley(front,east,3.8),valley(south,west,3.7),3.5)
 h=valley(h,north,4.7)
 if(hypot(x,z)>78){
   // Several successively taller, differently oriented dune belts.
   const t=x*.79-z*.61,q=x*.61+z*.79,d=hypot(x,z)
   const a=sin(.033*t+.73*sin(.023*q)),b=sin(.024*q+.44*sin(.023*t)+1.3)
   const distant=35+13*cos(.024*t-.012*q)+7*sin(.037*q)-26*abs(a+.16*b)
   const ridges=27+12*sin(.023*t-.013*q)-23*abs(b+.14*a)
   h=valley(h,-valley(-.458*(d-94),-valley(distant,ridges,8),9),6)
 }
 // Broad, smooth transition from dune toe to the spring. The ellipse
 // influences only the low basin and does not limit the adjacent crests.
 const bowl=hypot((u+4)*.79,1.03*v)-16.3
 h=-valley(-h,-(.567*bowl),3.4)
 h=-valley(-h,-(.56*buffer-.63),3.82)
 const sand=.014*sin(x*.51)*cos(z*.52)+.005*sin(x*1.37+z*.81)
 const t=clamp(buffer/1.68)
 const ground=valley(sand+clamp(buffer/7)*.055*sin(.13*x)*sin(.17*z),h,.54)
 return .005+(ground-.005)*t*t*(3-2*t)
}
// Sample the same analytic terrain at increasing distances. The first row
// is welded to every vertex of the physical bed, with no vertical skirt.
export function horizon(group,field){
 const n=field.n,size=n*field.dx*.5
 const p=[],uv=[],c=[],ix=[]
 let lastCount=0,lastStart=0
 for(let j=0;j<194;j++){
   const r=size+j*.318+j*j*.0099
   const count=n/(j<4?1:j<19?2:j<52?4:j<120?8:16)
   const first=p.length/3
   for(let k=0;k<4;k++)for(let i=0;i<count;i++){
     const l=(2*i/count-1)*r
     const x=[l,r,-l,-r][k],z=[-r,l,r,-l][k]
     const h=duneHeight(x,z)
     p.push(x,h,z);uv.push(x*.74,z*.74);c.push(.97,.97,.97)
   }
   if(j){
     const stride=lastCount/count
     for(let i=0;i<4*count;i++){
       const a=first+i,b=first+(i+1)%(4*count),old=k=>lastStart+(stride*i+k)%(4*lastCount)
       for(let k=0;k<stride;k++)ix.push(old(k),old(k+1),a)
       ix.push(a,old(stride),b)
     }
   }
   lastStart=first;lastCount=count
 }
 const g=new T.BufferGeometry()
 for(const [k,array,n] of [['position',p,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new T.Float32BufferAttribute(array,n))
 g.setIndex(ix);g.computeVertexNormals()
 const mesh=put(group,new T.Mesh(g,sandMaterial(undefined,true)));mesh.name='Distant dune ridges'
 mesh.receiveShadow=true
}

// A reflection camera is mirrored about the actual water plane. The strip's
// edges coincide with the height field's waterline even at the tapered tips.
function spring(root){
 const p=[],t=[],ix=[]
 for(let i=0;i<=200;i++){
   const u=42*i/200-21
   for(let j=0;j<=8;j++){
     const v=bank(u,j/4-1),[x,z]=world(u,v),k=i*9+j
     p.push(x,-z,0);t.push(u,v)
     if(i&&j)ix.push(k-10,k-9,k,k-10,k,k-1)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(t,2));g.setIndex(ix);g.computeVertexNormals()
 const shader={name:'Wind on Crescent Spring',
   uniforms:{...Reflector.ReflectorShader.uniforms,clock:{value:0},reflections:{value:1}},
   vertexShader:`
     uniform mat4 textureMatrix;
     varying vec4 projected;
     varying vec3 at;
     varying vec2 lake;
     void main(){
       at=(modelMatrix*vec4(position,1.)).xyz;
       projected=textureMatrix*vec4(position,1.);
       lake=uv;
       gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
     }`,
   fragmentShader:`
     uniform sampler2D tDiffuse;
     uniform float clock,reflections;
     varying vec4 projected;
     varying vec3 at;
     varying vec2 lake;
     void main(){
       vec3 eye=normalize(cameraPosition-at);
       float x=lake.x/21.;
       float depth=5.6*pow(max(0.,1.-x*x),.79)-abs(lake.y+4.4-10.4*x*x);
       float wave=sin(31.*at.z+2.*sin(2.2*at.x+.81*clock)+3.4*clock);
       float wind=sin(dot(at.xz,vec2(8.7,13.1))+1.5*clock+1.2*wave);
       vec3 N=normalize(vec3(.021*wind,1.,.023*wave+.015*wind));
       float fresnel=.16+.67*pow(1.-max(0.,dot(eye,N)),3.);
       vec2 q=projected.xy/max(.001,projected.w)+N.xz*.19;
       vec3 mirrored=mix(vec3(.28,.48,.64),texture2D(tDiffuse,clamp(q,.001,.999)).rgb,reflections);
       vec3 body=mix(vec3(.21,.208,.083),vec3(.012,.114,.115),smoothstep(.03,1.63,depth));
       vec3 col=mix(body,mirrored,fresnel);
       col+=vec3(2.6,2.2,1.5)*pow(max(0.,dot(reflect(-eye,N),normalize(vec3(-.92,.43,.32)))),780.);
       gl_FragColor=vec4(col,1.);
       #include <colorspace_fragment>
     }`}
 const m=put(root,new Reflector(g,{shader,textureWidth:640,textureHeight:360,multisample:0}),0,waterLevel,0)
 m.name='Crescent Spring';m.rotation.x=-PI/2
 m.material.side=T.DoubleSide
 const mirror=m.onBeforeRender
 const lastEye=new T.Vector3(Infinity,0,0)
 let count=0
 m.onBeforeRender=function(renderer,scene,cam){
   const u=this.material.uniforms
   if(!renderer.extensions.has('EXT_color_buffer_float')){u.reflections.value=0;return}
   if(count++%2===0||lastEye.distanceToSquared(cam.position)>2){
     lastEye.copy(cam.position);mirror.call(this,renderer,scene,cam)
   }
 }
 return m
}

// Sweep each roof out from a short ridge to an upswept eave. The hip,
// ridge caps and daylight between successive roofs read from the shore.
function buildings(parent,colliders){
 const site=new T.Group(),ash=0x65584a,tile=0x48413c,wall=0xbda27f,timber=0x602b1b,trim=0x49332a
 const rod=(x,y,z,r,h,color)=>put(site,new T.Mesh(new T.CylinderGeometry(r*.86,r,h,8),new T.MeshStandardMaterial({color})),x,y,z)
 function roof(x,y,z,w,d,rise){
   const a=w/2,b=d/2,r=max(.01,a-b*.9)
   const surface=(side,l,t)=>{
     const edge=.22*pow(abs(l),4)*(d/4)
     const h=y+rise*(1-t)**1.72+edge*t*t
     if(side<2)return [x+l*(r+(a-r)*t),h,z+(side?1:-1)*b*t]
     return [x+(side===2?-1:1)*(r+(a-r)*t),h,z+l*b*t]
   }
   const p=[],ix=[]
   for(let side=0;side<4;side++)for(let i=0;i<=20;i++)for(let j=0;j<=8;j++){
     const l=i*.1-1,t=j/8,k=p.length/3
     p.push(...surface(side,l,t))
     if(i&&j){
       if(side===0||side===3)ix.push(k-10,k-1,k-9,k-1,k,k-9)
       else ix.push(k-10,k-9,k-1,k-1,k-9,k)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()
   put(site,new T.Mesh(g,new T.MeshStandardMaterial({color:tile})))
   box(site,ash,x,y+rise+.06,z,2*r+.4,.155,.17)
   for(const s of [-1,1]){
     rod(x+s*(r+.12),y+rise+.155,z,.068,.27,ash)
     for(let j=0;j<8;j++){
       const v=new T.Vector3(...surface(1,s,j/8)),u=new T.Vector3(...surface(1,s,(j+1)/8))
       for(const sign of [1,-1]){
         const p=box(site,ash,(v.x+u.x)/2,(v.y+u.y)/2,z+sign*((v.z+u.z)/2-z),.11,.105,v.distanceTo(u)+.03)
         p.lookAt(u.x,u.y,z+sign*(u.z-z))
       }
     }
   }
 }
 function hall(x,z,w,d,height,floors=1){
   const [X,Z]=world(x,z)
   colliders.push({x:X,z:Z,r:max(w,d)*.46})
   box(site,0x9f896d,x,.18,z,w+1.52,.42,d+1.52)
   let y=.39
   for(let i=0;i<floors;i++){
     const h=i?height*.77:height,a=w*.5,b=d*.5
     box(site,i?trim:wall,x,y+h*.46,z,w-.43,h*.92,d-.4)
     for(const side of [-1,1]){
       for(let k=0;k<=4;k++){
         rod(x+a*(k*.5-1),y+h*.5,z+side*b,.078,h,timber)
         if(k<4){
           const X=x+a*(k*.5-.75),Z=z+side*(b-.185)
           box(site,trim,X,y+h*.47,Z,w*.203,h*.71,.064)
           for(let n=-1;n<=1;n++)box(site,0x281f1a,X+n*.055*w,y+h*.55,Z+side*.054,w*.044,h*.41,.053)
         }
       }
       box(site,timber,x,y+h*.88,z+side*b,w+.43,.15,.15)
       box(site,trim,x+side*a,y+h*.45,z,.15,h*.9,d*.18)
       box(site,ash,x,y+h-.09,z+side*(b+.55),w+1.19,.105,.16)
     }
     box(site,timber,x,y+h-.18,z,w+1.03,.29,d+1.03)
     roof(x,y+h,z,w+1.94,d+1.94,i===floors-1?h*.64:h*.44)
     y+=h+.63;w*=.84;d*=.84
   }
   if(floors>1){
     rod(x,y+.99,z,.059,2.52,0x9a7547)
     for(let j=0;j<5;j++)rod(x,y+.85+j*.175,z,.2-j*.028,.076,ash)
   }
 }
 hall(-25.6,1.1,4.75,4.4,2.65,3)
 hall(-26.3,8.5,6.84,3.85,2.37)
 hall(-20,12,4.64,3.32,2.14)
 hall(-30.4,3.15,2.92,2.95,2.07)
 // Timber boardwalk from the courtyard, flanked by a low rope railing.
 for(let k=0;k<101;k++){
   const t=k*.243,v=14.63+t*.16+.33*sin(t*.32),u=-23.1+t*.87
   const [x,z]=world(u,v),h=duneHeight(x,z)
   box(site,k%2?0xab815c:0xa37c57,u,h+.063,v,.203,.082,1.37)
   if(k%7===0)for(const side of [-1,1])rod(u,h+.35,v+side*.67,.04,.74,ash)
 }
 const model=bake(site)
 model.name='Pavilion and courtyard';model.castShadow=model.receiveShadow=true
 model.material.side=T.DoubleSide;model.position.set(-32,0,-9);model.rotation.y=.91
 parent.add(model);dispose(site)
}

// Irregular willow canopies built from sprays of narrow hanging leaflets.
// All geometry uses world coordinates and a single vegetation draw call.
function oasis(parent,colliders){
 const rng01=rng(8217),p=[],col=[],tri=[],c=new T.Color()
 function vertex(x,y,z,k){p.push(x,y,z);col.push(c.r*k,c.g*k,c.b*k)}
 function blade(x,y,z,w,dx,h,dz,a){
   const i=p.length/3,s=sin(a)*w,t=cos(a)*w
   vertex(x-s,y,z-t,.49);vertex(x+s,y,z+t,.62)
   vertex(x+dx*.4-s*.78,y+h*.64,z+dz*.4-t*.78,.94)
   vertex(x+dx*.4+s*.78,y+h*.64,z+dz*.4+t*.78,1.12)
   vertex(x+dx,y+h,z+dz,1.28)
   tri.push(i,i+2,i+1,i+1,i+2,i+3,i+2,i+4,i+3)
 }
 for(let i=0;i<3700;i++){
   const u=rng01()*41.95-20.975,side=rng01()<.5?1:-1
   if(sin(u*.56+side)+sin(u*.85-.6)>.87)continue
   const v=bank(u,side)+side*(rng01()**2*1.07-.13),[x,z]=world(u,v)
   const h=duneHeight(x,z)-.05,s=(.36+.69*rng01())*(.83+.35*sin(.73*u+side))
   c.setHex([0x5f661d,0x797025,0x434d16,0x525d20,0x8b7b30][i%5])
   for(let j=0;j<4;j++){
     const a=rng01()*PI*2,k=rng01()*.34
     blade(x,h,z,.024+.018*rng01(),cos(a)*k,s*(.51+.5*rng01()),sin(a)*k,a+.8)
   }
 }
 const trunks=new T.Group()
 function tree(u,v,h){
   const [x,z]=world(u,v),y=duneHeight(x,z)
   colliders.push({x,z,r:.14})
   const limb=(a,b,w)=>{
     const g=new T.CylinderGeometry(.48*w,w,a.distanceTo(b),6)
     const m=put(trunks,new T.Mesh(g,new T.MeshStandardMaterial({color:0x564430})))
     m.position.lerpVectors(a,b,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
   }
   const fork=new T.Vector3(x,y+h*.47,z)
   limb(new T.Vector3(x,y-.16,z),fork,.032*h)
   for(let i=0;i<15;i++){
     const a=i*2.4,l=h*.28*sqrt(rng01()),top=y+h*(.71+.33*rng01())-l*.62
     const X=x+l*cos(a),Z=z+l*sin(a)
     limb(fork,new T.Vector3(X,top,Z),.011*h)
     for(let j=0;j<72;j++){
       const b=rng01()*PI*2,r=sqrt(rng01())*h*.145,Y=top+h*.093*rng01()-r*.58
       c.setHex([0x52621a,0x37481c,0x687e25,0x788131,0x455824][j%5]).multiplyScalar(.68+rng01()*.58)
       blade(X+r*cos(b),Y,Z+r*sin(b),(.012+rng01()*.011)*h,.054*h*cos(b),-h*(.052+rng01()*.16),.051*h*sin(b),b+1.24)
     }
   }
 }
 // Scrub under the canopy and a broken fringe of sage.
 for(let i=0;i<4300;i++){
   const u=rng01()*16-16,v=bank(u,1)+.44+rng01()*4.53
   const [x,z]=world(u,v),y=duneHeight(x,z)-.03
   const a=rng01()*PI*2,r=.22+.29*rng01()
   c.setHex([0x606421,0x4e611c,0x627626,0x364815][i%4])
   blade(x,y,z,.054,cos(a)*r,.35+.32*rng01(),sin(a)*r,a+.8)
 }
 for(let i=0;i<21;i++){
   const u=-15+i*.738+rng01()*.55
   tree(u,bank(u,1)+1.43+rng01()*2.27,1.66+2.18*rng01())
 }
 for(let i=0;i<11;i++){
   const u=-16+i*1.28
   tree(u,bank(u,-1)-1.36-rng01()*1.5,2.15+rng01()*1.6)
 }
 const mesh=bake(trunks)
 mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);dispose(trunks)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 g.setIndex(tri);g.computeVertexNormals()
 const m=put(parent,new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91})))
 m.name='Willows and reeds';m.castShadow=m.receiveShadow=true
}
export function crescent(group,colliders){
 for(let i=-21;i<=21;i+=.7){
   const mid=bank(i,0),w=bank(i,1)-mid
   for(let j=-1;j<=1;j+=.5){
     const [x,z]=world(i,mid+j*w)
     colliders.push({x,z,r:.12})
   }
 }
 buildings(group,colliders);oasis(group,colliders)
 return spring(group)
}
