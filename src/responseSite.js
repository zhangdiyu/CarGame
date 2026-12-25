import * as T from 'three'
import {nearest} from './dispatch.js'
import {district} from './district.js'
import {bake,ball,box,clamp} from './terrain.js'

const navy=0x172e4a,orange=0xed641a,teal=0x147879,white=0xf0f3e9
const chrome=0xabb5b8,reflect=0xdce6c7,rubber=0x25272c,blue=0x278bb7
const up=new T.Vector3(0,1,0)
function rod(g,c,a,b,r,t=r){
 const axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
 const o=new T.Mesh(new T.CylinderGeometry(t,r,axis.length(),10),new T.MeshStandardMaterial({color:c}))
 o.position.fromArray(a).addScaledVector(axis,.5)
 o.quaternion.setFromUnitVectors(up,axis.normalize())
 g.add(o)
}
function solid(parent,name,build){
 const parts=new T.Group()
 build(parts)
 const obj=bake(parts)
 obj.name=name;obj.castShadow=obj.receiveShadow=true
 parent.add(obj)
 return obj
}
function emblem(g,x,y,z,h){
 box(g,white,x,y,z,.33*h,h,.007)
 box(g,white,x,y,z+.004,h,.33*h,.007)
}

// Footwear, legs and torso stay planted. The shoulder and elbow use local
// pivots, so reaching towards the ambulance never changes the arm length.
function medic(parent,staff=false){
 const person=new T.Group()
 person.name=staff?'Receiving clinician':'Paramedic'
 parent.add(person)
 const coat=staff?teal:orange,trouser=staff?0x24576a:navy
 const skin=staff?0xe4ad83:0xcca07a
 solid(person,'Uniform',g=>{
   for(const k of [-1,1]){
     const x=k*.108,z=k*.073
     ball(g,rubber,x,.061,z+.045,.084,.065,.149,10)
     rod(g,trouser,[x,.079,z],[x,.478,z],.072,.09)
     rod(g,trouser,[x,.46,z],[x*.75,.91,0],.092,.11)
     for(const h of [.2,.265])rod(g,reflect,[x,h,z],[x,h+.036,z],.083,.085)
   }
   ball(g,trouser,0,.855,0,.20,.134,.119,12)
   ball(g,coat,0,1.16,0,.225,.364,.142,14)
   box(g,coat,0,1.15,0,.37,.48,.206)
   box(g,navy,0,.936,0,.391,.059,.232)
   for(const k of [-1,1]){
     box(g,reflect,k*.124,1.238,.118,.045,.344,.015)
     box(g,reflect,k*.124,1.238,-.118,.045,.344,.015)
     box(g,navy,k*.106,1.07,.127,.136,.103,.027)
   }
   box(g,reflect,0,1.151,.143,.403,.046,.015)
   box(g,reflect,0,1.151,-.143,.403,.046,.015)
   box(g,navy,0,1.244,.142,.013,.276,.015)
   box(g,teal,.08,1.343,.144,.105,.102,.019)
   emblem(g,.08,1.343,.158,.081)
   rod(g,skin,[0,1.395,0],[0,1.556,0],.079)
   ball(g,skin,0,1.59,.012,.112,.15,.112,14)
   ball(g,0x302825,0,1.641,-.013,.119,.126,.1,12)
   ball(g,coat,0,1.705,0,.128,.076,.126,12)
   ball(g,navy,0,1.686,.106,.119,.017,.085,10)
   ball(g,0xb5dee2,0,1.555,.094,.102,.066,.049,12)
   for(const k of [-1,1])ball(g,0x342621,k*.044,1.617,.118,.009,.006,.004,6)
   rod(g,coat,[-.193,1.362,0],[-.263,1.081,.037],.089,.064)
   rod(g,coat,[-.263,1.081,.037],[-.235,.87,.186],.068,.054)
   ball(g,blue,-.23,.835,.212,.051,.074,.052,8)
   box(g,navy,-.19,.978,.204,.195,.261,.025).rotation.x=.24
   box(g,white,-.19,.978,.221,.156,.224,.009).rotation.x=.24
   box(g,chrome,-.19,1.088,.254,.096,.031,.01)
 })
 const arm=solid(person,'Signal sleeve',g=>{
   rod(g,coat,[0,0,0],[0,-.303,0],.089,.07)
   ball(g,coat,0,0,0,.087,.086,.088,10)
   rod(g,reflect,[0,-.102,0],[0,-.159,0],.088,.083)
 })
 arm.position.set(.196,1.368,0)
 const hand=solid(arm,'Gloved hand',g=>{
   ball(g,coat,0,0,0,.073,.068,.069,10)
   rod(g,coat,[0,0,0],[0,-.236,0],.069,.05)
   rod(g,reflect,[0,-.145,0],[0,-.192,0],.062,.058)
   ball(g,blue,0,-.29,0,.056,.089,.035,10)
   ball(g,blue,-.047,-.276,.016,.026,.045,.017,8)
 })
 hand.position.y=-.302
 function signal(t,progress,wave){
   const angle=wave?1.91+.13*Math.sin(t*3.1):.21
   arm.rotation.x=-angle+(angle-1.09)*progress
   arm.rotation.z=.14+(wave?.18:0)
   hand.rotation.x=-.55-(wave?.57*(1-progress):0)
   hand.rotation.z=wave?.53*Math.sin(t*5.6)*(1-progress):0
 }
 return {person,signal}
}

function caster(g,x,z){
 rod(g,rubber,[x,.083,z-.024],[x,.083,z+.024],.081)
 rod(g,chrome,[x,.083,z-.028],[x,.083,z+.028],.039)
 rod(g,chrome,[x,.093,z],[x,.217,z],.022)
}
function stretcher(g){
 for(const side of [-1,1]){
   const z=side*.267
   for(const k of [-1,1]){
     caster(g,k*.688,z)
     rod(g,orange,[k*.688,.193,z],[-k*.647,.686,z],.026)
     rod(g,chrome,[k*.64,.689,z],[k*.64,.951,z],.015)
   }
   rod(g,chrome,[-.746,.199,z],[.746,.199,z],.02)
   rod(g,chrome,[-.99,.692,z],[.99,.692,z],.028)
   rod(g,chrome,[-.657,.951,z],[.657,.951,z],.02)
   rod(g,rubber,[-.41,.951,z],[.41,.951,z],.024)
   for(const x of [-.82,.82])rod(g,rubber,[x-.142,.692,z],[x+.142,.692,z],.035)
 }
 box(g,orange,0,.724,0,1.845,.057,.586,.024)
 box(g,0x217896,0,.793,0,1.828,.082,.547,.038)
 ball(g,white,-.722,.864,0,.192,.06,.228)
}
function caseBox(g,x,y,z,c){
 box(g,c,x,y+.2,z,.58,.379,.39,.038)
 box(g,white,x,y+.374,z,.591,.064,.398,.021)
 for(const k of [-1,1]){
   box(g,navy,x+k*.184,y+.332,z+.198,.051,.094,.021)
   box(g,navy,x+k*.096,y+.443,z,.027,.075,.032)
 }
 box(g,rubber,x,y+.483,z,.218,.037,.036)
 emblem(g,x,y+.2,z+.198,.167)
}
function supplies(g){
 caseBox(g,-.29,.009,0,orange)
 caseBox(g,.295,.009,-.056,teal)
 // A portable monitor and insulated cylinder on the equipment side.
 box(g,navy,.695,.243,.062,.27,.459,.234,.021)
 box(g,0x182125,.696,.292,.182,.223,.25,.014)
 for(let i=0;i<6;i++)box(g,0x83d457,.619+.029*i,.246,.195,.019,.046+.113*Math.abs(Math.sin(2.3*i)),.011)
 rod(g,white,[-.742,.067,-.083],[-.742,.67,-.083],.101)
 ball(g,teal,-.742,.67,-.083,.103,.071,.103,10)
 rod(g,chrome,[-.742,.67,-.083],[-.742,.777,-.083],.028)
 box(g,teal,-.742,.788,-.083,.13,.024,.045)
}
function coldChain(g){
 for(const x of [-.34,.34])for(const z of [-.209,.209])caster(g,x,z)
 box(g,chrome,0,.206,0,.849,.051,.482)
 for(const z of [-.201,.201])rod(g,chrome,[-.41,.21,z],[-.41,.9,z],.019)
 rod(g,navy,[-.41,.9,-.205],[-.41,.9,.205],.026)
 box(g,white,0,.463,0,.706,.454,.46,.036)
 box(g,blue,0,.703,0,.725,.092,.472,.022)
 box(g,blue,0,.275,0,.712,.068,.46)
 for(let k=0;k<3;k++){
   const a=k*Math.PI/3,u=.109*Math.sin(a),v=.109*Math.cos(a)
   rod(g,blue,[-.14-u,.473-v,.237],[-.14+u,.473+v,.237],.012)
 }
 box(g,navy,.154,.504,.231,.204,.136,.013)
 for(let i=0;i<4;i++)box(g,0x64dacf,.106+.03*i,.501,.241,.016,.077,.01)
}

// Relative to the road centre line. These offsets use free pavement between
// planted tree pits. The shared Pingjiang junction has a pickup further along
// Xiaomuqiao Road to keep the crew clear of both carriageways.
const locations=[
 [[2,-1],[-2,-1]],[[-2,1],[-5.5,1]],[[-2,-1],[-2,-1],[-2,1]],
 [[2,1],[2,-1]],[[9,1],[-2,1],[-2,-1]]
]
function position(root,m){
 const p=m.stop[1],[shift,kerb]=locations[m.index][m.stage]
 const crossing=m.index===4&&m.stage===0
 const {e}=nearest(crossing?[p[0]+1,p[1]+2]:p)
 const u=e.dx/e.length,v=e.dz/e.length
 const east=p[0]===district.hospital[0]&&p[1]===district.hospital[1]
 const side=east?-1:kerb
 const offset=(e.road.width/2+(east?2.66:e.road.width<10?1.42:2.06))*side
 root.position.set(p[0]+shift*u-offset*v,east?.022:.118,p[1]+shift*v+offset*u)
 root.rotation.y=Math.atan2(v*side,-u*side)
}

export function responseSite(){
 const root=new T.Group()
 root.name='Dispatch handover';root.visible=false
 const lead=medic(root),support=medic(root,true)
 const trolley=solid(root,'Wheeled stretcher',stretcher)
 const patient=solid(trolley,'Blanketed passenger',g=>{
   ball(g,0xd9a980,-.71,.993,0,.129,.112,.109)
   ball(g,0x302622,-.78,.99,0,.081,.11,.112)
   ball(g,0xcce4e7,-.644,1.075,0,.065,.034,.092)
   ball(g,0x89bdd1,-.188,.956,0,.424,.149,.208)
   ball(g,0x89bdd1,.409,.918,0,.484,.101,.164)
   for(const x of [-.276,.43])box(g,navy,x,x<0?1.094:1.014,0,.069,.014,x<0?.197:.129)
 })
 const sample=solid(root,'Temperature-controlled sampling cart',coldChain)
 const kit=solid(root,'Response equipment',supplies)
 const race=solid(root,'Course first aid post',g=>{
   for(const x of [-1.83,1.83]){
     box(g,rubber,x,.023,0,.313,.046,.313)
     rod(g,orange,[x,.04,0],[x,.51,0],.139,.028)
     rod(g,white,[x,.221,0],[x,.315,0],.101,.079)
   }
   rod(g,chrome,[.61,0,-.255],[.61,2.01,-.255],.019)
   box(g,teal,.61,1.738,-.255,.597,.536,.038,.013)
   emblem(g,.61,1.738,-.231,.359)
 })
 const bag=solid(root,'Shift bags',g=>{
   caseBox(g,-.335,.008,0,navy);caseBox(g,.335,.008,-.059,teal)
 })
 let previous=-1
 function update(m){
   root.visible=m.active&&!m.waypoint
   if(!root.visible)return
   const {index:i,stage:j}=m,key=i*10+j
   if(previous!==key){
     previous=key;position(root,m)
     trolley.visible=i===0||i===3;patient.visible=j===0
     kit.visible=i===2;race.visible=i===2&&j===1
     sample.visible=i===1;bag.visible=i===4
     lead.person.visible=i!==4||j!==1
     support.person.visible=i!==4||j!==0
     const offset=trolley.visible?1.31:1.096
     lead.person.position.set(-offset,0,-.069)
     support.person.position.set(offset,0,-.153)
     lead.person.rotation.y=.35;support.person.rotation.y=-.62
   }
   const t=m.s.time,f=clamp(m.waiting/1.3),progress=f*f*(3-2*f)
   lead.signal(t,progress,j===0||i===2)
   support.signal(t+.6,progress,j>0)
   trolley.position.z=.09+.43*progress
   sample.position.z=.11+.51*progress
   bag.position.z=.22*progress
 }
 return {root,update}
}
