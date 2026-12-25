import * as T from 'three'
import {rng} from './terrain.js'

const {sin,cos,sqrt,max,min,floor,ceil,PI,hypot}=Math
const V=(...p)=>new T.Vector3(...p)
function texture(data,w,h){
 const map=new T.DataTexture(data,w,h)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

// Exfoliating plane bark. Thresholds of seamless stacked noise expose
// patches of pale inner bark through the darker olive-grey outer skin.
function bark(r){
 const width=256,height=512,n=width*height
 const field=new Float32Array(n),pixels=new Uint8Array(n*4)
 for(let step=32;step>=2;step>>=1){
   const m=width/step,h=height/step,weight=Math.pow(step/32,.62)
   const values=Float32Array.from({length:m*h},()=>r()-.5)
   for(let y=0;y<height;y++){
     const a=floor(y/step)*m,b=(a+m)%values.length,v=y%step/step,t=v*v*(3-2*v)
     for(let x=0;x<width;x++){
       const j=floor(x/step),k=(j+1)%m,u=x%step/step,s=u*u*(3-2*u)
       field[y*width+x]+=weight*((values[a+j]*(1-s)+values[a+k]*s)*(1-t)+(values[b+j]*(1-s)+values[b+k]*s)*t)
     }
   }
 }
 for(let i=0;i<n;i++){
   const f=field[i],c=f<-.27?0x665d4c:f<-.03?0x837963:f<.22?0xa59d85:0xd1c6a8
   const light=.92+.15*r()+.66*(field[(i+width)%n]-f)
   pixels[i*4]=(c>>16)*light;pixels[i*4+1]=(c>>8&255)*light;pixels[i*4+2]=(c&255)*light;pixels[i*4+3]=255
 }
 return texture(pixels,width,height)
}

// Four different sprays, each with twig silhouettes, palmate leaves and
// small openings between the lateral shoots. Units are pixels in a tile.
function sprays(r){
 const size=256,w=size*2,data=new Uint8Array(w*w*4)
 for(let tile=0;tile<4;tile++){
   const base=(tile%2+floor(tile/2)*w)*size
   function ink(x,y,c,light){
     if(x<2||y<2||x>253||y>253)return
     const i=(base+floor(x)+floor(y)*w)*4
     data[i]=(c>>16)*light;data[i+1]=(c>>8&255)*light;data[i+2]=(c&255)*light;data[i+3]=255
   }
   const sprigs=[]
   for(let j=0;j<8;j++){
     const a=(j-3.5)*.326+r()*.22,dx=sin(a)*(97+23*r()),dy=cos(a)*(146+67*r())+31
     const bend=r()*27-14
     for(let k=0;k<280;k++){
       const t=k/280,x=127+dx*t+bend*t*(1-t)*4,y=3+dy*t
       for(let q=-1.9*(1-t);q<=1.9*(1-t);q+=.74)ink(x+q,y,0x69573a,1)
       if(k>63&&k%12===0){
         const d=(k%24?-1:1)*(7+r()*18)
         for(let i=0;i<20;i++)ink(x+d*i/20,y+i*.7,0x64583c,1)
         sprigs.push([x+d,y+14,a+Math.sign(d)*r()*1.6])
       }
     }
   }
   for(const [x,y,a] of sprigs){
     const d=6+r()*6,h=ceil(d*1.42),u=sin(a),v=cos(a)
     const c=[0x687b38,0x65743c,0x829346,0x899c48,0x8c984a,0x566d39][floor(r()*6)]
     const tone=.77+r()*.32+.12*y/256
     for(let j=-h;j<=h;j++)for(let i=-h;i<=h;i++){
       const along=i*u+j*v,across=i*v-j*u,dist=i*i+j*j
       if(dist>d*d*(.89+.39*cos(5*Math.atan2(across,along))+.24*along/d))continue
       ink(x+i,y+j,c,tone*(across<-.54?.83:across<.47?1.24:1))
     }
   }
 }
 return texture(data,w,w)
}

// One indexed trunk and one indexed crown for every instancing group.
// Tapered rings share radial normals so the trunk stays round at car height.
export function planeTree(){
 const r=rng(6157)
 const pos=[],norm=[],uv=[],rgb=[],index=[]
 function mesh(){
   const out=new T.BufferGeometry()
   for(const [name,values,stride] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',rgb,3]]){
     out.setAttribute(name,new T.Float32BufferAttribute(values,stride))
     values.length=0
   }
   out.setIndex(index.slice());index.length=0
   return out
 }
 function limb(count,...knots){
   let axis=V(1,0,0),distance=0
   const path=knots.map(([x,y,z])=>V(x,y,z))
   for(let j=0;j<path.length;j++){
     const p=path[j],radius=knots[j][3]
     const up=path[min(path.length-1,j+1)].clone().sub(path[max(j-1,0)]).normalize()
     const across=up.clone().cross(axis).normalize()
     axis=across.clone().cross(up).normalize()
     if(j)distance+=path[j-1].distanceTo(p)
     for(let k=0;k<=count;k++){
       const a=2*PI*k/count,normal=axis.clone().multiplyScalar(cos(a)).addScaledVector(across,sin(a))
       const i=pos.length/3,shade=(.84+.1*cos(a*3))*min(1,.56+p.y*.45)
       pos.push(...p.clone().addScaledVector(normal,radius*(1+.052*sin(3*a+j))).toArray())
       norm.push(...normal.toArray());uv.push(k/count,distance/3);rgb.push(shade,shade,shade)
       if(j&&k){const b=i-count-1;index.push(b-1,b,i,i,i-1,b-1)}
     }
   }
 }
 limb(8,[0,-.12,0,.36],[.018,.31,.045,.245],[.083,1.39,.034,.215],[.021,2.54,.09,.19],
   [-.19,3.36,.18,.153],[-.13,4.21,.41,.108],[.38,5.02,.74,.058],[.56,6.28,.48,.012])
 const anchors=[]
 for(let i=0;i<4;i++){
   const a=i*2.4+.21,u=cos(a),v=sin(a),y=2.28+i*.43
   const x=i<2?.03:-.155,z=i<2?.08:.24
   const node=(d,h,q,w)=>[x+u*d-v*q,y+h,z+v*d+u*q,w]
   const elbow=node(.48,.64,-.24,.113),fork=node(1.36,1.39,-.21,.079)
   const end=node(2.45,2.73,.24,.017),side=node(1.85,2.23,-1.04,.019)
   limb(5,[x,y,z,.14],elbow,fork,end)
   limb(3,[...fork.slice(0,3),.066],node(1.56,1.76,-.74,.044),side)
   anchors.push(end,side)
 }
 const trunk=mesh(),wood=new T.MeshStandardMaterial({map:bark(r),vertexColors:true,roughness:.95})
 anchors.push([.56,6.28,.48],[-.39,6.16,-.45])
 for(const [cx,cy,cz] of anchors)for(let j=0;j<9;j++){
   const theta=j*2.4+r()*.95,length=sqrt(r())*1.15
   const origin=V(cx+cos(theta)*length,cy-.58+r()*.78,cz+sin(theta)*length)
   const a=theta+r()*1.3,reach=.96+r()*1.08,tilt=r()*1.71-.37
   const over=V(cos(a),0,sin(a)).multiplyScalar(.97+r()*.73)
   const top=origin.clone().add(V(-sin(a)*tilt,reach,cos(a)*tilt))
   const s=pos.length/3,tile=floor(r()*4),gain=.77+.29*r()
   for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
     const p=(y?top:origin).clone().addScaledVector(over,x*2-1)
     pos.push(...p.toArray())
     norm.push(...V(p.x,(p.y-4.9)*1.4,p.z).normalize().toArray())
     uv.push((tile%2+x)/2,(floor(tile/2)+y)/2)
     const l=gain*(y?1:.68)
     rgb.push(l,l,l)
   }
   index.push(s,s+1,s+2,s,s+2,s+3)
 }
 const foliage=mesh()
 const leaves=new T.MeshStandardMaterial({map:sprays(r),side:T.DoubleSide,vertexColors:true,alphaTest:.36,roughness:.84})
 leaves.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal*=faceDirection;
   `)
 }
 return [[trunk,wood],[foliage,leaves]]
}
