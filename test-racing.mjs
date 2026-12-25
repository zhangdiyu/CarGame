// No graphics context. Drive the same simulation that the game renders.
import assert from 'node:assert/strict'
import {Race} from './src/racing.js'
import {circuit,courses} from './src/circuit.js'

const tracks=courses.map((_,i)=>circuit(i))
const grid=()=>Array.from({length:6},()=>({}))
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,[a,b].join(' != '))
function launch(states=[{}],track=tracks[0]){
 const race=new Race(track,states)
 const start=states[0].distance
 race.tick(3,{up:1})
 assert.equal(race.countdown,0)
 assert.equal(race.elapsed,0)
 assert.equal(states[0].distance,start)
 return race
}

// Taps arriving faster than the simulation must be spent exactly once.
{
 const race=launch(),[s]=race.states
 s.energy=1
 race.tick(1/240,{ok:true})
 race.tick(1/240,{up:1})
 assert.equal(s.energy,0)
 near(s.boost,1.8)
 race.tick(1,{up:1})
 const start=s.speed
 race.tick(.5,{up:1,brake:true,right:1})
 assert(s.drifting&&s.slide>.2&&s.lane>0&&s.energy>0)
 race.tick(1/60,{up:1})
 assert(!s.drifting&&s.boost>0)
 race.tick(.7,{brake:true})
 assert(s.speed<start)
 race.tick(1,{up:-1})
 assert(s.wrongWay&&s.speed<0)
 const {distance,energy}=s
 race.reset()
 assert.equal(s.speed,0)
 assert.equal(s.distance,distance)
 assert.equal(s.energy,energy)
 assert.equal(s.lapTimes.length,0)
}
{
 const race=launch(),[s]=race.states
 race.tick(1.3,{rt:1})
 race.tick(.53,{rt:1,lx:-1,brake:true})
 assert(s.drifting&&!s.boost)
 race.tick(.03,{rt:1})
 assert(s.boost>0)
 const manual=launch(),car=manual.states[0]
 manual.tick(1.8,{up:1},false)
 manual.tick(.26,{up:1,right:1},false)
 assert(car.heading>.18)
 manual.tick(.54,{up:1,right:1},false)
 assert(car.hit>0&&car.lane<=manual.track.halfWidth-1)
}
{
 const track=tracks[0],pad=track.pads[0],s={}
 const race=launch([s])
 Object.assign(s,{distance:pad.distance-3,lane:pad.lane,speed:12})
 race.tick(1/60,{up:1})
 assert(s.pad>0&&s.boost>0&&s.energy>.45)
 const earned=s.energy
 race.reset()
 Object.assign(s,{distance:pad.distance-3,lane:pad.lane,speed:12})
 race.tick(1/60,{up:1})
 assert(!s.pad&&s.energy===earned)
 const a={},b={},duel=launch([a,b])
 Object.assign(a,{distance:track.length-7,speed:20,lane:1})
 Object.assign(b,{distance:3,speed:16,lane:1})
 duel.tick(1/60,{up:1})
 assert(a.draft&&a.energy>.45)
 a.distance=track.length-1
 duel.tick(1/60,{up:1})
 assert(a.hit>0&&b.hit>0&&a.speed<20)
 assert(a.rank===1&&b.rank===2)
}
console.log('PASS race start, dual-input drift and exit boost, nitro, slipstream, pads and contact')

// A vehicle's four performance multipliers affect distinct manoeuvres.
{
 const fast={tune:{accel:1.07,speed:1.07,grip:1.07,boost:1.07}},slow={tune:{accel:.93,speed:.93,grip:.93,boost:.93}}
 const a=launch([fast]),b=launch([slow])
 const both=(dt,k)=>{a.tick(dt,k,false);b.tick(dt,k,false)}
 both(1,{up:1})
 assert(fast.speed>slow.speed)
 both(2,{up:1})
 near(fast.speed,24*1.07);near(slow.speed,24*.93)
 for(const s of [fast,slow])Object.assign(s,{distance:0,speed:12,lane:0,energy:1,heading:0})
 both(.17,{up:1,right:1,ok:true})
 assert(fast.boost>slow.boost&&fast.heading>slow.heading)
}

// Crossing the start line, reversing and crossing again cannot award a lap.
{
 const race=launch(),[s]=race.states
 const cross=d=>{
   Object.assign(s,{distance:d-.08,speed:8})
   race.tick(.03,{up:1})
 }
 cross(0);assert.equal(s.lapTimes.length,0)
 cross(race.track.length);assert.equal(s.lapTimes.length,1)
 race.tick(1.2,{up:-1});assert(s.distance<race.track.length)
 cross(race.track.length);assert.equal(s.lapTimes.length,1)
}
function replay(hz){
 const race=launch(grid())
 for(let f=0;f<hz*12;f++)
   race.tick(1/hz,{up:1,right:f>=3*hz&&f<4*hz?1:0,brake:f>=3*hz&&f<4*hz,ok:f===5*hz})
 return race.states
}
assert.deepEqual(replay(30),replay(120))
console.log('PASS independent tuning, lap guards, identical 30 and 120 Hz simulation')

// Isolate a pass on an empty straight with no speed pads. The leader
// stays at 22 m/s. The pursuing AI must charge by drafting, spend nitro
// and clear the leader sideways before it can take first place.
{
 const straight={length:500,halfWidth:7,pads:[],
   at:(d,lane=0)=>({x:lane,y:0,z:-d,yaw:0,curve:0})}
 const player={},ai={},race=launch([player,ai],straight)
 Object.assign(player,{distance:12,lane:0,speed:22})
 Object.assign(ai,{distance:0,lane:0,speed:22,energy:.91})
 let charged=false,spent=false,passed=false
 for(let frame=0;frame<180;frame++){
   race.tick(1/60,{rt:22/24})
   near(player.speed,22)
   assert(!ai.hit&&!player.hit)
   if(ai.energy>.99&&ai.draft)charged=true
   if(charged&&ai.energy<.02&&ai.boost>1)spent=true
   if(ai.rank===1){
     assert(spent&&Math.abs(ai.lane-player.lane)>2)
     passed=true;break
   }
 }
 assert(passed)

 // A lapped driver may be parked at the exit. Force a bumper-to-bumper
 // stop and verify that the AI can back away and find room to drive past.
 const stopped={},blocked={},jam=launch([stopped,blocked],straight)
 Object.assign(stopped,{distance:12,lane:0})
 Object.assign(blocked,{distance:straight.length+7.65,lane:0})
 let backedUp=false
 for(let frame=0;frame<360;frame++){
   jam.tick(1/60)
   if(blocked.speed<-1)backedUp=true
 }
 assert(backedUp&&blocked.distance>straight.length+stopped.distance)
}
console.log('PASS AI drafts, deploys nitro, changes lanes to pass cleanly and clears a blockage')

for(const track of tracks){
 const finish=[]
 for(let difficulty=0;difficulty<3;difficulty++){
   const cars=grid(),player=cars[0],race=new Race(track,cars,difficulty)
   let previous=cars.slice(1).sort((a,b)=>a.rank-b.rank)
   let overtakes=0,aiPad=false,aiDrift=false
   // Pure acceleration exercises assist and gives every bot a chance to pass.
   while(!race.finished&&race.elapsed<180){
     race.tick(1/30,{up:1})
     const ai=race.order.filter(s=>s!==player)
     if(ai.some((s,i)=>s!==previous[i]))overtakes++
     aiPad||=ai.some(s=>s.pad>0)
     aiDrift||=ai.some(s=>s.drifting)
     previous=ai
   }
   assert(race.finished&&aiPad&&aiDrift&&overtakes>0)
   assert.deepEqual(race.order.map(s=>s.rank),[1,2,3,4,5,6])
   assert.equal(player.lapTimes.length,3)
   near(player.finishTime,player.lapTimes.reduce((a,b)=>a+b,0))
   for(const s of race.states){
     assert(Number.isFinite(s.x+s.z+s.speed+s.yaw))
     assert(Math.abs(s.lane)<track.halfWidth)
     assert(s.energy>=0&&s.energy<=1)
   }
   const time=race.elapsed
   race.tick(1,{up:1});race.reset()
   assert.equal(race.elapsed,time)
   finish.push(player.rank)
 }
 assert(finish[0]<finish[2])
 // Read the bend six metres ahead and use normal player inputs. An
 // earlier drift and timely nitro use must make challenge races winnable.
 const skilled=[]
 for(const difficulty of [1,2]){
   const cars=grid(),s=cars[0],race=new Race(track,cars,difficulty)
   while(!race.finished&&race.elapsed<180){
     const curve=track.at(s.distance+6).curve
     const turn=Math.abs(curve)>.012?Math.sign(curve):0
     race.tick(1/60,{up:1,right:turn,brake:!!turn,ok:s.energy===1&&!s.boost})
   }
   assert(race.finished)
   assert.equal(s.rank,1)
   skilled.push(s.finishTime.toFixed(2))
 }
 console.log('PASS',track.name,'three laps, assisted places',finish,'wins on standard and challenge',skilled)
}
