import {CatmullRomCurve3,Vector3} from 'three'

// Both directions start with space for the full grid and chase camera.
// Centerline positions are arc-length sampled. Signed offsets are positive right.
const circuits=[
 {name:'海风环湾',tag:'长直道 · 高速弯',points:[
   [-80,20],[-80,-35],[-68,-69],[-29,-79],[8,-59],[43,-62],[81,-48],
   [88,-9],[60,21],[53,54],[34,77],[-12,74],[-52,82],[-77,62]
 ]},
 {name:'松林九曲',tag:'回头弯 · 连续变向',points:[
   [-92,24],[-92,-33],[-77,-77],[-37,-89],[-10,-62],[-11,-19],[11,-1],
   [35,-22],[40,-62],[63,-84],[92,-69],[101,-16],[80,24],[86,63],
   [58,88],[22,64],[-16,48],[-53,74],[-82,72],[-92,51]
 ]}
]
export const courses=circuits.map(({name,tag})=>({name,tag}))
export function circuit(index=0){
 const spec=circuits[index]
 const path=new CatmullRomCurve3(spec.points.map(([x,z])=>new Vector3(x,0,z)),true)
 path.arcLengthDivisions=4096
 const length=path.getLength(),n=Math.ceil(length*3),step=length/n
 const raw=path.getSpacedPoints(n)
 // Ease the tightest hairpins so even the inside kerb has a turning radius.
 const nodes=index?raw.map((p,i)=>{
   const point=new Vector3()
   for(let j=-24;j<=24;j++)point.addScaledVector(raw[(n+i+j)%n],(25-Math.abs(j))/625)
   return point
 }):raw
 const samples=nodes.map((p,i)=>{
   const prev=nodes[(i+n-1)%n],next=nodes[(i+1)%n]
   const yaw=Math.atan2(next.x-prev.x,prev.z-next.z)
   return {x:p.x,z:p.z,yaw}
 })
 const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
 for(let i=0;i<=n;i++){
   samples[i].curve=delta(samples[(i+n-4)%n].yaw,samples[(i+4)%n].yaw)/(step*8)
 }
 function at(distance,lane=0){
   let v=distance/step%n
   if(v<0)v+=n
   if(v>=n)v=0
   const i=Math.floor(v),a=samples[i],b=samples[i+1],k=v-i
   const yaw=a.yaw+delta(a.yaw,b.yaw)*k
   return {x:a.x+(b.x-a.x)*k+lane*Math.cos(yaw),z:a.z+(b.z-a.z)*k+lane*Math.sin(yaw),
     y:0,yaw,curve:a.curve+(b.curve-a.curve)*k}
 }
 const pads=(index?[[.085,2.5],[.213,-2.4],[.394,2.2],[.59,-2.2],[.79,1.9],[.942,0]]
                     :[[.08,2.5],[.3,-2.4],[.485,2.4],[.679,0],[.876,-2.5]])
   .map(([part,lane])=>({distance:length*part,lane}))
 return {index,...courses[index],at,length,halfWidth:7,pads}
}
