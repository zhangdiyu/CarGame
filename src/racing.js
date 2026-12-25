// A six-vehicle sprint in road coordinates. Distance is unwrapped, so a
// reverse crossing cannot add a lap and a lapped car can still block a lane.
const {abs,cos,sin,atan2,max,min,sign,sqrt}=Math
const clamp=(x,a=-1,b=1)=>min(b,max(a,x))
const angle=a=>atan2(sin(a),cos(a))
const step=1/120
const approach=(a,b,amount)=>a+clamp(b-a,-amount,amount)
const grid=[[-16,-2.3],[-4,-2.3],[-4,2.3],[-10,-2.3],[-10,2.3],[-16,2.3]]
// Differences in line choice, reaction time and risk are independent of
// vehicle performance. A given starting grid and input stream are repeatable.
const drivers=[
 null,
 {pace:.993,bias:-.54,apex:2.65,think:.17,drift:.033},
 {pace:1.012,bias:.32,apex:2.1,think:.15,drift:.027},
 {pace:.983,bias:1.22,apex:1.7,think:.2,drift:.038},
 {pace:1.008,bias:-.73,apex:2.92,think:.13,drift:.025},
 {pace:1.002,bias:.56,apex:2.42,think:.16,drift:.029}
]
const stock={speed:1,accel:1,grip:1,boost:1}
const lateralLimit=track=>track.halfWidth-1.05
function place(track,s){
 const p=track.at(s.distance,s.lane)
 s.x=p.x;s.z=p.z;s.y=p.y+.012
 s.yaw=p.yaw+s.heading+s.slide
}
function start(track,s,id){
 const [distance,lane]=grid[id]
 Object.assign(s,{distance,lane,heading:0,slide:0,speed:0,steer:0,gas:0,drifting:false,driftTime:0,
   time:0,hit:0,pad:0,boost:0,energy:.45,slip:0,draft:false,wrongWay:false,lap:1,
   pitch:0,roll:0,braking:0,lapTimes:[],finishTime:0,rank:0,surface:'street'})
 place(track,s)
 s.camYaw=s.yaw
 return {s,blocked:0,reverse:0,driver:drivers[id],tune:{...stock,...s.tune},line:lane,nextPlan:0,used:track.pads.map(()=>-1)}
}

export class Race{
 constructor(track,states,difficulty=1){
   this.track=track;this.states=states;this.difficulty=difficulty
   this.cars=states.map((s,id)=>start(track,s,id))
   this.order=states.slice()
   this.laps=3;this.countdown=3;this.elapsed=0;this.finished=false
   this.frames=-3/step;this.bank=0;this.request=false
   this.rank()
 }
 rank(){
   this.order.sort((a,b)=>a.finishTime||b.finishTime
    ?(a.finishTime||Infinity)-(b.finishTime||Infinity)
    :b.distance-a.distance)
   this.order.forEach((s,i)=>s.rank=i+1)
 }
 // Signed distance to the nearest copy on this lap, for traffic only.
 gap(a,b){
   const n=this.track.length,d=b.distance-a.distance
   return d-n*Math.round(d/n)
 }
 reset(){
   if(this.countdown>0||this.finished)return
   const s=this.states[0]
   // Recover at the same progress, choosing a clear spot across the road.
   const clear=x=>this.states.slice(1).every(b=>b.finishTime||abs(this.gap(s,b))>5||abs(x-b.lane)>2.25)
   const lane=[0,-2.6,2.6,-5.2,5.2].find(clear)??s.lane
   Object.assign(s,{lane,heading:0,slide:0,speed:0,steer:0,driftTime:0,drifting:false,
     gas:0,slip:0,boost:0,pad:0,hit:0,draft:false,wrongWay:false,roll:0,pitch:0,braking:0})
   place(this.track,s);s.camYaw=s.yaw
   this.request=false
 }
 tick(dt,k={},assist=true){
   if(this.finished)return
   this.bank+=dt
   // Keep taps that arrived between two simulation ticks.
   if(k.ok&&!this.countdown)this.request=true
   while(this.bank+1e-10>=step&&!this.finished){
     this.bank-=step
     for(const s of this.states)s.time+=step
     if(++this.frames<=0){this.countdown=-this.frames*step||0;continue}
     this.elapsed=this.frames*step
     for(const car of this.cars)car.prev=car.s.distance
     for(const car of this.cars){
       if(car.driver&&!car.s.finishTime&&this.elapsed>=car.nextPlan)this.plan(car)
       this.advance(car,k,assist)
     }
     this.request=false
     for(let i=0;i<this.states.length;i++){
       for(let j=i+1;j<this.states.length;j++)this.contact(this.states[i],this.states[j])
     }
     for(const car of this.cars)this.settle(car)
     this.finished=!!this.states[0].finishTime
   }
   this.rank()
 }
 // Forecast where other drivers will be in half a second. Score clear
 // passing lanes, drafting opportunities, apexes and upcoming boost pads.
 plan(car){
   const {s,driver:d}=car,{track}=this
   car.nextPlan=this.elapsed+d.think
   const near=track.at(s.distance+7).curve,far=track.at(s.distance+23).curve
   const ideal=d.bias+clamp(near*35-far*9)*d.apex
   const pad=track.pads.find(p=>{
     const gap=this.gap(s,p)
     return gap>=0&&gap<26
   })
   let best=Infinity
   for(const lane of [ideal,-4.9,-2.45,0,2.45,4.9]){
     let cost=abs(lane-ideal)*.7+abs(lane-s.lane)*.29+abs(lane-car.line)*.17
     if(pad&&abs(pad.lane-lane)<1.68)cost-=2.5+this.difficulty
     for(const other of this.states){
       if(other===s||other.finishTime)continue
       const gap=this.gap(s,other)
       if(gap<=-8||gap>24)continue
       const range=gap+(other.speed-s.speed)*.51
       const lateral=other.lane+sin(other.heading)*other.speed*.4
       const margin=abs(lateral-lane)
       // A parked or reversing driver cannot be a drafting target.
       if(this.elapsed>1&&other.speed<4&&gap>0&&gap<21)
         cost+=max(0,3.8-margin)*12
       if(abs(range)<6.5||abs(gap)<5.4){
         cost+=max(0,2.6-margin)*7
         if(abs(gap)<4.5&&(s.lane-other.lane)*(lane-other.lane)<0)cost+=12
       }else if(other.speed>8&&range>7&&range<16&&margin<1.25&&other.speed>=s.speed-.2)cost-=1.7
       else if(range>0&&range<10&&margin<2.2)cost+=3
     }
     if(cost<best){best=cost;car.line=lane}
   }
 }
 advance(car,k,assist){
   const {track,difficulty}=this,{s,driver,tune}=car
   const here=track.at(s.distance),curve=here.curve
   const ahead=track.at(s.distance+max(4,s.speed*.42)).curve
   const bend=max(abs(curve),abs(ahead))
   const bot=!!driver
   let gas=bot?1:((k.rt||0)-(k.lt||0)||k.up||-k.ly||k.y||0)
   const turn=bot?0:k.right||k.lx||k.x||0
   const old=s.speed,grip=tune.grip
   const coasting=!!s.finishTime
   // A stalled ambulance may block the preferred line for an entire lap.
   // Back up under power before trying a different line, without warping.
   if(bot&&!coasting){
     car.blocked=abs(old)<1.5&&!car.reverse?car.blocked+step:0
     if(car.blocked>.62){car.reverse=1.35;car.blocked=0}
     if(car.reverse>0){gas=-1;car.reverse=max(0,car.reverse-step)}
   }
   s.hit=max(0,s.hit-step);s.pad=max(0,s.pad-step);s.boost=max(0,s.boost-step)
   s.draft=false
   let brakeLimit=Infinity
   if(!coasting)for(const other of this.states){
     if(other===s||other.finishTime)continue
     const gap=this.gap(s,other),offset=abs(other.lane-s.lane)
     if(gap>4&&gap<16&&offset<1.52&&old>8&&other.speed>8&&bend<.038)s.draft=true
     // A clear escape lane lets the AI keep its foot down.
     if(bot&&gap>0&&gap<8.8&&offset<2.07&&abs(other.lane-car.line)<2.1)
       brakeLimit=min(brakeLimit,max(0,other.speed+(gap-6)*2.6))
   }
   const requestDrift=bot?abs(curve)>driver.drift+(1-difficulty)*.005:k.brake&&abs(turn)>.14
   s.drifting=!!requestDrift&&old>8&&gas>0&&!s.hit&&!coasting
   const brake=!bot&&k.brake&&(!requestDrift||gas<=0)
   if(brake)gas=0
   s.gas=gas
   const deploy=bot?(bend<.022&&brakeLimit>20&&s.boost===0):this.request
   if(deploy&&s.energy>=1&&!coasting){
     s.energy=0;s.boost+=1.8*tune.boost
   }
   if(s.drifting)s.driftTime+=step
   else{
     if(s.driftTime>.39&&!s.hit&&gas>0)s.boost=max(s.boost,min(.56,s.driftTime*.38))
     s.driftTime=0
   }
   // Power on exit, braking before a turn. Difficulty changes an AI's
   // chosen cruising speed, never the player's top speed or progress.
   const catchup=clamp((this.states[0].distance-s.distance)/54)*.034
   const pace=bot?[.783,.894,.982][difficulty]*driver.pace*(1+catchup):1
   const limit=sqrt((s.drifting?21:17.5)*grip/max(.001,bend))
   const guided=bot||assist
   let target=24*tune.speed
   if(guided)target=min(target,limit)
   target=(target*pace+(s.draft?1.6:0)+(s.boost>0?8.7:0))*gas*(gas<0?.39:1)
   target=coasting?12:min(target,brakeLimit)
   const drive=brake||old*gas<0?24:abs(old)>abs(target)?13.6:(10.6+(s.boost>0?11:0))*tune.accel
   s.speed=approach(old,target,drive*step)
   const speed=s.speed
   // Integrate actual heading relative to the bending road. An inside
   // line covers the same arc in fewer metres than an outside line.
   const scale=clamp(1-curve*s.lane,.5,1.55)
   const rate=speed*cos(s.heading)/scale
   const yawLimit=(1.71-min(abs(speed),30)*.014)*grip*(s.drifting?1.36:1)*min(1,abs(speed)*.3)
   const line=coasting?4.8:bot?car.line:turn*(s.drifting?4.1:5.1)
   const desired=clamp((line-s.lane)*.107,-.39,.39)*(speed<0?-1:1)
   let yawRate=guided?curve*rate+(desired-s.heading)*6.4:turn*yawLimit*sign(speed)
   yawRate=clamp(yawRate,-yawLimit,yawLimit)
   s.steer=approach(s.steer,yawRate/max(.01,yawLimit)*sign(speed),step*9)
   s.distance+=rate*step
   s.lane+=speed*sin(s.heading)*step
   s.heading=clamp(s.heading+yawRate*step-angle(track.at(s.distance).yaw-here.yaw),-1.31,1.31)
   const slide=s.drifting?(bot?sign(curve):sign(turn))*.34:0
   s.slide=approach(s.slide,slide,step*1.95)
   s.slip=-sin(s.slide)*speed
   s.braking=clamp((speed-old)/step/16)
   s.pitch=approach(s.pitch,s.braking*.036,step*.34)
   s.roll=approach(s.roll,clamp(yawRate*speed*.004,-.125,.125),step*.63)
   s.wrongWay=speed<-.6
   if(!coasting){
     // Straight-line wiggles earn little compared with holding a fast arc.
     const drift=s.drifting?.06+.42*min(1,abs(yawRate)):0
     s.energy=min(1,s.energy+step*(drift+(s.draft?.19:0)))
   }
 }
 contact(a,b){
   if(a.finishTime||b.finishTime)return
   const gap=this.gap(a,b),side=b.lane-a.lane
   const beam=1.97
   if(abs(gap)>=8.7||abs(side)>=beam)return
   // The same bumper gap occupies more track metres on an inside bend.
   const curve=this.track.at(a.distance+gap*.5).curve
   const length=4.35/clamp(1-curve*(a.lane+b.lane)*.5,.5,1.55)
   if(abs(gap)>=length)return
   const limit=lateralLimit(this.track)
   if(abs(side)/beam>abs(gap)/length){
     const left=side>0?a:b,right=side>0?b:a
     const center=clamp((left.lane+right.lane)*.5,beam*.5-limit,limit-beam*.5)
     left.lane=center-beam*.5;right.lane=center+beam*.5
     left.heading=min(left.heading,-.04);right.heading=max(right.heading,.04)
     if(!a.hit&&!b.hit){a.speed*=.965;b.speed*=.965}
   }else{
     const rear=gap>=0?a:b,front=gap>=0?b:a
     const closing=max(0,rear.speed-front.speed)
     rear.distance-=length-abs(gap)
     rear.speed-=closing*.83
     front.speed+=closing*.17
   }
   a.hit=b.hit=.45
 }
 settle(car){
   const {s,prev}=car,{track}=this
   const edge=lateralLimit(track)
   if(abs(s.lane)>edge){
     s.lane=clamp(s.lane,-edge,edge)
     s.speed*=s.hit?.93:.65
     s.hit=.45;s.heading=-sign(s.lane)*sign(s.speed)*.08
     s.boost=0;s.driftTime=0;s.drifting=false
   }
   place(track,s)
   if(s.finishTime)return
   for(let i=0;i<track.pads.length;i++){
     const p=track.pads[i],lap=Math.round((s.distance-p.distance)/track.length)
     if(lap<=car.used[i]||s.speed<3||abs(this.gap(s,p))>3||abs(p.lane-s.lane)>1.9)continue
     car.used[i]=lap
     s.pad=.85;s.boost=max(s.boost,s.pad)
     s.energy=min(1,s.energy+.23)
   }
   const line=track.length*(s.lapTimes.length+1)
   if(s.distance>=line&&prev<line){
     const when=this.elapsed-step*(s.distance-line)/(s.distance-prev)
     s.lapTimes.push(when-(car.lastLap||0))
     car.lastLap=when
     if(s.lapTimes.length===this.laps)s.finishTime=when
     else s.lap++
   }
 }
}
