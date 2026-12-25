// Distant hikers at the scale of the dune. Their route never enters the
// editable field. Each person stands on the *rendered* ridge, which can
// be lower than its analytical profile where the triangles span the crest.
import * as T from 'three'
import {rng} from './terrain.js'

const {min,max,sin,cos,floor,PI}=Math
const sections=[[-85,-27],[30,48]]

function ground(group,{world,height,crest}){
 const terrain=group.getObjectByName('Distant dune ridges')?.geometry
 const bins=new Map()
 if(terrain?.index){
   // Keep only the triangles in a narrow corridor around the two paths.
   for(const [start,end] of sections)for(let t=start;t<=end;t++){
     const [x,z]=world(...crest(t))
     for(let i=floor(x)-2;i<=floor(x)+2;i++){
       const bin=bins.get(i)??{low:Infinity,high:-Infinity,faces:[]}
       bin.low=min(bin.low,z-2);bin.high=max(bin.high,z+3)
       bins.set(i,bin)
     }
   }
   const p=terrain.attributes.position.array,idx=terrain.index.array
   const corridor=[...bins.values()]
   const low=min(...corridor.map(b=>b.low)),high=max(...corridor.map(b=>b.high))
   for(let k=0;k<idx.length;k+=3){
     const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3
     if(min(p[a+2],p[b+2],p[c+2])>high||max(p[a+2],p[b+2],p[c+2])<low)continue
     const lo=floor(min(p[a],p[b],p[c])),hi=floor(max(p[a],p[b],p[c]))
     for(let i=lo;i<=hi;i++){
       const bin=bins.get(i)
       if(!bin||min(p[a+2],p[b+2],p[c+2])>bin.high||max(p[a+2],p[b+2],p[c+2])<bin.low)continue
       const dx=p[b]-p[a],dz=p[b+2]-p[a+2],ex=p[c]-p[a],ez=p[c+2]-p[a+2]
       const det=dx*ez-dz*ex
       if(det)bin.faces.push({x:p[a],z:p[a+2],y:p[a+1],dy:p[b+1]-p[a+1],ey:p[c+1]-p[a+1],dx,dz,ex,ez,det})
     }
   }
 }
 return (u,v)=>{
   const [x,z]=world(u,v),bin=bins.get(floor(x))
   if(bin)for(const f of bin.faces){
     const a=((x-f.x)*f.ez-(z-f.z)*f.ex)/f.det,b=((z-f.z)*f.dx-(x-f.x)*f.dz)/f.det
     if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)return new T.Vector3(x,f.y+a*f.dy+b*f.ey,z)
   }
   return new T.Vector3(x,height(u,v),z)
 }
}

export function visitors(group,site,colliders){
 const rand=rng(18711),at=ground(group,site)
 const path=t=>{
   const [u,v]=site.crest(t)
   return [u,v+.83+.26*sin(.3*t)+.18*sin(.59*t+.88)]
 }
 const p=[],colors=[],ix=[],marks=[],tints=[],faces=[]
 const color=new T.Color()
 // Tapered limbs and garments with a local coordinate frame.
 function section(a,b,ra,rb,tint,sides=6){
   const n=b.clone().sub(a).normalize()
   const x=new T.Vector3(0,0,1).cross(n).normalize()
   const z=n.clone().cross(x),first=p.length/3
   color.setHex(tint)
   for(let i=0;i<sides;i++){
     const angle=2*PI*i/sides
     const d=x.clone().multiplyScalar(cos(angle)).addScaledVector(z,sin(angle))
     p.push(...a.clone().addScaledVector(d,ra).toArray(),...b.clone().addScaledVector(d,rb).toArray())
     colors.push(...color.toArray(),...color.toArray())
     const l=first+2*i,r=first+2*((i+1)%sides)
     ix.push(l,r,l+1,l+1,r,r+1)
     if(i>0&&i<sides-1)ix.push(first,r,l,first+1,l+1,r+1)
   }
 }
 // Low-contrast irregular sand scuffs and contact shadows. Fade the
 // edges of each mark, avoiding a solid stripe along the entire crest.
 function print(u,v,len,w,heading,tint,opacity){
   const first=marks.length/3,du=cos(heading),dv=sin(heading)
   color.setHex(tint)
   const vertex=(a,b,alpha)=>{
     const m=at(u+a*du-b*dv,v+a*dv+b*du)
     marks.push(m.x,m.y+.012,m.z);tints.push(...color.toArray(),alpha)
   }
   vertex(0,0,opacity)
   for(let i=0;i<8;i++){
     const r=.85+rand()*.28
     vertex(r*len*cos(i*PI/4),r*w*sin(i*PI/4),0)
     faces.push(first,first+1+(i+1)%8,first+1+i)
   }
 }
 for(const [lo,hi] of sections){
   for(let t=lo+.3,j=0;t<hi-.3;t+=.46+.28*rand(),j++){
     const [u,v]=path(t),[x,z]=path(t+.1),a=Math.atan2(z-v,x-u)
     if(rand()<.16)continue
     const lateral=(j%2?-.094:.094)+.16*(rand()-.5)
     print(u,v,.41+.19*rand(),.28+.17*rand(),a,0xf5c388,.15+.21*rand())
     print(u,v+lateral,.19,.11,a,0x633c25,.51+.32*rand())
     if(rand()<.39)print(u+.04,v+.35+.23*rand(),.18,.087,a,0x905e38,.42)
   }
 }
 const jackets=[0xc4ad7a,0x922d1a,0x333a3f,0xede3d4,0x3e5559,0xad572e,0x253047]
 const pants=[0x25222a,0x514232,0x252c36,0x383936]
 const skintone=0xad7553
 function hiker(t,index,place=null){
   const [u,v0]=place||path(t),v=place?v0:v0+(rand()-.5)*.49
   const [x,z]=path(t+.1),a=place?place[2]:Math.atan2(z-v0,x-u)+(t>0?PI:0)+(rand()-.5)*.41
   const du=cos(a),dv=sin(a),s=.89+.18*rand()
   const offset=place?place[3]:0,y=at(u,v).y+offset
   const body=(forward,side,h)=>{
     const [x,z]=site.world(u+s*(du*forward-dv*side),v+s*(dv*forward+du*side))
     return new T.Vector3(x,y+s*h,z)
   }
   const jacket=jackets[floor(rand()*jackets.length)],trousers=pants[index%pants.length]
   const stride=(index%2?1:-1)*(.09+.17*rand()),lean=.025+.15*rand()
   const hip=body(0,0,.88),shoulder=body(lean,0,1.39)
   section(hip,shoulder,.153*s,.207*s,jacket,8)
   const head=body(lean+.055,0,1.57)
   section(body(lean,0,1.395),head,.069*s,.115*s,skintone)
   section(head,body(lean+.03,0,1.704),.118*s,.075*s,0x28201d)
   if(index%4!==0){
     const shade=index%3?0xd0bb94:0x833f26
     section(body(lean+.063,0,1.60),body(lean+.063,0,1.632),.182*s,.18*s,shade,8)
     section(body(lean+.035,0,1.62),body(lean+.035,0,1.724),.13*s,.087*s,shade,8)
   }
   if(index%3!==1)section(body(-.17,0,.99),body(lean-.22,0,1.36),.13*s,.16*s,index%2?0x343c44:0x613d30)
   for(const k of [-1,1]){
     const fwd=k*stride
     const foot=at(u+s*(du*fwd-k*dv*.106),v+s*(dv*fwd+k*du*.106))
     const toe=foot.clone().add(new T.Vector3(du*.131,.048,dv*.131))
     foot.y+=.036+offset
     section(foot,toe,.069*s,.059*s,0x261f1a)
     const knee=body(.09+fwd*.5,k*.102,.476)
     section(body(0,k*.095,.856),knee,.086*s,.064*s,trousers)
     section(knee,foot,.069*s,.052*s,trousers)
     const elbow=body(lean-.075-fwd*.49,k*.215,1.118)
     const hand=body(.145-fwd*.67,k*.241,.95+.1*rand())
     section(body(lean,k*.157,1.325),elbow,.071*s,.057*s,jacket)
     section(elbow,hand,.056*s,.043*s,jacket)
     if(!place&&k===1&&index%4===2)section(hand,at(u+.14*du-.28*dv,v+.14*dv+.28*du),.016,.013,0x372f25)
   }
   if(place){
     const [x,z]=site.world(u,v)
     colliders.push({x,z,r:.37,kind:'visitor'})
     return
   }
   print(u,v,.44,.25,a,0x432911,.86)
   print(u-.57,v-.22,.92,.23,.37,0x452716,.6)
 }
 // Walk in pairs and small parties, leaving the central summit undisturbed.
 const hikers=[-83.8,-81.7,-74,-70.2,-68.3,-65.7,-54.2,-52.5,-42.6,-40.5,-34.4,-30.6,-28.1,31.3,33.6,43.8,46.4]
 hikers.forEach((t,i)=>hiker(t,i))
 // Small groups on the access walk and the far, reed-lined bank.
 let n=0
 for(const [v,s] of [[45.6,.93],[46.2,.29],[49,-1.3],[53.7,-.7],[56,1.51],[57,.88],[64,-.53],[64.3,-1.2],[65.1,-.4],[71,.74],[75.3,.41],[78,-1.67],[79.1,-1.1],[85.4,.71],[85.1,.03],[90,-.71],[91,-.68]]){
   hiker(0,n++,[site.roadU(v)+s,v,(s>0?1:-1)*1.38+rand()*.3,.085])
 }
 for(const u of [-39,-37.3,-36.2,-24,-21.8,-5,-4,9,17,18.1,19,33,34.2,40,44,45]){
   hiker(0,n++,[u,site.bank(u,-1)-3.5,Math.atan(.022*u)+(n%4?0:PI),.074])
 }
 function batch(name,xyz,rgb,indices,mat,alpha=false){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,alpha?4:3))
   g.setIndex(indices)
   if(!alpha)g.computeVertexNormals()
   const mesh=new T.Mesh(g,mat)
   mesh.castShadow=mesh.receiveShadow=!alpha
   mesh.name=name;group.add(mesh)
 }
 batch('Ridge hikers',p,colors,ix,new T.MeshStandardMaterial({vertexColors:true,roughness:.91}))
 batch('Windblown footprints',marks,tints,faces,new T.MeshBasicMaterial({
   vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 }),true)
}
