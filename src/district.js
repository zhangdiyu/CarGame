// Site model around Zhongshan Hospital, Xuhui. Local metres east and south
// of the Fenglin / Yixueyuan intersection. Survey accuracy is not implied.
// Use the same reference at every junction so roads and navigation coincide.
const F=[0,0],FX=[140,334],FQ=[50,116],FP=[-34,-80],FZ=[-87,-191]
const X=[225,-96],XQ=[292,20],XP=[178,-177],XZ=[139,-252],XX=[398,214]
const D=[664,-168],DX=[719,80],DZ=[618,-377],A=[-172,478],AZ=[-366,-76],AY=[-330,210]
const roads=[]
function road(name,width,...points){roads.push({name,width,points})}
road('枫林路',16,FZ,FP,F,[31,69],FQ,[61,141],[82,188],FX,[230,540],[260,614],[315,740])
road('岳阳路',12,FZ,[-104,-246],[-122,-350],[-150,-480])
road('医学院路',11,[-570,215],[-396,226],AY)
road('医学院路',12,F,X,[306,-129],[395,-142],[568,-161],D,[788,-185])
road('平江路',9,FP,[52,-117],XP,[272,-211],[375,-248])
road('清真路',9,FQ,[130,81],[241,40],XQ,[403,-34],[528,-91],[596,-119],D)
road('斜土路',21,[-552,706],[-398,588],[-334,551],A,[-31,407],FX,[255,283],XX,[523,155],DX,[814,52])
road('小木桥路',12,XZ,XP,X,XQ,[350,128],XX,[480,360],[565,524],[692,733])
road('大木桥路',16,[587,-494],DZ,[644,-264],D,[695,-44],DX,[768,285],[810,525])
road('肇嘉浜路',32,[-562,8],AZ,[-240,-128],FZ,[22,-216],XZ,[323,-311],[502,-357],DZ,[809,-410])
road('乌鲁木齐南路',12,AZ,[-390,-184],[-437,-339],[-476,-483])
road('东安路',15,AZ,[-351,21],[-344,118],AY,[-288,285],A,[-79,664],[-37,741])
// Secondary access streets, simplified for play. The public campus interiors
// are scenic blocks and are not included in the dispatch graph.
road('枫庆路',8,F,[-81,35],[-155,63],[-244,106],[-303,132],AY)



// The campus masses are custom architecture, not surveyed footprints.
// Local u is perpendicular to Fenglin Rd, local v runs south along it.
const frame=(u,v)=>[.916*u+.401*v,-.401*u+.916*v].map(n=>Math.round(n*10)/10)
const buildings=[]
function block(name,u,v,w,d,height){
 const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>frame(u+a*w/2,v+b*d/2))
 buildings.push({name,height,points})
}
block('中山医院东院区',40,189,38,82,38)
block('16 号门诊楼',89,301,93,54,68)
block('15 号门诊楼',199,289,45,77,58)
block('病房楼',119,164,83,30,71)
block('诊疗中心',123,208,104,48,24)
block('中山医院西院区',-62,196,76,51,49)
block('1 号楼',-44,131,42,47,24)
block('8 号楼',-88,296,98,73,51)
block('教学楼',-171,193,49,93,28)
block('20 号门诊楼',-81,-34,104,42,48)
block('上海医学院',-213,24,99,36,22)
block('复旦大学医学院',-231,129,65,73,31)
export const district={roads,buildings,hospital:[61,141],bounds:[-575,-500,820,750]}
