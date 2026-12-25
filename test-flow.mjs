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
let raf=null
class TestRenderer{
 constructor(config){this.shadowMap={};this.capabilities={isWebGL2:true};this.domElement=config.canvas}
 setPixelRatio(){}
 setSize(w,h){this.domElement.width=w;this.domElement.height=h}
 setRenderTarget(){}
 render(scene,camera){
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
 hold('KeyW',40);tap('KeyR');assert.equal(g.s.work,true);assert(!g.s.auto)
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
 tap('KeyO');assert(!g.view.aerial)
 tap('Space');draw(147);assert(g.s.load>.5)
 hold('KeyD',65);draw(18);tap('Space');draw(110)
 assert(g.s.load<.001)
 tap('Tab');assert.equal(g.s.type,'dozer')
 assert.equal(ground,g.w.field)
 hold('KeyW',90);draw(60);tap('KeyR')
 assert(Math.abs(g.mission.soil.total()-before)<1e-6)
 const after=ground.sample(51,9.4)
 assert(Math.abs(after-ground.sample(51,9.4,ground.start))>.01)
 tap('KeyG');tap('KeyN')
 assert.equal(g.s.type,'dozer')
 assert(Math.abs(after-g.w.field.sample(51,9.4))<.01)
 tap('Escape');g.dispatch('again');draw(2)
 assert.equal(g.w.field.sample(51,9.4),ground.sample(51,9.4,ground.start))
 assert(!g.mission.soil.moved)
 console.log('PASS dune overlook, dig, rotate, discharge, swap, doze, preserve, rebuild')
}catch(err){
 console.error(err.name,err.message,err.stack?.split('\n').filter(x=>x.length<300).slice(-5))
 process.exitCode=1
}
