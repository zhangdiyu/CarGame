import {courses,circuit} from './circuit.js'
import {district} from './district.js'
import {ratings} from './tuning.js'
const {cos,sin,round}=Math
export const difficultyNames=['休闲','标准','挑战']
export function stopwatch(value){
 const cs=Math.floor(value*100)
 return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
}
const tracks=courses.map((_,i)=>circuit(i))
function path(track){
 return Array.from({length:200},(_,i)=>{
   const p=track.at(track.length*i/200)
   return [p.x,p.z].map(round).join(',')
 }).join(' ')
}
export const eventKey=(index,difficulty,assist)=>[index,difficulty,Number(assist)].join('-')
export function entry(car,data,pad,cursor){
 const keys=pad?['左杆','A','B','RT','B','A']:['方向键','回车','Esc','W','Shift','空格']
 return '<div class="entryTop"><strong>'+car.name+'</strong><div class="ratings">'+ratings(car.id)+'</div></div>'+
 '<div class="circuits">'+tracks.map((t,i)=>{
   const best=data.times?.[eventKey(i,data.raceClass,data.assist)]
   const svg='<svg viewBox="-125 -108 250 216" aria-hidden="true"><polygon points="'+path(t)+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="8"/><circle cx="'+t.at(0).x+'" cy="'+t.at(0).z+'" r="9" fill="#ffbd4d" stroke="#161e26" stroke-width="3"/></svg>'
   return '<button class="'+(cursor===i?'chosen':'')+'" data-act="circuit-'+i+'">'+svg+'<span><strong>'+t.name+'</strong><small>'+round(t.length)+' m　× 3 圈</small><small>'+t.tag+'</small><i>'+(best?'最佳 '+stopwatch(best):'尚无成绩')+'</i></span></button>'
 }).join('')+'</div><div class="raceClass">'+difficultyNames.map((n,i)=>'<button class="'+(i===data.raceClass?'active ':'')+(i+2===cursor?'chosen':'')+'" data-act="class-'+i+'">'+n+'</button>').join('')+
 '<button class="'+(cursor===5?'chosen':'')+'" data-act="assist">转向辅助　'+(data.assist?'开':'关')+'</button></div>'+
 '<p class="driveGuide">'+keys[3]+' 油门　'+keys[4]+' + 转向漂移　'+keys[5]+' 氮气<br>跟车或漂移蓄能，松开漂移键获得短暂加速。选中赛道按 '+keys[1]+' 发车。</p>'
}
export function podium(r,record){
 const s=r.states[0]
 return '<div class="podium"><small>'+r.track.name+'　/　'+difficultyNames[r.difficulty]+'　/　3 圈</small>'+
 '<h2>第 '+s.rank+' 名　'+stopwatch(s.finishTime)+'</h2><p>'+(record?'刷新个人纪录　':'')+'最快圈 '+stopwatch(Math.min(...s.lapTimes))+'</p></div>'+
 '<div class="standings">'+r.order.map((o,i)=>'<div class="'+(o===s?'mine':'')+'"><b>'+(i+1)+'</b><span>'+o.spec.name+(o===s?' · 你':'')+'</span><strong>'+
 (o.finishTime?stopwatch(o.finishTime):'剩余 '+Math.ceil(r.laps*r.track.length-o.distance)+' m')+'</strong></div>').join('')+'</div>'
}
function line(c,points,color,width){
 c.beginPath()
 for(let i=0;i<points.length;i++)c[i?'lineTo':'moveTo'](...points[i])
 c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function dot(c,x,z,r,color){
 c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fillStyle=color;c.fill()
 c.strokeStyle='#19202b';c.lineWidth=1.8;c.stroke()
}
function player(c,s,x,z){
 c.save();c.translate(x,z);c.rotate(s.yaw)
 c.beginPath();c.moveTo(0,-11);c.lineTo(-8,9);c.lineTo(0,5);c.lineTo(8,9);c.closePath()
 c.fillStyle='#ffbe50';c.fill();c.strokeStyle='#161c21';c.lineWidth=1.65;c.stroke();c.restore()
}
const overview={x:123,z:125,scale:.14}
export const destinationAt=(x,y)=>[overview.x+(225*x-112)/overview.scale,overview.z+(225*y-112)/overview.scale]
export function mapHud(canvas,m,s){
 if(canvas.width!==450||canvas.height!==450)canvas.width=canvas.height=450
 const c=canvas.getContext('2d')
 c.setTransform(2,0,0,2,0,0)
 c.clearRect(0,0,225,225);c.lineCap='round';c.lineJoin='round'
 if(s.race){
   const shift=p=>[p.x*.99+111,p.z*.99+112]
   if(!m.outline)m.outline=Array.from({length:181},(_,i)=>shift(m.track.at(i*m.track.length/180)))
   line(c,m.outline,'#13191e',12);line(c,m.outline,'#c4d4dc',8)
   for(const pad of m.track.pads)dot(c,...shift(m.track.at(pad.distance)),3,'#44e4f6')
   const [x,y]=shift(m.track.at(0));line(c,[[x-7,y],[x+7,y]],'#ffc456',3)
   for(const car of m.states.slice(1))dot(c,...shift(car),5.1,car.spec.color)
   player(c,s,...shift(s))
 }else{
   const whole=m.expanded
   const scale=whole?overview.scale:.38
   const shift=([x,z])=>[(x-(whole?overview.x:s.x))*scale+112,(z-(whole?overview.z:s.z))*scale+112]
   if(whole){
     c.fillStyle='#e4e9e4';c.fillRect(0,0,225,225)
     for(const b of district.buildings){
       c.fillStyle=b.name.includes('医学院')?'#a4cfb9':'#eec4bc'
       c.beginPath();b.points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...shift(p)));c.fill()
     }
     for(const r of district.roads)line(c,r.points.map(shift),'#b4bfbd',Math.max(3,r.width*scale)+.85)
   }
   for(const r of district.roads)line(c,r.points.map(shift),whole?r.width>20?'#f7d48a':'#fff':'#70808b',Math.max(3,r.width*scale))
   if(m.active){
     line(c,m.route.points.map(shift),whole?'#1876ce':'#39f0cf',4.5)
     dot(c,...shift(m.stop[1]),6,whole?'#1185ed':'#4dffdd')
   }
   const [x,z]=shift(district.hospital)
   c.fillStyle='#c74749';c.fillRect(x-6,z-6,12,12)
   c.fillStyle='#fff';c.fillRect(x-4,z-1,8,2);c.fillRect(x-1,z-4,2,8)
   if(!whole)for(const car of m.flow.cars)dot(c,...shift([car.x,car.z]),2.6,'#dfebea')
   c.font=whole?'bold 7px sans-serif':'bold 10px sans-serif';c.textAlign='center'
   for(const [name,a,b] of [['肇嘉浜路',-151,-214],['东安路',-338,281],['斜土路',72,390],['医学院路',110,-75],['清真路',180,85],['枫林路',42,236],['小木桥路',360,25],['大木桥路',600,-97]]){
     const [u,v]=shift([a,b]);c.strokeStyle=whole?'#ffffff':'#18232c';c.lineWidth=2.4;c.strokeText(name,u,v);c.fillStyle=whole?'#304456':'#ffffff';c.fillText(name,u,v)
   }
   player(c,s,...shift([s.x,s.z]))
   if(whole){c.fillStyle='#a63734';c.fillText('中山医院',x-23,z-4)}
   c.font='bold 12px sans-serif';c.fillStyle=whole?'#172a37':'#ecf2f7';c.fillText('N',15,21)
   const metres=whole?300:100
   line(c,[[11,211],[11+metres*scale,211]],whole?'#172a37':'#fff',2)
   c.font='10px sans-serif';c.fillText(metres+' m',11+metres*scale/2,205)
 }
}
