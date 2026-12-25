// Check the meshes actually used by the offline game, not the simplified
// map envelopes. This checks playability and metre units, not survey accuracy.
import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {district,frame,toCampus} from './src/district.js'
import {shanghai} from './src/shanghai.js'
import {nearest,calls} from './src/dispatch.js'
const origin=frame(0,0),diagonal=frame(3,4)
assert(Math.abs(Math.hypot(diagonal[0]-origin[0],diagonal[1]-origin[1])-5)<1e-8)
assert.equal(nearest(district.hospital).e.road.name,'斜土路')
assert.equal(calls.filter(c=>c.stops.some(([,p])=>p===district.hospital)).length,3)
const [gateU,gateV]=toCampus(...district.hospital)
assert(Math.abs(gateU-59)<.25&&Math.abs(gateV-362)<.5)
const world=shanghai(district)
const solids=world.group.children.filter(o=>/^Xuhui (shell|detail|glass|clearGlass|walls|flats)$/.test(o.name))
const layers=new Set()
for(const mesh of solids){
 layers.add(mesh.name.slice(6))
 const {position,normal,uv}=mesh.geometry.attributes
 for(const a of [position,normal,uv])assert(a.array.every(Number.isFinite),mesh.name)
 const p=position.array
 for(let i=0;i<p.length;i+=3){
   if(p[i+1]>.4&&p[i+1]<5){
     const x=p[i],z=p[i+2],[u,v]=toCampus(x,z)
     if(u< -215||u>280||v< -85||v>370)continue
     const {e,d}=nearest([x,z])
     assert(d>=e.road.width/2-.05,mesh.name+' intrudes into '+e.road.name+' at '+[u,v])
   }
 }
}
assert.equal(layers.size,6)
const point=(u,v,h)=>{const [x,z]=frame(u,v);return new Vector3(x,h,z)}
for(const [u,v] of [[-131,-2],[0,211],[-3,281]]){
 const road=point(u,v,1),cam=point(u,v,22)
 world.clearCamera(cam,road,road)
 assert(cam.y>4&&cam.y<5.6)
 // The deck has outward normals, so probe it from underneath.
 const ray=new Raycaster(road,new Vector3(0,1,0),0,10)
 const hit=ray.intersectObjects(solids,false)[0]
 assert(hit&&hit.point.y>6&&hit.point.y<7,'bridge deck missing at '+[u,v])
}
const open=point(0,174,22)
world.clearCamera(open,point(0,174,1),point(0,174,1))
assert.equal(open.y,22)
console.log('PASS hospital road clearance, finite geometry, three bridge decks and high-camera clearance')
