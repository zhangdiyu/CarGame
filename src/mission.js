import * as T from 'three'
import {V,put,ball,box,PI,abs,hypot,min,max,clamp,mix,sin,cos,bake,rng,dispose} from './terrain.js'
import {sandbank} from './earth.js'
import {jobCart,jobRocks,jobLogs,jobKit} from './siteKit.js'
import {wrap,dist} from './drive.js'
const amber=0xffba18,orange=0xff6539,cream=0xfff4d8,red=0xec3e34,metal=0x31465b,water=0x30beed
const group=()=>new T.Group()
function flatten(g){let m=bake(g);dispose(g);m.castShadow=m.receiveShadow=true;return m}
function parcel(i){
 const g=group(),c=[0xc78243,0xe4b874,0x99663e][i],r=[0x973e25,0x9f6e37,0x314656][i],h=[.54,.39,.44][i]
 box(g,c,0,h/2,0,1.24,h,.94,.042)
 box(g,c,0,h-.056,0,1.267,.12,.969,.026)
 for(let k of [-1,1]){
   box(g,r,k*.398,h*.5,0,.052,h+.014,.989,.004)
   box(g,0xffedd2,-.074,h*.52,k*.48,.464,.219,.017,.003)
   box(g,0xe66333,.083,h*.541,k*.491,.078,.081,.012)
   for(let j of [-1,0,1])box(g,metal,-.146,h*.52+j*.052,k*.491,.169,.017,.01)
   box(g,0xb58b5a,k*.628,h*.46,0,.02,.196,.26,.006)
   box(g,r,k*.639,h*.51,0,.016,.062,.151,.007)
 }
 box(g,r,0,h*.5,0,1.289,h+.018,.047,.006)
 box(g,0xffedcf,-.181,h+.012,.158,.212,.008,.196,.002)
 const b=flatten(g)
 b.scale.setScalar([1,.89,.79][i])
 return b
}
export function prize(kind){
 const g=group()
 if(kind==='kit')return jobKit()
 if(kind==='duck'){
   ball(g,amber,0,.31,0,.43,.34,.56);ball(g,0xffcf27,0,.75,-.27,.34,.34,.34)
   ball(g,orange,0,.69,-.61,.216,.084,.16);ball(g,amber,0,.45,.49,.19,.16,.22)
   for(let s of [-1,1]){ball(g,metal,s*.209,.81,-.53,.05);ball(g,0xffe452,s*.37,.386,.01,.123,.165,.32)}
 }else if(kind==='gift'){
   box(g,0x14bda0,0,.41,0,1.03,.79,.63,.121)
   box(g,amber,0,.41,0,.182,.806,.663,.028)
   box(g,amber,0,.41,0,1.043,.175,.66,.033)
   box(g,metal,0,.868,0,.47,.19,.147,.051)
   if(kind==='gift')for(let s of [-1,1])ball(g,amber,s*.18,.92,0,.2,.148,.094)
 }else if(kind==='star'){
   let sh=new T.Shape()
   for(let i=0;i<10;i++){let a=i*PI/5,r=i%2?.35:.66;sh[i?'lineTo':'moveTo'](sin(a)*r,cos(a)*r)}
   sh.closePath()
   let star=put(g,new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.15,bevelThickness:.08,bevelSize:.072,bevelSegments:3}),new T.MeshStandardMaterial({color:amber})),0,.7,-.075)
   for(let s of [-1,1])ball(g,metal,s*.133,.76,.213,.041,.082,.041)
 }else{
   ball(g,0xffad1d,0,.39,0,.325,.385,.325);ball(g,0xffd86b,0,.58,0,.379,.214,.379)
   box(g,0x97501b,.015,.799,0,.087,.192,.097,.04).rotation.z=-.4
   ball(g,0x7cbf3e,.165,.861,0,.17,.064,.078).rotation.z=.4
 }
 return flatten(g)
}
export function ring(g,x,y,z,rad,color,vertical=false){
 const m=put(g,new T.Mesh(new T.TorusGeometry(rad,vertical?.11:.059,8,64),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.36})),x,y,z)
 if(!vertical)m.rotation.x=PI/2
 return m
}
function soil(snow=false){
 let g=group(),rand=rng(465)
 for(let i=0;i<21;i++){
    let a=i*2.4,d=Math.sqrt(i/21)
    ball(g,snow?(i%2?0xffffff:0xe2f5ff):[0xeea541,0xffbf56,0xd3843a,0xf5b24c][i%4],sin(a)*d*1.36,.03,cos(a)*d*1.21,.45+rand()*.32,1.16-.74*d+rand()*.15,.51,8)
 }
 return flatten(g)
}
function field(){
 let g=group()
 for(let i=0;i<9;i++){
   let a=i*2.4,x=sin(a)*Math.sqrt(i)*.49,z=cos(a)*Math.sqrt(i)*.41,y=.58+.24*cos(a)
   box(g,0x3d9b39,x,y*.5,z,.06,y,.06)
   for(let j=0;j<5;j++)ball(g,[0xff6685,0xffc817,0xfff5cf][i%3],x+sin(j*1.257)*.164,y+cos(j*1.257)*.159,z,.135,.137,.073,7)
   ball(g,0xff901f,x,y,z+.05,.102,.102,.101,7)
 }
 return flatten(g)
}
function fireball(){
 let g=group()
 for(let i=0;i<9;i++){
  let a=i*2.4
  let b=ball(g,i%3===0?0xffdf2e:i%3===1?0xff7622:0xff4323,sin(a)*.42,.57,cos(a)*.42,.31,.47+.57*(.5+.5*sin(i)),.31,9)
  b.rotation.z=sin(a)*.29
 }
 let m=flatten(g);m.material.emissive.set(0xff5514);m.material.emissiveIntensity=.61;return m
}
const A=new T.Vector3()
export class Mission{
 constructor(l,w,s,model,emit,free=false){
   this.root=group();this.level=l;this.w=w;this.s=s;this.model=model;this.emit=emit;this.free=free
   this.round=0;this.mode=l.mode;this.step=0;this.hold=0;this.finished=false;this.found=0;this.targets=[];this.coins=[];this.cargo=[];this.follow=[];this.rocks=[]
   this.animTime=0;this.got=false;this.cycle=0
   this.setup()
 }
 add(o,p,y=0){return put(this.root,o,p[0],this.w.height(...p)+y,p[1])}
 setup(){
   let {level:l,w,s,mode,root}=this
   const ps=l.points, h=w.height
   let targets=ps.slice(1)
   if(mode==='deliver')targets=[ps[1],ps.at(-1)]
   if(mode==='dig')targets=[ps[1],[ps[0][0]+3.4,ps[0][1]]]
   if(mode==='parcel')targets=[ps[1],ps[2],ps[3],ps.at(-1)]
   if(mode==='push')targets=[ps.at(-1)]
   this.targets=targets.map((p,i)=>{
     let kind=mode==='ducks'?'duck':mode==='stars'?'star':mode==='multi'?'gift':'kit'
     let last=i===targets.length-1,y=h(...p)
     let obj=null,extra=null
     if(mode==='gates'){
       obj=ring(root,p[0],y+.44,p[1],2.82,amber,true)
       obj.rotation.y=-Math.atan2(p[0]-ps[i][0],ps[i][1]-p[1])
       for(let a of [-1,1])box(obj,cream,a*2.77,0,0,.34,.81,.34,.044)
     }else if(mode==='water'){
       obj=this.add(field(),p);obj.scale.setScalar(.56)
       extra=this.add(soil(),p,-.08);extra.scale.y=.23
     }else if(mode==='fire'){
       this.add(jobLogs(),p,-.02);obj=this.add(fireball(),p,.31)
       extra=this.add(new T.PointLight(0xff7434,6,5),p,1.45)
     }else if(mode==='push'){
       let pit=this.add(new T.Mesh(new T.CylinderGeometry(2.72,2.72,.16,48),new T.MeshStandardMaterial({color:0x874f2e})),p)
       ring(root,p[0],y+.12,p[1],2.72,amber)
       for(let j=0;j<3;j++){
         let x=ps[1][0]+(j-1)*1.17,z=ps[1][1]+abs(j-1)*.27
         let m=this.add(jobRocks(j),[x,z],.52)
         m.castShadow=true;m.scale.y=.92
         this.rocks.push({x,z,m,done:false})
       }
     }else if(mode==='dig'){
       if(i===0){
         this.deposits=(l.deposits||[p]).map((site,j)=>({p:site,obj:this.add(sandbank(l.seed+j),site),y:h(...site)}))
         this.sand=obj=this.deposits[0].obj
       }
       else {obj=this.add(jobCart(),p);this.cartLoad=this.add(soil(),p,.64);this.cartLoad.scale.set(.44,.12,.46);this.cartLoad.visible=false}
     }else if(mode==='plow'&&!last){
       obj=this.add(soil(true),p);obj.scale.set(1.65,1.24,.85)
     }else if(!last){
       obj=this.add(mode==='parcel'?parcel(i):prize(kind),p,kind==='duck'?.02:.59)
     }else{
       obj=this.add(prize(mode==='ducks'?'duck':'star'),p,mode==='ducks'?.02:1.3)
       if(mode==='ducks')obj.scale.setScalar(1.41)
       ring(root,p[0],y+.145,p[1],2.23,0x20d59d)
     }
     return {p,obj,extra,y,kind,last}
   })
   this.count=mode==='push'?9:mode==='dig'?(l.deposits?.length||2):this.targets.length
   this.beacon=ring(root,0,0,0,1.83,0xffcf27)
   this.beacon.material.depthTest=true
   if(s.type==='med'||s.type==='post'){
     let rack=this.rack=group();this.model.root.add(rack);rack.position.set(0,this.model.roofY+.048,s.type==='post'?.29:.665)
     box(rack,metal,0,0,0,1.22,.066,1.04,.028)
     for(let sign of [-1,1]){
       box(rack,metal,sign*.575,.128,0,.05,.044,1.018)
       box(rack,metal,0,.128,sign*.493,1.2,.044,.043)
       for(let f of [-1,1])box(rack,metal,f*.573,.07,sign*.49,.05,.139,.05)
     }
     rack.visible=false
     for(let i=0;i<3;i++){
        const b=put(rack,s.type==='post'?parcel(i):prize(mode==='deliver'?'kit':'gift'))
        b.visible=false;this.cargo.push(b)
     }
   }
   if(mode==='dig'){
     const sand=this.bucket=put(this.model.loadAnchor,soil())
     this.dropMark=ring(this.root,0,0,0,.34,0xffe783)
     this.dropMark.material.transparent=true;this.dropMark.material.opacity=.86
     this.dropMark.material.depthWrite=false
     sand.scale.set(.245,.31,.25);sand.visible=false
   }
   if(mode!=='push'&&mode!=='dig'){
     for(let i=0;i<3;i++){
       const t=[.15,.44,.78][i],v=w.curve.getPointAt(t),tan=w.curve.getTangentAt(t)
       let side=i===1?-1:1
       const p=[v.x-tan.z*side*1.19,v.z+tan.x*side*1.19]
       let m=this.add(prize('acorn'),p,.42);m.scale.setScalar(.88)
       this.coins.push({p,m,base:m.position.y})
     }
   }
   this.trail=[]
 }
 get target(){
   if(this.mode==='dig')return this.targets[+this.got]
   if(this.mode==='push')return this.targets[0]
   return this.targets[min(this.step,this.targets.length-1)]
 }
 get progress(){return this.mode==='push'?this.round*3+this.rocks.filter(r=>r.done).length:this.step}
 goal(){
   let t=this.target,p=t.p
   if(this.mode==='push'){
    let closest=this.rocks.filter(r=>!r.done).sort((a,b)=>dist(a,p)-dist(b,p)).at(-1)
    if(closest&&dist(this.s,[closest.x,closest.z])>4)return [closest.x,closest.z]
   }
   return [...p]
 }
 steering(assist=true){
   if(this.free||this.mode==='dig')return null
   const {s,mode}=this
   if(mode==='push'){
     let p=this.target.p
     const remaining=this.rocks.filter(r=>!r.done).sort((a,b)=>b.z-a.z),r=remaining[0]
     if(assist&&r&&s.speed>0&&s.z<r.z+.6&&s.assistDelay<=0){
       this.alignRocks()
       this.emit('hint','回到石头后面，往前推！')
       return p
     }
     if(r&&remaining.length<3)return s.z>r.z+3.9?[r.x,r.z+1.9]:[r.x,r.z-2]
     return p
   }
   let p=[...this.target.p]
   if((mode==='water'||mode==='fire')&&dist(s,p)<10){p.slow=4.9;return p}
   if(dist(s,p)<5)return p
   const path=this.w.path;let best=Infinity,j=0
   for(let i=0;i<path.length;i++){
     const d=(path[i].x-s.x)**2+(path[i].z-s.z)**2
     if(d<best){best=d;j=i}
   }
   const to=path[min(path.length-1,j+8)]
   if((s.x-to.x)*(s.x-p[0])+(s.z-to.z)*(s.z-p[1])<0)return p
   return [to.x,to.z]
 }
 hint(){
   let {mode,s,target:t}=this
   if(this.free&&this.finished)return '自由驾驶 · 鸣笛找彩蛋'
   if(mode==='dig')return s.auto?'铲斗工作中…':this.got?'转到小车上方，打开铲斗':'挖一铲沙子'
   if(mode==='push')return s.blade>.37?'放下铲子':'把石头推进黄圈'
   if(mode==='plow')return t.last?'开到小木屋':s.blade>.37?'放下铲子':'推开雪堆'
   if(mode==='fire'||mode==='water')return dist(s,t.p)<8.9?'按住喷水':mode==='fire'?'开到篝火旁':'开到花田旁'
   if(mode==='gates')return '穿过金色光圈'
   if(mode==='ducks')return t.last?'带小鸭回池塘':'接上小鸭子'
   if(mode==='parcel')return t.last?'翻过山坡，送到邮局':'装上包裹，慢慢爬坡'
   if(mode==='stars')return t.last?'把礼物送到小屋':'点亮小星星'
   return t.last?'开到医院送货':mode==='multi'?'装上小包裹':'拿到小药箱'
 }
 win(){
   if(this.finished)return
   if(this.dropMark)this.dropMark.visible=false
   this.finished=true;this.beacon.visible=false;this.emit('finish',this.target.p)
 }
 next(){
   const t=this.target,mode=this.mode
   if((mode==='multi'||mode==='deliver'||mode==='stars'||mode==='parcel')&&!t.last){
      this.s.load=min(3,this.s.load+1)
   }
   if(mode==='ducks'&&!t.last)this.follow.push(t.obj)
   else if(mode!=='dig'&&mode!=='water'&&t.obj)t.obj.visible=false
   this.step++;this.hold=0
   if(t.extra?.isLight)t.extra.intensity=0
   this.emit(mode==='ducks'?'duck':'pickup',t.p)
   if(mode==='gates')this.s.boost=1.31
   if(this.mode==='dig'){
     if(this.free&&this.step===this.count){
       this.step=0;this.cycle++
       for(const site of this.deposits){site.obj.userData.restore();site.obj.scale.y=1}
       this.cartLoad.visible=false;this.emit('hint','第 '+this.cycle+' 车装好啦，接着挖！')
     }
     const next=this.deposits[this.step%this.deposits.length]
     this.sand=next.obj;Object.assign(this.targets[0],next)
   }
   if(this.step>=this.count)this.win()
 }
 // Automatic helper moves the same joints that manual ISO mode controls.
 startDig(){
   if(this.s.auto||this.finished)return
   const s=this.s,t=this.target.p,d=dist(s,t)
   if(d>5.38||d<1.31){this.emit('hint','按 R 或左摇杆键归位，也可按 Y 开车');return}
   s.auto=1;this.animTime=0
   this.manualFrom=s.joints?{...s.joints}:null
   s.flow=null;s.leftX=s.leftY=s.rightX=s.rightY=0
   let a=wrap(Math.atan2(t[0]-s.x,s.z-t[1])-s.yaw)
   const angle=s.swing+wrap(a-s.swing)
   let reach=clamp((d-2.28)/1.94,.11,1)
   this.frames=this.got?
    [[.36,s.swing,.88,s.stick,1],[.87,angle,.98,clamp(reach+.29),1],[.5,angle,.98,clamp(reach+.29),0],[.29,angle,.76,reach,0]]:
    [[.5,angle,.54,reach,0],[.48,angle,0,reach,0],[.52,angle,0,clamp(reach-.21),1],[.57,angle,.85,.63,1]]
   this.beginFrame()
 }
 beginFrame(){
   let s=this.s;this.from=[0,s.swing,s.boom,s.stick,s.curl];this.animTime=0
 }
 arms(dt){
   let s=this.s
   if(!s.auto)return
   let f=this.frames[0],u=clamp((this.animTime+=dt)/f[0])
   ;['swing','boom','stick','curl'].forEach((k,i)=>s[k]=mix(this.from[i+1],f[i+1],u*u*(3-2*u)))
   if(this.manualFrom){
      let dest=this.model.solve(f[2],f[3],f[4])
      for(let j of ['boom','stick','curl'])s.joints[j]=mix(this.manualFrom[j],dest[j],u*u*(3-2*u))
      s.curl=clamp((.08-s.joints.boom-s.joints.stick-s.joints.curl)/1.4)
      if(u>=1){this.manualFrom=null;s.joints=null}
   }
   if(u>=1){this.frames.shift();if(this.frames.length)this.beginFrame()
     else {s.auto=0;this.animTime=0}}
 }
 dig(){
    let {s,model,targets:[d,c]}=this
    model.tip.getWorldPosition(A)
    const atCart=dist(A,c.p)<1.88&&A.y>c.y+.75,atSand=dist(A,d.p)<1.69
    this.dropMark.position.set(A.x,this.got&&atCart?c.y+1.19:atSand?d.y+max(.13,1.1-dist(A,d.p)*.48)*this.sand.scale.y:this.w.height(A.x,A.z)+.073,A.z)
    this.dropMark.visible=!s.auto&&s.work
    this.dropMark.material.color.set((this.got?atCart:atSand&&A.y<d.y+.79)?0x24ffaa:0xffa418)
    if(!this.got){
      if(s.curl<.32&&A.y<d.y+.79&&dist(A,d.p)<1.69){
        this.cut=true;this.groove=[A.x-d.p[0],A.z-d.p[1]]
      }
      if(A.y>d.y+1.05||dist(A,d.p)>2.6)this.cut=false
      if(this.cut&&s.curl>.58){
        this.got=true;this.cut=false;this.bucket.visible=true;s.load=1
        this.emit('sand',d.p)
        this.sand.userData.dig(...this.groove)
        this.sand.scale.y=this.level.deposits?.62:this.step?.47:.81
      }
    }else if(s.curl<.27){
      if(atCart){
       this.cartLoad.visible=true;this.cartLoad.scale.y=.12+.75*(this.step+1)/this.count;this.emit('unload',c.p)
       this.got=false;this.bucket.visible=false;s.load=0;this.next()
      }else{
       this.got=false;this.bucket.visible=false;s.load=0;this.sand.userData.restore();this.sand.scale.y=this.level.deposits?1:this.step?.81:1
       this.emit('hint','沙子滑落了，再挖一铲吧')
      }
    }
 }
 alignRocks(renew=false){
   const [start,p]=this.level.points
   Object.assign(this.s,{x:start[0],z:start[1],speed:0,yaw:0,steer:0,tilt:0,blade:0,bladeTarget:0,slip:0,camYaw:0})
   this.rocks.forEach((r,i)=>{
     if(renew)r.done=false
     if(r.done)return
     r.x=p[0]+(i-1)*(this.round===2?.97:1.14)
     r.z=p[1]+[.22*abs(i-1),(i-1)*1.25,i===1?1.78:-1.04][this.round]
     r.m.position.set(r.x,this.w.height(r.x,r.z)+.52,r.z)
     r.m.scale.setScalar(this.round===2&&i===1?1.34:.98)
   })
 }
 push(){
    let {s,model,w}=this,goal=this.target.p
    model.tip.getWorldPosition(A)
    if(s.blade>.4||s.speed<.001)return
    let a=s.yaw+s.tilt*.262,fx=sin(a),fz=-cos(a),rx=cos(a),rz=sin(a)
    for(let r of this.rocks){
      if(r.done)continue
      let dx=r.x-A.x,dz=r.z-A.z,forward=dx*fx+dz*fz,lateral=dx*rx+dz*rz
      if(forward>-.74&&forward<.544&&abs(lateral)<1.91){
        let extra=.55-forward
        r.x+=fx*extra;r.z+=fz*extra
        r.x=clamp(r.x,-29,29);r.z=clamp(r.z,-29,29)
        r.m.rotation.x-=extra*cos(a);r.m.rotation.z-=extra*sin(a)
        r.m.position.set(r.x,w.height(r.x,r.z)+.52,r.z)
        if(abs(r.x-goal[0])>4.35||r.z<goal[1]-2.24||r.z>this.level.points[0][1]+2){
           this.alignRocks();this.emit('hint','石头归位啦，继续推！');return
        }
        if(dist(r,goal)<2.48){
         r.done=true;r.m.position.y-=.32;this.emit('sand',[r.x,r.z])
        }
      }
    }
    if(this.progress===9){this.win();return}
    if(this.rocks.every(r=>r.done)){
      this.round++
      this.emit('pickup',goal)
      this.alignRocks(true)
      this.emit('hint',this.round===1?'第二轮 · 试试斜排石头':'最后一轮 · 推走大石头')
    }
 }
 update(dt,k){
   let {s,mode,model,level:l}=this
   if(this.rack){
     this.rack.visible=s.load>0;model.roofGear.visible=!this.rack.visible
     this.cargo.forEach((b,i)=>{
       b.visible=i<s.load
       if(s.type==='post'){
          const y=[.068,.618,.972][i],lean=s.sway*(.35+i*.72),jiggle=sin(s.time*11+i)*min(.028,abs(s.speed)*.003)
          b.position.set(lean,y+abs(s.heave)*.11+abs(jiggle),s.heave*(.68+i*.42)+jiggle)
          b.rotation.set(s.heave*.24+jiggle,i*.069-.038,s.sway*(.24+i*.11))
          return
       }
       b.scale.setScalar(s.load===1?.78:.505)
       b.position.set((s.load>1&&i<2?(i?1:-1)*.293:0)+s.sway*.44,.047+abs(s.heave)*.22,(s.load===1?0:i<2?-.191:.187)+s.heave*.61)
       b.rotation.set(s.heave*.73,0,s.sway*.55)
     })
   }
   if(this.finished)return
   if(mode==='fire'||mode==='water'){
     let best=this.step,d0=dist(s,this.target.p)
     for(let i=this.step+1;i<this.targets.length;i++){
       const v=dist(s,this.targets[i].p)
       if(v<9&&(d0>=9||v+.72<d0)){best=i;d0=v}
     }
     if(best!==this.step){
       const a=this.target,b=this.targets[best]
       a.progress=this.hold;this.hold=b.progress||0
       this.targets[best]=a;this.targets[this.step]=b
     }
   }
   const t=this.target,d=dist(s,t.p)
   this.beacon.position.set(t.p[0],t.y+.13+.035*sin(s.time*3.8),t.p[1])
   this.beacon.scale.setScalar((mode==='push'?1.45:mode==='dig'?.88:1)+.042*sin(s.time*4))
   for(let o of this.coins){
     if(!o.m.visible)continue
     o.m.rotation.y=s.time*2;o.m.position.y=o.base+.116*sin(s.time*3.1)
     if(dist(s,o.p)<1.54){o.m.visible=false;this.found++;this.emit('coin',o.p)}
   }
   if(mode==='dig'){this.dig();return}
   if(mode==='push'){this.push();return}
   if(mode==='ducks'){
    let x=s.x-sin(s.yaw)*1.52,z=s.z+cos(s.yaw)*1.52
    for(let m of this.follow){
     let q=m.position,d=hypot(x-q.x,z-q.z),f=clamp((d-1.05)*dt*8/(d||1))
     if(d>.25)m.rotation.y=-Math.atan2(x-q.x,q.z-z)
     q.x=mix(q.x,x,f);q.z=mix(q.z,z,f);q.y=this.w.height(q.x,q.z)+.065*abs(sin(s.time*9));x=q.x;z=q.z
    }
   }
   if(mode==='water'||mode==='fire'){
     if(mode==='fire'){
       for(let i=this.step;i<this.targets.length;i++){
         const a=this.targets[i],sz=1-(i===this.step?this.hold:a.progress||0)*.9
         a.obj.scale.set(sz,sz*(1+.18*sin(s.time*8+i)),sz)
         a.extra.intensity=sz*(5+sin(s.time*12)*2)
       }
     }
     if(k.do&&d<9){
       this.hold=min(1,this.hold+dt*(mode==='fire'?.62:.84))
       if(mode==='water')t.obj.scale.setScalar(.56+this.hold*1.02)
       if(this.hold>=1)this.next()
     }
   }else if(mode==='plow'&&!t.last){
     model.tip.getWorldPosition(A)
     if(s.blade<.41&&dist(A,t.p)<2.29&&s.speed>.04){this.emit('snow',t.p);this.next()}
   }else{
     if(t.obj&&mode!=='gates'&&mode!=='ducks'){
      t.obj.rotation.y+=dt*1.57;t.obj.position.y=t.y+(t.last?1.19:.55)+.13*sin(s.time*3.15)
     }
     if(d<(mode==='gates'?2.79:2.33))this.next()
   }
 }
}
