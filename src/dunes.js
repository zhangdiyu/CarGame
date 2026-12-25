// Site coordinates are metres along and across the spring. +v faces
// the access road. The driving field is centred a little south of the lake.
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {clamp,put} from './terrain.js'
import {sandMaterial} from './earth.js'
import {pavilion} from './pavilion.js'
import {walks} from './walks.js'
import {visitors} from './visitors.js'
import {oasis} from './oasis.js'

const {cos,sin,sqrt,abs,min,max,hypot,PI,pow}=Math
const waterLevel=-.32
export const world=(u,v)=>[u-10,v-40]
export function bank(u,side){
 const t=u/50
 return 25*t*t-12+1.55*t+side*12.5*pow(max(0,1-t*t),.7)
}
// Euclidean shore distance remains continuous at the pointed ends.
// Bin the shoreline by u so only a short window needs projecting.
const banks=[]
for(let i=0;i<100;i++)for(const side of [-1,1]){
 const u=i-50,v=bank(u,side),dv=bank(u+1,side)-v
 banks.push([u,v,dv,1/(1+dv*dv)])
}
function poolBed(u,v){
 if(abs(u)>52||v< -27||v>17)return .12
 const inside=abs(u)<50&&v>bank(u,-1)&&v<bank(u,1)
 let d=inside?14:2,best=d*d
 for(let i=2*max(0,Math.floor(u+50-d)),n=2*min(100,Math.ceil(u+50+d));i<n;i++){
   const p=banks[i],x=u-p[0],z=v-p[1],t=clamp((x+z*p[2])*p[3])
   best=min(best,(x-t)**2+(z-t*p[2])**2)
 }
 return waterLevel+min(.44,(inside?-.4:.275)*sqrt(best))
}
const valley=(a,b,r)=>max(a,b)+max(0,r-abs(a-b))**2/(4*r)
const slip=(d,wind,lee)=>d>0?wind*d:-lee*d
// A long sinuous primary ridge and interlocking spurs. The abrupt change
// in gradient at each crest is preserved. Only the troughs are smoothed.
const crestV=u=>-167+15*sin(.014*u+.3)+5*sin(.028*u-1.09)
const roadU=v=>-34+.18*(v-43)+3*sin((v-43)*.043)
export function subsoil(x,z){
 const u=x+10,v=z+40
 if(u>=-57&&u<=55&&v>=-32&&v<=45){
   const a=clamp(u,-50,50)
   if((u>=-55&&v>=bank(a,-1)-5.5&&v<=bank(a,1)+6.5)||
      (u<=-13&&v>=9)||(u>=-16&&u<=24&&v>=4&&v<=29))return duneHeight(x,z)
 }
 if(v>42&&abs(u-roadU(v))<3.2)return duneHeight(x,z)
 return -3
}
export function duneHeight(x,z,base){
 if(base!=null&&base!==-3)return base
 const u=x+10,v=z+40
 if(abs(u)<52&&v>=-27&&v<=17&&v>bank(u,-1)-5)return poolBed(u,v)
 if(u>=-57&&u<=-13&&v>=9&&v<=45)return .12
 const dx=x-51
 const shoulder=24.38-.289*hypot(dx-15,.5)-slip(z+10.65-2.65*sin(dx*.074),.47,.537)
 const gap=hypot(.94*(u-19),1.07*(v+4))-37
 const saddle=9.6-.2*(hypot(dx,6)-6)-.24*(hypot(v-52.55,7)-7)
 const spur=-valley(-valley(saddle,shoulder,.83),-(.509*gap),6.5)
 const east=47-.086*hypot(v+17,10)-slip(u-145-13*sin((v-10)*.017),.33,.545)
 const south=41.6-.071*hypot(u+10,9)-slip(v-155+14*cos(.017*u+.73),.36,.508)
 const west=46.3-.087*hypot(v-46,6)-slip(u+164-15*sin(.016*v+.14),.522,.383)
 const north=59+5.4*sin(.017*u+.2)+3.55*sin(.031*u-.13)-slip(v-crestV(u),.531,.396)
 let h=valley(valley(spur,east,5.1),valley(south,west,7.4),6.5)
 h=valley(h,north,8.5)
 const d=max(abs(u),abs(v))
 if(d>128){
   const a=u*.79-v*.61,b=u*.61+v*.79
   const c=sin(.0115*a+.62*sin(.013*b)),e=sin(.009*b+.65*sin(.015*a)+1.3)
   const high=76+17*cos(.012*a-.004*b)+9*sin(.018*b)-49*hypot(c+.16*e,.16)
   const cross=68+15*sin(.009*a-.006*b)-43*hypot(e+.14*c,.17)
   const far=valley(high,cross,13)
   h=valley(h,-valley(-.423*(hypot(u,v)-200),-far,17),12)
 }
 // A level, continuous alluvial floor under the lake and buildings.
 // The modest secondary apron rises immediately ahead of the machine.
 const edge=max(abs(u+2)-55,abs(v-7)-37)
 const open=clamp(edge*.18)
 const gravel=(.018*sin(x*.51)*cos(z*.52)+.005*sin(x*1.37+z*.81)+.062*sin(.13*x)*sin(.17*z))*open
 const bowl=hypot(.72*u,v+1)-37
 h=-valley(-h,-(.484*bowl),9.3)
 return .12+valley(gravel,h,.82)
}
// Sample the same analytic terrain at increasing distances. The first row
// is welded to every vertex of the physical bed, with no vertical skirt.
export function horizon(group,field){
 const n=field.n,size=n*field.dx*.5
 const p=[],uv=[],c=[],ix=[]
 let lastCount=0,lastStart=0
 for(let j=0;j<258;j++){
   const r=size+j*.24+j*j*.0141
   const count=n/(j<5?1:j<27?2:j<81?4:8)
   const first=p.length/3
   for(let k=0;k<4;k++)for(let i=0;i<count;i++){
     // Route one row exactly along the primary crest. Concentrating
     // vertices on both sides avoids stair-stepping its skyline.
     const a=2*i/count-1
     let radius=r
     if(!k&&abs(a)<.95&&r<380){
       const peak=size+64*.24+64*64*.0141
       let at=peak
       for(let j=0;j<6;j++)at=40-crestV(a*at+10)
       const dr=r-peak
       const pinned=dr<0?at-(at-size)*pow(-dr/(peak-size),1.61):at+dr*(1-Math.exp(-dr*.019))
       const fade=clamp((.95-abs(a))/.34)*clamp((380-r)/97)
       radius+=(pinned-r)*fade*fade*(3-2*fade)
     }
     const l=a*radius
     const x=[l,r,-l,-r][k],z=[-radius,l,r,-l][k]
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
 // Use the same central differences on each side of the simulation seam.
 const normal=g.getAttribute('normal'),eps=field.dx
 const nrm=new T.Vector3()
 for(let k=0;k<n*4;k++){
   const x=p[k*3],z=p[k*3+2]
   nrm.set(duneHeight(x-eps,z)-duneHeight(x+eps,z),2*eps,duneHeight(x,z-eps)-duneHeight(x,z+eps)).normalize()
   normal.setXYZ(k,nrm.x,nrm.y,nrm.z)
 }
 const mesh=put(group,new T.Mesh(g,sandMaterial(undefined,true)));mesh.name='Distant dune ridges'
 mesh.receiveShadow=true
}

// A reflection camera is mirrored about the actual water plane. The strip's
// edges coincide with the height field's waterline even at the tapered tips.
function spring(root){
 const p=[],t=[],ix=[]
 for(let i=0;i<=400;i++){
   const u=100*i/400-50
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
       float x=lake.x/50.;
       float depth=12.5*pow(max(0.,1.-x*x),.7)-abs(lake.y+12.-25.*x*x-1.55*x);
       float detail=1.-smoothstep(.09,.46,length(fwidth(at.xz)));
       float swell=sin(2.8*at.z+.67*at.x+sin(.45*at.x)+.9*clock);
       float wave=sin(31.*at.z+2.*sin(2.2*at.x+.81*clock)+3.4*clock);
       float wind=sin(dot(at.xz,vec2(8.7,13.1))+1.5*clock+1.2*wave);
       vec3 N=normalize(vec3(.013*wind,1.,.009*swell+detail*(.021*wave+.011*wind)));
       float fresnel=.04+.42*pow(1.-clamp(dot(eye,N),0.,1.),4.);
       vec2 q=projected.xy/max(.001,projected.w)+N.xz*(.059+.083*detail);
       vec3 mirrored=mix(vec3(.26,.39,.44),texture2D(tDiffuse,clamp(q,.001,.999)).rgb,reflections);
       vec3 body=mix(vec3(.196,.19,.073),vec3(.016,.115,.103),smoothstep(.02,3.7,depth));
       vec3 col=mix(body*(1.+.025*swell),mirrored,fresnel);
       col+=vec3(2.6,2.2,1.5)*pow(max(0.,dot(reflect(-eye,N),normalize(vec3(.58,.405,.80)))),780.);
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


// Keep the oasis grounded even when the moving 38 m shadow camera follows
// a distant vehicle. Project static canopy and roof triangles once onto
// the flat shore, in field cells. The live close-range shadow adds detail.
function bankShade(f,buildings){
 const row=f.n+1,shade=f.shade=new Uint8Array(row*row),p=new T.Vector3()
 for(const mesh of buildings){
   mesh.updateMatrixWorld(true)
   const pos=mesh.geometry.attributes.position,ix=mesh.geometry.index.array
   const x=new Float32Array(pos.count),z=new Float32Array(pos.count)
   for(let k=0;k<pos.count;k++){
     p.fromBufferAttribute(pos,k).applyMatrix4(mesh.matrixWorld)
     const rise=max(0,p.y-.12)/.405
     x[k]=(p.x-f.x-.58*rise)/f.dx
     z[k]=(p.z-f.z-.8*rise)/f.dx
   }
   const amount=mesh.material.map?78:98
   for(let k=0;k<ix.length;k+=3){
     const a=ix[k],b=ix[k+1],c=ix[k+2]
     const l=max(1,Math.ceil(min(x[a],x[b],x[c]))),r=min(f.n-1,max(x[a],x[b],x[c]))
     const t=max(1,Math.ceil(min(z[a],z[b],z[c]))),d=min(f.n-1,max(z[a],z[b],z[c]))
     if(l>r||t>d)continue
     const u=x[b]-x[a],v=z[b]-z[a],s=x[c]-x[a],w=z[c]-z[a],area=u*w-v*s
     if(abs(area)<.0001)continue
     for(let j=t;j<=d;j++)for(let i=l;i<=r;i++){
       const q=i-x[a],y=j-z[a],m=(q*w-y*s)/area,n=(u*y-v*q)/area
       if(m>=0&&n>=0&&m+n<=1)shade[j*row+i]=max(amount,shade[j*row+i])
     }
   }
 }
 f.dirty=[0,0,Math.ceil((47-f.x)/f.dx),Math.ceil((8-f.z)/f.dx)]
 f.flush()
}
export function crescent(group,colliders,field){
 for(let i=0;i<=200;i++)for(const side of [-1,1]){
   const u=.5*i-50,[x,z]=world(u,bank(u,side))
   colliders.push({x,z,r:.24})
 }
 const site={world,bank,roadU,height:(u,v)=>duneHeight(u-10,v-40),crest:u=>[u,crestV(u)]}
 const start=group.children.length
 pavilion(group,colliders,site)
 oasis(group,colliders,site)
 bankShade(field,group.children.slice(start))
 walks(group,colliders,site)
 visitors(group,site,colliders)
 return spring(group)
}
