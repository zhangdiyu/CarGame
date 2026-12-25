import * as T from 'three'
import {clamp,mix,mod} from './terrain.js'

const {abs,sin,cos,hypot,atan2,min,max,PI}=Math
const size=11

// Trace both carriageways using the junction coordinates from the dispatch
// graph. The northbound lane passes Zhongshan Hospital on Fenglin Road.
function circuit(map){
 const shared=(points,p)=>points.some(q=>p[0]===q[0]&&p[1]===q[1])
 const roads=['医学院路','小木桥路','斜土路','枫林路'].map((name,i,all)=>
   map.roads.find(r=>r.name===name&&map.roads.some(a=>a.name===all[(i+1)%all.length]&&a.points.some(p=>shared(r.points,p)))))
 const path=[]
 for(let i=0;i<roads.length;i++){
   const {points,width}=roads[i]
   const from=points.findIndex(p=>shared(roads[(i+3)%4].points,p))
   const to=points.findIndex(p=>shared(roads[(i+1)%4].points,p))
   for(let j=from;j!==to;){
     const a=points[j];j+=Math.sign(to-from)
     path.push({a,b:points[j],width})
   }
 }
 return path
}

function lane(edges){
 const line=edges.map(({a,b,width})=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz)
   const u=dx/length,v=dz/length,right=min(4.8,.24*width)
   const side=min(2.36,width*.5-1.67-right)
   return {u,v,length,side,point:t=>[a[0]+t*u-v*right,a[1]+t*v+u*right]}
 })
 // Trim each offset edge back from the junction. Round the corner towards
 // the intersection of its two tangents, with no lane changes at the apex.
 const arc=[]
 let length=0
 function append([x,z],side){
   const p=arc.at(-1)
   if(p)length+=hypot(x-p.x,z-p.z)
   arc.push({x,z,side,d:length})
 }
 for(let j=0;j<line.length;j++){
   const a=line[j],b=line[(j+1)%line.length],r=7.5
   const A=a.point(a.length-r),B=b.point(r),dx=B[0]-A[0],dz=B[1]-A[1]
   const cross=a.u*b.v-b.u*a.v
   const q=abs(cross)>.09?clamp((dx*b.v-dz*b.u)/cross,2,13):r
   const x=A[0]+q*a.u,z=A[1]+q*a.v
   const ease=abs(cross)>.33
   for(let i=0;i<=28;i++){
     const t=i/28,h=1-t
     append([A[0]+2*t*h*(x-A[0])+t*t*dx,A[1]+2*t*h*(z-A[1])+t*t*dz],
       mix(a.side,b.side,t)*(ease?(2*t-1)**2:1))
   }
 }
 append([arc[0].x,arc[0].z],arc[0].side)
 // Uniform 0.5 m samples give constant-time lookups in the driving loop.
 const n=Math.ceil(length*2),step=length/n
 let j=1
 const path=Array.from({length:n},(_,i)=>{
   const d=i*step
   while(arc[j].d<d)j++
   const a=arc[j-1],b=arc[j],u=(d-a.d)/(b.d-a.d)
   return {x:mix(a.x,b.x,u),z:mix(a.z,b.z,u),side:mix(a.side,b.side,u)}
 })
 for(let i=0;i<n;i++){
   const p=path[(i+n-2)%n],q=path[(i+2)%n],s=path[i]
   s.yaw=atan2(q.x-p.x,p.z-q.z)
 }
 function pose(d){
   const v=mod(d/step,n),i=Math.floor(v),a=path[i],b=path[(i+1)%n]
   const angle=b.yaw-a.yaw,k=v-i
   return {x:mix(a.x,b.x,k),z:mix(a.z,b.z,k),yaw:a.yaw+k*atan2(sin(angle),cos(angle)),side:mix(a.side,b.side,k)}
 }
 // Put the hospital approach between two vehicles rather than spawning
 // traffic across the ambulance's starting position.
 let start=0,best=Infinity
 for(let i=0;i<n;i++){
   const a=path[i],d=hypot(a.x-71,a.z-164)
   if(d<best){start=step*i;best=d}
 }
 return {pose,length,start}
}

// Compact, faceted coachwork. A complete car including glass, trim, wheels,
// lights and registration plate is instanced as one mesh for each livery.
function body(color,taxi,van,count){
 const pos=[],rgb=[],idx=[],c=new T.Color()
 function quad(a,b,d,e,col){
   const i=pos.length/3
   pos.push(...a,...b,...d,...e);idx.push(i,i+1,i+2,i,i+2,i+3)
   c.setHex(col)
   for(let k=0;k<4;k++)rgb.push(c.r,c.g,c.b)
 }
 function box(x,y,z,w,h,l,col){
   const a=x-w/2,b=x+w/2,t=y+h/2,u=y-h/2,p=z-l/2,q=z+l/2
   const A=[a,u,p],B=[b,u,p],C=[b,u,q],D=[a,u,q],E=[a,t,p],F=[b,t,p],G=[b,t,q],H=[a,t,q]
   quad(A,E,F,B,col);quad(B,F,G,C,col);quad(C,G,H,D,col);quad(D,H,E,A,col);quad(E,H,G,F,col)
 }
 const glass=0x243643,dark=0x20232a,trim=0xaab5ba,light=0xeef2ec
 const w=van?.923:.862,l=van?2.31:2.13,top=van?1.97:1.47
 // Each section has a separate front and back coordinate for the sloping glass.
 function ring(y,r,a,b){return [[-r,y,a],[r,y,a],[r,y,b],[-r,y,b]]}
 function shell(a,b,side,end=side){
   for(let k=0;k<4;k++)quad(a[k],b[k],b[(k+1)%4],a[(k+1)%4],k%2?side:end)
 }
 const sill=ring(.217,w-.08,-l+.06,l-.06),base=ring(.36,w,-l,l)
 const belt=ring(.81,w,-l+.052,l-.042),deck=ring(.91,w-.048,-l+.21,l-.15)
 const up=ring(.95,w-.066,van?-1.75:-1.28,van?2.15:1.49)
 const roof=ring(top-.061,w-.196,van?-1.1:-.624,van?2.064:.887)
 const trimTop=ring(top,w-.258,roof[0][2]+.069,roof[2][2]-.05)
 shell(sill,base,dark);shell(base,belt,color);shell(belt,deck,color);shell(deck,up,color)
 shell(up,roof,van?color:glass,glass);shell(roof,trimTop,color)
 quad(trimTop[0],trimTop[3],trimTop[2],trimTop[1],color)
 for(const side of [-1,1]){
   const s=side<0?0:1,t=side<0?3:2
   if(van)quad([side*(w-.061),.954,-1.74],[side*(w-.191),top-.064,-1.09],
     [side*(w-.191),top-.064,-.24],[side*(w-.061),.954,-.24],glass)
   for(const k of [s,t]){
     const a=up[k],b=roof[k],q=side*.006
     const edge=(p,offset)=>[p[0]+q,p[1],p[2]+offset]
     quad(edge(a,-.043),edge(a,.043),edge(b,.043),edge(b,-.043),color)
   }
   quad([side*(w-.059),.95,.04],[side*(w-.059),.95,.16],
      [side*(w-.19),top-.06,.16],[side*(w-.19),top-.06,.04],dark)
   box(side*(w+.032),1.01,-1.03,.183,.112,.134,color)
   for(const z of [-.15,.927])box(side*w,.77,z,.024,.032,.15,trim)
   if(taxi)box(side*w,.588,0,.015,.132,3.73,0xefe5b5)
   for(const z of [-1.32,1.3]){
     const tire=(x,r,i)=>[side*x,.322+r*sin(i*PI/8),z+r*cos(i*PI/8)]
     for(let i=0;i<16;i++){
       quad(tire(w-.21,.321,i),tire(w-.21,.321,i+1),tire(w+.034,.321,i+1),tire(w+.034,.321,i),dark)
       quad(tire(w+.034,.321,i),tire(w+.034,.321,i+1),tire(w+.034,.209,i+1),tire(w+.034,.209,i),dark)
       quad(tire(w+.034,.209,i),tire(w+.034,.209,i+1),tire(w+.044,.051,i+1),tire(w+.044,.051,i),i%2?trim:0x73808a)
     }
   }
   box(side*(w-.211),.706,-l+.048,.342,.137,.08,light)
   box(side*(w-.2),.716,l-.021,.301,.133,.08,0xd2281a)
   box(side*(w-.2),.704,l+.021,.118,.042,.01,light)
   box(0,.48,side*l,.44,.148,.032,taxi?0x48a86d:0x214590)
   box(0,.378,side*(l+.001),1.41,.034,.035,trim)
 }
 box(0,.695,-l+.02,.784,.182,.061,dark)
 box(0,.74,l-.019,.884,.042,.063,trim)
 if(taxi){
   box(0,top+.083,-.17,.55,.166,.245,0xffe7b4)
   box(0,top+.079,-.17,.375,.073,.251,0x178b70)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(idx);geo.computeVertexNormals()
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.095,roughness:.39})
 const fleet=new T.InstancedMesh(geo,material,count)
 fleet.name=taxi?'Shanghai taxi':van?'City van':'Commuter'
 fleet.frustumCulled=false;fleet.castShadow=fleet.receiveShadow=true
 fleet.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return fleet
}

export function traffic(map){
 const edges=circuit(map),root=new T.Group(),cars=[],streams=[]
 const matrix=new T.Matrix4()
 const styles=[
   [0x32ae9f,true,false],[0xd4d8d8,false,false],[0x1a314b,false,false],
   [0xe6e3d8,false,true],[0xb3b9c0,false,false],[0xe89c30,true,false]
 ]
 const models=styles.map((style,i)=>{
   const mesh=body(...style,Math.ceil((2*size-i)/styles.length))
   root.add(mesh)
   return mesh
 })
 for(const list of [edges,edges.slice().reverse().map(({a,b,width})=>({a:b,b:a,width}))]){
   const path=lane(list),stream=[]
   for(let j=0;j<size;j++){
     const index=cars.length,distance=mod(path.start+(j+.5)*path.length/size,path.length)
     const speed=8.32+1.52*sin(index*3.92)
     const car={x:0,z:0,yaw:0,speed}
     stream.push({index,distance,car,cruise:speed,yielding:0,target:0})
     cars.push(car)
   }
   streams.push({path,stream})
 }
 function update(dt,s){
   for(const {path,stream} of streams){
     // Read all headways before advancing. Cars hold their order through a
     // queue and are progressively released when the siren moves past.
     for(let j=0;j<size;j++){
       const a=stream[j],front=stream[(j+1)%size],p=path.pose(a.distance)
       const gap=mod(front.distance-a.distance,path.length)
       const d=s?.siren?hypot(p.x-s.x,p.z-s.z):Infinity
       const demand=clamp((42-d)/20)
       a.yielding+=clamp(demand-a.yielding,-dt*.58,dt*1.42)
       const bend=path.pose(a.distance+9).yaw-p.yaw
       const curve=abs(atan2(sin(bend),cos(bend)))
       const speed=a.cruise*(1-.77*a.yielding)*(1-.43*clamp(curve))
       a.target=min(speed,max(0,(gap-7.8)*.73))
       a.room=max(0,gap-7.7)
     }
     for(const a of stream){
       const {car,index}=a
       car.speed+=clamp(a.target-car.speed,-dt*4.8,dt*2.03)
       a.distance=mod(a.distance+min(a.room,car.speed*dt),path.length)
       const p=path.pose(a.distance),offset=p.side*a.yielding
       car.x=p.x+cos(p.yaw)*offset
       car.z=p.z+sin(p.yaw)*offset
       car.yaw=p.yaw
       matrix.makeRotationY(-car.yaw).setPosition(car.x,.014,car.z)
       models[index%styles.length].setMatrixAt(Math.floor(index/styles.length),matrix)
     }
   }
   for(const model of models)model.instanceMatrix.needsUpdate=true
 }
 update(0)
 return {root,cars,update}
}
