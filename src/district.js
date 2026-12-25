// Local coordinates in metres, origin at Fenglin / Yixueyuan. u points
// along Yixueyuan towards Xiaomuqiao, v points down Fenglin towards Xietu.
const length=Math.hypot(.916,.401),c=.916/length,s=.401/length
export const frame=(u,v)=>[c*u+s*v,-s*u+c*v]
export const toCampus=(x,z)=>[c*x-s*z,s*x+c*z]
const gate=[199,308]
const F=[0,0],FX=[140,334],FQ=[50,116],FP=[-34,-80],FZ=[-87,-191]
const X=[225,-96],XQ=[292,20],XP=[178,-177],XZ=[139,-252],XX=[398,214]
const D=[664,-168],DX=[719,80],DZ=[618,-377],A=[-172,478],AZ=[-366,-76],AY=[-330,210]
const roads=[]
function road(name,width,...points){roads.push({name,width,points})}
road('枫林路',16,FZ,FP,F,[31,69],FQ,[61,141],[82,188],FX,[230,540],[260,614],[315,740])
road('岳阳路',12,FZ,[-104,-246],[-122,-350],[-150,-480])
road('医学院路',11,[-570,215],[-396,226],AY,[-303,132],[-244,106],[-155,63],[-81,35],F)
road('医学院路',12,F,X,[306,-129],[395,-142],[568,-161],D,[788,-185])
road('平江路',9,frame(-205,-88),FP,[52,-117],XP,[272,-211],[375,-248])
road('清真路',9,FQ,[130,81],[241,40],XQ,[403,-34],[528,-91],[596,-119],D)
road('斜土路',21,[-552,706],[-398,588],[-334,551],A,[-31,407],FX,gate,[255,283],XX,[523,155],DX,[814,52])
road('小木桥路',12,XZ,XP,X,XQ,[350,128],XX,[480,360],[565,524],[692,733])
road('大木桥路',16,[587,-494],DZ,[644,-264],D,[695,-44],DX,[768,285],[810,525])
road('肇嘉浜路',32,[-562,8],AZ,[-240,-128],FZ,[22,-216],XZ,[323,-311],[502,-357],DZ,[809,-410])
road('乌鲁木齐南路',12,AZ,[-390,-184],[-437,-339],[-476,-483])
road('东安路',15,AZ,[-351,21],[-344,118],AY,[-288,285],A,[-79,664],[-37,741])

// Site envelopes used to reserve lots. The actual footprints are modelled
// individually in the street modules. Back elevations and heights estimated.
const buildings=[]
function block(name,u,v,w,d,height){
 const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>frame(u+a*w/2,v+b*d/2))
 buildings.push({name,height,points})
}

block('16 号门诊楼',99.5,303,159,88,64)
block('15 号门诊楼',220,276,84,44,22)
block('8 号楼',-92,291,138,112,87)
block('20 号门诊楼',-104,-45,134,66,88)
block('3 号楼',-110,37,164,16,16)
block('1 号楼',-95,100,80,39,30)
block('9 号楼',-40,193,40,43,26)
block('10 号楼',-35,92,31,69,30)
block('17 号楼',37.5,237,33,60,25)
block('18 号楼',52,175,58,64,62)
block('19 号楼',119,161,49,28,24)
block('13、14 号楼',199,216,93,24,20)
block('上海医学院',-268,31,99,36,22)
block('复旦大学医学院',-231,129,65,73,31)
export const district={roads,buildings,hospital:gate,bounds:[-575,-500,820,750]}

// Fixed camera stations share the driving world. Switching views doesn't
// move the vehicle, advance a handover or alter the dispatch route.
export function streetView(n){
 const [name,u,v,y,a,b,h,r]=[
   ['斜土路 · 3 号门',76,358.4,2.05,55,345,4.7,46],
   ['斜土路 · 16 号楼',102,370,2.65,110,332,13.2,52],
   ['医学院路 · 门诊天桥',-95,-1,1.88,-128,-4,9.5,54],
   ['枫林路 · 住院部连廊',-2.2,241,2.39,10,209,7.6,53]
 ][n-1]
 const [x,z]=frame(u,v),[tx,tz]=frame(a,b)
 const yaw=Math.atan2(tx-x,z-tz),pitch=Math.atan2(h-y,Math.hypot(tx-x,tz-z))
 return {spot:{name,x,y,z,n},pitch,yaw,r}
}
