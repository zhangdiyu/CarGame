import * as T from 'three'
import {spawnState} from './drive.js'
import {finishCar} from './natural.js'
import {Race} from './racing.js'
import {raceVisuals} from './raceVisuals.js'
import {Dispatch} from './dispatch.js'
import {district} from './district.js'
import {responseSite} from './responseSite.js'
import {traffic} from './traffic.js'

export const raceLevel={mode:'race',theme:'coast',name:'救护车杯',type:'med',weather:'sun',points:[[0,0],[0,-1]]}
export function grid(track,family,car,difficulty,skin,shadow){
 // Cross-series grid. Never spawn the player's model a second time.
 const i=family.indexOf(car),picks=[0,2,7,12,15,21].map(d=>family[(i+d)%family.length])
 const states=picks.map(spec=>Object.assign(spawnState(raceLevel,spec),{spec}))
 const race=new Race(track,states,difficulty)
 race.mode='race';race.level=raceLevel
 const root=race.root=new T.Group()
 const rivals=picks.slice(1).map(spec=>{
   const model=skin(spec)
   finishCar(model.root)
   const shade=shadow.clone()
   shade.material=shade.material.clone()
   shade.material.map=shadow.material.map.clone()
   shade.geometry=shade.geometry.clone()
   shade.material.map.needsUpdate=true
   shade.position.y=.032
   model.root.add(shade)
   root.add(model.root)
   return model
 })
 const effects=raceVisuals(track,states)
 root.add(effects.root)
 race.sync=dt=>{
   rivals.forEach((model,j)=>{
     const r=states[j+1],p=states[0]
     model.root.visible=(r.x-p.x)**2+(r.z-p.z)**2<134**2
     if(!model.root.visible)return
     model.root.position.set(r.x,r.y,r.z)
     model.root.rotation.set(r.pitch,-r.yaw,r.roll,'YXZ')
     model.update(dt,r)
   })
   effects.update(dt)
 }
 race.sync(0)
 return race
}

// World-space route beacons. Reuse the same meshes through re-routing,
// event changes and dispatch cancellation.
function routeMarkers(root){
 const ring=new T.Mesh(new T.RingGeometry(3.1,3.42,60).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({color:0x60f3de,transparent:true,opacity:.85,depthWrite:false}))
 const arrow=new T.Shape()
 arrow.moveTo(-.91,.65);arrow.lineTo(0,-.18);arrow.lineTo(.91,.65)
 arrow.lineTo(.91,.08);arrow.lineTo(0,-.85);arrow.lineTo(-.91,.08)
 const geo=new T.ShapeGeometry(arrow).rotateX(Math.PI/2)
 const turns=new T.InstancedMesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x22dfc3,transparent:true,opacity:.86,depthWrite:false}),16)
 turns.frustumCulled=false
 root.add(ring,turns)
 const stamp=new T.Object3D()
 return mission=>{
   ring.visible=mission.active;turns.count=0
   if(!mission.active)return
   const [x,z]=mission.stop[1]
   ring.position.set(x,.065,z)
   ring.scale.setScalar(1+.06*Math.sin(mission.s.time*5))
   const {points}=mission.route
   let offset=6
   for(let i=1;i<points.length&&turns.count<16;i++){
     const [a,b]=points[i-1],u=points[i][0]-a,v=points[i][1]-b,len=Math.hypot(u,v)
     while(offset<len&&turns.count<16){
       stamp.position.set(a+u*offset/len,.068,b+v*offset/len)
       stamp.rotation.y=-Math.atan2(u,-v)
       stamp.updateMatrix();turns.setMatrixAt(turns.count++,stamp.matrix);offset+=9
     }
     offset-=len
   }
   turns.instanceMatrix.needsUpdate=true
 }
}
export function patrol(s,w,notify,index){
 w.limit=1200
 const job=new Dispatch(s,w,notify,index)
 job.root=new T.Group()
 const sync=routeMarkers(job.root),flow=job.flow=traffic(district)
 const site=responseSite()
 job.root.add(flow.root,site.root)
 job.sync=dt=>{
   flow.update(dt,s);sync(job)
   site.update(job)
 }
 job.sync(0)
 return job
}
