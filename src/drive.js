import {tuning} from './tuning.js'
import {V,abs,hypot,min,max,clamp,PI,cos,sin,mix} from './terrain.js'
const dead=x=>Math.sign(x)*clamp((abs(x)-.13)/.87)
export const wrap=x=>Math.atan2(sin(x),cos(x))
const toward=(a,b,dt)=>a+clamp(b-a,-dt,dt)
export const dist=(a,p)=>hypot(a.x-p[0],a.z-p[1])
export const isMachine=type=>type==='digger'||type==='dozer'
const actionKeys=['Space','Enter','KeyX','KeyY','KeyV','KeyR','KeyF','KeyH','KeyG','KeyM','Escape','KeyZ','KeyC','KeyP','Tab','KeyT']
export class Controls{
 constructor(){
  this.keys=new Set();this.taps=new Set();this.prev=[];this.hasPad=false;this.dir='';this.repeat=0
 }
 attach(unlock){
   window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code.startsWith('Arrow')||actionKeys.includes(e.code))e.preventDefault()
    if(!e.repeat){this.keys.add(e.code);this.taps.add(e.code);unlock()}
   })
   window.addEventListener('keyup',e=>this.keys.delete(e.code))
   window.addEventListener('blur',()=>this.clear())
 }
 clear(){this.keys.clear();this.taps.clear();this.repeat=.41}
 read(dt,pad){
   let h=(...a)=>a.some(x=>this.keys.has(x)||this.taps.has(x)),t=(...a)=>a.some(x=>this.taps.has(x))
   let btn=i=>pad?.buttons?.[i],b=i=>!!(btn(i)?.pressed||btn(i)?.value>.55),p=i=>b(i)&&!this.prev[i],ax=i=>dead(pad?.axes?.[i]||0)
   let lx=ax(0),ly=ax(1),rx=ax(2),ry=ax(3)
   let right=(h('ArrowRight','KeyD')||b(15)?1:0)-(h('ArrowLeft','KeyA')||b(14)?1:0)
   let up=(h('ArrowUp','KeyW')||b(12)?1:0)-(h('ArrowDown','KeyS')||b(13)?1:0)
   let x=right||lx,y=up||-ly
   let dir=abs(x)>abs(y)&&abs(x)>.56?(x<0?'left':'right'):abs(y)>.56?(y<0?'down':'up'):''
   let step=''
   this.repeat-=dt
   if(dir&&(dir!==this.dir||this.repeat<=0)){step=dir;this.repeat=dir!==this.dir?.41:.18}
   if(!step)step=t('ArrowUp','KeyW')?'up':t('ArrowDown','KeyS')?'down':t('ArrowLeft','KeyA')?'left':t('ArrowRight','KeyD')?'right':''
   this.dir=dir
   const k={race:t('KeyK')||p(7),patrol:t('KeyU')||p(6),lx,ly,rx,ry,x,y,right,up,step,rt:pad?.buttons[7]?.value||0,lt:pad?.buttons[6]?.value||0,brake:b(1)||h('ShiftLeft','ShiftRight'),ok:t('Enter','Space')||p(0),do:h('Space','Enter')||b(0),
   back:t('Escape')||p(1),pause:t('Escape','KeyP')||p(9),view:t('KeyC')||p(5),
   help:t('KeyH')||p(8),horn:t('KeyX')||p(2),mode:t('KeyY')||p(3),swap:t('Tab')||p(2),overview:t('KeyO'),daylight:t('Digit4','Numpad4'),scenic:t('Digit1')?1:t('Digit2')?2:t('Digit3')?3:0,pit:t('KeyN')||p(11),
   lights:t('KeyF')||p(4),reset:t('KeyR')||p(10),garage:t('KeyG'),assist:t('KeyT')||p(11),mute:t('KeyM'),free:t('KeyV'),
   lift:(+h('KeyK'))-(+h('KeyI')),twist:(+h('KeyL'))-(+h('KeyJ')),
   swing:(+h('KeyE'))-(+h('KeyQ')),reach:(+h('KeyU'))-(+h('KeyO'))}
   // In ISO mode the two virtual sticks are WASD / IJKL and the travel levers QZ / EC.
   k.aX=+h('KeyD')-h('KeyA')||lx;k.aY=+h('KeyW')-h('KeyS')||-ly
   k.bX=k.twist||rx;k.bY=-k.lift||-ry
   const travel=+(h('ArrowUp')||b(12))-(h('ArrowDown')||b(13))
   const diff=+(h('ArrowRight')||b(15))-(h('ArrowLeft')||b(14))
   k.trL=clamp(travel+diff+h('KeyQ')-h('KeyZ')+k.lt-b(4),-1,1)
   k.trR=clamp(travel-diff+h('KeyE')-h('KeyC')+k.rt-b(5),-1,1)
   k.album=t('KeyG')||p(1);k.workCam=t('KeyV')||p(11);k.workLight=t('KeyF');k.workAssist=t('KeyT')
   this.prev=Array.from({length:17},(_,i)=>b(i));this.taps.clear()
   this.hasPad=!!pad
   return k
 }
}
export function spawnState(level,spec){
 const [[x,z],[x1,z1]]=level.points,yaw=Math.atan2(x1-x,z-z1)
 return {x,z,y:0,tune:tuning(spec.id),race:level.mode==='race',patrol:level.mode==='patrol',yaw,camYaw:yaw,speed:0,steer:0,gas:0,lights:true,real:!!spec.prototype,shark:spec.id==='shark',siren:false,action:0,time:0,blade:0,tilt:0,swing:0,boom:level.mode==='pit'?.9:.46,stick:.65,curl:level.mode==='pit'?.68:.32,type:spec.type,machine:isMachine(spec.type),weather:level.weather,sandbox:level.mode==='pit',work:spec.type==='digger'&&['dig','pit'].includes(level.mode),surface:'road',slip:0,pitch:0,roll:0,load:0,sway:0,heave:0,horn:0,braking:0,boost:0,assistDelay:0,bump:0,auto:0,armState:null}
}
export function assistAngle(s,target){
 const a=Math.atan2(target[0]-s.x,s.z-target[1])
 return wrap(a-s.yaw)
}
export function move(s,k,world,dt,target,assist,event){
 const old=s.speed
 const trackMode=s.work&&s.type==='digger'
 let raw=k.rt-k.lt||k.up||(!s.work?-k.ly:0)
 let turn=k.right||(!s.work?k.lx:0),gas=raw
 const floor=world.surface(s.x,s.z),wet=s.weather==='rain',snow=s.weather==='snow'
 const ice=floor==='ice',mud=floor==='mud',gravel=floor==='gravel',grass=floor==='grass'
 const grip=ice?.26:mud?.54:snow?.57:floor==='puddle'?.52:wet?.72:grass?.77:1
 if(s.surface!==floor&&['puddle','mud'].includes(floor))event('splash')
 s.surface=floor;s.assistDelay=max(0,s.assistDelay-dt)
 if(trackMode){
   const coef=s.auto||k.brake?0:1
   const left=k.trL*coef,right=k.trR*coef
   const rate=(1-Math.exp(-dt*9))
   s.trackL=mix(s.trackL||0,left*1.48,rate)
   s.trackR=mix(s.trackR||0,right*1.48,rate)
   turn=0
 }else {s.trackL=undefined;s.trackR=undefined}
 if(abs(turn)>.13)s.assistDelay=.49
 if(target&&assist&&gas>0&&s.assistDelay===0&&abs(turn)<.12){
   let d=assistAngle(s,target)
   turn=clamp(d*1.88,-1,1)
   if(abs(d)>.58)gas*=clamp(1.22-abs(d),.06,1)
   if(target.slow)gas*=clamp((dist(s,target)-target.slow)*.47,0,1)
 }
 if(s.auto||k.brake||s.work&&assist)gas=0
 const tune=s.tune||{speed:1,accel:1,grip:1,boost:1}
 const maxSpeed=tune.speed*(s.patrol?16:s.machine?5.1:s.type==='fire'?8.0:9.4)*(assist&&!s.patrol?.57:1)*(s.boost>0?1+.38*tune.boost:1)
 let mudFactor=(floor==='sand'?.69:mud?(s.machine?.8:.46):grass?.69:gravel?.86:floor==='snow'?.68:floor==='puddle'?.76:1)
 let mass=1+(s.resistance||0)*1.3+(s.type==='post'?.244:.165)*s.load,grade=(world.height(s.x+sin(s.yaw)*.75,s.z-cos(s.yaw)*.75)-world.height(s.x,s.z))/.75
 let desired=gas*maxSpeed*mudFactor*(gas<0?.57:1)/Math.sqrt(mass)*clamp(1-grade*Math.sign(gas)*1.34,.55,1.24)
 let engine=(gas*old<0?14:gas===0?9.4:9.1)
 if(s.machine)engine*=.82
 else if(gas*old>=0&&gas)engine*=tune.accel
 if(trackMode){
   s.speed=(s.trackL+s.trackR)*.5/(1+(s.resistance||0)*.6+.53*max(0,grade))
   gas=s.speed/1.48
 }
 s.gas=gas
 if(!trackMode)s.speed=toward(old,desired,dt*(k.brake||s.auto?24:engine*(.28+.72*grip)/mass))
 if(s.boost>0)s.boost-=dt
 s.steer=mix(s.steer,s.auto?0:turn,1-Math.exp(-dt*11))
 let rot=s.steer*tune.grip*(s.machine?1.66:1.98)*(.69+.31*grip)*(s.speed<-.25&&!s.machine?-1:1)*(1-.16*abs(s.speed)/10)/Math.sqrt(mass)
 if(trackMode){rot=(s.trackL-s.trackR)/1.52;s.steer=rot/1.96}
 s.yaw+=rot*dt
 let lateral=(1-grip)*s.speed*(-rot*.48)+(s.weather==='wind'?sin(s.time*1.34)*abs(s.speed)*.17:0)
 s.slip=mix(s.slip,lateral,1-Math.exp(-dt*(grip*5+1.9)))
 let x=s.x+(sin(s.yaw)*s.speed+cos(s.yaw)*s.slip)*dt,z=s.z+(-cos(s.yaw)*s.speed+sin(s.yaw)*s.slip)*dt
 let impact=0
 for(let a of world.colliders){
   const dx=x-a.x,dz=z-a.z,r=a.r+1.05
   if(abs(dx)>=r||abs(dz)>=r)continue
   const d=hypot(dx,dz)
   if(d<r&&d>.00001){
     x=a.x+dx*r/d;z=a.z+dz*r/d
     impact=max(impact,-Math.sign(s.speed)*(sin(s.yaw)*dx-cos(s.yaw)*dz)/d)
   }
 }
 const limit=world.limit||31.35
 if(abs(x)>limit||abs(z)>limit)impact=max(impact,.74)
 s.x=clamp(x,-limit,limit);s.z=clamp(z,-limit,limit)
 s.bump=max(0,s.bump-dt)
 if(impact>.22){if(abs(s.speed)>1.8&&s.bump<=0){event('bump');s.bump=.5}s.speed*=1-impact*.94}
 const acceleration=clamp((s.speed-old)/dt/15,-1,1)
 s.braking=acceleration
 const sample=(x,z)=>world.height(s.x+cos(s.yaw)*x+sin(s.yaw)*z,s.z+sin(s.yaw)*x-cos(s.yaw)*z)
 const ff=sample(0,1.22),rr=sample(0,-1.22),ll=sample(-.82,0),rt=sample(.82,0)
 let v=abs(s.speed),jitter=gravel||grass||mud?.011:.0027
 s.y=(ff+rr+ll+rt)*.25+.012+sin(s.time*28)*v*jitter*.48
 s.pitch=mix(s.pitch,Math.atan2(ff-rr,2.44)+acceleration*.042+sin(s.time*17)*jitter*v*.24,1-Math.exp(-dt*14))
 s.roll=mix(s.roll,Math.atan2(rt-ll,1.64)+rot*s.speed*.0067*mass*(s.type==='post'?1.55:1),1-Math.exp(-dt*10))
 s.sway=mix(s.sway,clamp(-rot*s.speed*.028,-.28,.28),1-Math.exp(-dt*6))
 s.heave=mix(s.heave,clamp(acceleration*.19,-.16,.16),1-Math.exp(-dt*8))
 s.horn=max(0,s.horn-dt)
}
export function workControls(s,k,dt){
 s.hydraulic=false
 if(s.auto){s.hydraulic=true;return}
 if(s.type==='dozer'){
   let y=k.lift||k.ry,x=k.twist||k.rx
   if(k.ok)s.bladeTarget=s.blade<.45?1:0
   if(y)s.bladeTarget=null
   let prev=s.blade
   s.blade=s.bladeTarget!=null?toward(s.blade,s.bladeTarget,dt*1.8):clamp(s.blade+y*dt*1.18)
   s.tilt=clamp(s.tilt+x*dt*1.52,-1,1)
   s.hydraulic=abs(s.blade-prev)>.001||!!x
 }
 if(s.type==='digger'&&!s.work){
   s.leftX=s.leftY=s.rightX=s.rightY=0
 }
}
function penetration(j,shark){
 const pitch=j.boom+j.stick+j.curl,b=cos(pitch),a=sin(pitch)
 const height=(shark?1.38:1.308)+2.32*sin(j.boom)+1.65*sin(j.boom+j.stick)
 const clearance=max(.393*b-.519*a,.633*b-.433*a,.686*b-.399*a,.087*b-.534*a,-.109*b-.42*a,0)
 return clearance-height
}
// Effective valve deflection → joint rates. Each linkage rotates about its own pivot.
// Test the cutting edge before accepting a step instead of compensating with another joint.
export function excavate(s,k,dt,m){
 if(s.type!=='digger'||!s.work||s.auto)return
 const v=s.flow??={slew:0,boom:0,stick:0,curl:0}
 const axes=[k.aX,k.aY,k.bX,k.bY]
 ;[s.leftX,s.leftY,s.rightX,s.rightY]=axes
 if(!s.joints)s.joints=m.solve(s.boom,s.stick,s.curl)
 const j=s.joints
 const factor=1/(1+.62*(s.resistance||0)+max(0,axes.reduce((total,x)=>total+abs(x),0)-1.5)*.21)
 const valve=(key,x,rate)=>{v[key]=mix(v[key],Math.sign(x)*Math.pow(abs(x),1.28)*rate*factor,1-Math.exp(-dt*(x?11:19)));if(abs(v[key])<.0009)v[key]=0;return v[key]}
 s.swing+=dt*valve('slew',k.aX,1.49)
 valve('boom',-k.bY,.75/(1+s.load*.19));valve('stick',k.aY,1.23);valve('curl',k.bX,2.04)
 s.hydraulic=abs(v.slew)+abs(v.stick)+abs(v.boom)+abs(v.curl)>.02
 const range={boom:[s.sandbox?-.56:.05,1.22],stick:[-2.98,-.55],curl:[-1.86,2.22]}
 for(const key of ['boom','stick','curl']){
   if(v[key]===0)continue
   const p0=j[key],depth=penetration(j,s.shark)
   j[key]=clamp(j[key]+v[key]*dt,...range[key])
   if(penetration(j,s.shark)>max(s.sandbox?min(2.05,s.y+2.38):.06,depth+.0001)){j[key]=p0;v[key]*=.18}
 }
 // Only the payload sensor needs pitch. No software levelling of the arm in manual control.
 s.curl=clamp((.08-j.boom-j.stick-j.curl)/1.81)
}
