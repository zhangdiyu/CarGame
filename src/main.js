import * as T from 'three'
import {loadLand} from './natural.js'
import {courier,makeCourier} from './courier.js'
import {american,makeUSA} from './american.js'
import {chinese,makeCN} from './chinese.js'
import {levels} from './levels.js'
import {homeMap,landscape,dispose,mod,abs,min,max,hypot,sin,cos,clamp,PI,mix} from './terrain.js'
import {View} from './view.js'
import {fleet,makeFleet} from './fleet.js'
import {machines,makeMachine} from './machines.js'
import {Mission} from './mission.js'
import {makeSurprises} from './surprises.js'
import {Controls,excavate,isMachine,move,workControls,spawnState,wrap,dist} from './drive.js'
import {ToySounds} from './sound.js'
import {nut,badge,icon,carIcon} from './icons.js'
const $=id=>document.getElementById(id),html=(id,h)=>{if($(id).cached!==h){$(id).innerHTML=h;$(id).cached=h}}
const vehicles=[...american,...chinese,...fleet,...machines,courier],names={med:'救护车',police:'警车',fire:'消防车',post:'邮车',dozer:'推土机',digger:'挖掘机'},types=Object.keys(names)
const storeKey='pineconeBay2',read=()=>{try{return JSON.parse(localStorage.getItem(storeKey))||{}}catch{return {}}}
const data={index:0,ids:{},stars:{},sound:true,assist:true,light:false,freeBest:0,...read()}
const save=()=>{try{localStorage.setItem(storeKey,JSON.stringify(data))}catch{}}
let index=clamp(data.index,0,levels.length-1),type=levels[index].type
const family=()=>vehicles.filter(v=>v.type===type),car=()=>family().find(v=>v.id===data.ids[type])||family()[0]
const audio=new ToySounds(),input=new Controls()
audio.enabled=data.sound
const view=new View($('world'))
let needsFrame=true
function resizeWorld(){view.resize();needsFrame=true}
view.light=data.light;resizeWorld()
let mode='home',panel='',prior='',cursor=0,s,w,mission,model,extras,cam=0,free=false,clock=0,toastTime=0,finishAt=0,twist=-2.18,drag=null,spin=0,stars=0
let wantsAction=false,selectedPad=-1,simKey=''
const key=t=>`<span class="key">${t}</span>`
const btn=(act,h,label,cls='')=>`<button class="${cls}" data-act="${act}" title="${label}" aria-label="${label}">${h}</button>`
const pad=()=>input.hasPad
const keyname=(p,k)=>key(pad()?p:k)
const num=i=>String(i+1).padStart(2,'0')
const setToast=(txt,t=2)=>{$('toast').textContent=txt;$('toast').classList.add('show');toastTime=t}
const skin=spec=>spec.type==='post'?makeCourier(spec):isMachine(spec.type)?makeMachine(spec):american.includes(spec)?makeUSA(spec):chinese.includes(spec)?makeCN(spec):makeFleet(spec)
function tools(){
 const home=mode==='home'
 html('tools',(home?btn('album',icon('album')+'<b>图鉴</b>','全部 '+vehicles.length+' 辆车 · G','albumBtn'):btn('reset',icon('again'),'回到安全位置 · R'))+
 btn('mute',icon(data.sound?'sound':'mute'),data.sound?'关闭声音 · M':'打开声音 · M')+
 (home?btn('full',icon('full'),'全屏'):btn('camera',icon('cam'),s?.work?'切换镜头 · V':'切换镜头 · C'))+
 (home?btn('help',icon(pad()?'game':'help'),'手柄与键盘 · H',pad()?'connected':''):btn('pause',icon('pause'),'暂停 · Esc')))
}
function paintGarage(){
 let spec=car(),list=family()
 html('types',types.map(t=>btn('type-'+t,carIcon(t)+names[t]+'<small>'+vehicles.filter(v=>v.type===t).length+'</small>',names[t],t===type?'selected':'')).join(''))
 const pos=list.indexOf(spec),med=type==='med'
 $('prev').hidden=$('next').hidden=$('dots').hidden=list.length<2
 html('vehicleName',spec.name+'<small>'+(spec.prototype||spec.desc)+'<i>'+num(pos)+' / '+list.length+'</i></small>');$('vehicleName').title=spec.desc
 $('dots').classList.toggle('med',med)
 html('dots',med?[[0,'美系 6'],[6,'中国 6'],[12,'童趣 12']].map(([n,label],i)=>btn('id-'+n,label,label,pos>=n&&pos<([6,12,24][i])?'on':'')).join(''):list.map((v,i)=>btn('id-'+i,'',v.name+' · '+v.desc,v===spec?'on':'')).join(''))
 html('choose',icon('map',25)+`<span><small>${pad()?'Y · ':''}第 ${num(index)} 关</small>${levels[index].name}</span>`)
 html('roam',icon('compass')+'<span>自由玩</span>')
 html('start',keyname('A','↵')+'出发'+icon('go',25))
 tools()
}
function present(reset=true){
 const spec=car()
 s=spawnState(homeMap,spec)
 Object.assign(s,{x:0,z:0,y:.015,time:clock,yaw:-2.18,lights:false,blade:.22,boom:.51,stick:.31,curl:.63})
 if(reset){twist=-2.18;spin=0}
 model=skin(spec);view.setModel(model)
 paintGarage()
}
function removeMission(){
 if(mission){dispose(mission.root);mission=null}
 if(extras){dispose(extras.root);extras=null}
}
function garage(){
 panel='';mode='home';free=false;finishAt=0;audio.stop();wantsAction=false
 $('cover').hidden=true;$('hud').hidden=true;$('garage').hidden=false;document.body.classList.remove('play')
 removeMission()
 if(!view.home){w=landscape(homeMap);view.change(homeMap,w)}
 present()
}
function chooseType(t){
 type=t;if(levels[index].type!==t)index=levels.findIndex(l=>l.type===t)
 data.index=index;save();present()
}
function pickCar(i){
 let next=family()[mod(i,family().length)]
 data.ids[type]=next.id;save();present(false);audio.play('click')
}
function event(id,p){
 if(id==='hint'){setToast(p);return}
 if(id==='finish'){
   if(!free){
     stars=mission.coins.length?1+Number(mission.found>=1)+Number(mission.found===3):3
     data.stars[index]=max(stars,data.stars[index]||0);save()
     finishAt=s.time+1.26;s.speed=0;s.siren=false;s.action=0;audio.stop();audio.play('win')
     view.burst(s.x,s.y+1.85,s.z,'win',126)
   }else{
     setToast('太棒了！按 R 或左摇杆键再玩一次',4)
     view.burst(s.x,s.y+2,s.z,'win',80);audio.play('win')
   }
   return
 }
 if(id==='coin'){audio.play('pickup');view.burst(p[0],w.height(...p)+.73,p[1],'coin',10)}
 else if(id==='splash'||id==='bump'){audio.play(id);view.burst(s.x,s.y+.22,s.z,id==='splash'?id:'dirt',10)}
 else if(p){
   audio.play(id);view.burst(p[0],w.height(...p)+(id==='unload'?1.14:.46),p[1],id==='unload'?'sand':id,22)
   if(id==='duck')setToast('嘎嘎，跟我来！',1.2)
 }
}
function run(asFree=false){
 mode='play';panel='';free=asFree;finishAt=0;cam=0;wantsAction=false;drag=null;audio.stop()
 $('toast').classList.remove('show');$('cover').hidden=true;$('garage').hidden=true;$('hud').hidden=false
 document.body.classList.add('play')
 let l=levels[index]
 type=l.type;removeMission()
 if(view.level!==l){w=landscape(l);view.change(l,w)}
 model=skin(car());view.setModel(model)
 s=spawnState(l,car());s.y=w.height(s.x,s.z)
 mission=new Mission(l,w,s,model,event,free);view.scene.add(mission.root)
 extras=makeSurprises(l,w.height);view.scene.add(extras.root)
 tools();audio.play('start');paintHud();input.clear()
 if(free)setToast(s.type==='digger'?'自由玩 · 挖满一车还能继续装':'自由玩 · 探索小岛，按喇叭打招呼',2.5)
}
function reset(){
 if(free&&mission.finished){run(true);return}
 let target=mission.target.p,l=mission.level
 if(l.mode==='push')mission.alignRocks()
 else if(l.mode==='dig'){
   let fresh=spawnState(l,car())
   for(let k of ['x','z','yaw','camYaw','swing','stick','boom','curl','auto','work','blade'])s[k]=fresh[k]
   if(mission.got){s.curl=1;s.boom=.86}
   s.flow=null;s.joints=model.solve(s.boom,s.stick,s.curl);s.trackL=s.trackR=0;mission.cut=false
 }else{
   let j=w.path.reduce((best,v,i)=>dist(v,target)<dist(w.path[best],target)?i:best,0)
   let p=w.path[max(0,j-16)];s.x=p.x;s.z=p.z;s.yaw=Math.atan2(target[0]-s.x,s.z-target[1]);s.camYaw=s.yaw
   s.blade=0;s.bladeTarget=0;s.tilt=0
 }
 Object.assign(s,{speed:0,steer:0,slip:0,y:w.height(s.x,s.z),pitch:0,roll:0,assistDelay:0})
 view.snap=true;setToast('准备好了！',1.14)
}
function hudOps(){
 const active=s.type==='digger'||s.type==='dozer'||s.type==='fire'
 const verb=s.type==='fire'?'喷水':s.type==='digger'?(mission.got?'卸沙':'挖沙'):s.blade>.44?'降铲':'抬铲'
 html('ops',btn('horn',icon('horn'),'鸣笛 · X')+btn('lights',icon('light'),'切换警灯和警笛 · F')+
 (s.type==='digger'?btn('mode',s.work?'行驶':'作业','切换行驶与作业','special'):'')+(active?btn('action',keyname('A','空格')+verb,verb,'special'):''))
}
function levers(){
 const on=s.work
 const g=$('joysticks');g.hidden=!on
 if(!on)return
 const names=pad()?['左摇杆','右摇杆']:['W A S D','I J K L']
 const stick=(name,u,l,r,b)=>'<'+'div class="joystick"><span>'+u+'</span><span>'+l+'</span><div class="base"><i></i></div><span>'+r+'</span><span>'+b+'</span><b>'+name+'</b></div>'
 html('joysticks',stick(names[0],'伸斗杆','左转','右转','收斗杆')+stick(names[1],'落大臂','收斗','卸斗','抬大臂'))
 const dots=g.querySelectorAll('i')
 dots[0].style.transform='translate('+((s.leftX||0)*68)+'%,'+(-(s.leftY||0)*68)+'%)'
 dots[1].style.transform='translate('+((s.rightX||0)*68)+'%,'+(-(s.rightY||0)*68)+'%)'
}
function paintHud(){
 levers()
 let l=mission.level,t=mission.target,p=mission.goal()
 html('job',`<b>${free?'自由玩':num(index)}</b> ${l.name} <span class="counter">${mission.progress} / ${mission.count}</span>`)
 const surf={road:'土路',street:'公路',snowroad:'雪道',grass:'草地',puddle:'水洼',ice:'冰面',gravel:'碎石',snow:'深雪',mud:'泥地'}
 let extra=mission.coins.length?nut+' '+mission.found+' / 3':s.type==='digger'?(s.work?'ISO 双杆':'行驶模式'):'第 '+(mission.round+1)+' 轮'
 if((s.type==='med'||s.type==='post')&&s.load)extra+=' · 载货 '+s.load
 html('extra',extra+' <em>'+surf[s.surface]+'</em>')
 let prompt=s.type==='digger'||s.type==='fire'&&dist(s,p)<9||s.type==='dozer'&&s.blade>.37?keyname('A','空格'):keyname('RT','↑')
 if(free&&mission.finished)prompt=keyname('X','X')
 html('tip',prompt+mission.hint())
 $('tip').hidden=!!finishAt
 hudOps()
 let pin=$('pin');pin.hidden=mission.finished
 if(pin.hidden)return
 let v=view.project(p[0],w.height(...p)+(l.mode==='dig'?1.92:2.36),p[1])
 let d=dist(s,p)
 let off=abs(v.x)>.85||v.z>1||v.y<-.78
 let angle=wrap(Math.atan2(p[0]-s.x,s.z-p[1])-(s.type==='digger'&&cam===1?s.yaw+s.swing+.21:s.camYaw))
 let x=off?.5+Math.sign(angle)*.395:clamp(.5+v.x*.5,.085,.915),y=off?.48:clamp(.5-v.y*.5,.19,.71)
 pin.style.transform='translate3d('+Math.round(x*innerWidth)+'px,'+Math.round(y*innerHeight)+'px,0) translate(-50%,-100%)'
 html('pin',icon(off?(angle<0?'left':'right'):l.type==='fire'?'drop':l.type==='digger'?'shovel':'flag',18)+Math.ceil(d)+' m')
}
function toggleSound(){data.sound=!data.sound;audio.set(data.sound);save();tools()}
function assist(){data.assist=!data.assist;save();setToast(data.assist?'小手辅助已开启':'手动驾驶')}
function changeView(){
 const rig=s.type==='digger'
 cam=mod(cam+1,rig?4:3);view.snap=true
 setToast((rig?['作业全景','驾驶室视角','俯视镜头','侧面近景']:['跟车镜头','远景镜头','俯视镜头'])[cam],1.21)
}
function toggleWork(){
 if(s.type!=='digger'||s.auto)return
 s.work=!s.work;s.flow=null;s.leftX=s.leftY=s.rightX=s.rightY=0;s.trackL=s.trackR=0;view.snap=true;tools();setToast(s.work?(pad()?'双摇杆作业 · A 辅助挖装':'双杆作业 · 空格辅助挖装'):(pad()?'行驶模式 · 左摇杆开车':'行驶模式 · WASD 开车'))
}
function siren(){if(s.machine||s.type==='post'){s.lights=!s.lights;setToast(s.lights?'警灯开':'警灯关',1)}
 else {if(s.siren){s.siren=false;s.lights=false}else if(!s.lights){s.lights=true}else s.siren=true
 setToast(s.siren?'警灯和警笛':s.lights?'只开警灯':'警灯关闭',1)}}
function horn(){s.horn=.55;audio.play('horn')}
function drive(k,dt){
 if(finishAt){
   s.time+=dt;view.pose(s,dt);extras.update(dt,s)
   if(s.time>=finishAt){finishAt=0;openPanel('win')}
   return
 }
 if(k.pause){openPanel('pause');return}
 if(k.garage){garage();return}
 if(k.help){openPanel('help');return}
 if(s.work?k.workCam:k.view)changeView()
 if(k.reset)reset()
 if(k.mode)toggleWork()
 if((s.work?k.workAssist:k.assist))assist()
 if(k.horn)horn()
 if((s.work?k.workLight:k.lights))siren()
 if(k.ok&&s.type==='digger')mission.startDig()
 if(k.ok&&['med','police','post'].includes(type))horn()
 s.time+=dt
 k.do=k.do||wantsAction
 s.action=s.type==='fire'&&k.do?1:0
 workControls(s,k,dt);excavate(s,k,dt,model);mission.arms(dt)
 move(s,k,w,dt,mission.steering(data.assist),data.assist,event)
 view.pose(s,dt);mission.update(dt,k)
 extras.update(dt,s)
 audio.drive(s,dt)
}
function homeTick(k,dt){
 if(k.ok){run();return}
 if(k.help){openPanel('help');return}
 if(k.mode){openPanel('scenes');return}
 if(k.album){openPanel('album');return}
 if(type==='med'&&k.reset){pickCar((family().indexOf(car())<6?6:family().indexOf(car())<12?12:0));return}
 if(k.free||k.horn){run(true);return}
 if(k.step==='up'||k.step==='down'){chooseType(types[mod(types.indexOf(type)+(k.step==='up'?-1:1),types.length)]);audio.play('click')}
 if(k.step==='left'||k.step==='right'||k.lights||k.view)pickCar(family().indexOf(car())+((k.step==='left'||k.lights)?-1:1))
 if(abs(k.rx)>.04)twist-=k.rx*dt*2
 if(!drag){twist+=spin*dt;spin*=Math.exp(-dt*5)}
 s.time=clock;s.yaw=twist+(drag?0:.089*sin(clock*.49))
 if(type==='digger'){s.boom=.55+.07*sin(clock*.9);s.curl=.55+.15*cos(clock*.8)}
 if(type==='dozer')s.blade=.24+.11*sin(clock*1.2)
 view.pose(s,dt)
}
function art(i){
 const [sky,grass,tree,sun]=[['#85cecf','#8fb854','#287f58','#ffeb95'],['#7ed7f9','#5ccdd5','#267962','#fffabb'],['#8cd4e3','#d6bd52','#76a93a','#fffcb4'],['#81d7e4','#ecb55d','#a47553','#ffe78b'],['#b7e8f2','#90c571','#fa91ac','#fff8d1'],['#a0bcc5','#6ca59a','#396872','#cee3e6'],['#fbc475','#efaa46','#ba5021','#fff493'],['#9bc6e1','#ebf7ff','#4c7c96','#fff'],['#f79586','#cc7952','#794157','#ffef9e'],['#214775','#607ba4','#194762','#fbf2c4'],['#aacea7','#619248','#266749','#fcd46a'],['#9ac3c1','#558548','#235340','#ffe393']][i]
 let p=`<svg class="art" viewBox="0 0 180 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="180" height="120" fill="${sky}"/><circle cx="127" cy="25" r="16" fill="${sun}"/><path fill="${tree}" opacity=".48" d="M-5 80Q12 0 95 55Q165 17 184 63v38H0Z"/><path fill="${grass}" d="M0 60Q80 43 180 65V120H0Z"/><path d="M100 56Q74 56 111 73T59 124" fill="none" stroke="${i===1||i===5?'#819999':'#f1ce93'}" stroke-width="26"/>`
 for(let j=0;j<3;j++){
   let x=[22,48,158][j],y=[50,35,40][j]
   p+=`<g transform="translate(${x} ${y})"><path stroke="#7b5739" stroke-width="6" d="M0 4v32"/>`
   if(i===1&&j===1)p+='<path d="M-12 31 -7-7H7l5 38Z" fill="#fffbdf"/><path d="M-10 16h20v9h-20ZM-9 0H9v8H-9ZM-13-6 0-17 13-6Z" fill="#db4b2e"/>'
   else if(i===3)p+=`<path d="M-18 28-10 8 2 0 15 13 20 30Z" fill="${tree}"/>`
   else if([0,7,8,9,10,11].includes(i))p+=`<path d="M0-17 20 21h-40Z" fill="${tree}"/><path d="M0-21 16 6h-32Z" fill="${i===7?'white':tree}"/>`
   else p+=`<circle r="17" fill="${tree}"/><circle cx="8" cy="6" r="12" fill="${tree}"/>`
   p+='</g>'
 }
 if(i===2)p+='<g stroke="#fff9de" stroke-width="6"><path d="M31 10l36 37m0-37L31 47"/></g>'
 if([5,7,9,11].includes(i))for(let j=0;j<26;j++)p+=`<path stroke="#fff" stroke-linecap="round" stroke-width="2.5" opacity=".7" d="M${(j*37)%180} ${j*17%99}l${(i===5||i===11)?'-3 6':'0 .5'}"/>`
 return p+'</svg>'
}
const albumList=types.flatMap(type=>vehicles.filter(v=>v.type===type))
const galleryCols=()=>innerWidth<660?3:innerWidth<1000?4:6
function albumPanel(){
 let list=albumList.map((v,i)=>{
   const src=typeof THUMBNAILS!=='undefined'?THUMBNAILS[v.id]:null
   const preview=src?'<img draggable="false" alt="" src="'+src+'">':carIcon(v.type)
   const sub=v.type==='med'?(v.prototype||'童趣 · '+v.name):names[v.type]+' · '+v.name
   return btn('pick-'+i,'<i>'+num(i)+'</i>'+preview+'<b>'+v.name+'</b><small>'+(v.prototype||v.desc)+'</small>',sub,cursor===i?'chosen':'')
 }).join('')
 return title('车队图鉴 <small>'+vehicles.length+' 辆</small>')+'<div class="collection">'+list+'</div>'
}
function title(txt){return `<div class="title"><h2>${txt}</h2>${btn('close',icon('close',20),'关闭','round')}</div>`}
const options=()=>panel==='pause'?[['resume','接着玩','go'],['reset','帮我归位','again'],['again','重新开始','flag'],['scenes','换个场景','map'],['help','操作指南','game'],['garage','回车库','home']]:panel==='win'?[['continue',index===levels.length-1?'再来一圈':'下一关','go'],['again','再玩一次','again'],['garage','回车库','home']]:[['assist',data.assist?'辅助开':'手动开','game'],['quality',data.light?'省电画质':'精细画质','sun'],['full','全屏','full'],['close','知道啦','ok']]
function openPanel(which,at){
 prior=panel;panel=which;cursor=at??(which==='scenes'?index:which==='album'?albumList.indexOf(car()):0)
 wantsAction=false;audio.stop();input.clear();$('cover').hidden=false
 drawPanel()
}
function drawPanel(){
 const dialog=$('dialog'),l=levels[index]
 dialog.className=panel==='album'?'archive':panel==='scenes'?'wide':panel==='help'?'':'small'
 let content='',items=options()
 const buttons=items.map(([act,label,im],i)=>btn(act,icon(im,21)+label,label,cursor===i?'chosen':'')).join('')
 if(panel==='album')content=albumPanel()
 else if(panel==='scenes'){
   content=title('去哪儿玩？')+'<div class="scenes">'+levels.map((l,i)=>btn('scene-'+i,art(i)+`<span class="num">${num(i)}</span>${carIcon(l.type)}<b>${l.name}</b><small>${l.tag}</small>${data.stars[i]?'<span class="done">'+icon('star',22)+'</span>':''}`,l.name,cursor===i?'chosen':'')).join('')+
   `</div><p class="blurb">${levels[cursor].desc}　${keyname('A','↵')} 出发</p>`
 }else if(panel==='pause')content=title('休息一下')+'<div class="menus">'+buttons+'</div>'
 else if(panel==='win'){
   content=`<div class="hero"><div class="medal">${[0,1,2].map(i=>'<span style="color:'+(i<stars?'#ffbc22':'#ded8bf')+'">'+icon('star',52)+'</span>').join('')}</div><h2>${['送到啦！','巡逻完成！','花儿开啦！','大力士！','装满啦！','快递到啦！','小鸭到家啦！','道路畅通！','火灭啦！','星光点亮啦！','装车高手！','邮件送到啦！'][index]}</h2><p class="subtle">${mission.coins.length?'收集松果 '+mission.found+' / 3　':''}已完成 ${Object.keys(data.stars).length} / ${levels.length} 关</p></div><div class="menus">${buttons}</div>`
 }else{
  let rows=[['前进 / 倒车','RT / LT','W / S'],['转向','左摇杆','A / D'],['刹车','B','Shift'],['鸣笛 / 找彩蛋','X','X'],['换镜头','RB','C'],['警笛和警灯','LB','F'],['喷水 / 升降铲刀','A','空格'],['调铲刀高度和角度','右摇杆','I K / J L'],['挖机行驶 / 作业','Y','Y'],['自动挖沙 / 卸沙','A','空格'],['回转 / 斗杆','左杆','A D / W S'],['动臂 / 铲斗','右杆','I K / J L'],['左履带前 / 后','LT / LB','Q / Z'],['右履带前 / 后','RT / RB','E / C'],['归位 / 暂停','L3 / Start','R / Esc'],['小手辅助','R3','T']]
  content=title('小司机手册')+`<p class="subtle">车库用 ↑ ↓ 换车种，← → 换车型，Y 选关，X 自由玩，手柄 B 或键盘 G 看图鉴。救护车按 R 或 L3 切换系列。拖动车身可旋转。<br>${pad()?'手柄已连接':'连上手柄后按任意键唤醒'}。驾驶时也能直接推左摇杆前进。</p><div class="guide">${rows.map(([a,b,c])=>`<div><span>${a}</span><strong>${b} <small>${c}</small></strong></div>`).join('')}</div><p class="subtle">小手辅助会帮忙跟路和停在喷水点。挖机 ISO 作业时，左杆上推伸斗杆，右杆下拉抬臂、向左收斗。方向键联动履带，按 R3 或 V 进入驾驶室，再按切换俯视、侧面和全景。按 A 或空格辅助挖沙，再按一次卸车。<br>收集 3 颗松果拿满星。自由玩没有自动转向和结算，想玩多久都行。</p><div class="ctrl">${buttons}</div>`
 }
 html('dialog',content)
 if(panel==='scenes'||panel==='album')dialog.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
}
function closePanel(){
 if(panel==='win'){garage();return}
 if((panel==='help'||panel==='scenes')&&prior==='pause'){openPanel('pause');return}
 panel='';prior='';$('cover').hidden=true;input.clear()
}
function menuTick(k){
 if(k.help&&panel!=='help'&&panel!=='win'){openPanel('help');return}
 if(k.back||k.pause||k.help){closePanel();return}
 let items=options(),isMap=panel==='scenes',isAlbum=panel==='album',n=isMap?levels.length:isAlbum?albumList.length:items.length
 if(isAlbum&&k.garage){closePanel();return}
 if(k.step){
   let dx=k.step==='left'?-1:k.step==='right'?1:0,dy=k.step==='up'?-1:k.step==='down'?1:0
   const prev=cursor
   cursor=mod(cursor+dx+dy*(isMap?(innerWidth<innerHeight?2:6):isAlbum?galleryCols():1),n)
   if(isAlbum){
     const grid=$('dialog').querySelectorAll('.collection button')
     grid[prev].classList.remove('chosen');grid[cursor].classList.add('chosen')
     grid[cursor].scrollIntoView({block:'nearest'})
     $('dialog').cached=null
   }else drawPanel()
   audio.play('click')
 }
 if(k.ok)dispatch(isMap?'scene-'+cursor:isAlbum?'pick-'+cursor:items[cursor][0])
}
function dispatch(act){
 audio.unlock();audio.play('click')
 if(!act)return
 if(act.startsWith('type-'))chooseType(act.slice(5))
 else if(act.startsWith('pick-')){
   let v=albumList[+act.slice(5)]
   data.ids[v.type]=v.id;closePanel();chooseType(v.type)
 }
 else if(act.startsWith('id-'))pickCar(+act.slice(3))
 else if(act.startsWith('scene-')){
   data.index=index=+act.slice(6);save();run()
 }else switch(act){
  case 'prev':pickCar(family().indexOf(car())-1);break
  case 'next':pickCar(family().indexOf(car())+1);break
  case 'start':run();break
  case 'roam':run(true);break
  case 'again':run(free);break
  case 'continue':data.index=index=mod(index+1,levels.length);save();run();break
  case 'garage':garage();break
  case 'pause':case 'help':case 'album':case 'scenes':openPanel(act);break
  case 'close':case 'resume':closePanel();break
  case 'choose':openPanel('scenes');break
  case 'camera':changeView();break
  case 'reset':reset();if(panel)closePanel();break
  case 'lights':siren();break
  case 'mode':toggleWork();break
  case 'horn':horn();break
  case 'mute':toggleSound();break
  case 'assist':assist();drawPanel();break
  case 'quality':data.light=!data.light;view.light=data.light;save();resizeWorld();drawPanel();break
  case 'action':if(type!=='fire')simKey='Space';break
  case 'full':
   try{
     const root=document.documentElement
     const r=(document.fullscreenElement||document.webkitFullscreenElement)?(document.exitFullscreen||document.webkitExitFullscreen).call(document):(root.requestFullscreen||root.webkitRequestFullscreen).call(root)
     r?.catch(()=>setToast('请用浏览器的全屏按钮'))
   }catch{setToast('请用浏览器的全屏按钮')}
 }
}
function init(){
 html('badge',badge);html('prev',icon('left',28));html('next',icon('right',28))
 $('choose').title='选择场景 · Y';$('roam').title='自由玩 · X / V'
 input.attach(()=>audio.unlock())
 window.addEventListener('resize',resizeWorld)
 window.addEventListener('pointerdown',e=>{
   audio.unlock()
   if(e.target.closest('[data-act="action"]'))wantsAction=true
   if(e.target===$('world')&&mode==='home'&&!panel){
     drag={x:e.clientX,t:performance.now()};e.target.setPointerCapture(e.pointerId);spin=0
   }
 })
 window.addEventListener('pointermove',e=>{
   if(!drag)return
   let dx=e.clientX-drag.x,dt=max(12,performance.now()-drag.t)
   twist-=dx*.009;spin=clamp(-dx*5/dt,-2,2);drag={x:e.clientX,t:performance.now()}
 })
 for(let name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,()=>{drag=null;wantsAction=false})
 document.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(b){b.blur();dispatch(b.dataset.act||b.id)}
   if(e.target===$('cover'))closePanel()
 })
 const pause=()=>{audio.stop();wantsAction=false;input.clear();if(mode==='play'&&!panel&&!finishAt)openPanel('pause')}
 window.addEventListener('blur',pause)
 document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio.ctx?.suspend()}})
 $('world').addEventListener('webglcontextlost',e=>{e.preventDefault();pause();$('boot').hidden=false;$('bootText').textContent='画面正在恢复…'})
 $('world').addEventListener('webglcontextrestored',()=>location.reload())
 garage();requestAnimationFrame(frame)
}
function getPad(){
 try{
   let pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected)
   return pads.find(p=>p.buttons.some(b=>b.pressed))||pads.find(p=>p.index===selectedPad)||pads[0]
 }catch{}
}
let last=0,fpsAt=0,fpsCount=0
const meter=document.createElement('div')
meter.hidden=true;meter.id='meter';document.body.appendChild(meter)
window.addEventListener('keydown',e=>{if(e.code==='KeyB'&&!e.metaKey&&!e.ctrlKey&&!e.repeat)meter.hidden=!meter.hidden})
function frame(now){
 if(!panel)view.budget(now-last)
 if(meter.hidden){fpsAt=now;fpsCount=0}
 else if(++fpsCount&&now-fpsAt>640){
   meter.textContent=Math.round(fpsCount*1000/(now-fpsAt))+' FPS  ·  '+view.gl.domElement.width+' × '+view.gl.domElement.height
   fpsCount=0;fpsAt=now
 }
 const dt=clamp((now-last)/1000||.016,.0001,.066);last=now;clock+=dt
 const gamepad=getPad(),wasPad=input.hasPad
 if(gamepad){selectedPad=gamepad.index;if(gamepad.buttons.some(b=>b.pressed)&&audio.ctx?.state!=='running')audio.unlock()}
 if(simKey){input.taps.add(simKey);simKey=''}
 const k=input.read(dt,gamepad)
 if(wasPad!==pad()){
   if(!pad()&&mode==='play'&&!panel&&!finishAt)openPanel('pause')
   setToast(pad()?'手柄已连接':'手柄已断开')
   if(mode==='home')paintGarage();else tools()
   if(panel)drawPanel()
 }
 if(k.mute)toggleSound()
 const was=mode,overlay=panel
 if(overlay)menuTick(k)
 else if(mode==='home')homeTick(k,dt)
 else drive(k,dt)
 if(needsFrame||!panel||overlay!==panel||mode!==was||!$('boot').hidden){
   needsFrame=false
   if(mode!==was||overlay!==panel)view.pose(s,0)
   view.draw(s,dt,mission,cam)
   if(mode==='play')paintHud()
   $('boot').hidden=true
 }
 if(toastTime>0&&(toastTime-=dt)<=0)$('toast').classList.remove('show')
 requestAnimationFrame(frame)
}
loadLand().then(init,init)
