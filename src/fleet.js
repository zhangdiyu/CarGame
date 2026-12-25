import * as THREE from 'three'

// All dimensions are in road units. Local -Z is the nose.
// id, name, description, livery, body, chassis style, length, width,
// roof height, tyre radius, bonnet length, windshield rake, back of cab
const cream='#fff8e7', snow='#f8fcff', red='#ed3039', navy='#183254', gold='#ffc436'
const designs=[
  ['angel','红翼天使','经典双门急救车',red,cream,'box',3.55,1.73,1.89,.34,.53,.26,-.19],
  ['mint','薄荷快线','高顶滑门救护车','#00ac98',snow,'van',3.59,1.67,1.84,.32,.32,.45,-.33],
  ['summit','山地先锋','大轮胎翻山越岭','#fe7021','#ffdd59','trail',3.49,1.71,1.77,.413,.75,.17,-.09],
  ['pea','小豆丁','小巧灵活穿小巷','#f35685','#fff0d3','mini',2.59,1.47,1.59,.299,.16,.27,-.13],
  ['clinic','海蓝诊所','带遮阳篷的移动诊室','#1975d6',snow,'camp',3.96,1.79,2.03,.34,.23,.22,-.56],
  ['sundae','草莓奶昔','圆灯分窗复古巴士','#e84351','#ffefc8','retro',3.33,1.64,1.71,.321,.105,.145,-.52],
  ['polar','极地六轮','六轮驱动雪地救援','#197abf','#c7f3ff','six',3.98,1.81,1.89,.383,.39,.175,-.43],
  ['lime','青柠闪电','黄绿格纹电动急救车','#53b619','#f9ff65','ev',3.41,1.69,1.71,.327,.19,.5,-.34],
  ['doc','飞驰医生','低顶旅行巡诊车','#d8393c',snow,'wagon',3.57,1.65,1.39,.323,.87,.44,.15],
  ['signal','星空联络站','车顶天线远程联络','#8051d0','#f5eeff','sat',3.66,1.75,1.92,.337,.42,.29,-.35],
  ['beach','海滩卫士','载着救生圈的皮卡','#019cbc','#ffbd32','pickup',3.63,1.74,1.68,.379,.71,.2,.18],
  ['puff','棉花糖','泡泡窗迷你救护车','#4886e9','#fdd4dc','bubble',2.88,1.54,1.72,.31,.36,.31,-.12],
  ['patrol','蓝盾巡警','蓝白双色巡逻轿车','#145ac7',snow,'sedan',3.57,1.67,1.39,.325,.81,.435,.14],
  ['sheriff','黑豹特警','黑金越野巡逻车','#253043','#ecf2fb','suv',3.67,1.74,1.71,.37,.75,.235,.05],
  ['radar','雷达指挥车','架起雷达守护街道','#3146a4',snow,'radar',3.71,1.72,1.87,.342,.36,.29,-.38],
  ['rookie','小小交警','黄蓝格纹迷你警车','#1372df','#ffdf40','hatch',2.78,1.52,1.49,.307,.48,.39,.03],
  ['pump','烈火队长','车顶水炮快速灭火','#d81f2a','#ed3431','pump',3.68,1.77,1.78,.362,.15,.12,-.46],
  ['ladder','云梯巨人','六轮长梯登高救援','#e52a37',cream,'ladder',4.12,1.78,1.74,.347,.11,.17,-.64],
  ['tank','橘子水罐','大水罐源源供水','#f86b11','#ff8c17','tank',3.82,1.75,1.77,.358,.34,.21,-.32],
  ['forest','森林勇士','越野皮卡穿越林间','#c22429','#ec3930','brush',3.52,1.72,1.65,.394,.76,.17,.05]
]
export const fleet=designs.map(([id,name,desc,color],i)=>({id,name,desc,color,type:i<12?'med':i<16?'police':'fire'}))

const pi=Math.PI, half=pi/2, black='#16191b', rubber='#171716', tread='#252422',
  silver='#b1c3ca', chrome='#e6eef1', glass='#15232a', sky='#223138', pale='#5a707a',
  amber='#ffac1a', ruby='#fc2039', cobalt='#1473ff', white='#ffffff'

// A small indexed mesh builder. Moving parts get separate batches. Paint
// colours are vertex data, so even the grille, badges and screws share a draw.
function painter(parent,material) {
  const pos=[],norm=[],col=[],coating=[],index=[]
  let rough=.28,metalness=.09
  const mat=new THREE.Matrix4(), p=new THREE.Vector3(), n=new THREE.Vector3(), c=new THREE.Color()
  function at(color,x,y,z,rx=0,ry=0,rz=0){
    c.set(color)
    if(color===rubber||color===tread||color===black){rough=color===black?.56:.86;metalness=.012}
    else if(color===chrome||color===silver){rough=color===chrome?.14:.31;metalness=.88}
    else {rough=.289;metalness=.085}
    mat.makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
  }
  function vertex(x,y,z,a,b,d){
    p.set(x,y,z).applyMatrix4(mat)
    n.set(a,b,d).transformDirection(mat)
    pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);col.push(c.r,c.g,c.b);coating.push(rough,metalness)
  }
  function quad(i,j,k,l){index.push(i,j,k,i,k,l)}
  function box(color,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
    at(color,x,y,z,rx,ry,rz)
    const size=[w/2,h/2,d/2]
    r=Math.max(0,Math.min(r,...size.map(a=>a*.99)))
    const steps=r?4:2
    for(let ax=0;ax<3;ax++)for(const sign of [-1,1]){
      const u=(ax+1)%3,v=(ax+2)%3,pt=[0,0,0],nn=[0,0,0]
      pt[ax]=size[ax]*sign
      const start=pos.length/3
      const edge=(dim,i)=>i===0?-dim:i===steps-1?dim:i===1?-dim+r:dim-r
      for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
        pt[u]=edge(size[u],i)*sign;pt[v]=edge(size[v],j)
        if(r){
          for(let k=0;k<3;k++)nn[k]=Math.sign(pt[k])*Math.max(0,Math.abs(pt[k])-size[k]+r)
          const f=r/Math.hypot(...nn)-1
          vertex(pt[0]+nn[0]*f,pt[1]+nn[1]*f,pt[2]+nn[2]*f,...nn)
        } else {nn[ax]=sign;vertex(...pt,...nn)}
        const t=start+j*steps+i
        if(i&&j)quad(t-steps-1,t-steps,t,t-1)
      }
    }
  }
  // Cylinder on the local Y axis
  function cyl(color,x,y,z,r,h,rx=0,rz=0,count=20){
    at(color,x,y,z,rx,0,rz)
    const start=pos.length/3
    for(let i=0;i<count;i++){
      const a=i*2*pi/count,X=Math.cos(a),Z=Math.sin(a)
      for(const s of [-1,1]){
        vertex(r*X,s*h/2,r*Z,X,0,Z)
        vertex(r*X,s*h/2,r*Z,0,s,0)
      }
      const j=start+i*4,k=start+(i+1)%count*4
      quad(j,j+2,k+2,k)
      if(i&&i<count-1)index.push(start+1,j+1,k+1,start+3,k+3,j+3)
    }
  }
  // Convex panels on YZ planes, specified in (z,y) pairs.
  function panel(color,x,pairs){
    at(color,x,0,0)
    const start=pos.length/3
    const area=pairs.reduce((a,[z,y],i)=>{const [zz,yy]=pairs[(i+1)%pairs.length];return a+z*yy-y*zz},0)
    for(let i=0;i<pairs.length;i++){
      const [z,y]=pairs[i]
      vertex(0,y,z,Math.sign(x),0,0)
      if(i>1)index.push(start,start+(x*area<0?i-1:i),start+(x*area<0?i:i-1))
    }
  }
  function hazard(color,x,y,z,width,height,slope){
    at(color,x,y,z)
    const start=pos.length/3
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])
      vertex(.5*u*width,.5*v*height+.5*slope*u*width,0,0,0,1)
    quad(start,start+1,start+2,start+3)
  }
  function finish(){
    if(!index.length)return
    const g=new THREE.BufferGeometry()
    for(const [key,data] of [['position',pos],['normal',norm],['color',col]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(data,3))
    if(material.userData.mixedFinish)g.setAttribute('finish',new THREE.Float32BufferAttribute(coating,2))
    g.setIndex(index)
    const mesh=new THREE.Mesh(g,material)
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh)
    return mesh
  }
  return {box,cyl,panel,hazard,finish}
}

export function makeFleet(spec){
  const [id,,,paint,body,style,length,W,H,R,hood,rake,cabEnd]=designs.find(d=>d[0]===spec.id)||designs[0]
  const L=length*(spec.type==='fire'?1.23:spec.type==='police'?1.18:1.158)
  const root=new THREE.Group()
  root.name=id
  const inStyle=(...names)=>names.includes(style)
  const fire=spec.type==='fire',med=spec.type==='med',cop=spec.type==='police'
  const truck=inStyle('box','camp','six','sat','radar')||fire
  const pickup=inStyle('pickup','brush'),long=inStyle('six','ladder')
  const tough=inStyle('trail','six','suv','brush','pickup')
  const car=inStyle('wagon','sedan','hatch'),retro=style==='retro'
  const round=retro||inStyle('bubble','mini')
  const band=fire?cream:paint,mark=fire?gold:paint
  const front=-L/2,back=L/2,X=W/2,side=X-(truck?.055:0)
  const low=R*.94,belt=car?.805:tough?1.04:fire?1.025:.974
  const roof=truck?Math.min(H,fire?1.71:1.665):H
  const wind=front+hood,top=wind+rake,bed=cabEnd+.035,mid=(bed+back)/2,len=back-bed
  const track=X-(tough?.091:.128)
  const finishMat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.285,metalness:.095,clearcoat:.57,clearcoatRoughness:.17})
  finishMat.userData.mixedFinish=true
  const paneMat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.095,metalness:.18,ior:1.52,clearcoat:.95,clearcoatRoughness:.069})
  const steadyMat=new THREE.MeshBasicMaterial({vertexColors:true})
  const main=painter(root,finishMat),panes=painter(root,paneMat),bulbs=painter(root,steadyMat)
  const {box:b,cyl:c,panel}=main
  const sides=[-1,1],rotors=[],flash=[]
  const light=sides.map(s=>{
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:.1,emissive:s<0?ruby:cobalt})
    flash.push(m)
    return painter(root,m)
  })
  function plus(x,y,z,a,color,axis='x'){
    const side=axis==='x',up=axis==='y'
    b(color,x,y,z,side?.018:a,up?.018:a*.335,side?a:up?a*.335:.018)
    b(color,x,y,z,side?.02:a*.335,up?.02:a,side?a*.335:up?a:.02)
  }
  function badge(s,x,y,z,a,ink){
    if(med){plus(s*x,y,z,a,ink);return}
    c(ink,s*x,y,z,a*.47,.016,0,half,6)
    c(cop?navy:red,s*(x+.01),y,z,a*.365,.018,0,half,6)
    for(let i=0;i<3;i++)b(cop?gold:white,s*(x+.022),y,z,.014,a*.125,a*.58,0,i*pi/3)
  }
  // Tiny enamel unit numbers in a seven-segment typeface.
  function number(x,y,z,size,ink,axis){
    const digits=med?'120':cop?'110':'119'
    const glyph={'1':'bc','2':'abged','0':'abcdef','9':'abfgcd'}
    const segments=[ [0,1,1],[.53,.5,0],[.53,-.5,0],[0,-1,1],[-.53,-.5,0],[-.53,.5,0],[0,0,1] ]
    const t=size/2.35
    for(let i=0;i<3;i++)for(const key of glyph[digits[i]]){
      const [u,v,h]=segments[key.charCodeAt(0)-97]
      const offset=(u+(i-1)*1.82)*t,w=t*(h?1.26:.305),height=t*(h?.31:1.12)
      if(axis==='x')b(ink,x,y+v*t,z-Math.sign(x)*offset,.01,height,w)
      else b(ink,x+Math.sign(z)*offset,y+v*t,z,w,height,.011)
    }
  }

  const axles=[front+(car?.61:.54)+(tough?.055:0),back-(long?.505:car?.61:.55)]
  if(long)axles.splice(1,0,axles[1]-2*R-.095)
  b(black,0,low+.045,0,W-.29,.235,L-.14,.075)
  for(const [i,z] of axles.entries()){
    c(black,0,R,z,.085,track*2,0,half,10)
    for(const s of sides){
      const pivot=new THREE.Group(),wheel=new THREE.Group()
      pivot.position.set(s*track,R,z);root.add(pivot);pivot.add(wheel)
      rotors.push({pivot,wheel,front:i===0})
      const {box,cyl,finish}=painter(wheel,finishMat)
      const width=tough?.354:.29
      const ring=(color,r,w,offset=0,n=24)=>cyl(color,s*offset,0,0,R*r,w,0,half,n)
      ring(rubber,.974,width,0,48)
      ring(black,.816,width+.018)
      ring(tough?black:silver,.65,width+.031)
      ring(tough?silver:chrome,.56,width+.046)
      ring(black,.459,width+.052)
      ring(silver,.247,width+.076)
      ring(chrome,.138,width+.088)
      for(let j=0;j<48;j++){
        const a=j*pi/24
        for(let row of [-1,1])box(tread,row*width*.262,R*.981*Math.cos(a),R*.981*Math.sin(a),width*.463,R*.038,R*.087,0,a,.24*row)
        if(j%6===0){
          box(silver,s*(width/2+.029),R*.375*Math.cos(a),R*.375*Math.sin(a),.021,R*.252,R*.116,0,a)
          cyl(chrome,s*(width/2+.041),R*.204*Math.cos(a),R*.204*Math.sin(a),R*.039,.025,0,half,6)
        }
      }
      finish()
    }
  }

  // The lower shell is narrower than the mudguards so the tyre sidewalls
  // stay visible through a turn.
  const cabColor=fire?paint:body
  const cabLength=cabEnd-front,cabMid=(front+cabEnd)/2
  const split=truck||pickup
  const noseW=side*2
  const sill=R*2+.026
  b(cabColor,0,(low+belt)/2,split?cabMid:0,noseW-.135,belt-low,split?cabLength:L,round?.077:.055)
  b(cabColor,0,(sill+belt)/2,split?cabMid:0,noseW,belt-sill+.015,split?cabLength:L,round?.056:.038)
  if(split){
    b(fire?paint:body,0,(low+belt)/2,mid,W-.134,belt-low,len,.072)
    b(fire?paint:body,0,(sill+belt)/2,mid,W,belt-sill+.01,len,.052)
  }
  for(const s of sides){
    for(const z of axles){
      const x=z===axles[0]?side:X
      c(black,s*(x-.058),R,z,R-.005,.022,0,half,24)
      for(let i=0;i<12;i++){
        const a=(i-5.5)*pi/12
        b(tough?black:fire?chrome:retro?cream:navy,s*(x-.027),R+(R+.052)*Math.cos(a),z+(R+.052)*Math.sin(a),
          .139,.069,(R+.052)*.279,0,a)
      }
    }
    const run=axles[1]-axles[0]-R*2-.203
    if(run>0){
      b(black,s*(X-.047),low+.035,(axles[0]+axles[1])/2,.153,.107,run,.023)
      b(silver,s*X,low+.064,(axles[0]+axles[1])/2,.099,.044,run-.02,.012)
    }
    for(const z of [front+.158,back-.152])b(amber,s*((z<0?side:X)-.058),low+.18,z,.036,.066,.109,.012)
  }

  // The sloping A pillars follow the real windshield plane. The glazing
  // runs into the rounded roof lip, with small printed highlights.
  function cabin(start,end,cap,halfWidth,trim,rearSlant=0){
    const a=cap-belt-.082,span=end-start
    b(trim,0,belt+a/2,(start+end)/2,halfWidth*2-.034,a+.028,span,.053)
    b(trim,0,cap-.054,(start+end)/2,halfWidth*2+.025,.132,span+.084,.06)
    const frame=halfWidth-.014
    for(const s of sides){
      panel(trim,s*frame,[[wind,belt-.023],[start+.09,belt-.023],[start+.09,cap-.083],[start,cap-.083]])
      if(rearSlant)panel(trim,s*frame,[[end-.085,belt-.02],[end+rearSlant,belt-.02],[end,cap-.082],[end-.085,cap-.082]])
    }
    const slope=Math.atan2(rake,a),height=Math.hypot(a,rake),center=(wind+start)/2
    b(trim,0,belt+a/2,center,frame*2,.054+height,.084,.023,slope)
    b(black,0,belt+a/2,center-.035,frame*2-.096,height-.019,.06,.025,slope)
    panes.box(glass,0,belt+a/2,center-.062,frame*2-.149,height-.065,.033,.014,slope)
    function onGlass(color,x,u,width,h,tilt=0,out=.086){
      panes.box(color,x,belt+a/2+u*Math.cos(slope)+out*Math.sin(slope),center+u*Math.sin(slope)-out*Math.cos(slope),width,h,.008,0,slope,0,tilt)
    }
    onGlass(sky,0,height*.411,frame*2-.229,height*.059)
    for(const s of sides)onGlass(black,s*frame*.45,-height*.336,frame*.62,.02,.12,.095)
    if(retro||fire)onGlass(trim,0,0,.051,height,0,.104)
    if(rearSlant){
      const t=-Math.atan2(rearSlant,a),h=Math.hypot(a,rearSlant)
      b(trim,0,belt+a/2,end+rearSlant/2,frame*2,h+.052,.085,.024,t)
      b(black,0,belt+a/2,end+rearSlant/2+.031,frame*2-.105,h-.02,.06,.028,t)
      panes.box(glass,0,belt+a/2,end+rearSlant/2+.059,frame*2-.162,h-.055,.032,.014,t)
    }
  }
  const rearSlant=style==='sedan'?.438:style==='wagon'?.22:style==='hatch'?.21:pickup?.065:0
  const cabinEnd=split?cabEnd:back-rearSlant-(style==='sedan'?.474:.054)
  const capColor=retro||inStyle('mini','bubble','hatch','suv')?paint:fire?cream:body
  cabin(top,cabinEnd,roof,side-.026,capColor,rearSlant)
  const winLow=belt+.046,winHigh=roof-.154
  function sidePane(s,x,left,right,a,bottom,high,r=0){
    const corners=(k)=>[[left+k,bottom+k],[right-k,bottom+k],[right-r-k,high-k],[left+a+k,high-k]]
    panel(black,s*x,corners(0))
    panes.panel(glass,s*(x+.005),corners(.029))
    const bandHeight=(high-bottom)*.23
    panes.panel(sky,s*(x+.009),[[left+a+.041,high-bandHeight-.026],[right-r-.041,high-bandHeight-.026],[right-r-.041,high-.034],[left+a+.041,high-.034]])
  }
  for(const s of sides){
    const wx=side-.036
    sidePane(s,wx,wind+.067,cabEnd-.062,rake*.92,winLow,winHigh)
    if(!split&&car)sidePane(s,wx,cabEnd+.033,cabinEnd+rearSlant-.067,0,winLow,winHigh,rearSlant*.91)
    if(!split&&!car){
      const total=cabinEnd-cabEnd-.204
      if(style==='bubble'){
        for(let i=0;i<2;i++){
          const z=cabEnd+.108+total*(.24+i*.52)
          c(cream,s*wx,(winLow+winHigh)/2,z,.245,.022,0,half,24)
          panes.cyl(glass,s*(wx+.012),(winLow+winHigh)/2,z,.205,.026,0,half,24)
          c(pale,s*(wx+.028),(winLow+winHigh)/2+.08,z-.079,.043,.013,0,half,12)
        }
      }else if(retro||style==='trail'||style==='suv'){
        const n=retro?3:2
        for(let i=0;i<n;i++)sidePane(s,wx,cabEnd+.073+total*i/n,cabEnd+.026+total*(i+1)/n,0,winLow,winHigh)
      }else{
        const span=inStyle('mini','ev')?.49:.415
        sidePane(s,wx,cabEnd+.047,cabEnd+total*span,0,winLow,winHigh)
        badge(s,wx+.014,(winLow+winHigh)/2,cabEnd+total*.793+.1,Math.min(.43,winHigh-winLow-.03),capColor===paint?white:paint)
      }
    }
    // Door seams, pulls, mirrors and turn repeaters
    b(navy,s*(side+.002),(belt+sill)/2,cabEnd-.039,.013,belt-sill,.013)
    b(black,s*(side+.012),belt-.063,cabEnd-.188,.04,.052,.178,.014)
    b(chrome,s*(side+.035),belt-.055,cabEnd-.188,.017,.024,.123)
    const mz=wind+.15
    b(black,s*(side+.043),belt+.122,mz,.215,.05,.059,.017)
    b(black,s*(side+.135),belt+.177,mz,.105,car?.158:.224,.138,.043)
    b(silver,s*(side+.135),belt+.177,mz+.066,.083,car?.122:.181,.024,.01)
    b(amber,s*(side+.182),belt+.154,mz,.023,.032,.09)
  }

  // Front fascia. Layered inset grille, separate mouldings and lenses.
  const fy=low+(belt-low)*.595
  b(tough?black:retro?cream:silver,0,low+.063,front-.026,noseW-.04,.182,.147,.043)
  b(black,0,low+.067,front-.102,noseW*.53,.088,.019,.009)
  b(cop?navy:gold,0,low+.072,front-.122,.324,.095,.026,.011)
  number(0,low+.072,front-.14,.068,cop?white:black,'rear')
  if(!retro){
    b(style==='ev'?black:chrome,0,fy,front-.018,noseW*.483,.256,.086,.042)
    b(black,0,fy,front-.057,noseW*.444,.212,.033,.016)
    for(let k=-1;k<=1;k++)b(style==='ev'?pale:silver,0,fy+k*.056,front-.075,noseW*.407,.019,.016)
  }
  c(retro?paint:navy,0,fy+(retro?.042:0),front-.087,retro?.154:.085,.044,half,0,18)
  if(med)plus(0,fy+(retro?.042:0),front-.115,retro?.204:.114,white,'z')
  else c(gold,0,fy,front-.114,.054,.014,half,0,6)
  for(const s of sides){
    const x=s*side*.691
    if(round||tough){
      c(black,x,fy,front-.019,.141,.091,half)
      c(chrome,x,fy,front-.061,.119,.046,half)
      bulbs.cyl('#fff3ce',x,fy,front-.09,.093,.031,half)
      c(amber,x,fy-.162,front-.036,.041,.041,half,0,12)
    }else{
      b(black,x,fy,front-.017,.31,.179,.084,.038)
      b(chrome,x,fy,front-.057,.28,.151,.039,.018)
      bulbs.box('#fff5d9',x-s*.021,fy+.008,front-.079,.192,.084,.027,.012)
      b(amber,x+s*.106,fy,front-.079,.052,.106,.024,.011)
      bulbs.box(pale,x,low+.069,front-.095,.15,.054,.022,.008)
    }
    if(retro){
      b(paint,s*.327,fy+.171,front-.043,.701,.092,.041,.015,0,0,s*.329)
      b(chrome,s*.312,fy+.114,front-.065,.608,.03,.023,0,0,0,s*.329)
    }else light[s<0?0:1].box(white,s*.233,fy+.006,front-.096,.117,.062,.036,.012)
  }
  if(hood>.3){
    b(cabColor,0,belt+.009,front+hood*.52,noseW*.75,.044,hood*.866,.021)
    if(med)plus(0,belt+.037,front+hood*.49,Math.min(.42,hood*.67),paint,'y')
    else for(const s of sides)b(cop?paint:cream,s*side*.44,belt+.036,front+hood*.48,.1,.012,hood*.753)
  }
  if(tough){
    for(const s of sides)b(black,s*.433,fy-.035,front-.133,.055,.442,.063,.02)
    b(black,0,fy+.138,front-.146,1.04,.051,.065,.02)
    b(chrome,0,low+.037,front-.161,.407,.094,.085,.02)
    b(ruby,0,low+.002,front-.222,.073,.097,.054,.019)
  }

  // Upper body and livery
  const moduleTop=fire?(pickup?1.16:style==='pump'?1.55:1.305):pickup?1.12:H
  if(split){
    b(fire?paint:body,0,(moduleTop+belt)/2-.01,mid,W,moduleTop-belt+.028,len,.073)
    b(pickup?black:fire?silver:body,0,moduleTop-.016,mid,W-.026,.077,len-.017,.037)
    if(!fire&&!pickup){
      for(const s of sides){
        b(paint,s*(X-.051),H-.108,mid,.119,.096,len-.134,.033)
        for(const z of [bed+.096,back-.096]){
          b(chrome,s*(X-.022),(H+belt)/2,z,.061,H-belt-.123,.042,.013)
          light[s<0?0:1].box(white,s*(X+.011),H-.125,z+(z<mid?.059:-.059),.033,.091,.166,.015)
        }
        const y=(belt+H)/2-.006
        if(style==='camp'||style==='six'){
          for(let i=0;i<2;i++){
            const z=bed+len*(.2+i*.26),w=len*.227
            b(navy,s*X,y,z,.039,.438,w,.018)
            panes.box(glass,s*(X+.021),y,z,.025,.382,w-.062,.011)
            b(sky,s*(X+.032),y+.114,z,.011,.08,w-.084)
            b(chrome,s*(X+.041),y,z,.012,.378,.026)
          }
          badge(s,X+.019,y,bed+len*.785,.481,paint)
          number(s*(X+.022),belt+.11,bed+len*.25,.138,paint,'x')
        }else{
          const m=mid-s*len*.153
          badge(s,X+.018,y,m,.496,paint)
          for(let i=0;i<3;i++){
            const w=.279-.064*i
            b(paint,s*(X+.014),y+.077-i*.074,m-s*(.31+w/2),.021,.041,w,.008)
          }
          number(s*(X+.014),y+.038,mid+s*len*.236,.212,paint,'x')
          b(paint,s*(X+.012),y-.134,mid+s*len*.236,.015,.041,.454)
          for(let k=0;k<3;k++)b(silver,s*(X+.011),belt+.095+k*.034,back-.297,.016,.014,.27)
        }
      }
      // Roof identification for the overhead chase camera
      if(style==='box'||style==='six')plus(0,H+.037,mid+.187,.686,paint,'y')
      for(const s of sides)b(silver,s*X*.814,H+.031,mid,.049,.043,len-.281,.014)
      b(chrome,0,H-.188,bed,.752,.184,.045,.021)
      for(let k=-1;k<=1;k++)b(black,0,H-.185+k*.038,bed-.026,.592,.019,.019)
    }
  }
  for(const s of sides){
    // Twin waist stripes and checker panels
    const y=car?belt-.091:belt-.131
    const parts=split?[[front,cabEnd,side],[bed,back,X]]:[[front,back,X]]
    for(const [a,d,x] of parts){
      const z=(a+d)/2,run=d-a-.09
      // Clip waist trim at the wheel arches on low cars.
      function stripe(color,level,h){
        const edge=level-h/2-R, radius=R+.077
        const clear=Math.sqrt(Math.max(0,radius*radius-edge*edge))
        let lo=a+.045
        for(const axle of [...axles,d+clear-.045]){
          const hi=Math.min(axle-clear,d-.045)
          if(hi>lo+.03)b(color,s*(x+.002),level,(hi+lo)/2,.022,h,hi-lo,.008)
          lo=Math.max(lo,axle+clear)
        }
      }
      stripe(band,y,car?.089:.125)
      stripe(fire?gold:band,y-(car?.077:.106),.029)
      if(inStyle('ev','suv','hatch','radar','van','trail')){
        const n=Math.floor(run/.134)
        for(let j=0;j<n;j++){
          const zz=z+(j-(n-1)/2)*run/n
          if(axles.some(az=>Math.hypot(Math.max(0,Math.abs(zz-az)-.067),y-.063-R)<R+.078))continue
          b(style==='suv'?gold:style==='ev'?navy:white,s*(x+.015),y+(j%2?.03:-.03),zz,.011,.063,run/n)
        }
      }
    }
    if(!split&&inStyle('van','ev','mini','bubble','wagon','suv')){
      const z=cabEnd+.112
      b(navy,s*(X+.01),belt-.048,z,.034,.045,.154,.009)
      b(silver,s*(X-.04),low+.146,back-.173,.019,.065,.108)
    }
    const z1=axles[0]+R+.1,z2=axles[1]-R-.1
    const run=z2-z1
    if(run>.15){
      const z=(z1+z2)/2
      const x=X
      b(cabColor,s*(x-.068),(sill+low)/2,z,.132,sill-low,run,.022)
      const sz=Math.min(.282,run*.68,belt-low-.291)
      const badgeZ=Math.min(z1+.31,z)
      badge(s,x+.013,low+(belt-low-.15)/2,badgeZ,sz,cop?gold:fire?cream:paint)
      if(!split&&z2-badgeZ>.633)number(s*(x+.012),low+.204,z2-.274,.154,paint,'x')
      if(split&&med&&z2-badgeZ>.68){
        const from=badgeZ+.23,to=z2-.046,m=(from+to)/2,w=to-from,y=low+.216
        b(silver,s*(x+.011),y,m,.017,.247,w,.008)
        b(cream,s*(x+.022),y,m,.014,.213,w-.031,.006)
        const pulse=[[0,0],[.28,0],[.35,.047],[.427,-.059],[.524,.072],[.593,0],[1,0]]
        for(let j=1;j<pulse.length;j++){
          const [u,v]=pulse[j-1],[a,d]=pulse[j],dz=(a-u)*(w-.088),dy=d-v
          b(paint,s*(x+.035),y+(v+d)/2,m+((a+u)/2-.5)*(w-.088),.012,.021,Math.hypot(dz,dy)+.011,0,-Math.atan2(dy,dz))
        }
      }
    }
  }

  // Rear doors, step, contrasting hazard panels and inset light stacks
  const rearTop=split?moduleTop:roof
  const door=!fire&&!pickup&&!car
  const rearX=split?X:X-.04
  const rearZ=split?back:back-.054
  const upper=rearTop-.162
  if(door){
    const dz=rearZ+.009
    b(black,0,(belt+upper)/2,dz,1.34,upper-belt+.076,.046,.021)
    for(const s of sides){
      const x=s*.329
      b(body,x,(belt+upper)/2,dz+.023,.637,upper-belt+.048,.04,.018)
      const h=upper-belt-.146
      b(black,x,(belt+upper)/2+.033,dz+.052,.514,h,.026,.012)
      panes.box(glass,x,(belt+upper)/2+.033,dz+.065,.456,h-.055,.026,.012)
      b(sky,x,upper-.147,dz+.081,.433,.066,.008)
      if(med&&s<0)plus(x,(belt+upper)/2+.015,dz+.092,.218,white,'z')
      else number(x,(belt+upper)/2+.012,dz+.093,.142,white,'z')
      for(const y of [belt+.051,upper-.031])b(silver,s*.645,y,dz+.047,.079,.052,.046,.012)
    }
    b(black,0,belt-.101,back+.014,.018,.322,.036)
    for(const s of sides)b(black,s*.093,belt-.093,back+.037,.121,.051,.044,.015)
    b(ruby,0,rearTop-.076,rearZ+.031,.394,.063,.052,.021)
  }else if(car){
    b(cop?paint:body,0,belt+.017,back-.099,W-.192,.068,.223,.029)
    b(black,0,belt-.103,back+.018,W-.265,.134,.05,.023)
    number(0,belt-.101,back+.052,.103,white,'z')
  }
  b(tough?black:silver,0,low+.042,back+.038,W-.026,.157,.188,.045)
  b(black,0,low+.117,back+.077,W-.161,.046,.151,.016)
  b(black,0,low+.053,back+.132,.422,.13,.029,.012)
  b(gold,0,low+.057,back+.151,.374,.108,.017,.008)
  number(0,low+.057,back+.165,.086,black,'z')
  const lampX=rearX-.139
  for(const s of sides){
    const y=car?belt-.1:belt-.187
    if(car){
      b(ruby,s*lampX*.898,y,back+.047,.312,.104,.035,.015)
      bulbs.box('#ff684f',s*lampX*.91,y+.007,back+.068,.201,.024,.012)
    }else{
      b(black,s*lampX,y,back+.016,.18,.382,.073,.033)
      for(let j=0;j<3;j++)b([chrome,ruby,amber][j],s*lampX,y+(j-1)*.108,back+.054,.133,.092,.033,.015)
      bulbs.box('#ff695b',s*lampX,y,back+.075,.109,.033,.011)
      if(door||fire){
        const count=5,span=(lampX-.111)/count
        for(let j=0;j<count;j++){
          const dx=span*(j+.5)
          main.hazard(j%2===0?ruby:gold,s*dx,low+.344-dx*.277,back+.046,span,.149,-s*.277)
        }
      }
    }
    if(door){
      const i=s<0?0:1
      b(black,s*(rearX-.142),rearTop-.084,rearZ+.021,.239,.116,.068,.022)
      light[i].box(white,s*(rearX-.142),rearTop-.084,rearZ+.058,.194,.083,.03,.014)
    }
    b(ruby,s*(X-.18),low+.038,back+.135,.121,.049,.021,.008)
  }

  if(car){
    const z=(top+.454+cabinEnd)/2
    if(med)plus(0,H+.026,z,.527,paint,'y')
    else for(const s of sides)b(white,s*.518,H+.026,z,.051,.023,cabinEnd-z+.139)
    const angle=-Math.atan2(rearSlant,roof-belt-.082)
    const rz=cabinEnd+rearSlant/2+.087,ry=(belt+roof-.082)/2
    b(sky,0,ry+.062,rz+.062*Math.tan(angle),W-.376,.071,.016,.006,angle)
    b(ruby,0,roof-.154,cabinEnd+.085+rearSlant*.18,.399,.037,.023,.009,angle)
  }
  // Emergency light bar and roof accessories
  const beaconZ=top+Math.min(.258,(cabinEnd-top)*.452)
  if(retro||style==='mini'){
    c(chrome,0,roof+.048,beaconZ,.154,.093)
    light[0].cyl(white,0,roof+.154,beaconZ,.125,.173)
    c(cream,0,roof+.241,beaconZ,.092,.016)
  }else{
    const span=Math.min(1.19,W*.71)
    for(const s of sides)b(black,s*span*.343,roof+.039,beaconZ,.1,.082,.176,.013)
    b(black,0,roof+.082,beaconZ,span,.061,.284,.027)
    b(white,0,roof+.159,beaconZ,span*.25,.121,.246,.037)
    for(const s of sides){
      const i=s<0?0:1
      light[i].box(white,s*span*.304,roof+.164,beaconZ,span*.369,.152,.263,.049)
      for(const edge of sides)light[i].box(white,s*span*.306,roof+.164,beaconZ+edge*.133,span*.267,.048,.016,.007)
      for(let j=0;j<3;j++)b(navy,j*.054-.054,roof+.163,beaconZ+s*.124,.023,.078,.013)
    }
  }
  if(retro||style==='mini'){
    plus(0,H+.027,mid,.559,cream,'y')
    for(const s of sides)b(chrome,s*.521,H+.024,mid,.026,.023,len-.394)
  }
  if(!split&&!car&&!retro&&!tough&&style!=='mini'){
    b(chrome,0,H+.049,mid,.712,.102,.58,.047)
    for(let i=-2;i<=2;i++)b(silver,0,H+.105,mid+i*.071,.503,.014,.032)
  }
  if(style==='bubble'||style==='mini'){
    for(const s of sides)for(let i=0;i<3;i++){
      const r=.059-.011*i
      c(paint,s*(side+.023),belt-.123,back-.173-.173*i,r,.019,0,half,12)
      c(cream,s*(side+.036),belt-.123,back-.173-.173*i,r*.56,.011,0,half,12)
    }
  }
  if(style==='trail'||style==='suv'||style==='six'){
    // Expedition rack, gear boxes and a raised intake
    b(black,0,H+.046,mid,W*.746,.074,len*.687,.027)
    for(const s of sides){
      b(silver,s*W*.35,H+.104,mid,.039,.084,len*.713,.012)
      b(s===1?paint:gold,s*W*.167,H+.158,mid-.055,W*.285,.207,len*.416,.052)
      for(const j of sides)b(black,s*W*.167,H+.261,mid-.055+j*len*.117,W*.266,.023,.051,.009)
    }
    b(black,side+.052,belt+.375,wind+.016,.093,.842,.093,.034,Math.atan2(rake,roof-belt))
    b(black,side+.052,roof+.067,top,.145,.119,.198,.027)
    if(style==='trail'){
      c(rubber,0,belt+.068,back+.151,.361,.21,half)
      c(silver,0,belt+.068,back+.259,.239,.043,half)
      c(paint,0,belt+.068,back+.285,.186,.025,half)
      plus(0,belt+.068,back+.311,.236,white,'z')
    }
  }
  if(style==='camp'){
    b(body,0,H+.052,bed-.122,W-.021,.187,.517,.077)
    for(const s of sides){
      c(paint,s*X,H-.003,mid,.085,len-.161,half)
      b(cream,s*(X+.052),H-.098,mid,.071,.11,len-.189,.02)
      for(let i=-3;i<=3;i++)b(paint,s*(X+.092),H-.098,mid+i*.283,.016,.106,.139)
    }
    b(navy,0,H+.066,mid+.189,1.111,.061,1.12,.018)
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)b(glass,i*.209,H+.103,mid+.189+j*.344,.186,.017,.32)
  }
  const roofGear=new THREE.Group()
  root.add(roofGear)
  const roofY=style==='pickup'?moduleTop+.277:H+(
    inStyle('trail','six','suv')?.277:style==='camp'?.112:
    inStyle('van','ev','bubble')?.117:truck?.055:.017)
  if(style==='sat'||style==='radar'){
    const equipment=painter(roofGear,finishMat)
    const {box:b,cyl:c}=equipment
    c(black,0,H+.082,mid,.283,.115)
    c(chrome,0,H+.232,mid,.083,.219)
    if(style==='sat'){
      c(silver,0,H+.344,mid,.441,.069,-.53)
      c(white,0,H+.382,mid-.022,.38,.036,-.53)
      c(navy,0,H+.474,mid-.078,.026,.253,-.53)
      c(paint,0,H+.573,mid-.139,.062,.071,-.53)
    }else{
      b(navy,0,H+.356,mid,1.186,.248,.166,.071,0,.29)
      b(silver,0,H+.361,mid-.079,1.086,.159,.044,.02,0,.29)
    }
    for(const s of sides){
      c(black,s*.619,H+.223,back-.236,.014,.477,0,0,8)
      c(paint,s*.619,H+.466,back-.236,.031,.062,0,0,8)
    }
    equipment.finish()
  }
  if(style==='pickup'){
    b(black,0,moduleTop+.048,mid,W-.192,.084,len-.161,.031)
    for(const s of sides){
      b(chrome,s*.651,moduleTop+.234,bed+.215,.089,.427,.09,.018,-.215)
      b(silver,s*.722,moduleTop+.116,mid,.075,.128,len-.118,.032)
    }
    b(silver,0,moduleTop+.433,bed+.171,1.39,.09,.09,.029)
    for(let i=0;i<16;i++){
      const a=i*pi/8
      b(i%4===0?white:'#ff5316',.372*Math.cos(a),moduleTop+.171,mid+.131+.372*Math.sin(a),.154,.147,.178,.039,0,-a)
    }
    b(paint,0,belt-.134,back+.019,W-.53,.291,.042,.019)
    plus(0,belt-.134,back+.054,.229,cream,'z')
    for(const s of sides)b(cream,s*.359,belt-.134,back+.049,.249,.047,.02)
  }

  let turret,ladderArm
  // Emission follows the animated barrel. The local -Z axis points out.
  const nozzle=fire?new THREE.Object3D():null
  if(nozzle)nozzle.name='nozzle'
  if(fire){
    // Ribbed roller shutters, couplings, reels and access ladder
    for(const s of sides){
      const h=moduleTop-belt+.112,y=moduleTop-h/2-.054
      const n=style==='pump'?3:2
      for(let i=0;i<n;i++){
        const w=(len-.182)/n,z=bed+.091+w*(i+.5)
        b(black,s*(X+.005),y,z,.041,h,w-.039,.016)
        b(silver,s*(X+.026),y,z,.023,h-.055,w-.099,.009)
        for(let j=0;j<Math.floor((h-.081)/.069);j++)b(chrome,s*(X+.042),moduleTop-.121-j*.069,z,.019,.026,w-.129)
        b(black,s*(X+.055),y-h*.329,z,.031,.048,.152,.01)
      }
      b(gold,s*(X+.055),moduleTop-.039,mid,.022,.052,len-.149)
      if(style==='pump'){
        const z=bed+.51
        c(red,s*(X+.074),1.184,z,.261,.116,0,half)
        c(black,s*(X+.133),1.184,z,.217,.028,0,half)
        for(let j=0;j<3;j++)c(j===2?gold:'#da8e41',s*(X+.149+j*.012),1.184,z,.196-j*.05,.016,0,half)
        c(silver,s*(X+.195),1.184,z,.06,.082,0,half)
        c(navy,s*(X+.246),1.184,z,.036,.028,0,half)
      }
    }
    b(black,0,(moduleTop+belt)/2,back+.021,W-.428,moduleTop-belt+.141,.064,.023)
    for(const s of sides){
      c(silver,s*.29,belt+.047,back+.073,.094,.076,half)
      c(s===1?cobalt:ruby,s*.29,belt+.047,back+.116,.071,.02,half)
      light[s<0?0:1].box(white,s*(X-.12),moduleTop-.051,back+.015,.148,.082,.074,.027)
    }
    number(0,belt+.047,back+.064,.127,white,'z')
    if(style==='pump'){
      // Low hose locker, paired pipe runs and tread strips
      b(black,0,moduleTop+.086,mid+.272,.882,.12,.973,.042)
      b(red,0,moduleTop+.161,mid+.272,.858,.081,.94,.031)
      for(let j=-3;j<=3;j++)b(silver,0,moduleTop+.208,mid+.272+j*.113,.645,.024,.067,.009)
      for(const s of sides){
        c(chrome,s*.541,moduleTop+.108,mid,.063,len-.139,half)
        c(gold,s*.541,moduleTop+.108,back-.139,.083,.104,half)

        b(chrome,.433+s*.124,.99,back+.136,.033,1.218,.045,.012)
        if(s===1)for(let i=0;i<6;i++)b(chrome,.433,.536+i*.183,back+.138,.266,.039,.037)
      }
      for(let i=0;i<3;i++){
        c(silver,-.45+i*.294,1.352,back+.067,.106,.036,half)
        c(white,-.45+i*.294,1.352,back+.089,.082,.017,half)
        b(black,-.45+i*.294,1.352,back+.103,.016,.13,.012,0,0,0,.674-i*.519)
      }
      for(const s of sides)b(silver,s*.679,moduleTop+.067,mid,.06,.118,len-.145,.011)
    }
    if(style==='tank'||style==='brush'){
      const r=style==='brush'?.367:.526
      const y=moduleTop+r*.873,z=mid+.072,d=len-.218
      c(cream,0,y,z,r,d,half,0,32)
      for(const s of sides){
        c(silver,0,y,z+s*d*.31,r+.025,.09,half,0,32)
        c(paint,0,y,z+s*d*.482,r+.011,.08,half,0,32)
        c(navy,0,y,z+s*d*.507,r*.617,.043,half)
      }
      for(let i=-1;i<=1;i++)b(pale,0,y+i*.083,z+d*.507+.027,r*(i===0?.96:.682),.038,.021)
      c(black,0,y+r,z,.197,.099)
      c(paint,0,y+r+.064,z,.163,.059)
    }
    if(style==='ladder'){
      c(black,0,moduleTop+.133,mid+.257,.497,.236)
      c(paint,0,moduleTop+.244,mid+.257,.44,.116)
      const span=L-.469
      ladderArm=new THREE.Group()
      ladderArm.position.set(0,1.93,mid+.257)
      root.add(ladderArm)
      const boom=painter(ladderArm,finishMat)
      for(const s of sides){
        b(paint,s*.339,1.681,mid+.257,.122,.42,.651,.044)
        for(const u of sides)boom.box(chrome,s*.319,2.062+u*.118,.071,.068,.066,span,.02,.065)
        for(let j=0;j<12;j++){
          const z=.071+span*((j+.5)/12-.5)
          boom.box(gold,s*.319,2.062-(z-.071)*.065,z,.036,.037,.392,0,(j%2?1:-1)*.663+.065)
        }
      }
      for(let j=0;j<17;j++){
        const z=.071+span*(j/16-.5)
        boom.box(silver,0,1.946-(z-.071)*.065,z,.656,.041,.052,0,.065)
      }
      boom.box(paint,0,2.189,-1.717,.822,.33,.279,.046)
      boom.box(cream,0,2.185,-1.862,.623,.073,.022)

      // Pivot pins, basket hose coupling and brass nozzle.
      c(black,0,ladderArm.position.y,ladderArm.position.z,.103,.787,0,half)
      for(const s of sides)c(chrome,s*.396,ladderArm.position.y,ladderArm.position.z,.076,.035,0,half)
      boom.cyl(black,0,2.189,-1.893,.139,.091,half)
      boom.cyl(silver,0,2.189,-1.949,.084,.139,half)
      boom.cyl(gold,0,2.189,-2.043,.114,.132,half)
      boom.cyl(black,0,2.189,-2.111,.078,.026,half)
      boom.finish().position.copy(ladderArm.position).negate()
      ladderArm.add(nozzle)
      nozzle.position.set(0,2.189,-2.124).sub(ladderArm.position)
    }else{
      const y=style==='pump'?1.865:style==='tank'?2.071:1.826
      const z=bed+.153
      c(black,0,(moduleTop+y)/2,z,.189,y-moduleTop)
      c(silver,0,y,z,.229,.112)
      turret=new THREE.Group();turret.position.set(0,y+.076,z);root.add(turret)
      turret.rotation.order="YXZ"
      const gun=painter(turret,finishMat)
      gun.box(paint,0,.082,0,.324,.273,.344,.067)
      gun.cyl(black,0,.092,-.413,.096,.683,half)
      gun.cyl(gold,0,.092,-.718,.131,.205,half)
      gun.cyl(black,0,.092,-.829,.092,.044,half)
      for(const s of sides)gun.cyl(chrome,s*.175,.086,0,.083,.049,0,half)
      gun.finish()
      turret.add(nozzle)
      nozzle.position.set(0,.092,-.851)
    }
  }
  main.finish();panes.finish();bulbs.finish()
  for(const l of light)l.finish()
  function update(dt,{speed=0,steer=0,lights=false,time=0,action=0}={}){
    for(const {pivot,wheel,front} of rotors){
      wheel.rotation.x-=speed*dt/R
      if(front)pivot.rotation.y=-steer*.387
    }
    for(let i=0;i<2;i++){
      const lit=lights&&((Math.floor(time*6)&1)===i)
      flash[i].color.set(i===0?ruby:cobalt)
      flash[i].emissiveIntensity=lit?1.55:.075
      if(lit)flash[i].color.lerp(steadyMat.color,.29)
    }
    if(ladderArm)ladderArm.rotation.x=action*.193
    if(turret){
      turret.rotation.y=-steer*.53+Math.sin(time*3)*.148*action
      turret.rotation.x=.031+action*.228
    }
  }
  update(0)
  return {root,update,roofY,roofGear,nozzle}
}
