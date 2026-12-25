import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const machines = [
  { id:'bumble', type:'dozer', name:'DT 160', desc:'履带式推土机 · 直铲', color:'#dba125' },
  { id:'orca', type:'dozer', name:'DT 140 U', desc:'履带式推土机 · 弧形铲', color:'#38766e' },
  { id:'rhino', type:'dozer', name:'DT 220 HD', desc:'重型推土机 · 加宽铲', color:'#be542a' },
  { id:'tiger', type:'digger', name:'EX 85', desc:'液压挖掘机 · 标准斗', color:'#e99724' },
  { id:'sprout', type:'digger', name:'EX 75 C', desc:'紧凑型挖掘机 · 窄斗', color:'#869847' },
  { id:'shark', type:'digger', name:'EX 110 HD', desc:'履带挖掘机 · 加宽斗', color:'#2c608b' }
]

const {PI,sin,cos}=Math
const {clamp}=THREE.MathUtils
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback
const control=(n,fallback)=>clamp(finite(n,fallback),0,1)
const V=(...a)=>new THREE.Vector3(...a)
const sides=[-1,1]
const dark=0x2f302f, black=0x17191a, metal=0x555754, steel=0xa5a6a2, white=0xd6d5cd
const yellow=0xffba20, red=0xff432b, orange=0xff7519
const xAxis=PI/2, yAxis=V(0,1,0)

// Bake all fixed details of each moving part into one vertex-coloured mesh.
function bake(items){
  const p=[],n=[],c=[]
  for(const [geo,matrix,color] of items){
    const g=geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(matrix)
    const pos=g.attributes.position, normal=g.attributes.normal
    const {r,g:green,b}=new THREE.Color(color)
    for(let i=0;i<pos.count;i++){
      p.push(pos.getX(i),pos.getY(i),pos.getZ(i))
      n.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      c.push(r,green,b)
    }
    g.dispose()
    if(g!==geo)geo.dispose()
  }
  const out=new THREE.BufferGeometry()
  for(const [key,data] of [['position',p],['normal',n],['color',c]])
    out.setAttribute(key,new THREE.Float32BufferAttribute(data,3))
  return out
}

export function makeMachine(spec){
  const {id,color:paint}=spec, dig=spec.type==='digger'
  const heavy=id==='rhino'||id==='shark', round=id==='orca'||id==='sprout'
  const accent=round||id==='shark'?white:paint
  const root=new THREE.Group(), parts=new Map(), tracks=[], rods=[]
  root.name=id;root.userData.machine=true
  const enamel=new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.094,roughness:.362,clearcoat:.48,clearcoatRoughness:.24})
  const bare=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.77,roughness:.489})
  const alloy=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.63,roughness:.33})
  const rubber=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.05,roughness:.81})
  const chrome=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.79,roughness:.17})
  const brass=0xf6b959, nickel=0xe2edf6
  const levers=[],hoses=[]
  const glass=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.109,metalness:.07,ior:1.51,clearcoat:.95,clearcoatRoughness:.078,transparent:true,opacity:.39,depthWrite:false})
  const lamps=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xffedb0})
  const beacon=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xff6600})
  const unitBox=new THREE.BoxGeometry()
  function group(parent,x=0,y=0,z=0){
    const g=new THREE.Group()
    parent.add(g);g.position.set(x,y,z)
    return g
  }
  function add(parent,geo,col,x,y,z,rx=0,ry=0,rz=0,mat=enamel){
    if(mat===enamel&&parent!==shoe){
      if(col===metal||col===steel||col===brass||col===nickel)mat=alloy
      if(col===black)mat=rubber
      if(col===dark)mat=bare
    }
    if(!parts.has(parent))parts.set(parent,new Map())
    const batches=parts.get(parent)
    if(!batches.has(mat))batches.set(mat,[])
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz))
    batches.get(mat).push([geo,m.setPosition(x,y,z),col])
  }
  function box(g,col,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0,mat=enamel){
    const geo=r ? new RoundedBoxGeometry(w,h,d,r>.07?4:r>.025?2:1,r) : unitBox.clone().scale(w,h,d)
    add(g,geo,col,x,y,z,rx,ry,rz,mat)
  }
  function cyl(g,col,x,y,z,r,h,rz=0,rx=0,N=28,mat=enamel){
    add(g,new THREE.CylinderGeometry(r,r,h,N),col,x,y,z,rx,0,rz,mat)
  }
  function bar(g,col,a,b,r,N=8){
    const p=V(...a),q=V(...b),mid=p.clone().lerp(q,.5)
    const geo=new THREE.CylinderGeometry(r,r,p.distanceTo(q),N)
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(yAxis,q.sub(p).normalize()))
    add(g,geo,col,...mid)
  }
  function pipe(g,col,points,r=.022){
    const knots=[V(...points[0])]
    for(let i=1;i<points.length-1;i++){
      const p=V(...points[i]),prev=V(...points[i-1]),next=V(...points[i+1])
      const bend=Math.min(r*2.6,p.distanceTo(prev)*.38,p.distanceTo(next)*.38)
      knots.push(p.clone().addScaledVector(prev.sub(p).normalize(),bend),p,p.clone().addScaledVector(next.sub(p).normalize(),bend))
    }
    knots.push(V(...points.at(-1)))
    const path=new THREE.CatmullRomCurve3(knots)
    add(g,new THREE.TubeGeometry(path,points.length*6,r,8),col,0,0,0)
  }
  function ring(g,col,x,y,z,r,t,side=false,n=28){
    add(g,new THREE.TorusGeometry(r,t,6,n),col,x,y,z,0,side?PI/2:0)
  }
  function bolt(g,x,y,z,s,r=.018){
    cyl(g,metal,x,y,z,r*1.32,r*.43,xAxis,0,10)
    cyl(g,nickel,x+s*r*.35,y,z,r,r*.68,xAxis,0,6)
  }
  // Flexible hose run across a moving pin. Reuse the indexed tube and update
  // its cross sections in place. Both tangents are anchored to the rigid fittings.
  function flex(from,p0,p1,to,p2,p3,r=.016){
    const steps=21,slices=9
    const geometry=new THREE.BufferGeometry(),indices=[]
    const pos=new THREE.BufferAttribute(new Float32Array((steps+1)*slices*3),3)
    const norm=new THREE.BufferAttribute(new Float32Array(pos.array.length),3)
    geometry.setAttribute('position',pos.setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('normal',norm.setUsage(THREE.DynamicDrawUsage))
    for(let i=0;i<steps;i++)for(let j=0;j<slices;j++){
      const a=i*slices+j,b=i*slices+(j+1)%slices
      indices.push(a,b,b+slices,a,b+slices,a+slices)
    }
    geometry.setIndex(indices)
    const hose=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x192536,roughness:.54}))
    hose.frustumCulled=false;hose.castShadow=true;root.add(hose)
    const local=[p0,p1,p2,p3].map(p=>V(...p)),curve=new THREE.CubicBezierCurve3()
    const ends=[curve.v0,curve.v1,curve.v2,curve.v3],center=V(),tangent=V(),u=V(),v=V(),n=V()
    const cosines=Array.from({length:slices},(_,i)=>cos(i*2*PI/slices))
    const sines=Array.from({length:slices},(_,i)=>sin(i*2*PI/slices))
    hoses.push(()=>{
      for(let k=0;k<4;k++)endpoint(ends[k],local[k],k<2?from:to)
      u.set(1,0,0)
      for(let i=0;i<=steps;i++){
        curve.getPoint(i/steps,center)
        curve.getTangent(i/steps,tangent)
        v.crossVectors(tangent,u).normalize()
        u.crossVectors(v,tangent).normalize()
        for(let j=0;j<slices;j++){
          n.copy(u).multiplyScalar(cosines[j]).addScaledVector(v,sines[j])
          norm.setXYZ(i*slices+j,n.x,n.y,n.z)
          n.multiplyScalar(r).add(center)
          pos.setXYZ(i*slices+j,n.x,n.y,n.z)
        }
      }
      norm.needsUpdate=pos.needsUpdate=true
    })
  }
  // Two-digit faceplate in a compact stencil typeface, readable from the rear.
  function numberPlate(g,x,y,z,size){
    const code=['11','22','33','44','55','66'][machines.findIndex(m=>m.id===id)]??'00'
    const segments=[[0,1,1,0],[.5,.5,0,1],[.5,-.5,0,1],[0,-1,1,0],[-.5,-.5,0,1],[-.5,.5,0,1],[0,0,1,0]]
    box(g,black,x,y,z,size*3.45,size*2.56,.023,.011)
    for(let d=0;d<2;d++){
      const glyph=['012345','12','01643','01236','5612','05623','056234'][+code[d]]
      for(const i of glyph){
        const [dx,dy,w,h]=segments[i]
        box(g,white,x+size*(dx+(d-.5)*1.46),y+size*dy,z+.014,size*(w*.89+.159),size*(h*.89+.159),.005)
      }
    }
  }
  function warning(g,x,y,z,s){
    // Printed triangular caution badge with contrasting surround.
    const triangle=[[.053,0],[-.044,.058],[-.044,-.058]]
    profile(g,black,x,.004,triangle.map(([Y,Z])=>[y+Y,z+Z]),0)
    profile(g,yellow,x+s*.003,.004,triangle.map(([Y,Z])=>[y+Y*.78,z+Z*.78]),0)
    box(g,black,x+s*.006,y,z,.003,.031,.009)
    box(g,black,x+s*.006,y-.024,z,.003,.008,.009)
  }
  // A side profile is a sequence of [height, longitudinal position] pairs.
  function profile(g,col,x,width,points,r=.013){
    const shape=new THREE.Shape(points.map(([y,z])=>new THREE.Vector2(-z,y)))
    const geo=new THREE.ExtrudeGeometry(shape,{depth:width-2*r,bevelEnabled:!!r,bevelThickness:r,bevelSize:r,bevelSegments:3})
    add(g,geo,col,x-width/2+r,0,0,0,PI/2)
  }
  function pin(g,x,y,z,w,r,col=paint){
    cyl(g,dark,x,y,z,r,w,xAxis)
    for(const s of sides){
      cyl(g,col,x+s*(w/2+.01),y,z,r*.79,.025,xAxis)
      const X=x+s*(w/2+.03)
      ring(g,metal,X-s*.008,y,z,r*.57,.006,true,18)
      cyl(g,steel,X,y,z,r*.42,.023,xAxis,0,6)
      cyl(g,brass,X+s*.015,y,z,r*.13,.013,xAxis,0,8)
      for(const d of sides)bolt(g,X-s*.006,y+r*.64*d,z,s,r*.102)
    }
  }
  // Constant length barrel, separate polished telescoping rod and hydraulic returns.
  function piston(a,from,b,to,r=.052,col=paint,bodyLength=.68){
    const barrel=group(root),shaft=group(root)
    cyl(barrel,col,0,bodyLength/2,0,r,bodyLength)
    for(const y of [.048,bodyLength-.075]){
      cyl(barrel,dark,0,y,0,r*1.085,.045)
      cyl(barrel,steel,0,y+.023,0,r*1.097,.007)
      cyl(barrel,brass,0,y,r*1.15,.021,r*.89,0,xAxis,6)
    }
    cyl(barrel,metal,0,bodyLength-.019,0,r*1.133,.047)
    cyl(barrel,nickel,0,bodyLength+.007,0,r*.99,.013)
    cyl(barrel,black,0,bodyLength+.017,0,r*.794,.01)
    pipe(barrel,steel,[[0,.048,r*1.28],[0,.048,r+.06],[0,bodyLength-.075,r+.06],[0,bodyLength-.075,r*1.28]],.011)
    pipe(barrel,black,[[0,.048,r+.06],[.018,-.021,r+.064],[.043,-.064,.069],[.035,-.049,.003],[0,0,0]],.014)
    cyl(shaft,nickel,0,.5,0,r*.62,1,0,0,24,chrome)
    rods.push({a,b,p:V(...from),q:V(...to),barrel,shaft,bodyLength})
  }
  function stripes(g,x,y,z,w,h,num=9){
    box(g,yellow,x,y,z,w,h,.022)
    for(let i=0;i<num;i++){
      const step=w/num
      box(g,black,x-w/2+step*(i+.5),y,z+.014,step*.45,h*1.05,.01,0,0,0,-.42)
    }
  }
  function light(g,x,y,z,w=.17){
    box(g,black,x,y,z,w+.055,.157,.14,.025)
    box(g,white,x,y,z-.07,w,.095,.032,.014,0,0,0,lamps)
    for(const side of sides){
      cyl(g,nickel,x+side*w*.55,y,z-.07,.009,.009,0,xAxis,6)
      ring(g,steel,x+side*w*.224,y,z-.088,.033,.004,false,14)
    }
  }
  function stack(g,x,y,z,h){
    cyl(g,black,x,y+h*.45,z,.068,h*.9)
    cyl(g,metal,x,y+h*.43,z,.092,h*.55)
    for(const f of [.19,.67])cyl(g,dark,x,y+h*f,z,.098,.028)
    bar(g,black,[x,y+h*.89,z],[x,y+h,z+.115],.068,12)
    cyl(g,dark,x,y+h,z+.112,.079,.042,0,.97)
    cyl(g,black,x,y+h+.012,z+.132,.063,.009,0,.97)
    for(let j=0;j<4;j++)for(let i=0;i<10;i++){
      const a=i*PI/5
      box(g,black,x+sin(a)*.092,y+h*(.274+j*.103),z+cos(a)*.092,.031,.021,.003,0,0,a)
    }
  }
  function cab(g,x,y,z,w,d,h){
    // Turret-local operator sightline just beyond the windscreen and wiper.
    if(dig)cabinEye=group(g,x,y+.756*h,z-d/2-.084)
    const roof=y+h, f=z-d/2, b=z+d/2
    box(g,accent,x,y+.115,z,w+.03,.29,d+.03,.07)
    // Open roll cage, glazed on all four faces. Seat, instruments and controls
    // live inside the cab instead of behind opaque blue window panels.
    for(const level of [.237,.902])
      box(g,black,x,y+h*level,z,w+.022,.075,d+.022,.034)
    box(g,dark,x,y+.27*h,z,w-.052,.051,d-.035,.023)
    box(g,metal,x,y+.353*h,z+.08,.33,.14,.32,.027)
    for(let j=0;j<4;j++)box(g,black,x,y+.316*h+j*.026,z+.08,.345,.016,.345)
    box(g,0x364459,x,y+.447*h,z+.065,.431,.106,.411,.05)
    box(g,0x455671,x,y+.6*h,z+.242,.418,.414,.11,.05,.118)
    box(g,black,x,y+.811*h,z+.266,.256,.112,.107,.043)
    for(let k=0;k<4;k++)box(g,0x273649,x,y+(.523+.059*k)*h,z+.178+k*.008,.27,.014,.016)
    box(g,dark,x,y+.402*h,f+.151,w*.72,.127,.15,.052,-.3)
    box(g,black,x+.182,y+.51*h,f+.156,.163,.134,.051,.016,-.23)
    box(g,0x52deed,x+.182,y+.514*h,f+.185,.123,.088,.009,0,-.23)
    for(let i=0;i<3;i++)box(g,[red,yellow,0x76e695][i],x-.12+i*.056,y+.466*h,f+.192,.032,.021,.032,.007)
    for(const side of sides){
      const lx=x+side*.268
      box(g,metal,lx,y+.42*h,z+.053,.096,.205,.31,.033)
      box(g,black,lx,y+.526*h,z+.065,.12,.056,.266,.025)
      const lever=group(g,lx,y+.482*h,z-.114)
      levers.push({lever,side})
      for(let j=0;j<4;j++)cyl(lever,black,0,.013*j,0,.049-.006*j,.014,0,0,12)
      cyl(lever,steel,0,.082,0,.016,.107,0,0,10)
      box(lever,black,0,.155,-.008,.068,.111,.067,.03,-.23)
      cyl(lever,red,0,.211,-.019,.019,.013,0,0,10)
      box(g,black,x+.104*side,y+.336*h,f+.26,.088,.038,.17,.014,.36)
      for(const Z of [f,b])box(g,black,x+side*.293*w,y+h*.553,Z,.026,h*.61,.034)
      // Door seals, hinges and brushed grip
      const X=x+side*(w/2+.012)
      for(const i of [.34,.789])cyl(g,metal,X,y+i*h,z+.173*d,.025,.093,0,0,10)
      box(g,black,X,y+.286*h,z-.125*d,.013,.02,d*.63)
      pipe(g,steel,[[X,y+.39*h,z+.088*d],[X+side*.046,y+.39*h,z+.088*d],[X+side*.046,y+.47*h,z+.088*d],[X,y+.47*h,z+.088*d]],.012)
    }
    box(g,0x334749,x,y+h*.565,z,w+.016,h*.67,d+.016,round?.052:.037,0,0,0,glass)
    for(const s of sides){
      const X=x+s*(w/2+.01)
      box(g,black,X,y+h*.54,z-.32*d,.022,.61*h,.024)
      box(g,black,x,y+h*.358,z+s*(d/2+.009),w*.91,.018,.022)
      box(g,steel,X,y+h*.883,z,.009,.012,d*.76)
      for(const f of [-1,1])
        box(g,steel,x+s*.295*w,y+h*.556,z+f*(d/2+.018),.006,.586*h,.005)
    }
    for(const s of sides){
      const X=x+s*(w/2-.04)
      for(const Z of [f+.055,b-.055])box(g,dark,X,y+h*.56,Z,.107,h*.83,.127,.025)
      box(g,black,X+s*.05,y+h*.56,z+.155*d,.038,.7*h,.046)
      box(g,metal,X+s*.055,y+.31*h,z+.27*d,.025,.042,.139,.009)
      bar(g,dark,[X,roof-.18,f+.12],[X+s*.16,roof-.18,f-.045],.021)
      box(g,black,X+s*.169,roof-.23,f-.046,.119,.19,.07,.03)
      box(g,steel,X+s*.169,roof-.23,f-.009,.09,.155,.017)
      light(g,x+s*(w/2-.119),roof-.02,f-.073)
    }
    bar(g,black,[x+w*.28,y+.23*h,f-.018],[x-w*.12,y+.63*h,f-.018],.013)
    bar(g,black,[x-w*.23,y+.36*h,f-.022],[x-w*.064,y+.75*h,f-.022],.017)
    box(g,black,x,roof+.008,z,w+.125,.092,d+.14,.043)
    box(g,accent,x,roof+.064,z,w+.14,.094,d+.16,.024)
    box(g,accent,x,roof+.13,z,w*.72,.05,d*.6,.025)
    cyl(g,black,x,roof+.17,b-.104,.104,.076)
    cyl(g,orange,x,roof+.264,b-.104,.082,.134,0,0,12,beacon)
    cyl(g,yellow,x,roof+.331,b-.104,.071,.014)
    for(const direction of sides){
      for(let i=0;i<3;i++)box(g,dark,x+direction*w*.439,roof+.136,z+(i-1)*.134,.055,.01,.057)
      box(g,metal,x+direction*w*.31,roof+.157,z,.015,.016,d*.45)
      for(const sign of sides)cyl(g,steel,x+direction*w*.425,roof+.126,z+sign*d*.438,.019,.014,0,0,6)
    }
    for(let i=0;i<3;i++)add(g,new THREE.TorusGeometry(.081,.0035,4,20),orange,x,roof+.22+i*.042,b-.104,PI/2)
  }
  // The track belt follows a stadium path. Each shoe, grouser and hinge is one instance.
  const radius=heavy?.361:.325, span=heavy?2.27:round?1.92:2.12
  const cy=radius+.079,tx=heavy?.82:.785,tw=heavy?.52:.465
  const perimeter=span*2+2*PI*radius,count=Math.round(perimeter/.193),pitch=perimeter/count
  const shoe=new THREE.Group()
  box(shoe,dark,0,0,0,tw,.084,pitch*.932,.009)
  box(shoe,black,0,.053,0,tw+.008,.032,.052)
  box(shoe,metal,0,.069,0,tw-.014,.008,.015)
  for(const k of sides){
    cyl(shoe,steel,k*(tw/2+.014),-.011,pitch*.28,.019,.011,xAxis,0,6)
    for(const z of sides){
      cyl(shoe,metal,k*tw*.246,.048,z*pitch*.285,.019,.01,0,0,6)
      box(shoe,black,k*.095,.047,z*.066,.081,.009,.01,0,0,k*z*.23)
    }
    box(shoe,metal,k*tw*.37,-.044,0,.04,.024,.117)
  }
  cyl(shoe,metal,0,-.011,pitch*.28,.037,tw+.026,xAxis,0,7)
  const shoeGeo=bake(parts.get(shoe).get(enamel));parts.delete(shoe)
  for(const s of sides){
    const X=s*tx, outer=X+s*tw*.435
    const belt=new THREE.InstancedMesh(shoeGeo,bare,count)
    belt.castShadow=belt.receiveShadow=true;belt.frustumCulled=false
    belt.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    root.add(belt)
    const wheels=[]
    tracks.push({s,X,belt,dist:0,wheels})
    box(root,black,X,cy,0,tw*.79,radius*1.83,span)
    box(root,dig?dark:paint,X,cy+.04,0,tw*.86,radius*1.23,span,.075)
    for(const end of sides){
      const z=end*span/2, hub=group(root,outer,cy,z)
      wheels.push(hub)
      cyl(root,black,X,cy,z,radius-.037,tw*.83,xAxis,0,32)
      cyl(hub,metal,0,0,0,radius*.79,.039,xAxis,0,32)
      cyl(hub,dig?dark:paint,s*.024,0,0,radius*.66,.044,xAxis,0,32)
      cyl(hub,black,s*.05,0,0,radius*.36,.041,xAxis,0,24)
      cyl(hub,accent,s*.082,0,0,radius*.245,.038,xAxis,0,12)
      ring(hub,steel,s*.025,0,0,radius*.745,.009,true,32)
      ring(hub,metal,s*.071,0,0,radius*.31,.009,true)
      for(let i=0;i<8;i++){
        const angle=i*PI/4
        bolt(hub,s*.052,radius*.5*cos(angle),radius*.5*sin(angle),s,.017)
        const a=angle+PI/8
        box(hub,dark,s*.047,radius*.487*cos(a),radius*.487*sin(a),.016,.084,.027,0,a)
      }
      for(let i=0;i<14;i++){
        const a=i*PI/7
        box(hub,metal,0,radius*.796*cos(a),radius*.796*sin(a),.041,.048,.066,0,a)
      }
    }
    for(let i=-2;i<=2;i++){
      const z=i*(span-.78)/4
      cyl(root,black,outer,cy-.127,z,.148,.059,xAxis)
      cyl(root,metal,outer+s*.032,cy-.127,z,.101,.035,xAxis,0,10)
      cyl(root,steel,outer+s*.05,cy-.127,z,.047,.024,xAxis,0,6)
    }
    box(root,dark,outer,cy+.11,0,.094,.106,span*.69,.028)
    box(root,paint,outer+s*.051,cy+.11,0,.014,.044,span*.56)
  }
  box(root,dark,0,.465,0,1.47,.46,span+.08,.088)
  const deck=cy+radius+.06
  const joints=dig?{boom:0,stick:0,curl:0}:null
  let tip,toolWidth,loadAnchor=null,cabinEye=null,animate,solve
  if(!dig){
    const h=heavy?1.04:round?.91:.98, w=heavy?2.86:round?2.59:2.68
    box(root,paint,0,deck+.126,0,1.54,.295,2.55,.075)
    box(root,black,0,deck+.085,0,2.018,.112,2.45,.042)
    box(root,paint,0,deck+.16,0,2.027,.105,2.42,.037)
    cab(root,0,deck+.228,round?.505:.428,heavy?1.29:1.155,round?.94:1.15,heavy?1.02:1.12)
    box(root,paint,0,deck+.424,-.713,heavy?1.32:1.17,.794,1.29,round?.097:.062)
    box(root,accent,0,deck+.83,-.72,1.105,.083,1.14,.04)
    box(root,black,0,deck+.444,-1.355,1,.583,.062,.031)
    for(let i=-3;i<=3;i++)box(root,metal,0,deck+.433+i*.07,-1.391,.93,.025,.02)
    box(root,accent,0,deck+.431,-1.412,.275,.117,.024,.012)
    box(root,black,0,deck+.183,1.29,1.47,.41,.181,.055)
    stripes(root,0,deck+.262,1.388,1.23,.143,10)
    numberPlate(root,0,deck+.262,1.423,.066)
    for(let i=-5;i<=5;i++)box(root,dark,i*.082,deck+.434,-1.393,.013,.487,.013)
    for(const s of sides){
      const X=s*.445
      for(const z of [-1.12,-.537]){
        cyl(root,black,X,deck+.873,z,.046,.019)
        cyl(root,steel,X,deck+.891,z,.027,.019,0,0,6)
      }
      for(let i=0;i<4;i++)box(root,metal,s*.741,deck+.218,-.929+i*.107,.214,.013,.044)
      for(const k of sides)cyl(root,steel,s*.674,deck+.183+k*.121,1.386,.022,.035,0,xAxis,6)
    }
    box(root,metal,0,deck+.011,1.368,.54,.183,.196,.05)
    cyl(root,steel,0,deck+.04,1.465,.062,.22)
    for(const s of sides){
      light(root,s*.573,deck+.694,-1.306,.166)
      box(root,red,s*.566,deck+.075,1.386,.221,.092,.039,.018)
      if(heavy||s===1)stack(root,s*.474,deck+.87,-.413,heavy?.634:.494)
      const X=s*(heavy?.665:.59)
      box(root,dark,X,deck+.528,-.705,.033,.328,.757,.013)
      for(let k=-3;k<=3;k++)box(root,metal,X+s*.026,deck+.531,-.705+k*.093,.04,.246,.036,0,.31)
      pipe(root,accent,[[s*.91,deck+.2,.955],[s*.91,deck+.616,.955],[s*.91,deck+.7,.859],[s*.91,deck+.7,.227],[s*.91,deck+.564,.083],[s*.91,deck+.202,.083]],.031)
      for(let k=0;k<5;k++)box(root,dark,s*.826,deck+.217,.313+.097*k,.295,.022,.038)
      if(heavy){
        pipe(root,black,[[s*.71,deck+.192,1.054],[s*.71,deck+1.438,1.054],[s*.71,deck+1.438,-.176],[s*.71,deck+.202,-.176]],.048)
      }
    }
    if(round)for(let k=-1;k<=1;k++)box(root,paint,0,deck+.88,-.807+k*.147,.695,.055,.065,.019)
    const frame=group(root,0,.44,-.06)
    toolWidth=w
    const blade=group(frame,0,0,-1.85)
    const edge=group(blade,0,-.38,0)
    profile(edge,paint,0,w,[[.036,-.288],[.156,-.138],[.36,-.025],[h*.66,-.04],[h,-.171],[h,.006],[h*.65,.11],[.312,.109],[.094,-.033]],.02)
    box(edge,accent,0,h,-.084,w+.042,.081,.227,.032)
    box(edge,metal,0,.078,-.239,w+.028,.164,.083,.015,.739)
    box(edge,steel,0,.026,-.31,w+.034,.051,.1,.012)
    for(let j=-6;j<=6;j++)cyl(edge,dark,w*j/13,.118,-.258,.025,.026,0,.91,6)
    if(heavy)for(let j=-4;j<=4;j++)box(edge,black,j*.309,.037,-.364,.152,.065,.194,.018,-.05)
    for(const s of sides){
      const wing=round?.5:heavy?.42:.314
      profile(edge,round?accent:paint,s*(w/2-.042),.092,[[.04,-wing],[.17,-wing],[h-.045,-.217],[h,.015],[.2,.108]],.012)
      for(const q of [.36,.92])
        profile(edge,paint,s*q,.084,[[.178,.037],[h-.05,-.008],[h*.67,.21],[.283,.228]])
      const X=s*(tx+tw/2+.099)
      pin(frame,X,0,0,.183,.137)
      box(frame,paint,X,0,-.852,.139,.167,1.763,.034)
      bar(frame,dark,[X,0,-1.718],[s*.3,0,-1.75],.086)
      piston(frame,[X,.037,-1.17],blade,[s*.91,.226,.175],.054,dark,.367)
      piston(root,[s*.783,deck+.657,-.994],frame,[X,0,-1.534],.076)
      pin(frame,X,0,-1.534,.171,.091)
      flex(root,[s*.732,deck+.433,-.93],[s*1.108,deck+.36,-.955],frame,[X,.295,-1.297],[X,.076,-1.295])
      warning(edge,s*(w/2+.005),h*.55,-.109,s)
      for(const q of [.345,.9]){
        pipe(edge,steel,[[s*q,.208,.132],[s*q,.317,.149],[s*q,.65,.157],[s*q,.842,.056]],.012)
        for(let j=0;j<3;j++)cyl(edge,steel,s*q,.329+j*.145,.224,.022,.027,0,xAxis,6)
      }
      for(let i=0;i<5;i++)bolt(frame,X+s*.072,.006,-.302-.253*i,s)
      bar(root,paint,[s*.585,deck+.63,-.977],[s*.787,deck+.656,-.993],.09)
    }
    box(frame,black,0,0,-1.741,.766,.221,.312,.065)
    tip=group(edge,0,0,heavy?-.461:-.36)
    animate=s=>{
      const lift=control(s.blade,.14)
      frame.rotation.x=-.03+lift*.395
      blade.rotation.x=-frame.rotation.x
      blade.rotation.y=-clamp(finite(s.tilt),-1,1)*.262
    }
  }else{
    // The turret carries cabin, engine and boom. Its yaw is independent from the tracks.
    cyl(root,black,0,deck-.039,0,.757,.162,0,0,32)
    cyl(root,metal,0,deck+.04,0,.727,.095,0,0,32)
    const turret=group(root,0,deck+.084,0)
    box(turret,dark,0,.082,.032,1.959,.211,2.146,.097)
    box(turret,paint,0,.189,.056,1.989,.138,2.139,.058)
    const rear=round?1.204:heavy?1.427:1.323
    box(turret,paint,0,.46,rear-.549,2.058,.824,1.107,round?.203:.128)
    box(turret,heavy?accent:dark,0,.426,rear-.538,2.073,.225,1.129,round?.11:.085)
    box(turret,paint,0,.876,rear-.576,1.606,.107,.813,.05)
    stripes(turret,0,.434,rear+.043,1.196,.171)
    numberPlate(turret,0,.434,rear+.077,.079)
    for(const s of sides){
      for(let j=0;j<4;j++)cyl(turret,steel,s*(.195+.106*j),.673,rear+.004,.012,.019,0,xAxis,6)
      for(const z of [rear-.856,rear-.282])cyl(turret,metal,s*.679,.934,z,.026,.016,0,0,6)
    }
    box(turret,dark,-.176,.929,rear-.606,.935,.018,.617,.008)
    for(let i=-5;i<=5;i++)box(turret,metal,-.176+i*.074,.95,rear-.606,.014,.012,.54)
    cyl(turret,black,.443,.944,rear-.417,.091,.037)
    cyl(turret,steel,.443,.972,rear-.417,.076,.032,0,0,12)
    for(const s of sides){
      box(turret,black,s*.757,.674,rear-.008,.206,.158,.084,.038)
      box(turret,red,s*.757,.674,rear+.038,.158,.112,.027,.013)
      for(let k=0;k<3;k++)box(turret,accent,s*1.041,.425,rear-.449-k*.092,.014,.164,.044,0,.37)
    }
    cab(turret,-.518,.244,-.444,.876,1.212,round?1.23:1.154)
    box(turret,paint,.731,.468,-.304,.516,.516,1.354,.083)
    box(turret,accent,.723,.726,-.263,.5,.096,1.185,.041)
    box(turret,black,.991,.486,-.275,.022,.285,.833)
    for(let k=-3;k<=3;k++)box(turret,metal,1.014,.487,-.278+.1*k,.039,.211,.032,0,.28)
    light(turret,.747,.526,-.986,.257)
    pipe(turret,accent,[[.933,.777,-.564],[.933,1.047,-.564],[.933,1.137,-.467],[.933,1.137,.312],[.933,.872,.405]],.028)
    // Bolt-on perforated service steps, tread ribs and bolt heads.
    for(let k=0;k<3;k++){
      const y=.156+k*.117,z=.082-k*.188
      box(turret,metal,-1.051,y,z,.19,.033,.32,.006)
      for(let j=0;j<5;j++)box(turret,dark,-1.069,y+.018,z+(j-2)*.058,.137,.009,.024)
      for(let a of sides)bolt(turret,-1.143,y,z+a*.11,-1,.012)
    }
    pipe(turret,dark,[[-1.036,.26,-.634],[-1.069,.55,-.634],[-1.069,1.02,-.634],[-.975,1.14,-.634]],.017)
    for(let i=0;i<4;i++)box(turret,metal,.388,.944+i*.015,rear-.462,.106,.009,.104,.004)
    if(!round)stack(turret,.658,.897,.654,heavy?.612:.421)
    for(let k=-3;k<=3;k++)box(turret,black,-.176,.935,rear-.606+k*.079,.85,.019,.042)
    const px=.195,py=.435,pz=-.516
    const length=2.32, fore=1.65
    const arm=group(turret,px,py,pz),stick=group(arm,0,0,-length),bucket=group(stick,0,0,-fore)
    for(const s of sides)
      profile(turret,dark,px+s*.211,.088,[[.207,-.909],[.524,-.62],[.567,-.413],[.228,-.069]])
    profile(arm,paint,0,.316,[[-.112,.03],[.082,.076],[.494,-.886],[.515,-1.066],[.11,-length],[-.079,-length-.043],[-.128,-length+.042],[.11,-1.004]])
    pin(arm,0,0,0,.571,.152)
    pin(arm,0,0,-length,.481,.144)
    for(const s of sides){
      const X=s*.239
      piston(turret,[px+X,.268,-.971],arm,[X,.198,-1.073],.065,paint,.725)
      pin(arm,X,.198,-1.073,.148,.099,dark)
      pipe(arm,black,[[s*.098,.17,-.108],[s*.098,.546,-.924],[s*.098,.56,-1.009],[s*.098,.485,-1.34],[s*.098,.27,-2.049]],.022)
      const hx=s*.12
      flex(turret,[px+hx,.282,-.208],[px+hx,.591,.024],arm,[hx,.463,.04],[hx,.174,-.109],.02)
      flex(arm,[s*.098,.27,-2.049],[s*.192,.436,-2.475],stick,[s*.217,.583,-.223],[s*.102,.174,-.367],.019)
      for(const [Y,Z] of [[.546,-.924],[.485,-1.34],[.27,-2.049]]){
        cyl(arm,brass,s*.098,Y,Z,.033,.064,0,xAxis-.22,8)
        cyl(arm,metal,s*.098,Y-.008,Z-.037,.036,.018,0,xAxis-.22,8)
      }
      pipe(stick,metal,[[s*.102,.174,-.367],[s*.106,.165,-.529],[s*.106,.114,-1.077],[s*.106,.058,-1.131]],.015)
      for(let i=0;i<4;i++)bolt(stick,s*.124,.025,-.355-i*.232,s,.016)
      warning(arm,s*.163,.308,-.897,s)
      warning(stick,s*.122,.017,-.926,s)
      box(arm,dark,s*.16,.247,-1.464,.021,.175,.646,0,.244)
      for(let n=-1;n<=1;n++)box(arm,white,s*.172,.243-n*.025,-1.461-n*.099,.012,.133,.047,0,-.202)
    }
    light(arm,0,.233,-2.063,.183)
    profile(stick,paint,0,.239,[[.163,.244],[.334,.183],[.158,-.546],[.071,-fore],[-.084,-fore],[-.135,-.117],[-.107,.113]])
    pin(stick,0,.231,.171,.314,.092)
    piston(arm,[0,.544,-.673],stick,[0,.231,.171],.076,dark,1.36)
    profile(arm,paint,0,.156,[[.31,-.538],[.593,-.627],[.606,-.711],[.391,-.84]])
    pin(arm,0,.544,-.673,.325,.089)
    pin(stick,0,0,-fore,.397,.112)
    const bw=round?.828:heavy?1.027:.92
    toolWidth=bw
    // The open face points down while digging and up toward the cab when curled.
    profile(bucket,dark,0,bw,[[.057,.034],[.164,-.214],[.109,-.42],[-.087,-.534],[-.393,-.519],[-.633,-.433],[-.599,-.369],[-.367,-.445],[-.101,-.463],[.046,-.377],[.089,-.212],[-.031,.012]],.01)
    for(const s of sides){
      profile(bucket,metal,s*bw*.48,.063,[[.055,.023],[.153,-.216],[.107,-.419],[-.087,-.533],[-.39,-.511],[-.629,-.438],[-.589,-.361],[-.16,-.129]])
      profile(bucket,paint,s*.127,.076,[[-.072,.013],[.065,.081],[.239,-.046],[.171,-.199],[-.086,-.027]])
      bar(bucket,steel,[s*bw*.52,-.035,-.412],[s*bw*.52,-.372,-.411],.022)
      for(let i=0;i<3;i++)bolt(bucket,s*(bw*.48+.033),-.122-i*.137,-.331-i*.013,s,.022)
      pipe(bucket,steel,[[s*bw*.442,.114,-.209],[s*bw*.442,.074,-.396],[s*bw*.442,-.087,-.491],[s*bw*.442,-.386,-.478],[s*bw*.442,-.548,-.417]],.012)
      for(let j=0;j<10;j++)bar(bucket,metal,[s*bw*.455,-.063-j*.038,-.524+j*.002],[s*bw*.426,-.079-j*.038,-.524+j*.002],.009)
    }
    box(bucket,black,0,-.552,-.421,bw+.039,.095,.131,.02,-.338)
    for(let j=-2;j<=2;j++)
      profile(bucket,steel,j*bw*.205,.117,[[-.532,-.358],[-.674,-.386],[-.68,-.395],[-.549,-.477]],.005)
    for(let j=-2;j<=2;j++){
      const X=j*bw*.205
      box(bucket,metal,X,-.52,-.451,.141,.163,.106,.016,-.318)
      cyl(bucket,nickel,X,-.524,-.505,.023,.022,0,xAxis-.318,6)
      pipe(bucket,metal,[[X,.059,-.461],[X,-.098,-.542],[X,-.361,-.525],[X,-.553,-.448]],.018)
    }
    pin(bucket,0,.165,-.056,.401,.073)
    pin(stick,0,.125,-.185,.319,.082)
    // Two rigid links join the bucket lug and the ram rod at a moving knuckle.
    const rocker=group(stick,0,.055,.45-fore)
    const tie=group(rocker,0,0,-.34)
    pin(rocker,0,0,0,.337,.072)
    pin(tie,0,0,0,.436,.073)
    for(const side of sides){
      box(rocker,metal,side*.145,0,-.17,.043,.094,.34,.014)
      box(tie,paint,side*.191,0,-.209,.045,.091,.418,.013)
    }
    piston(stick,[0,.125,-.185],tie,[0,0,0],.054,paint,.84)
    for(const sign of sides){
      // Replaceable cheek wear plates with countersunk fasteners.
      const x=sign*(bw*.48+.036)
      profile(bucket,metal,x,.019,[[-.092,-.461],[-.348,-.454],[-.527,-.406],[-.415,-.318],[-.159,-.24]],.004)
      for(let j=0;j<3;j++)bolt(bucket,x+sign*.011,-.154-j*.106,-.369-j*.009,sign,.013)
      for(let k=0;k<4;k++)bar(bucket,steel,[sign*bw*(.15+k*.08),-.135,-.538],[sign*bw*(.15+k*.08),-.363,-.523],.004)
    }
    tip=group(bucket,0,-.686,-.399)
    loadAnchor=group(bucket,0,-.242,-.245)
    // Coordinated control holds bucket pitch and compensates wrist height as reach changes.
    // Manual operation bypasses compensation, using actual relative pin angles in radians.
    solve=(boom,stick,curl,target={})=>{
      const lift=control(boom,.42),reach=control(stick,.56)
      curl=control(curl,.45)
      const angle=.08-1.81*curl
      const beta=-1.98+1.14*reach
      const wrist=Math.max(.393*cos(angle)-.519*sin(angle)+.026,.633*cos(angle)-.433*sin(angle)+.027,.686*cos(angle)-.399*sin(angle))+.012
      const alpha=Math.asin(clamp((wrist-(turret.position.y+py)-fore*sin(beta))/length,-1,1))+.61*clamp(finite(boom,.42),-.79,1)
      target.boom=alpha
      target.stick=beta+.33*lift-alpha
      target.curl=angle-beta-.33*lift
      return target
    }
    animate=s=>{
      turret.rotation.y=-finite(s.swing)
      if(s.joints){
        joints.boom=clamp(finite(s.joints.boom,joints.boom),-.56,1.22)
        joints.stick=clamp(finite(s.joints.stick,joints.stick),-2.98,-.55)
        joints.curl=clamp(finite(s.joints.curl,joints.curl),-1.86,2.22)
      }else solve(s.boom,s.stick,s.curl,joints)
      arm.rotation.x=joints.boom
      stick.rotation.x=joints.stick
      bucket.rotation.x=joints.curl
      const t=bucket.rotation.x
      const dy=.165*cos(t)+.056*sin(t)-.055
      const dz=.165*sin(t)-.056*cos(t)-.45
      const d=Math.max(1e-4,Math.hypot(dy,dz))
      const joint=Math.atan2(dy,-dz)+Math.acos(clamp((d*d+.34**2-.418**2)/(.68*d),-1,1))
      rocker.rotation.x=joint
      tie.rotation.x=Math.atan2(dy-.34*sin(joint),-dz-.34*cos(joint))-joint
    }
  }
  unitBox.dispose()
  for(const [g,batches] of parts)for(const [mat,items] of batches){
    const mesh=new THREE.Mesh(bake(items),mat)
    mesh.castShadow=mesh.receiveShadow=true
    g.add(mesh)
  }
  parts.clear()
  // Accumulate joint transforms in chassis coordinates even if a parent is scaled to zero.
  function endpoint(out,point,node){
    out.copy(point)
    for(;node!==root;node=node.parent)out.applyMatrix4(node.matrix)
  }
  const m=new THREE.Matrix4()
  const a=V(),b=V(),direction=V()
  function update(dt,s={}){
    s??={}
    animate(s)
    for(const {lever,side} of levers){
      const left=side<0
      lever.rotation.x=-.46*clamp(finite(left?s.leftY:s.rightY),-1,1)
      lever.rotation.z=-.46*clamp(finite(left?s.leftX:s.rightX),-1,1)
    }
    lamps.emissiveIntensity=s.lights?2.4:.08
    beacon.emissiveIntensity=s.lights?1.25+1.1*sin(finite(finite(s.time)*10)):.28
    for(const track of tracks){
      const v=finite(track.s<0?s.trackL:s.trackR,finite(s.speed)-track.s*clamp(finite(s.steer),-1,1)*1.275)
      const travel=finite(finite(dt)*v)
      track.dist=(track.dist+travel)%perimeter
      for(const wheel of track.wheels)wheel.rotation.x=(wheel.rotation.x-(travel%perimeter)/radius)%(2*PI)
      for(let i=0;i<count;i++){
        let d=(i*pitch+track.dist+perimeter)%perimeter
        let z,angle
        if(d<span){angle=0;z=span/2-d}
        else if(d<span+PI*radius){angle=-(d-span)/radius;z=-span/2+radius*sin(angle)}
        else if(d<2*span+PI*radius){angle=-PI;z=d-1.5*span-PI*radius}
        else {angle=-PI-(d-2*span-PI*radius)/radius;z=span/2+radius*sin(angle)}
        m.makeRotationX(angle).setPosition(track.X,cy+radius*cos(angle),z)
        track.belt.setMatrixAt(i,m)
      }
      track.belt.instanceMatrix.needsUpdate=true
    }
    root.updateWorldMatrix(true,true)
    for(const bend of hoses)bend()
    for(const rod of rods){
      endpoint(a,rod.p,rod.a)
      endpoint(b,rod.q,rod.b)
      direction.subVectors(b,a)
      const length=direction.length()
      if(length<1e-4)continue
      direction.normalize()
      const {barrel,shaft,bodyLength}=rod
      barrel.position.copy(a)
      barrel.quaternion.setFromUnitVectors(yAxis,direction)
      // Only compress the housing beyond the normal range at a manual joint stop.
      barrel.scale.y=Math.min(1,length/(bodyLength+.034))
      barrel.updateMatrixWorld()
      shaft.position.copy(a)
      shaft.quaternion.copy(barrel.quaternion)
      shaft.scale.y=length
      shaft.updateMatrixWorld()
    }
  }
  update(0)
  return {root,update,tip,toolWidth,loadAnchor,cabinEye,joints,solve}
}
