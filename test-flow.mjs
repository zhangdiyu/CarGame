// Verify the application state machine and Three.js transforms without a GPU.
// This test uses event fixtures and an in-memory drawing target. No browser.
import {build} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const text=file=>fs.readFileSync(file,'utf8')
const noop=()=>{}
const ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop}),getImageData:()=>({data:new Uint8Array(1)})},{get:(o,k)=>o[k]??noop})
class Element extends EventTarget{
 constructor(){
  super()
  this.style={}
  this.classList={add:noop,remove:noop,toggle:noop}
  this.hidden=false;this.innerHTML=''
 }
 getContext(){return ctx}
 appendChild(){}
 scrollIntoView(){}
 querySelector(){return new Element()}
 querySelectorAll(sel){return Array.from({length:sel==='i'?2:39},()=>new Element())}
}
const elements=new Map(),body=new Element(),document=new Element(),window=new Element()
Object.assign(document,{body,createElement:()=>new Element(),getElementById:id=>{
 if(!elements.has(id))elements.set(id,new Element())
 return elements.get(id)
}})
const pad={connected:true,index:0,mapping:'standard',axes:[0,0,0,0],
 buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[pad]}})
let raf=null
class TestRenderer{
 constructor(config){this.shadowMap={};this.capabilities={isWebGL2:true};this.domElement=config.canvas}
 setPixelRatio(){}
 setSize(w,h){this.domElement.width=w;this.domElement.height=h}
 setRenderTarget(target){this.target=target}
 getRenderTarget(){return this.target||null}
 render(scene,camera){
   if(scene.name==='Mingsha static depth')this.atlasPasses=(this.atlasPasses||0)+1
   assert(camera.projectionMatrix.elements.every(Number.isFinite))
   assert(camera.matrixWorld.elements.every(Number.isFinite))
 }
}
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:noop}})
Object.assign(globalThis,{window,document,innerWidth:1512,innerHeight:842,devicePixelRatio:2,requestAnimationFrame:f=>raf=f,TestRenderer})
const root=process.cwd()
const bundle=await build({
 stdin:{contents:text('src/main.js')+'\nexport {car,run,dispatch,model,view,w,s,mission,mode,panel,cam,cursor,levels,albumList,index,garage,vehicles};',resolveDir:root+'/src'},
 write:false,format:'esm',platform:'node',bundle:true,
 banner:{js:'const THUMBNAILS='+JSON.stringify(Object.fromEntries(fs.readdirSync("assets/thumbs").filter(n=>n.endsWith(".png")).map(n=>[n.slice(0,-4),"data:image/png;base64,Zg=="])))+';const GAME_ASSETS={canopy:1,loam:1,bark:1,moss:1,sand:1,dunes:1};'},
 plugins:[{name:'test-graphics',setup(c){
  c.onLoad({filter:/[\\/](view|natural)\.js$/},args=>({
   contents:text(args.path).replace('new T.WebGLRenderer(', 'new globalThis.TestRenderer(').replace('new T.TextureLoader()', '({loadAsync:async()=>new T.Texture()})')
  }))
 }}]
})
let g
try{
 g=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
 await new Promise(r=>setImmediate(r))
 let time=200
 const draw=(n=1)=>{for(let i=0;i<n;i++){
    assert.equal(typeof raf,'function')
    const fn=raf;raf=null;fn(time+=1000/60)
 }}
 const key=(code,t)=>window.dispatchEvent(Object.assign(new Event(t,{cancelable:true}),{code,repeat:false}))
 const tap=code=>{key(code,'keydown');key(code,'keyup');draw()}
 const hold=(code,n)=>{key(code,'keydown');draw(n);key(code,'keyup');draw()}
 const stick=(x,y,n=1)=>{
   pad.axes[2]=x;pad.axes[3]=y;draw(n)
   pad.axes[2]=pad.axes[3]=0
 }
 const press=i=>{
   pad.buttons[i]={pressed:true,value:1};draw()
   pad.buttons[i]={pressed:false,value:0};draw()
 }
 const cameraYaw=()=>{
   const m=g.view.camera.matrixWorld.elements
   return Math.atan2(-m[8],m[10])
 }
 const rotationFrom=a=>Math.atan2(Math.sin(cameraYaw()-a),Math.cos(cameraYaw()-a))
 const checkLook=()=>{
   draw(4)
   const eye=g.view.camera.position.clone(),start=cameraYaw(),heading=g.s.yaw
   stick(.1,-.1,4)
   assert(Math.abs(rotationFrom(start))<.002,'stick noise should not move camera')
   stick(1,.7,18)
   assert(rotationFrom(start)>.65,'right stick should turn camera right')
   assert(g.view.camera.position.y>eye.y+.3,'down should pitch toward the ground')
   assert.equal(g.s.yaw,heading,'looking must not steer')
   draw(12);assert(rotationFrom(start)>.65,'brief hold after release')
   draw(105);assert(Math.abs(rotationFrom(start))<.004,'chase should recenter')
   stick(-1,0,12);assert(rotationFrom(start)<-.4)
 }
 const contains=(id,t)=>assert.ok(elements.get(id).innerHTML.includes(t),id+' missing '+t)
 draw();assert.equal(g.mode,'home');contains('vehicleName','F-550')
 tap('KeyR');contains('vehicleName','全顺')
 tap('KeyG');assert.equal(g.panel,'album')
 assert.equal(elements.get('dialog').innerHTML.split('data:image/png;base64,').length-1,39)
 tap('ArrowRight');tap('Enter');assert.equal(g.car().id,'cn2')
 tap('KeyH');contains('dialog','ISO');tap('Escape')
 assert.equal(g.panel,'')
 let specs=new Set()
 for(let i=0;i<39;i++){
   g.dispatch('album')
   g.dispatch('pick-'+i);draw(2)
   const m=g.model
   m.root.updateMatrixWorld(true)
   m.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
   assert.equal(m.root.visible,true);specs.add(g.car().id)
   assert.ok(g.model===g.view.model)
 }
 assert.equal(specs.size,39)
 console.log('PASS 39 gallery selections, family jump, guide, garage')
 const jump=i=>{tap('KeyY');assert.equal(g.panel,'scenes');g.dispatch('scene-'+i);draw(2);assert.equal(g.mode,'play')}
 jump(0)
 checkLook()
 press(5);assert.equal(g.cam,1);assert.equal(g.view.lookYaw,0)
 const farYaw=cameraYaw()
 stick(1,0,24)
 assert(Math.abs(rotationFrom(farYaw)-1.04)<.01,'far-view offset must not compound')
 tap('Escape');const paused=cameraYaw()
 stick(-1,-1,12);assert.equal(cameraYaw(),paused)
 tap('Escape');press(10);assert.equal(g.view.lookYaw,0)
 pad.axes[0]=.75;pad.buttons[7]={pressed:true,value:1}
 const heading=g.s.yaw
 stick(-1,0,24)
 assert(g.s.speed>0&&g.s.yaw>heading&&g.view.lookYaw<-.9)
 pad.axes[0]=0;pad.buttons[7]={pressed:false,value:0}
 tap('KeyG')
 console.log('PASS right stick: dead zone, yaw, pitch, recenter, view, pause, reset and independent steering')
 jump(4)
 assert.equal(g.s.work,true)
 tap('KeyV');assert.equal(g.cam,1)
 const eye=g.model.cabinEye
 assert(eye.getWorldPosition(eye.position.clone()).distanceTo(g.view.camera.position)<.00001)
 const projected=g.model.tip.getWorldPosition(eye.position.clone()).project(g.view.camera)
 assert(Math.max(Math.abs(projected.x),Math.abs(projected.y))<1)
 console.log('PASS operator view. Bucket projection',projected.x.toFixed(2),projected.y.toFixed(2))
 for(let i=2;i<=4;i++){tap('KeyV');assert.equal(g.cam,i%4)}
 hold('KeyI',20);hold('KeyL',25);tap('KeyY');assert(!g.s.work)
 stick(.9,0,12);assert(g.view.lookYaw>.3)
 press(5);assert.equal(g.cam,1)
 const cabYaw=cameraYaw()
 stick(-1,-.6,12)
 assert(rotationFrom(cabYaw)<-.4)
 assert(eye.getWorldPosition(eye.position.clone()).distanceTo(g.view.camera.position)<1e-5)
 press(3);assert(g.s.work&&g.view.lookYaw===0)
 stick(.6,.6,4);assert(g.s.rightX>0&&g.s.rightY<0&&g.view.lookYaw===0)
 press(3);hold('KeyW',40);tap('KeyR');assert.equal(g.s.work,true);assert(!g.s.auto)
 tap('Space');draw(132);assert(g.mission.got)
 tap('Space');draw(132);assert.equal(g.mission.progress,1)
 tap('Escape');assert.equal(g.panel,'pause')
 tap('Enter');assert.equal(g.panel,'')
 tap('KeyG');assert.equal(g.mode,'home')
 jump(10)
 tap('KeyG');tap('KeyX');assert.equal(g.mission.free,true)
 for(let i=0;i<6;i++){tap('Space');draw(143)}
 assert.equal(g.mission.cycle,1);assert(!g.mission.finished)
 tap('KeyG')
 console.log('PASS digger reset, auto after manual, drive toggle, free worksite loops')
 jump(8)
 const p=g.mission.targets[1].p
 g.s.x=p[0]+1;g.s.z=p[1]+1;hold('Space',105)
 assert.equal(g.mission.progress,1)
 tap('KeyG')
 jump(3)
 g.mission.rocks[0].done=true;g.s.z=.5;hold('ArrowUp',1100)
 assert.equal(g.panel,'win')
 tap('Escape')
 console.log('PASS nonsequential fire, auto-recovery behind rocks')
 jump(11)
 hold('KeyW',1300)
 assert.equal(g.panel,'win');assert.equal(g.s.load,3)
 tap('Enter');draw()
 assert.equal(g.index,0)
 assert.equal(g.s.type,'med')
 console.log('PASS rain, loaded courier, last stage wraps to first')
 tap('KeyG');tap('KeyN');draw(3)
 assert(g.s.sandbox&&g.s.work)
 assert(g.w.background.isTexture)
 const ground=g.w.field,before=g.mission.soil.total()
 tap('KeyO')
 assert(g.view.aerial)
 const scenicYaw=g.view.overlook.yaw
 stick(1,.5,10)
 assert(g.view.overlook.yaw>scenicYaw+.4)
 assert(g.s.rightX===0&&g.s.rightY===0)
 tap('Digit1')
 const lake=g.view.project(-10,-.32,-52)
 assert(Math.abs(lake.x)<.82&&Math.abs(lake.y)<.82&&lake.z<1)
 for(const id of [2,3,1]){
   tap('Digit'+id)
   const eye=g.view.camera.position,q=g.view.overlook
   assert(g.view.aerial&&q.id===id)
   assert(eye.y>g.w.height(eye.x,eye.z)+2.5)
   const c=g.view.project(q.x,q.y,q.z)
   assert(Math.abs(c.x)+Math.abs(c.y)<.01)
   const initial=q.r
   window.dispatchEvent(Object.assign(new Event('wheel'),{deltaY:-100}))
   draw()
   assert(g.view.aerial&&q.r<initial)
 }
 assert.equal(g.w.field,ground)
 console.log('PASS all three scenic presets, camera clearance, zoom and field continuity')
 const lighting=g.w.daylight,firstTexture=g.w.background,initialCamera=g.view.camera.position.clone()
 assert(lighting.casters.children.length>=7)
 assert.equal(g.view.gl.atlasPasses,1)
 const syncLight=()=>{
   const incoming=g.view.sun.position.clone().sub(g.view.sun.target.position).normalize()
   assert(incoming.distanceTo(lighting.sun)<1e-6)
   const lightUniforms=g.w.water.material.uniforms
   assert.equal(lightUniforms.desertSun.value,lighting.sun)
   assert.equal(lightUniforms.basinReady.value,1)
   let count=0
   g.model.root.traverse(o=>{
     if(o.material?.envMap){assert.equal(o.material.envMap,g.w.background);count++}
   })
   assert(count>0)
 }
 syncLight()
 for(const index of [1,2,0]){
   if(index===2){g.dispatch('daylight');draw()}else tap('Digit4')
   assert.equal(lighting.index,index);assert(g.view.aerial)
   assert(g.view.camera.position.distanceTo(initialCamera)<1e-6)
   assert((g.w.background===firstTexture)===(index===0))
   syncLight()
 }
 draw(4);assert.equal(g.view.gl.atlasPasses,4)
 assert.equal(g.mission.soil.total(),before)
 console.log('PASS 3 daylight settings, static shadow reuse, vehicle and water synchronisation')
 tap('KeyO');assert(!g.view.aerial)
 const lastRevision=lighting.revision
 tap('Space');draw(147);assert(g.s.load>.5)
 assert(ground.revision>lastRevision)
 assert(lighting.revision>lastRevision&&lighting.revision<=ground.revision)
 assert(g.view.gl.atlasPasses>4&&g.view.gl.atlasPasses<=7)
 const carried=g.s.load;tap('Digit4');syncLight()
 assert(Math.abs(g.s.load-carried)<.002)
 hold('KeyD',65);draw(18);tap('Space');draw(110)
 assert(g.s.load<.001)
 tap('Tab');assert.equal(g.s.type,'dozer');syncLight()
 const tilt=g.s.tilt
 stick(.9,.5,5);assert(g.s.tilt>tilt&&g.view.lookYaw===0)
 stick(-.9,-.5,5)
 assert.equal(ground,g.w.field)
 hold('KeyW',90);draw(60);tap('KeyR')
 assert(Math.abs(g.mission.soil.total()-before)<1e-6)
 const after=ground.sample(51,9.4)
 assert(Math.abs(after-ground.sample(51,9.4,ground.start))>.01)
 let disposed=0
 for(const t of [...lighting.maps,lighting.atlas])t.addEventListener('dispose',()=>disposed++)
 tap('KeyG')
 assert.equal(disposed,4);assert.equal(g.view.post.m.uniforms.desert.value,0)
 tap('KeyN')
 assert.equal(g.w.daylight.index,1)
 assert.equal(g.s.type,'dozer')
 assert(Math.abs(after-g.w.field.sample(51,9.4))<.01)
 tap('Escape');g.dispatch('again');draw(2)
 assert.equal(g.w.field.sample(51,9.4),ground.sample(51,9.4,ground.start))
 assert(!g.mission.soil.moved)
 console.log('PASS dune overlook, dig, rotate, discharge, swap, doze, preserve, rebuild')
 tap('KeyG')
 tap('KeyK');assert.equal(g.panel,'cup')
 contains('dialog','海风环湾');contains('dialog','松林九曲');contains('dialog','氮气')
 tap('ArrowDown');tap('ArrowLeft');tap('Enter');assert.equal(g.cursor,0)
 tap('Enter');assert(g.s.race&&g.mission.states.length===6)
 assert.equal(g.mission.difficulty,0)
 assert.equal(new Set(g.mission.states.map(r=>r.spec.id)).size,6)
 const roster=g.mission.states,carID=g.car().id
 contains('job','海风环湾')
 checkLook()
 press(10);assert.equal(g.view.lookYaw,0)
 tap('Escape');assert.equal(g.panel,'pause')
 const countdown=g.mission.countdown
 draw(6);assert.equal(g.mission.countdown,countdown)
 tap('Escape');hold('KeyW',215);assert(g.s.speed>0)
 const progress=g.s.distance
 tap('KeyR');assert(Math.abs(g.s.distance-progress)<.01)
 tap('KeyC');assert.equal(g.cam,1)
 tap('KeyT');tap('KeyT')
 tap('Escape');g.dispatch('again');draw()
 assert(g.mission.countdown>2.9)
 key('KeyW','keydown')
 for(let i=0;i<2400&&g.panel!=='podium';i++){time+=40;draw()}
 key('KeyW','keyup')
 assert.equal(g.panel,'podium')
 assert.equal(g.s.lapTimes.length,3)
 contains('dialog','最快圈');contains('dialog','个人纪录')
 assert(g.s.rank>=1&&g.s.rank<=6)
 assert(roster[0]!==g.s)
 g.dispatch('cup');contains('dialog','最佳')
 tap('ArrowRight');tap('Enter');assert.equal(g.mission.track.index,1)
 tap('KeyG');assert.equal(g.mode,'home')
 assert.equal(g.car().id,carID)
 console.log('PASS race selection, six unique ambulances, pause, recovery, restart, finish, records and course change')
 tap('KeyU');assert(g.s.patrol&&g.mode==='play')
 assert.equal(g.mission.flow.cars.length,22)
 contains('job','中山医院');contains('dispatch','街头接诊')
 const homePosition=[g.s.x,g.s.z]
 checkLook()
 assert(!g.view.orbit)
 console.log('PASS right stick in race, Shanghai, excavator drive/cabin, work and blade controls')
 for(let i=1;i<=4;i++){
   tap('Digit'+i)
   const {spot,r}=g.view.orbit
   assert.equal(spot.n,i)
   contains('job',spot.name)
   const {yaw,pitch}=g.view.orbit,eye=g.view.camera.position.clone(),direction=cameraYaw()
   stick(.9,-.6,12)
   assert(g.view.orbit.yaw>yaw&&g.view.orbit.pitch>pitch)
   assert(rotationFrom(direction)>.1)
   assert.equal(g.view.camera.position.distanceTo(eye),0)
   assert.equal(g.view.orbit.r,r)
   assert.equal(g.view.camera.position.x,spot.x)
   assert.equal(g.view.camera.near,1.3)
   assert.equal(g.view.post.m.uniforms.clipStart.value,g.view.camera.near)
   window.dispatchEvent(Object.assign(new Event('wheel'),{deltaY:-100}))
   assert(g.view.orbit.r<r)
   assert.deepEqual([g.s.x,g.s.z],homePosition)
   assert(!g.mission.active)
 }
 tap('KeyC');assert(!g.view.orbit&&g.cam===0&&g.view.camera.near===.48)
 contains('ops','街景')
 g.dispatch('streetView');draw()
 assert.equal(g.view.orbit.spot.n,1)
 g.dispatch('streetView');draw()
 assert.equal(g.view.orbit.spot.n,2)
 console.log('PASS four hospital street views, zoom, return and unchanged dispatch position')
 tap('KeyO');assert(g.mission.expanded&&!g.view.orbit)
 tap('KeyO');assert(!g.mission.expanded)
 tap('Space');assert(g.mission.active)
 tap('Digit1');assert(!g.view.orbit)
 tap('KeyF');assert(g.s.siren)
 tap('KeyC');tap('KeyC');assert.equal(g.cam,2)
 key('KeyW','keydown')
 for(let i=0;i<2300&&!g.mission.count;i++){time+=38;draw()}
 key('KeyW','keyup');draw()
 assert.equal(g.mission.count,1)
 assert(g.mission.points>0&&!g.mission.active)
 contains('dispatch','冷链急件')
 tap('KeyY');assert.equal(g.mission.index,2)
 tap('Space');tap('KeyY');assert(!g.mission.active)
 tap('KeyR');assert.equal(g.s.speed,0)
 tap('KeyG');assert.equal(g.mode,'home')
 assert(elements.get('medHud').hidden)
 tap('Enter');assert(!g.s.patrol&&!g.s.race&&g.view.camera.near===.15)
 tap('KeyG')
 console.log('PASS Shanghai navigation, 22 cars, handover, call change, cancellation and regular mission recovery')
}catch(err){
 console.error(err.name,err.message,err.stack?.split('\n').filter(x=>x.length<300).slice(-5))
 process.exitCode=1
}
