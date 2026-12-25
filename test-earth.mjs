import assert from 'node:assert/strict'
import {SandField} from './src/earth.js'
import {machines,makeMachine} from './src/machines.js'
import {spawnState,Controls,move,workControls,excavate} from './src/drive.js'
import {Pit,pitLevel,quarry} from './src/quarry.js'
import {bank,world as coords,duneHeight} from './src/dunes.js'
import {dispose} from './src/terrain.js'

const noop=()=>{}
function conserved(v,sim){
 const error=Math.abs(sim.total()-v)
 assert(error<1e-6,'unaccounted volume '+error)
}
function rig(spec,hz=60){
 const world=quarry(),c=new Controls(),dt=1/hz
 let model=makeMachine(spec),s=spawnState(pitLevel,spec)
 const job=new Pit(pitLevel,world,s,model,noop,true),soil=job.soil
 const initial=soil.total()
 const step=(keys='',duration=dt)=>{
   c.keys=new Set([...keys].map(k=>'Key'+k))
   for(let i=0;i<Math.round(duration*hz);i++){
     const k=c.read(dt)
     s.time+=dt;workControls(s,k,dt);excavate(s,k,dt,model);job.arms(dt)
     move(s,k,world,dt,null,false,noop)
     model.root.position.set(s.x,s.y,s.z);model.root.rotation.set(s.pitch,-s.yaw,s.roll,'YXZ')
     model.update(dt,s);job.update(dt,k)
     assert.ok(Number.isFinite(s.x+s.y+s.z+soil.moved+soil.air.volume))
   }
   conserved(initial,soil)
 }
 step()
 return {step,s,job,soil,world,initial,close:()=>[model.root,job.root,world.group].forEach(dispose)}
}

const test=new SandField({n:48,dx:.1,base:()=>0})
test.put(0,0,.023)
const peak=test.sample(0,0)
for(let i=0;i<220;i++)test.relax(1/60)
assert(test.sample(0,0)<peak*.15&&test.sample(.2,0)>0)
assert(Math.abs(test.volume()-.023)<1e-10)
assert(test.sample(0,0)-test.sample(.1,0)<.069)
console.log('PASS downhill settling and repose limit')
for(const spec of machines){
 const {step,s,job,world,soil,initial,close}=rig(spec)
 const f=world.field
 assert(f.sample(51,9.4)>1 && f.sample(68,-10)>9)
 if(spec===machines[0]){
   assert.equal(f.n*f.dx,252)
   assert.equal(world.limit,120)
   assert(f.sample(-10,-52)<world.water.position.y-4.2)
   assert.equal(bank(0,1)-bank(0,-1),25)
   for(let u=-50;u<=50;u+=.5)for(const sign of [-1,1]){
     const [x,z]=coords(u,bank(u,sign))
     assert(Math.abs(duneHeight(x,z)-world.water.position.y)<.045,'waterline gap')
     if(Math.abs(u)<48)assert(f.sample(x,z+sign*.75)>world.water.position.y)
   }
   for(const [u,v] of [[-40,19.63],[-34,43],[0,11],[0,-28]]){
     const [x,z]=coords(u,v)
     assert.equal(f.sample(x,z),f.sample(x,z,f.bed),'unprotected foundation')
   }
   // Detect seams in the height function, in particular the two horns.
   let peak=0,steepest=0
   for(let j=4;j<f.n-4;j+=3)for(let i=4;i<f.n-4;i+=3){
     const k=i+j*(f.n+1)
     peak=Math.max(peak,f.y[k])
     steepest=Math.max(steepest,Math.hypot(f.y[k]-f.y[k+1],f.y[k]-f.y[k+f.n+1])/f.dx)
   }
   assert(peak>40&&steepest<.68,'unexpected cliff or missing dune')
   for(let i=0;i<4;i++)for(let t=-126;t<=126;t+=2){
     const x=i<2?126*(i?1:-1):t,z=i<2?t:126*(i===2?1:-1)
     assert(Math.abs(world.height(x,z)-world.height(x*1.00002,z*1.00002))<.02)
   }
   console.log('PASS spring, dune crests, continuous perimeter, peak',peak.toFixed(1),'m')
 }
 const before=f.y.slice()
 step('',.45)
 assert.deepEqual(before,f.y,'idle machine moved sand')
 if(spec.type==='digger'){
   job.startDig();step('',2.5)
   console.log(spec.id,'bucket L',Math.round(soil.payload.volume*1000),'net cut L',Math.round((initial-f.volume())*1000))
   assert(soil.payload.volume>soil.payload.capacity*.38)
   const filled=soil.payload.volume
   step('D',1.15);step('',.34)
   assert(soil.payload.volume>filled*.8)
   const atRest=f.volume()
   job.startDig();step('',.89)
   assert(soil.air.volume>0,'sand never in free fall')
   step('',1.6)
   assert(soil.payload.volume<1e-7&&soil.air.volume===0&&f.volume()>atRest+.025)
   const at=(x,z)=>f.sample(x,z)-f.sample(x,z,before)
   assert(at(51.2,9.4)<-.009||at(51.2,9.7)<-.009,'no trench')
   assert(f.y.some((h,k)=>h-before[k]>.035&&k%(f.n+1)>f.n/2+10),'no new pile')
   // An open bucket in mid-air cannot acquire a load.
   s.boom=1;s.curl=1;s.joints=null;step('',.4)
   assert.equal(soil.payload.volume,0)
 }else{
   step('W',2.2);step('',.2)
   console.log(spec.id,'pushed m³',soil.moved.toFixed(3),'at',s.z.toFixed(2))
   assert(soil.moved>.25)
   assert(f.y.some((h,k)=>h-before[k]>.11),'no windrow')
   assert(f.y.some((h,k)=>h-before[k]<-.06),'no blade cut')
   step('S',1.4);step('K',1);step('',.25)
   const base=soil.moved
   step('W',.54)
   assert.equal(s.blade,1)
   assert(soil.moved-base<.01,'raised blade cut the ground')
 }
 close()
}
for(const rate of [30,120]){
 const {step,job,soil,close}=rig(machines[3],rate)
 job.startDig();step('',2.5)
 assert(soil.payload.volume>.055)
 step('D',1.1);step('',.3);job.startDig();step('',2.25)
 assert(soil.payload.volume===0&&soil.air.volume===0)
 console.log('PASS conserved scrape, swing and unload at',rate,'Hz')
 close()
}
