// Run with node test-rig.mjs. No renderer, physical pad or browser required.
// Exercise the input boundary rather than assigning angles, positions or loads.
import assert from 'node:assert/strict'
import {levels} from './src/levels.js'
import {landscape, V, dispose} from './src/terrain.js'
import {Controls, spawnState, workControls, move, excavate} from './src/drive.js'
import {machines, makeMachine} from './src/machines.js'
import {Mission} from './src/mission.js'

const noop=()=>{}
const context=new Proxy({
  createRadialGradient:()=>({addColorStop:noop}),
  getImageData:()=>({data:new Uint8Array(1)})
},{get:(target,key)=>target[key]??noop})
globalThis.document={createElement:()=>({getContext:()=>context})}

const dt=1/60
const level=levels.find(l=>l.mode==='dig')
const world=landscape(level)
const diggers=machines.filter(m=>m.type==='digger')
assert.equal(diggers.length,3)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`expected ${b}, got ${a}`)

// Standard Gamepad API. Y is negative away from the operator. LB/RB reverse
// their respective tracks, LT/RT drive them forward.
function padFor(keys){
  const pressed=k=>Number(keys.includes(k))
  const axes=[pressed('D')-pressed('A'),pressed('S')-pressed('W'),
              pressed('L')-pressed('J'),pressed('K')-pressed('I')]
  const buttons=Array.from({length:17},(_,i)=>{
    const value=i>=4&&i<=7?pressed('ZCQE'[i-4]):0
    return {value,pressed:!!value}
  })
  return {mapping:'standard',axes,buttons}
}

function rig(spec,device){
  const controls=new Controls(),events=[]
  const state=spawnState(level,spec)
  state.y=world.height(state.x,state.z)
  assert.equal(state.work,true)
  const model=makeMachine(spec)
  const mission=new Mission(level,world,state,model,id=>events.push(id))
  const point=V()
  const belts=model.root.children.filter(node=>node.isInstancedMesh)
  assert.equal(belts.length,2)
  belts.sort((a,b)=>a.instanceMatrix.array[12]-b.instanceMatrix.array[12])
  globalThis.window=new EventTarget()
  controls.attach(noop)
  let held=''
  function input(keys){
    if(device==='gamepad')return padFor(keys)
    for(const key of new Set(held+keys)){
      if(held.includes(key)===keys.includes(key))continue
      const event=new Event(keys.includes(key)?'keydown':'keyup',{cancelable:true})
      window.dispatchEvent(Object.assign(event,{code:'Key'+key,repeat:false}))
    }
    held=keys
  }
  function run(keys,frames){
    const pad=input(keys)
    for(let frame=0;frame<frames;frame++){
      const k=controls.read(dt,pad)
      assert.ok(!k.ok&&!k.do&&!k.mode&&!k.reset,'manual work only')
      state.time+=dt
      workControls(state,k,dt)
      excavate(state,k,dt,model)
      move(state,k,world,dt,mission.steering(),false,noop)
      model.root.position.set(state.x,state.y,state.z)
      model.root.rotation.set(state.pitch,-state.yaw,state.roll,'YXZ')
      model.update(dt,state)
      model.tip.getWorldPosition(point)
      assert.ok(point.toArray().every(Number.isFinite))
      mission.update(dt,k)
      assert.equal(state.auto,0)
      assert.deepEqual(model.joints,state.joints)
    }
  }
  function close(){
    dispose(mission.root)
    dispose(model.root)
  }
  const initial=model.solve(state.boom,state.stick,state.curl)
  run('',1)
  assert.deepEqual(state.joints,initial,'use the level pose on the first manual frame')
  return {run,close,state,mission,point,events,belts}
}

const iso=[
  ['A','swing',-1],['D','swing',1],
  ['W','stick',1],['S','stick',-1],
  ['I','boom',-1],['K','boom',1],
  ['J','curl',-1],['L','curl',1]
]
function pose(s){return {swing:s.swing,...s.joints}}
function testAxis(spec,device,[key,axis,sign]){
  const {run,close,state,point}=rig(spec,device)
  const before=pose(state),tip=point.clone()
  run(key,10)
  const after=pose(state)
  assert.ok(sign*(after[axis]-before[axis])>.04,`${key} should move ${axis}`)
  for(const name of Object.keys(before))if(name!==axis)near(after[name],before[name])
  assert.ok(point.distanceTo(tip)>.037,'cutting edge did not move')
  near(state.trackL,0)
  near(state.trackR,0)
  near(state.yaw,0)
  run('',36)
  const rested=pose(state)
  run('',12)
  assert.deepEqual(pose(state),rested,'valve drift after release')
  close()
}

function testTracks(spec,device,[key,left,right]){
  const {run,close,state,belts}=rig(spec,device)
  const before=pose(state),{yaw,z}=state
  const matrices=belts.map(b=>b.instanceMatrix.array.slice())
  run(key,15)
  assert.equal(Math.sign(state.trackL),left)
  assert.equal(Math.sign(state.trackR),right)
  assert.equal(Math.sign(state.yaw-yaw),Math.sign(left-right))
  assert.equal(Math.sign(z-state.z),Math.sign(left+right))
  assert.deepEqual(pose(state),before)
  for(const [i,direction] of [left,right].entries()){
    const data=belts[i].instanceMatrix.array
    if(!direction)assert.deepEqual(data,matrices[i])
    else {
      // The upper run moves toward -Z during forward travel.
      const at=3*16+14
      assert.equal(Math.sign(data[at]-matrices[i][at]),-direction)
    }
  }
  close()
}

// A repeatable two-load run from the actual level spawn. Commands are held
// for whole 60 Hz frames. Between strokes give the valves 0.3 s to settle.
function testDelivery(spec,device){
  const {run,close,state,mission,events,point}=rig(spec,device)
  const stroke=(keys,frames)=>{run(keys,frames);run('',18)}
  const [pile,cart]=mission.targets
  for(let load=1;load<=2;load++){
    if(load===1)stroke('IL',22) // lower and uncurl together
    else {stroke('A',63);stroke('I',48)} // return to the pile
    assert.ok(mission.cut,'open bucket must enter the pile')
    assert.ok(point.y<pile.y+.4)
    stroke('J',68)
    assert.ok(mission.got&&mission.bucket.visible)
    assert.ok(state.load>.7&&state.load<=1.00001)
    stroke('K',57)
    stroke('D',63)
    assert.equal(mission.progress,load-1)
    assert.ok(mission.got,'retain the load while swinging')
    assert.ok(point.y>cart.y+1.12,'clear the trailer rail')
    assert.ok(Math.abs(point.x-cart.p[0])<1.55&&Math.abs(point.z-cart.p[1])<1.17)
    stroke('L',58);run('',40) // let grains fall onto the bed
    assert.equal(state.load,0)
    assert.ok(!mission.got&&!mission.bucket.visible&&mission.cartLoad.visible)
    assert.equal(mission.progress,load)
    assert.equal(mission.finished,load===2)
  }
  assert.equal(events.filter(id=>id==='sand').length,2)
  assert.equal(events.filter(id=>id==='finish').length,1)
  assert.ok(!events.includes('hint'),'unexpected spill')
  close()
}

for(const spec of diggers){
  for(const device of ['keyboard','gamepad']){
    for(const direction of iso)testAxis(spec,device,direction)
    for(const travel of [['Q',1,0],['Z',-1,0],['E',0,1],['C',0,-1],['QC',1,-1],['ZE',-1,1]])
      testTracks(spec,device,travel)
    testDelivery(spec,device)
    console.log(`PASS ${spec.id} / ${device}: 8 ISO directions, 6 track commands, 2 manual loads`)
  }
}
dispose(world.group)
