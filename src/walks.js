import * as T from 'three'
import {V,clamp,rng} from './terrain.js'

const {sin,abs,max,ceil}=Math
const smooth=t=>clamp(t)**2*(3-2*clamp(t))

// UVs measure metres across the board and course number along the walk.
// Fade the grooves and grain when they become smaller than a pixel.
function timber(){
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9})
 material.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 plankUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     plankUV=uv;
   `)
   s.fragmentShader='varying vec2 plankUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=plankUV;
     float width=max(0.001,fwidth(p.y));
     float gap=min(fract(p.y),1.-fract(p.y));
     float joint=1.-smoothstep(.015,.027+width*.54,gap);
     float phase=p.y*54.+sin(p.x*3.4+floor(p.y))*1.6;
     float fibre=sin(phase)+.54*sin(phase*3.7+p.x);
     float detail=.048*fibre*(1.-smoothstep(.015,.089,width));
     diffuseColor.rgb*=1.+detail-.54*joint*(1.-smoothstep(.04,.43,width));
   `)
 }
 return material
}

export function walks(group,colliders,{world,height,bank}){
 const rand=rng(733841),tint=new T.Color()
 const makeBatch=()=>({pos:[],rgb:[],uv:[],indices:[]})
 const deck=makeBatch(),rail=makeBatch()
 function quad(batch,a,b,c,d,rgb,brightness=1,y=0,w=1,x=0){
   const {pos,indices,uv}=batch,i=pos.length/3
   tint.setHex(rgb).multiplyScalar(brightness)
   for(const p of [a,b,c,d]){
     pos.push(p.x,p.y,p.z)
     batch.rgb.push(tint.r,tint.g,tint.b)
   }
   if(batch===deck)uv.push(x,y,x+w,y,x+w,y+1,x,y+1)
   indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 const up=(p,y)=>V(p.x,p.y+y,p.z)
 // Oriented timber, with a closed cap on the top of each stake.
 function beam(a,b,r,color,cap=false){
   const axis=b.clone().sub(a).normalize()
   const right=V(0,0,1)
   if(abs(axis.z)>.92)right.set(1,0,0)
   right.cross(axis).normalize().multiplyScalar(r)
   const cross=axis.clone().cross(right)
   function ring(point){
     return [[-1,-1],[1,-1],[1,1],[-1,1]]
       .map(([u,v])=>point.clone().addScaledVector(right,u).addScaledVector(cross,v))
   }
   const low=ring(a),high=ring(b)
   for(let i=0;i<4;i++){
     const j=(i+1)%4
     quad(rail,low[i],low[j],high[j],high[i],color)
   }
   if(cap)quad(rail,...high,0xbca07b)
 }
 function stake(p,lift){
   beam(up(p,-.13),up(p,lift+.115),.052,0x76533b,true)
   beam(up(p,lift-.023),up(p,lift+.025),.058,0xcfb083)
   colliders.push({x:p.x,z:p.z,r:.08,kind:'post'})
   return up(p,lift)
 }
 function rope(a,b){
   const drop=.11+.042*rand()
   let p=a
   for(let k=1;k<=5;k++){
     const t=k/5,q=a.clone().lerp(b,t)
     q.y-=4*t*(1-t)*drop
     beam(p,q,.012,0x856341)
     p=q
   }
 }
 const sample=(u,v,rise)=>{
   const [x,z]=world(u,v)
   return V(x,height(u,v)+rise,z)
 }
 function walk(points,width,kind){
   const path=new T.CatmullRomCurve3(points.map(([u,v])=>V(u,0,v)))
   path.arcLengthDivisions=points.length*12
   const length=path.getLength(),main=kind==='main',lake=kind==='lake'
   const n=ceil(length/(main?.285:.236)),m=main?8:3
   const bays=ceil(length/(main?3.09:2.91))
   const lift=main?.085:lake?.074:.047
   const lines=[null,null]
   function section(t){
     const p=path.getPointAt(t),dir=path.getTangentAt(t)
     const w=width*(main?1-.52*smooth((p.z-76)/69):1)
     const span=[]
     // The outer edges sample the actual sand, including crossfall on a dune.
     for(let k=0;k<=m;k++){
       const offset=(k/m-.5)*w
       // Square off the join at the gate. Tuck the other end under the sand.
       const heading=main?smooth((p.z-43)/4):1
       const rise=main?lift-.019*smooth((p.z-60)/4)-.16*smooth((p.z-203)/3):lift
       span.push(sample(p.x+dir.z*offset,p.z-dir.x*offset*heading,rise))
     }
     return {span,p,w}
   }
   let prev=section(0),last=null
   for(let i=1;i<=n;i++){
     const row=section(i/n)
     let a=prev.span,b=row.span
     const k=.84+.24*rand()
     if(main){
       // On the steep approach each board has a level tread with its
       // own closed riser. Preserve the transverse slope at the crest.
       const dy=b[m/2].y-a[m/2].y,t=smooth((abs(dy)-.045)/.046)
       const start=a,end=b
       a=start.map((p,j)=>up(p,t*max(0,end[j].y-p.y)))
       b=end.map((p,j)=>up(p,t*max(0,start[j].y-p.y)))
       if(last)for(let j=0;j<m;j++){
         if(abs(last[j].y-a[j].y)+abs(last[j+1].y-a[j+1].y)>.0001)
           quad(rail,last[j],last[j+1],a[j+1],a[j],0x886644,k)
       }
       last=b
     }
     for(let j=0;j<m;j++){
       const tone=main?0xcba97c:0xb79a76
       quad(deck,a[j],a[j+1],b[j+1],b[j],tone,k,i,row.w/m,j*row.w/m)
     }
     for(const edge of [0,m]){
       const x=a[edge],y=b[edge]
       quad(rail,x,y,up(y,-.26),up(x,-.26),0x775943)
     }
     if(i===1||i===n){
       const end=i===1?a:b
       for(let j=0;j<m;j++)quad(rail,end[j],end[j+1],up(end[j+1],-.26),up(end[j],-.26),0x785742)
     }
     prev=row
   }
   for(let i=0;i<=bays;i++){
     const {span,p}=section(i/bays)
     for(const side of [0,1]){
       // Open the inland railing at both junctions. The short link runs
       // between an enclosing wall and the grove, so it has no railings.
       if(kind==='link'||(main&&(p.z>202||p.z<47.7&&side===1)))continue
       if(lake&&(side===0||!i||i===bays))continue
       const contact=span[side*m]
       const high=stake(contact,main?.78:.69)
       if(lines[side])rope(lines[side],high)
       lines[side]=high
     }
   }
 }
 // Both ends meet the north edge of the courtyard. The east tip is open
 // desert, so the deck swings out around the horn in one continuous turn.
 const near=u=>bank(u,1)+4.5,far=u=>bank(u,-1)-3.5
 const ring=[]
 for(let u=-49;u<=47;u++){
   if(near(u)>=13)continue
   if(!ring.length)ring.push([u-1,13.12])
   ring.push([u,near(u)])
 }
 const horn=bank(50,1)
 ring.push([49,near(49)],[51,horn+4.41],[53.4,horn+3.29],[54,horn+1.17],
           [53,horn-1.76],[50,far(50)])
 for(let u=49;u>=-50;u--)ring.push([u,far(u)])
 ring.push([-52.5,far(-50)+1.53],[-53.4,13])
 walk(ring,1.52,'lake')
 const access=[]
 for(let v=43;v<=206;v++){
   const d=v-43
   access.push([-34+.18*d+3*sin(d*.043),v])
 }
 walk(access,4.6,'main')
 walk([[-15.12,near(-15.12)],[-15.12,12],[-15.45,28],[-15.45,38.6],
       [-16.37,41.31],[-19.5,43],[-25,43.9],[-31.04,44.7]],1.62,'link')

 function bake(batch,mat,name){
   const geometry=new T.BufferGeometry()
   for(const [id,arr,itemSize] of [['position',batch.pos,3],['color',batch.rgb,3],['uv',batch.uv,2]]){
     if(arr.length)geometry.setAttribute(id,new T.Float32BufferAttribute(arr,itemSize))
   }
   geometry.setIndex(batch.indices)
   geometry.computeVertexNormals()
   const mesh=new T.Mesh(geometry,mat)
   mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=true
   group.add(mesh)
 }
 bake(deck,timber(),'月牙泉 · 木栈道')
 bake(rail,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.94}),'月牙泉 · 栏桩与绳索')
}
