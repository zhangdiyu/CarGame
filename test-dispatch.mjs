// Drive the Shanghai dispatch loop with the same keyboard and gamepad
// decoder as the application, including seconds spent waiting at a stop.
import assert from 'node:assert/strict'
import {district} from './src/district.js'
import {Dispatch,calls,navigation,nearest,patrolLevel} from './src/dispatch.js'
import {Controls,spawnState,wrap} from './src/drive.js'
import {traffic} from './src/traffic.js'

const world={surface:()=> 'street',height:()=>0,colliders:[],limit:1200}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const position=s=>[s.x,s.z]
const vertices=new Set(district.roads.flatMap(road=>road.points))
const starts=[...vertices]
for(const road of district.roads){
 for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i]
   starts.push([(a[0]+b[0])/2,(a[1]+b[1])/2])
 }
}
const stops=calls.flatMap(call=>call.stops)
for(const [,goal] of stops){
 const path=navigation(goal)
 for(const start of starts){
   const {points,metres}=path(start)
   assert.deepEqual(points.at(-1),goal)
   assert(Number.isFinite(metres)&&metres>=distance(start,goal)-1e-6)
   const length=points.slice(1).reduce((d,p,i)=>d+distance(points[i],p),0)
   assert(Math.abs(length-metres)<1e-6)
 }
}
console.log('PASS',vertices.size,'road nodes and all edge midpoints connected to',stops.length,'dispatch stops')

function setup(index=0,hz=60,id='us1',cars=false){
 const s=spawnState(patrolLevel,{type:'med',id})
 const controls=new Controls(),messages=[],dt=1/hz
 const job=new Dispatch(s,world,(text,bump)=>messages.push({text,bump}),index)
 const flow=cars?traffic(district):null
 function step(pad,assist=true){
   const k=controls.read(dt,pad),prev=position(s)
   if(k.lights)s.siren=!s.siren
   job.tick(dt,k,assist,flow?.cars)
   flow?.update(dt,s)
   assert(Number.isFinite(s.yaw+s.speed+s.x+s.z))
   assert(distance(position(s),prev)<=18*dt+1e-6,'unexpected jump near '+prev.join(','))
   if(job.active)assert(Number.isFinite(job.route.metres))
 }
 return {s,step,job,messages,controls,dt}
}
function button(index,value=1){
 const buttons=Array.from({length:17},(_,i)=>({value:i===index?value:0}))
 return {buttons,axes:[0,0,0,0]}
}

{
 const {job,s,step,controls}=setup()
 controls.taps.add('KeyY');step()
 assert.equal(job.index,1)
 step(button(0));assert(job.active)
 step(button(2));assert(job.active&&job.index===1)
 step(button(7,.3));assert(s.gas>0&&s.gas<=.3)
 step(button(3));assert(!job.active&&job.index===2&&job.count===0)
 controls.keys.add('KeyW')
 controls.taps.add('Space')
 for(let n=0;n<80;n++)step()
 controls.keys.add('KeyA');controls.keys.add('ShiftLeft')
 const yaw=s.yaw
 for(let n=0;n<12;n++)step()
 assert(s.steer<-.5&&wrap(s.yaw-yaw)<-.05&&s.assistDelay>0&&s.gas===0)
 controls.keys.clear();controls.keys.add('KeyS')
 for(let n=0;n<90;n++)step()
 assert(s.speed<0)
 job.reset()
 assert(job.active&&s.speed===0&&nearest(position(s)).d<1e-6)
}

// Stay in the outside lane of Fenglin Road across the narrower
// Yixueyuan intersection. The closest centreline switches, but the asphalt stays continuous.
{
 const {job,s,step,controls}=setup()
 const yaw=Math.atan2(31,-69),x=Math.sin(yaw),z=-Math.cos(yaw)
 Object.assign(s,{x:-8*x-5.5*z,z:-8*z+5.5*x,yaw,speed:15})
 controls.keys.add('KeyW')
 let crossed=false
 for(let i=0;i<60;i++){
   step(undefined,false)
   crossed||=job.street==='医学院路'
   assert(Math.abs(-z*s.x+x*s.z-5.5)<1e-6)
 }
 assert(crossed)
}
console.log('PASS gamepad orders and partial throttle, manual steering override, reverse and junction continuity')

// Approach the Xiaomuqiao turn from Yixueyuan. A car coming out of
// the bend is still clear of our lane at first, but crosses it during
// braking. The same car travelling away should not cause a slowdown.
{
 function approach(cars){
   const {job,s,controls,dt}=setup(4,120)
   Object.assign(s,{x:241.11,z:-102.56,yaw:-1.96,speed:13.8})
   job.pin(district.hospital)
   controls.keys.add('KeyW')
   job.tick(dt,controls.read(dt),true,cars)
   return s.gas
 }
 const car={x:232.53,z:-91.59,yaw:-.54,speed:1.43}
 const free=approach([])
 assert(approach([car])<free-.1)
 assert.equal(approach([{...car,yaw:car.yaw+Math.PI}]),free)
}
console.log('PASS advance braking for crossing traffic at Xiaomuqiao Rd')

// Leave the accelerator down throughout each job, including hand-offs,
// hairpins and return legs. A new order still requires deliberate acceptance.
for(const hz of [30,120]){
 const {job,step,s,controls,messages}=setup(0,hz,'us1',true)
 controls.keys.add('KeyW');controls.taps.add('KeyF')
 let transfers=0,previous=0
 while(job.count<calls.length&&s.time<600){
   if(!job.active)controls.taps.add('Space')
   const stage=job.stage
   step()
   if(job.stage!==stage||job.count!==previous){
     assert(distance(position(s),calls[previous].stops[stage][1])<=7)
     assert(Math.abs(s.speed)<.85)
     if(job.active)assert(s.load>0)
     else assert.equal(s.load,0)
     transfers++;previous=job.count
   }
 }
 assert.equal(transfers,stops.length)
 assert.equal(job.count,calls.length)
 assert(!job.active&&job.index===0&&s.siren)
 assert(!messages.some(m=>m.bump))
 assert.equal(job.points,540)
 console.log('PASS',hz,'Hz, continuous throttle with traffic, five jobs and',job.points,'points in',s.time.toFixed(1),'s')
}

// A hard stop while carrying a patient reduces the final score. An overdue
// delivery still earns its comfort score, without the on-time bonus.
{
 const {s,step,controls,job}=setup()
 controls.keys.add('KeyW');controls.taps.add('Space')
 while((!s.load||s.speed<12)&&s.time<45)step()
 assert(s.load&&s.speed>=12)
 controls.keys.add('ShiftLeft')
 for(let n=0;n<18;n++)step()
 assert(job.comfort<100&&job.comfort>0)
 controls.keys.delete('ShiftLeft')
 while(!job.count&&s.time<80)step()
 assert(job.count===1&&job.points>0&&job.points<100)
}
{
 const {job,step,s,controls,messages}=setup(1,30)
 controls.taps.add('Space')
 while(s.time<=job.call.limit+1)step()
 assert(job.active&&job.clock>job.call.limit&&job.points===0)
 controls.keys.add('KeyW')
 while(!job.count&&s.time<280)step()
 assert(job.count===1&&job.points===100)
 assert.match(messages.at(-1).text,/超时送达/)
}
console.log('PASS hard-braking comfort penalty and overdue cold-chain scoring')

// Free navigation projects the click to a road segment, with neither a
// new dispatch nor credit for a patient transfer.
{
 const {job,controls,s,step}=setup(0,60,'cn1',true)
 assert(job.pin([119,-34]))
 assert(job.pin([156,-70]))
 const end=job.stop[1]
 assert(distance(end,[156,-70])<4)
 controls.keys.add('KeyW');controls.taps.add('KeyF')
 for(let t=0;job.active&&t<90*60;t++)step()
 assert(!job.active&&distance(position(s),end)<7)
 assert.equal(job.index,0);assert.equal(job.count,0);assert.equal(job.points,0)
 job.action();assert.equal(job.pin([1,2]),false)
 assert.equal(job.call,calls[0])
 console.log('PASS free navigation to arbitrary point, replanning and active dispatch lock')
}
