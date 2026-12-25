import {Texture} from 'three'
import {tex} from './src/natural.js'
import assert from 'node:assert/strict'
import {courier,makeCourier} from './src/courier.js'
import {chinese,makeCN} from './src/chinese.js'
import {american,makeUSA} from './src/american.js'
import {levels} from './src/levels.js'
import {landscape,route,V,dispose,homeMap} from './src/terrain.js'
import {machines,makeMachine} from './src/machines.js'
import {fleet,makeFleet} from './src/fleet.js'
import {Mission} from './src/mission.js'
import {Controls,spawnState,move,workControls,excavate} from './src/drive.js'
import {makeSurprises} from './src/surprises.js'
const noop=()=>{}, ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop}),getImageData:()=>({data:new Uint8Array(1)})},{get:(o,k)=>o[k]||noop})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
// Enable the full natural forest and its actual collision layout.
for(const id of ['loam','bark','moss','canopy'])tex[id]=new Texture()
const models=[...american,...chinese,...fleet,...machines,courier]
assert.equal(new Set(models.map(o=>o.id)).size,39)
assert.equal(models.filter(o=>o.type==='med').length,24)
const mk=spec=>spec.type==='post'?makeCourier(spec):machines.includes(spec)?makeMachine(spec):american.includes(spec)?makeUSA(spec):chinese.includes(spec)?makeCN(spec):makeFleet(spec)
for(let spec of models){
  let m=mk(spec);m.update(.02,{lights:true,time:1,action:1,steer:.8,speed:4})
  m.root.updateMatrixWorld(true)
  m.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  dispose(m.root)
}
let failures=0,nRuns=0
for(let l of levels){
 let w=landscape(l)
 let easter=makeSurprises(l,w.height)
 let minY=Math.min(...w.path.map(p=>w.height(p.x,p.z)))
 assert(minY>-1.15)
 for(let type of models.filter(a=>a.type===l.type)){
  let model=mk(type),s=spawnState(l,type),events=[],mission=new Mission(l,w,s,model,(id)=>events.push(id)),control=new Controls(),h=1/60
  function tick(press){
   let pad={axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({value:+(i===7&&s.type!=='digger'||i===0&&(s.type==='fire'||(s.type==='digger'&&!!press)))}))}
   let k=control.read(h,pad)
   if(k.ok&&s.type==='digger')mission.startDig()
   s.time+=h
   workControls(s,k,h);excavate(s,k,h,model);mission.arms(h)
   move(s,k,w,h,mission.steering(),true,noop)
   model.root.position.set(s.x,s.y,s.z);model.root.rotation.set(s.pitch,-s.yaw,s.roll,'YXZ')
   model.update(h,s);mission.update(h,k)
   if(type===models.find(a=>a.type===s.type))easter.update(h,{...s,horn:s.time%.96<.45})
   assert(Number.isFinite(s.x+s.y+s.z+s.speed))
  }
  for(let t=0;!mission.finished&&t<60*28;t++)tick(t%154===0)
  nRuns++
  if(!mission.finished){failures++;console.log('FAIL',l.mode,type.id,s.x.toFixed(2),s.z.toFixed(2),mission.progress,s.speed,model.tip?.getWorldPosition(V()),events.slice(-5))}
  else if(type===models.find(a=>a.type===s.type))console.log('OK',l.mode,type.id,s.time.toFixed(2),mission.found,'acorns')
  dispose(model.root);dispose(mission.root)
 }
 dispose(easter.root);dispose(w.group)
}
console.log(nRuns,'journeys;',failures,'failures')
assert.equal(failures,0)
assert.equal(nRuns,101)
