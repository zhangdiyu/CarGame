import {district} from './district.js'
import {move,wrap} from './drive.js'
const {hypot,sin,cos,max,min,abs,atan2}=Math
const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const here=s=>[s.x,s.z]
const heading=(a,b)=>atan2(b[0]-a[0],a[1]-b[1])
export const patrolLevel={name:'上海 · 中山医院',mode:'patrol',theme:'shanghai',type:'med',weather:'sun',points:[[103,229],[83,182]]}
export const calls=[
 {name:'街头接诊',brief:'接到伤员后平稳送院',stops:[
   ['清真路接人',[241,40],'接诊'],['斜土路 3 号门',district.hospital,'送抵']]},
 {name:'冷链急件',brief:'到医学院取件，限时送达',limit:125,stops:[
   ['东安路取样',[-344,118],'取件'],['医学院路交接',[306,-129],'交接']]},
 {name:'赛场保障',brief:'先取装备，再去现场支援',stops:[
   ['3 号门取设备',district.hospital,'装载'],['枫林路南段',[260,614],'现场保障'],['斜土路交还设备',[255,283],'交还']]},
 {name:'院际转运',brief:'乘客需要平稳行驶',stops:[
   ['平江路接人',[52,-117],'接诊'],['小木桥路送达',[350,128],'交接']]},
 {name:'换班增援',brief:'接上两名同事再返回医院',stops:[
   ['小木桥路接人',[178,-177],'上车'],['医学院路接人',[395,-142],'上车'],['斜土路 3 号门',district.hospital,'送抵']]}
]
const junctions=new Map(),edges=[]
function vertex(p){
 const id=p.join(',')
 if(!junctions.has(id))junctions.set(id,{p,links:[]})
 return junctions.get(id)
}
for(const road of district.roads){
 for(let i=1;i<road.points.length;i++){
   const a=vertex(road.points[i-1]),b=vertex(road.points[i]),length=distance(a.p,b.p)
   a.links.push({to:b,length});b.links.push({to:a,length})
   edges.push({a,b,length,road,dx:b.p[0]-a.p[0],dz:b.p[1]-a.p[1],
      radius:road.width*.5-.96})
 }
}
function projection(e,x,z){
 const [u,v]=e.a.p
 return min(1,max(0,((x-u)*e.dx+(z-v)*e.dz)/(e.length*e.length)))
}
export function nearest([x,z]){
 let best=Infinity,found
 for(const e of edges){
   const k=projection(e,x,z),u=e.a.p[0]+k*e.dx,v=e.a.p[1]+k*e.dz
   const d=(x-u)**2+(z-v)**2
   if(d<best){best=d;found={e,q:[u,v],k}}
 }
 found.d=Math.sqrt(best)
 return found
}
// The drivable surface at an intersection is the union of all road strips.
// Projecting onto whichever centreline is closer can suddenly move a vehicle
// several metres when it passes a narrow side street on a wide avenue.
function constrain(s,from){
 let excess=Infinity,x,z
 for(const e of edges){
   const [u,v]=e.a.p,k=projection(e,s.x,s.z)
   const dx=s.x-u-k*e.dx,dz=s.z-v-k*e.dz,r=e.radius
   const sq=dx*dx+dz*dz
   if(sq<=r*r)return 0
   if(sq>(r+excess)**2)continue
   const t=projection(e,...from)
   if((from[0]-u-t*e.dx)**2+(from[1]-v-t*e.dz)**2>r*r+1e-6)continue
   const d=Math.sqrt(sq)
   excess=d-r
   x=s.x-dx*excess/d;z=s.z-dz*excess/d
 }
 if(excess<Infinity){s.x=x;s.z=z;return excess}
 return 0
}
// Single destination distances. Project the player onto the graph on
// every update so an intentional detour automatically changes the route.
export function navigation(goal){
 // Split the chosen segment virtually. Do not insert temporary waypoints
 // in the permanent graph as the user explores the map.
 const finish=nearest(goal)
 const {a:start,b:end}=finish.e
 const cost=new Map([[start,finish.e.length*finish.k],[end,finish.e.length*(1-finish.k)]])
 const next=new Map(),open=new Set([start,end])
 while(open.size){
   let n
   for(const point of open)if(!n||cost.get(point)<cost.get(n))n=point
   open.delete(n)
   for(const {length,to} of n.links){
     const c=cost.get(n)+length
     if(c<(cost.get(to)??Infinity)){cost.set(to,c);next.set(to,n);open.add(to)}
   }
 }
 return (p,projection=nearest(p))=>{
   const {e:{a,b,length},q,k}=projection
   if(projection.e===finish.e)return {points:[p,q,finish.q],metres:distance(p,q)+distance(q,finish.q)}
   let n=cost.get(a)+length*k<cost.get(b)+length*(1-k)?a:b
   const points=[p,q],metres=distance(p,q)+distance(q,n.p)+cost.get(n)
   for(;n;n=next.get(n))points.push(n.p)
   if(distance(points[points.length-1],finish.q)>.00001)points.push(finish.q)
   return {points,metres}
 }
}
function guide(points,look){
 let from=points[0]
 for(const p of points.slice(1)){
   const d=distance(from,p)
   if(d>look)return at(from,p,look/d)
   look-=d;from=p
 }
 return from
}
// The short steering target is good at following centre lines but sees a
// hairpin too late. Preview the next junction and leave enough braking room
// for a fully loaded ambulance. Keep partial pedal input authoritative.
function guidedThrottle(s,route,target,range,pedal,traffic){
 const top=16*s.tune.speed/Math.sqrt(1+.165*s.load)
 const bend=abs(wrap(heading(here(s),target)-s.yaw))
 let speed=min(top*pedal,top*max(.21,1-bend*1.43),Math.sqrt(13*max(0,range-4.25)))
 const p=route.points
 let along=0
 for(let i=2;i+1<p.length;i++){
   const length=distance(p[i-1],p[i])
   along+=length
   if(along>30)break
   if(length<.05)continue
   const turn=abs(wrap(heading(p[i],p[i+1])-heading(p[i-1],p[i])))
   if(turn>.55)speed=min(speed,Math.sqrt((9/turn)**2+13*max(0,along-5)))
 }
 for(const c of traffic){
   const dx=c.x-s.x,dz=c.z-s.z
   if(abs(dx)>32||abs(dz)>32)continue
   const forward=dx*sin(s.yaw)-dz*cos(s.yaw),side=dx*cos(s.yaw)+dz*sin(s.yaw)
   if(forward<0)continue
   // The projected length of crossing traffic occupies more of our lane
   // than a car moving parallel to us. Look ahead for lateral motion too.
   const angle=c.yaw-s.yaw,u=cos(angle),v=sin(angle),flow=c.speed||0
   // A car emerging from a bend can cross our lane while we brake.
   // Include the whole stopping interval plus a small reaction margin.
   const lead=max(0,flow*u)
   const horizon=min(2.5,max(s.speed/6.4+.6,forward/max(4,s.speed-lead)))
   const width=2*abs(u)+4.14*abs(v)
   const endSide=side+v*flow*horizon
   if(side*endSide>0&&min(abs(side),abs(endSide))>width)continue
   const front=4.55*abs(u)+2.8*abs(v)
   speed=min(speed,Math.sqrt(lead*lead+12*max(0,forward-front)))
 }
 return speed/top
}
export class Dispatch{
 constructor(s,w,notify=()=>{},index=0){
   this.mode='patrol';this.level=patrolLevel;this.s=s;this.world=w;this.notify=notify
   this.count=0;this.points=0;this.index=index;this.timer=0
   this.offer();this.locate()
 }
 get call(){return calls[this.index]}
 get stop(){return this.waypoint||(this.active?this.call.stops[this.stage]:null)}
 offer(){
   Object.assign(this,{waypoint:null,active:false,stage:0,waiting:0,route:null,comfort:100,clock:0})
   this.s.load=0;this.timer=0
 }
 next(){
   this.index=(this.index+1)%calls.length
   this.offer();this.locate()
 }
 pin(point){
   if(this.active&&!this.waypoint)return false
   const {q,e}=nearest(point)
   this.offer()
   this.waypoint=[e.road.name,q,'到达'];this.active=true;this.plan()
   return true
 }
 action(){
   if(this.active)return
   this.active=true;this.plan()
   this.notify(this.call.name+' · '+this.call.brief)
 }
 plan(){this.path=navigation(this.stop[1]);this.locate()}
 locate(){
   const pos=here(this.s),road=nearest(pos)
   this.street=road.e.road.name
   if(!this.active)return
   this.route=this.path(pos,road)
   this.range=distance(pos,this.stop[1])
   this.aim=guide(this.route.points,min(12,6+abs(this.s.speed)*.46))
 }
 reset(){
   const s=this.s,{q,e}=nearest(here(s))
   let yaw=heading(e.a.p,e.b.p)
   if(abs(wrap(yaw-s.yaw))>Math.PI/2)yaw+=Math.PI
   Object.assign(s,{speed:0,x:q[0],z:q[1],yaw,camYaw:yaw,steer:0,pitch:0,roll:0,slip:0,assistDelay:0})
   this.waiting=0;this.locate()
 }
 tick(dt,k,assist,traffic=[]){
   const s=this.s
   if(k.ok)this.action()
   // On a gamepad X also opens the street map. Only Tab and Y skip calls.
   if(k.mode||k.swap&&!k.horn){
     const old=this.active
     if(this.waypoint)this.offer();else this.next()
     this.notify(old?'已交回调度，继续巡游':'下一单 · '+this.call.name)
   }
   s.time+=dt;this.timer+=dt
   let target=null
   const pedal=k.rt-k.lt||k.up||-k.ly
   if(this.active&&assist&&!k.right&&!k.lx&&!k.brake&&s.assistDelay<=0&&pedal>0){
     target=this.aim
     const cap=guidedThrottle(s,this.route,target,this.range,pedal,traffic)
     k={...k,up:cap,rt:0,lt:0,ly:0}
   }
   const old=s.speed,pre=here(s)
   move(s,k,this.world,dt,target,assist&&!!target,()=>{})
   const contact=()=>{
     if(s.bump<=0&&abs(old)>2){
       s.bump=.65;this.notify('注意避让',true)
       if(this.active)this.comfort=max(0,this.comfort-9)
     }
   }
   if(constrain(s,pre)>dt*1.2){contact();s.speed*=Math.exp(-dt*6)}
   for(const c of traffic){
     const x=s.x-c.x,z=s.z-c.z
     if(abs(x)>5||abs(z)>5)continue
     const longitudinal=x*sin(c.yaw)-z*cos(c.yaw),side=x*cos(c.yaw)+z*sin(c.yaw)
     if(abs(longitudinal)<3.85&&abs(side)<1.8&&hypot(pre[0]-c.x,pre[1]-c.z)>hypot(x,z)){
       contact();s.x=pre[0];s.z=pre[1];s.speed*=.32;break
     }
   }
   this.locate()
   if(!this.active)return
   this.clock+=dt
   if(s.load&&abs(s.speed)>5){
     const severity=max(0,abs(s.steer*s.speed)-7)+max(0,(abs(old)-abs(s.speed))/dt-13)*.6
     this.comfort=max(0,this.comfort-dt*severity*1.8)
   }
   this.waiting=this.range<=7&&abs(s.speed)<.85?this.waiting+dt:0
   if(this.waiting<1.3)return
   this.waiting=0
   if(this.waypoint){
     this.notify('已到达 · '+this.waypoint[0]);this.offer();return
   }
   if(++this.stage<this.call.stops.length){
     s.load=this.index===4?this.stage*.45:1
     this.plan();this.notify('交接完成 · '+this.stop[0])
   }else{
     const score=Math.round(this.comfort)+(this.call.limit&&this.clock<=this.call.limit?40:0)
     this.points+=score;this.count++
     const late=this.call.limit&&this.clock>this.call.limit
     this.next();this.notify((late?'超时送达':'任务完成')+' · +'+score+' 分')
   }
 }
}
