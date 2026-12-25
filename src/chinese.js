import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Chinese road ambulances. Length, half beam, roof, tyre, bonnet, screen rake,
// screen header, B-pillar and axle positions are independent coachwork dimensions.
const profiles = [
  ['全顺急救车','蓝白急救转运车','江铃福特 新全顺','#0065cd',4.03,.835,1.995,.314,.53,.54,1.718,-.387,-1.289,1.218],
  ['欧胜监护车','高顶长轴监护车','南京依维柯 欧胜','#e92136',4.39,.847,2.166,.337,.669,.39,1.795,-.452,-1.453,1.364],
  ['大通救护车','宽体医疗救护车','上汽大通 V80','#007b9a',4.12,.853,2.055,.323,.39,.548,1.764,-.493,-1.324,1.27],
  ['海狮小急救','短轴平头急救车','金杯 海狮','#ed3a35',3.67,.79,1.795,.284,.151,.359,1.604,-.515,-1.071,1.128],
  ['图雅诺快线','流线型长途救护车','北汽福田 图雅诺','#184bbc',4.26,.822,2.061,.308,.697,.495,1.748,-.299,-1.395,1.287],
  ['越野方舱','四驱野外救援车','四驱越野 负压方舱','#ea5020',4.397,.867,2.177,.37,.904,.299,1.694,-.296,-1.504,1.28]
]
export const chinese=profiles.map(([name,desc,prototype,color],i)=>({
  id:'cn'+(i+1),type:'med',name,desc,color,origin:'中国',prototype
}))
const pi=Math.PI, half=pi/2, sides=[-1,1], V=T.Vector3, mix=T.MathUtils.lerp
const pearl=0xf3f7f9, white=0xffffff, gasket=0x141e26, dark=0x0c121a, trim=0x313c49,
  steel=0x8594a4, chrome=0xe6edf2, ice=0xbbdded, windowBlue=0x163446,
  yellow=0xffc421, red=0xf42034, blue=0x0670ff, amber=0xff8908
const rubber=0x1b2027, line=0x586673
const body='paint', alloy='alloy', vinyl='vinyl', lens='lens', glass='glass', light='light', flash=['ruby','blue']
const sin=Math.sin, cos=Math.cos

// Merge by finish at construction, leaving only steering, suspension-independent
// wheel rotation and removable roof equipment as separate transforms.
function tools(materials) {
  const cache=new Map(), batches=new Map()
  const v=new V(), normal=new V(), color=new T.Color(), m=new T.Matrix4(), q=new T.Quaternion()
  const euler=new T.Euler(), v0=new V(), scale=new V(), nm=new T.Matrix3(), up=new V(0,1,0)
  function geometry(key,create){
    if(!cache.has(key))cache.set(key,create())
    return cache.get(key)
  }
  function batch(group) {
    if(!batches.has(group))batches.set(group,new Map())
    const list=batches.get(group)
    function draw(mat,c,geo,loc,dim=[1,1,1],rot=[0,0,0]) {
      if(!list.has(mat))list.set(mat,{p:[],n:[],rgb:[],i:[]})
      const {p,n,rgb,i}=list.get(mat), base=p.length/3
      color.set(c)
      m.compose(v0.fromArray(loc),rot.isQuaternion?rot:q.setFromEuler(euler.set(...rot)),scale.fromArray(dim))
      nm.getNormalMatrix(m)
      const {position:P,normal:N}=geo.attributes
      for(let j=0;j<P.count;j++) {
        v.fromBufferAttribute(P,j).applyMatrix4(m)
        normal.fromBufferAttribute(N,j).applyNormalMatrix(nm)
        p.push(v.x,v.y,v.z);n.push(normal.x,normal.y,normal.z);rgb.push(color.r,color.g,color.b)
      }
      if(geo.index)for(const k of geo.index.array)i.push(k+base)
      else for(let j=0;j<P.count;j++)i.push(j+base)
    }
    function box(mat,c,x,y,z,w,h,d,r=0,rot=[0,0,0],segments=1) {
      if(r)draw(mat,c,geometry([w,h,d,r,segments].join(),()=>new RoundedBoxGeometry(w,h,d,segments,r)),[x,y,z],undefined,rot)
      else draw(mat,c,geometry('box',()=>new T.BoxGeometry()),[x,y,z],[w,h,d],rot)
    }
    function cylinder(mat,c,x,y,z,r,h,rot=[0,0,0],n=24) {
      draw(mat,c,geometry('c'+n,()=>new T.CylinderGeometry(1,1,1,n)),[x,y,z],[r,h,r],rot)
    }
    function ring(mat,c,x,y,z,r,t,rot=[0,0,0],n=36,facets=7) {
      draw(mat,c,geometry('t'+[r,t,n,facets].join(),()=>new T.TorusGeometry(r,t,facets,n)),[x,y,z],undefined,rot)
    }
    function rod(mat,c,a,b,r,n=8) {
      const dir=new V().subVectors(b,a), h=dir.length()
      if(h<1e-6)return
      const center=a.clone().lerp(b,.5)
      cylinder(mat,c,center.x,center.y,center.z,r,h,new T.Quaternion().setFromUnitVectors(up,dir.normalize()),n)
    }
    function path(mat,c,pts,r,n=8) {
      for(let j=1;j<pts.length;j++)rod(mat,c,pts[j-1],pts[j],r,n)
    }
    function surface(mat,c,points,indices) {
      const geo=new T.BufferGeometry().setFromPoints(points).setIndex(indices)
      geo.computeVertexNormals()
      draw(mat,c,geo,[0,0,0])
    }
    function panel(mat,c,points,map) {
      const pts=points.map(([a,b])=>new T.Vector2(a,b))
      const faces=T.ShapeUtils.triangulateShape(pts,[])
      surface(mat,c,pts.map(({x,y})=>map(x,y)),faces.flat())
    }
    function grid(mat,c,n,m,map) {
      const points=[],indices=[]
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++) {
        const a=points.length
        points.push(map(i/n,j/m))
        if(i*j)indices.push(a-n-2,a-n-1,a,a-n-2,a,a-1)
      }
      surface(mat,c,points,indices)
    }
    return {box,cylinder,ring,rod,path,panel,grid}
  }
  function finish(){
    for(const [group,list] of batches)for(const [kind,{p,n,rgb,i}] of list){
      const g=new T.BufferGeometry()
      for(const [key,values] of [['position',p],['normal',n],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(values,3))
      g.setIndex(i)
      const mesh=new T.Mesh(g,materials[kind])
      mesh.name=kind
      mesh.castShadow=kind!==glass
      mesh.receiveShadow=true
      group.add(mesh)
    }
  }
  return {batch,finish}
}

// Quadratic corner fillets on stamped panels, glass and reflector housings.
function rounded(pts,r=.03,n=4) {
  const result=[]
  pts.forEach(([x,y],i)=>{
    const edge=([a,b])=>{
      const f=Math.min(.49,r/Math.hypot(a-x,b-y))
      return [(a-x)*f,(b-y)*f]
    }
    const a=edge(pts[(i+pts.length-1)%pts.length]), b=edge(pts[(i+1)%pts.length])
    for(let j=0;j<=n;j++) {
      const t=j/n
      result.push([x+(1-t)**2*a[0]+t*t*b[0],y+(1-t)**2*a[1]+t*t*b[1]])
    }
  })
  return result
}
function rect(x,y,w,h,r=.034) {
  return rounded([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],r)
}
function inset(pts,k) {
  const cx=pts.reduce((a,p)=>a+p[0],0)/pts.length,cy=pts.reduce((a,p)=>a+p[1],0)/pts.length
  return pts.map(([x,y])=>[mix(cx,x,k),mix(cy,y,k)])
}
function outline(path,mat,c,pts,map,r) {
  path(mat,c,[...pts,pts[0]].map(([x,y])=>map(x,y)),r,6)
}
function cross(panel,map,c,r) {
  const arm=r*.33
  panel(body,c,[[-arm,r],[arm,r],[arm,arm],[r,arm],[r,-arm],[arm,-arm],[arm,-r],[-arm,-r],[-arm,-arm],[-r,-arm],[-r,arm],[-arm,arm]],map)
}
// Vector lettering without font atlases, external files or a browser context.
function number120(panel,map,c,h) {
  const glyph=[
    [[.02,.68],[.26,1],[.46,1],[.46,.16],[.6,.16],[.6,0],[.07,0],[.07,.16],[.24,.16],[.24,.73],[.13,.58]],
    [[0,.69],[.036,.86],[.19,1],[.52,1],[.68,.87],[.7,.65],[.62,.5],[.26,.18],[.7,.18],[.7,0],[0,0],[0,.17],[.43,.59],[.48,.7],[.45,.81],[.27,.83],[.21,.7]],
    [[0,.23],[0,.76],[.06,.92],[.22,1],[.48,1],[.64,.92],[.7,.76],[.7,.51],[.48,.51],[.48,.75],[.42,.82],[.28,.82],[.22,.75],[.22,.24],[.28,.18],[.42,.18],[.48,.24],[.48,.499],[.7,.499],[.7,.23],[.64,.08],[.48,0],[.22,0],[.06,.08]]
  ]
  glyph.forEach((pts,i)=>panel(body,c,pts.map(([x,y])=>[(x+i*.807-1.12)*h,(y-.5)*h]),map))
}
function rescueText(path,map,c,h) {
  const ji=[[[3,10],[.6,7.6]],[[2.4,9.2],[7.2,9.2],[5.7,7.5]],[[1.5,7.5],[8,7.5],[8,4],[1.35,4]],[[1.6,5.75],[8,5.75]],[[1.6,3],[.7,.8]],[[3,3],[3,.65],[7,.65],[7,1.65]],[[4.3,3.3],[5.7,2]],[[7.8,3.2],[9.3,1.1]]]
  const jiu=[[[.3,7.8],[5.35,7.8]],[[3,10],[3,.6],[1.65,.6]],[[.7,6.4],[1.95,5]],[[.3,1.8],[2.33,3.99]],[[3.4,4.7],[4.92,6.37]],[[3.5,3.6],[5.1,2.3]],[[4.15,9.84],[5.19,8.93]],[[7.15,10],[5.4,5.8]],[[6.35,7.48],[10,7.48]],[[8.77,7.5],[8.35,4.81],[7.18,2.3],[5,.45]],[[6.15,6.16],[7.44,3.19],[9.93,.57]]]
  ;[ji,jiu].forEach((glyph,i)=>{
    for(const segment of glyph)path(body,c,segment.map(([x,y])=>map((x+i*11-10.5)*h/10,(y-5)*h/10)),h*.047,6)
  })
}
export function makeCN(spec) {
  const k=chinese.findIndex(c=>c.id===spec.id)
  const [,,,paint,L,W,H,R,hood,rake,top,B,ax1,ax2]=profiles[k]
  const root=new T.Group(), roofGear=new T.Group()
  // Overall dimensions include both mirrors, hitch step and front plate.
  root.scale.set(.951,1,Math.min(1,5.15/(L+.132)))
  root.name=spec.id;roofGear.name='equipment';root.add(roofGear)
  const make=(roughness,metalness,other={})=>new T.MeshStandardMaterial({
    vertexColors:true,roughness,metalness,side:T.DoubleSide,...other
  })
  const materials={
    paint:new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.276,metalness:.12,clearcoat:.82,clearcoatRoughness:.128}),alloy:make(.192,.78),vinyl:make(.67,.05),lens:make(.125,.41),
    glass:new T.MeshPhysicalMaterial({vertexColors:true,roughness:.088,metalness:.1,ior:1.51,transparent:true,opacity:.41,depthWrite:false,clearcoat:1,clearcoatRoughness:.056}),
    light:make(.14,.18,{emissive:0xfff4d5}),ruby:make(.15,.21,{emissive:red}),blue:make(.15,.2,{emissive:blue})
  }
  const {batch,finish}=tools(materials)
  const {box:b,cylinder:cy,ring,rod,path,panel,grid}=batch(root)
  const boxy=k===5, flat=k===3, high=k===1||boxy
  const F=-L/2+.094,D=L/2-.079,wind=F+hood,header=wind+rake
  const w=W-(boxy?.072:0), cowl=flat?.942:boxy?1.091:1.016, belt=cowl-.059
  const corner=flat?.115:.149, rear=.098, taper=flat?.048:boxy?.09:.073
  const wheels=[],radius=R+.037
  const end=boxy?B+.072:D
  const screenW=w-corner
  const sideX=y=>w-Math.max(0,y-belt)*taper/(top-belt)
  const topCab=boxy?top+.098:H
  const hoodY=boxy?1.002:flat?.897:k===1?.893:.865
  const nose=(x,y,d=0)=>new V(x,y,F-d)
  const back=(x,y,d=0)=>new V(x,y,D+d)
  const edgeColor=flat?steel:boxy?gasket:trim
  // Stamped front, side returns and the wheel openings. Trim follows the
  // curved cutouts instead of using a painted disc behind each wheel.
  b(vinyl,dark,0,.36,0,1.15,.186,L-.46,.051)
  b(vinyl,trim,0,.321,.135,1.366,.098,ax2-ax1-.3,.039)
  for(const z of [ax1,ax2])cy(vinyl,dark,0,R,z,.068,1.55,[0,0,half])
  const lower=.286
  for(const s of sides) {
    const shell=(z,y,d=0)=>new V(s*(w+d),y,z)
    const lowerShape=[[F+corner,lower]]
    for(const z of [ax1,ax2]) {
      lowerShape.push([z-radius,lower])
      const rim=[]
      for(let j=0;j<=28;j++){
        const a=j*pi/28, Z=z-radius*cos(a), Y=R+radius*sin(a)
        lowerShape.push([Z,Y]);rim.push(shell(Z,Y,.006))
      }
      lowerShape.push([z+radius,lower])
      path(vinyl,boxy?trim:line,rim,boxy?.036:.014)
      grid(vinyl,dark,28,1,(t,u)=>shell(z-radius*cos(t*pi),R+radius*sin(t*pi),-.199*u))
      cy(vinyl,dark,s*(w-.167),R+.041,z,R,.028,[0,0,half],40)
      b(vinyl,rubber,s*(w-.123),.244,z+radius-.002,.213,.287,.036,.012,[-.093,0,0])
    }
    lowerShape.push([D-rear,lower],[D-rear,belt],[F+corner,belt])
    panel(body,pearl,lowerShape,shell)
    grid(body,pearl,12,1,(a,t)=>new V(s*(w-corner+corner*sin(a*half)),mix(lower,hoodY,t),F+corner*(1-cos(a*half))))
    grid(body,pearl,10,1,(a,t)=>new V(s*(w-rear+rear*sin(a*half)),mix(lower,belt,t),D-rear*(1-cos(a*half))))
    const sillZ=(ax1+ax2)/2,sillL=ax2-ax1-radius*2
    b(vinyl,edgeColor,s*(w-.046),.308,sillZ,.122,.117,sillL,.026)
    b(alloy,steel,s*(w+.012),.297,sillZ,.019,.028,sillL-.066,.008)
    if(high) {
      b(vinyl,trim,s*(w+.026),.228,ax1+.79,.198,.059,.798,.022)
      for(let j=0;j<10;j++)b(alloy,steel,s*(w+.078),.261,ax1+.485+j*.068,.079,.009,.025)
    }
  }
  panel(body,pearl,[[ -screenW,lower],[screenW,lower],[screenW,hoodY],[-screenW,hoodY]],nose)
  panel(body,pearl,[[-w+rear,lower],[w-rear,lower],[w-rear,belt],[-w+rear,belt]],back)
  // Rolled shoulder extending from the bonnet into the A-pillar.
  const bonnet=(x,t)=>new V(x,mix(hoodY,cowl,t)+.026*sin(t*pi),mix(F,wind,t))
  grid(body,pearl,2,12,(a,t)=>bonnet((a*2-1)*screenW,t))
  for(const s of sides){
    grid(body,pearl,12,12,(a,t)=>{
      const q=bonnet(screenW,t),u=sin(a*half),f=1-cos(a*half)
      return new V(s*(screenW+corner*u),mix(q.y,mix(hoodY,belt,t),f),q.z+corner*f*(1-t))
    })
    panel(body,pearl,[[F+corner,hoodY],[wind,belt],[F+corner,belt]],(z,y)=>new V(s*w,y,z))
    const seam=[]
    for(let j=0;j<=12;j++) {
      const pt=bonnet(s*(screenW-.096+.04*j/12),j/12)
      pt.y+=.001;seam.push(pt)
    }
    path(vinyl,line,seam,.005)
    if(!flat)path(body,pearl,seam.map(p=>p.clone().add(new V(-s*.042,0,0))),.013)
  }
  const screen=(a,t,d=0)=>new V(a*(screenW+.042-.04*t),mix(cowl,top,t),mix(wind,header,t)+.046*a*a-d)
  grid(glass,0x497798,24,5,(a,t)=>screen(1-2*a,t))
  grid(vinyl,gasket,24,1,(a,t)=>screen(2*a-1,t*.079,.005))
  grid(lens,0x274258,24,1,(a,t)=>screen(2*a-1,.914+t*.086,.005))
  for(const endT of [0,1]){
    const pts=Array.from({length:25},(_,i)=>screen(i/12-1,endT,.005))
    path(vinyl,gasket,pts,.017)
  }
  const cabinEnd=B+.062
  const sideGlassTop=top-.044
  for(const s of sides) {
    const side=(z,y,d=0)=>new V(s*(sideX(y)+d),y,z)
    grid(body,pearl,8,10,(a,t)=>{
      const p=screen(s,t)
      return new V(s*mix(Math.abs(p.x),sideX(p.y),sin(a*half)),p.y,p.z+.126*(1-cos(a*half)))
    })
    path(vinyl,gasket,[screen(s,0),screen(s,1)],.016)
    const sill=[[wind,belt],[cabinEnd,belt],[cabinEnd,cowl+.06],[wind+.163,cowl+.035]]
    panel(body,pearl,sill,side)
    grid(body,pearl,8,1,(a,t)=>{
      const p=screen(s,0)
      return new V(s*mix(screenW,sideX(cowl),a),mix(cowl,belt,t),mix(wind+.17*a*a,wind,t))
    })
    const pane=[[wind+.164,cowl+.012],[B+.01,cowl+.025],[B+.01,top-.008],[header+.135,top-.008]]
    panel(glass,0x406d88,s>0?pane.slice().reverse():pane,side)
    const gasketPts=rounded(pane,.061)
    outline(path,vinyl,gasket,gasketPts,(a,y)=>side(a,y,.004),.025)
    path(vinyl,trim,[side(B-.031,cowl+.024),side(B-.031,top)],.029)
    if(k===0||k===2||k===4) {
      const dz=wind+.341
      panel(vinyl,trim,[[wind+.162,cowl+.009],[dz,cowl+.009],[dz,cowl+.128]],(z,y)=>side(z,y,.009))
      path(vinyl,gasket,[side(dz,cowl+.026),side(dz,cowl+.186)],.011)
    }
    const pillar=[[B-.003,belt],[cabinEnd,belt],[cabinEnd,top],[B-.003,top]]
    panel(body,pearl,pillar,(z,y)=>side(z,y,.005))
    // Fold-away wing mirrors with lower blind-spot lens and repeater.
    const M=wind+.283, my=cowl+.167, mx=.928, mh=high?.34:flat?.213:.268
    rod(vinyl,gasket,side(M,cowl+.046),new V(s*mx,my-.081,M-.022),.032)
    b(vinyl,gasket,s*mx,my,M-.036,.135,mh,.121,.054,[0,-s*.125,0],3)
    b(alloy,ice,s*mx,my+.023,M+.024,.109,mh-.072,.015,.007,[0,-s*.125,0])
    b(alloy,steel,s*mx,my-mh*.346,M+.025,.091,.047,.016,.007,[0,-s*.125,0])
    b(lens,amber,s*mx,my-.031,M-.095,.116,.022,.012,.005)
    // Cab door, key cylinder, recess and pull handle.
    const dz=Math.max(ax1+radius+.024,wind+.233)
    const doorShape=[[B,.358],[B,belt+.052],[wind+.211,belt+.052],[wind+.211,R+radius+.044],[dz,R+radius+.015],[dz,.358]]
    outline(path,vinyl,line,rounded(doorShape,.052),(z,y)=>shellEdge(z,y),.0057)
    function shellEdge(z,y){return side(z,y,.003)}
    b(vinyl,line,s*(w+.003),belt-.016,B-.163,.024,.077,.22,.012)
    b(vinyl,trim,s*(w+.026),belt-.011,B-.16,.044,.042,.183,.019)
    cy(alloy,chrome,s*(w+.047),belt-.009,B-.095,.012,.01,[0,0,half],10)
    // Two sprung wiper arms, hinged at the cowl.
    const x=s*.482
    rod(vinyl,dark,screen(x-.38,.055,.019),screen(x+.05,.119,.019),.012)
    path(vinyl,gasket,[screen(x-.358,.087,.026),screen(x,.124,.026),screen(x+.359,.155,.026)],.013)
  }
  // Dashboard and medical partition, visible through the silver-blue glass.
  b(vinyl,trim,0,belt-.146,wind+.211,w*1.902,.396,.445,.069)
  b(vinyl,gasket,0,cowl-.009,wind+.195,w*1.92,.096,.351,.043)
  b(vinyl,trim,-.365,cowl+.045,wind+.315,.373,.118,.189,.052)
  b(lens,windowBlue,0,cowl+.071,wind+.32,.214,.125,.056,.023)
  b(vinyl,0x96a1a8,0,(top+.54)/2,B+.033,1.399,top-.54,.058,.019)
  b(lens,windowBlue,0,top-.221,B-.001,.538,.32,.025,.012)
  for(const s of sides){
    const x=s*.355
    b(vinyl,trim,x,.749,B-.317,.476,.151,.479,.069)
    b(vinyl,0x405369,x,1.067,B-.131,.459,.606,.143,.067,[.103,0,0],2)
    b(vinyl,gasket,x,1.431,B-.109,.285,.191,.132,.062,[.17,0,0],2)
    for(const t of sides)b(alloy,steel,x+t*.068,1.342,B-.102,.018,.135,.018)
    rod(vinyl,dark,new V(x+s*.209,1.42,B-.208),new V(x-s*.164,.87,B-.257),.024)
  }
  const sw=wind+.49
  ring(vinyl,dark,-.361,cowl+.032,sw,.159,.018,[-.63,0,0])
  cy(vinyl,gasket,-.361,cowl+.032,sw,.069,.052,[half-.63,0,0])
  for(let j=0;j<3;j++) {
    const a=2*pi*j/3+.545
    rod(alloy,steel,new V(-.361,cowl+.032,sw),new V(-.361+.157*cos(a),cowl+.032+.127*sin(a),sw-.091*sin(a)),.014)
  }
  // Distinct raised, stepped and low-profile roof stampings.
  const crown=boxy?.068:flat?.08:k===2?.165:.132
  const capFront=header+.049, capEnd=end-.031
  const edge=w-taper
  const capWidth=edge*2+.017
  b(body,pearl,0,topCab-crown,(capFront+capEnd)/2,capWidth,2*crown,capEnd-capFront,crown*.95,undefined,4)
  if(!boxy) {
    const headerTop=H-crown
    grid(body,pearl,20,7,(a,t)=>{
      const p=screen(2*a-1,1)
      return new V(mix(p.x,(2*a-1)*(edge-crown),t),mix(top-.002,headerTop,t),mix(p.z,capFront,t)-.044*sin(t*pi))
    })
    for(const s of sides) {
      const face=(z,y,d=0)=>new V(s*(sideX(Math.min(y,top))+d),y,z)
      const stamped=[[B,belt],[D-rear,belt],[D-rear,headerTop],[capFront+crown,headerTop],[header+.145,top-.035],[B,top-.034]]
      panel(body,pearl,stamped,face)
      grid(body,pearl,8,1,(a,t)=>new V(s*(mix(screenW+.002,edge,sin(a*half))),mix(top,headerTop,t),capFront+crown*(1-cos(a*half))))
      grid(body,pearl,12,6,(a,t)=>{
        const y=mix(belt,headerTop,t)
        return new V(s*(sideX(Math.min(y,top))-rear+rear*sin(a*half)),y,D-rear*(1-cos(a*half)))
      })
      path(vinyl,line,[face(capFront+.208,top+.022,.006),face(D-.178,top+.022,.006)],.007)
    }
    grid(body,pearl,2,4,(a,t)=>{
      const y=mix(belt,headerTop,t)
      return back((a*2-1)*(sideX(Math.min(y,top))-rear),y)
    })
  } else {
    b(body,pearl,0,1.048,B+.029,w*2-.05,1.36,.101,.034)
    const start=B+.12
    b(body,pearl,0,(H+.823)/2,(start+D)/2,W*2,H-.823,D-start,.053,undefined,3)
    for(const s of sides){
      b(alloy,steel,s*(W-.012),1.49,start+.045,.042,1.304,.059,.018)
      b(alloy,steel,s*(W-.012),1.49,D-.054,.043,1.304,.062,.019)
      b(alloy,steel,s*(W-.014),.884,(D+start)/2,.041,.065,D-start-.05,.014)
      b(vinyl,trim,s*(W-.014),2.142,(D+start)/2,.043,.042,D-start-.05,.015)
    }
  }
  const contrast=k===1?yellow:k===2?0x81d91f:k===4?0x78cddd:boxy?0xffe264:paint
  const starLife=(map,r,c)=>{
    for(let i=0;i<3;i++) {
      const a=i*pi/3
      panel(body,c,rect(0,0,r*.57,r*2,.003),(u,v)=>map(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)))
    }
    const staff=[[0,.729],[0,-.784],[-.048,-.662]]
    path(body,white,staff.map(([x,y])=>map(x*r,y*r)),r*.048)
    path(body,white,[[.29,.469],[.158,.576],[-.141,.529],[-.208,.344],[-.102,.172],[.151,.008],[.179,-.11],[.096,-.221],[-.124,-.33],[-.138,-.445],[.096,-.58]].map(([x,y])=>map(x*r,y*r)),r*.058)
  }
  // Sliding-door track, asymmetric glazing and medical markings.
  for(const s of sides) {
    const cargoW=boxy?W:w
    const side=(z,y,d=0)=>new V(s*((boxy?cargoW:sideX(y))+d),y,z)
    const lo=B+(boxy?.218:.097), hi=D-(boxy?.12:.192)
    const paneBottom=boxy?1.234:flat?1.042:1.132, paneTop=top-.058
    const split=mix(lo,hi,boxy?.429:k===1?.526:flat?.497:.555)
    const windows=k===4?[[lo,hi]]:boxy?[[lo,split]]:[[lo,split-.022],[split+.022,hi]]
    for(const [i,[a,z]] of windows.entries()){
      const low=paneBottom+(i&&k===2?.079:0)
      const shape=rounded([[a,low],[z,low+(k===4?.072:0)],[z,paneTop-.01],[a+(k===2?.069:0),paneTop]],flat?.022:.075)
      panel(vinyl,gasket,shape,(q,y)=>side(q,y,.013))
      panel(lens,windowBlue,inset(shape,.944),(q,y)=>side(q,y,.021))
      const haze=rect((z+a)/2,low+(paneTop-low)*.342,(z-a)*.904,(paneTop-low)*.534,.034)
      panel(lens,k===1?0x9faeb8:0x87acbd,haze,(q,y)=>side(q,y,.025))
      for(let j=0;j<3;j++) {
        const yy=paneTop-.058-j*.017
        panel(lens,j===0?0x517489:0x34566f,rect((a+z)/2,yy,(z-a)*.79,.007,.002),(q,y)=>side(q,y,.026))
      }
      if(flat||k===4) {
        const upright=flat?mix(a,z,.58):split
        path(vinyl,gasket,[side(upright,low,.028),side(upright,paneTop,.028)],.013)
      }
    }
    const xmark=(lo+split)*.5, zmark=(split+hi)*.5
    const whitePatch=boxy?1.443:(paneTop+paneBottom)*.5
    const markMap=(u,v)=>side(zmark-s*u,whitePatch+v,.035)
    if(k===1||k===3||boxy)cross(panel,markMap,red,boxy?.249:.173)
    else starLife(markMap,.194,white)
    number120(panel,(u,v)=>side(xmark-s*u,whitePatch+v,.034),white,flat?.206:.249)
    if(!boxy){
      const slideEnd=Math.min(split,ax2-radius-.027)
      const stage=[[lo-.038,.375],[lo-.038,top-.015],[split,top-.015],[split,.763],[slideEnd,.706],[slideEnd,.375]]
      outline(path,vinyl,steel,rounded(stage,.049),(a,y)=>side(a,y,.006),.006)
      path(vinyl,gasket,[side(split+.054,belt+.034,.011),side(hi,belt+.034,.011)],.017)
      path(alloy,steel,[side(split+.067,belt+.041,.026),side(hi-.01,belt+.041,.026)],.006)
      if(s===1) {
        b(vinyl,gasket,s*(w+.016),belt-.006,lo+.115,.048,.069,.184,.023)
        b(alloy,chrome,s*(w+.042),belt-.004,lo+.115,.024,.034,.156,.01)
        b(alloy,steel,s*(w+.018),.263,(lo+slideEnd)/2,.107,.045,slideEnd-lo,.017)
      } else {
        const cap=rect(ax2-radius-.156,.485,.166,.148,.022)
        outline(path,vinyl,line,cap,(a,y)=>side(a,y,.003),.005)
      }
    } else {
      const door=rect(xmark,1.491,split-lo+.029,1.125,.027)
      outline(path,vinyl,gasket,door,(z,y)=>side(z,y,.006),.008)
      for(const y of [1.124,1.819])b(alloy,chrome,s*(W+.011),y,lo-.012,.043,.111,.075,.017)
      b(vinyl,gasket,s*(W+.018),1.061,split-.124,.038,.068,.147,.017)
      const locker=rect(.324,.559,.642,.407,.025)
      outline(path,vinyl,gasket,locker,(a,y)=>new V(s*(w+.008),y,a),.008)
      b(alloy,steel,s*(w+.015),.701,.323,.025,.056,.128,.012)
      for(let j=0;j<6;j++)b(vinyl,gasket,s*(W+.015),1.881-j*.032,1.497,.034,.017,.416,.006)
    }
    const bottom=boxy?.932:flat?.657:.764
    const start=boxy?lo:F+corner+.017
    const stamp=(a,z,y,h,c,d=.01)=>panel(body,c,[[a,y],[z,y],[z,y+h],[a,y+h]],(q,u)=>side(q,u,d))
    stamp(start,D-.112,bottom,boxy?.161:.121,paint)
    stamp(start,D-.112,bottom-.04,.021,contrast)
    if(k===0||k===2||boxy) {
      for(let i=0;i<9;i++){
        const z=hi-.076-i*.071
        panel(body,white,[[z-.043,bottom],[z-.005,bottom],[z+.056,bottom+.122],[z+.019,bottom+.122]],(a,y)=>side(a,y,.014))
      }
    } else if(k===1||k===4){
      for(let j=0;j<12;j++)stamp(hi-.084*j-.078,hi-.084*j-.001,bottom+(j%2)*.06,.06,contrast,.015)
    }
    if(!boxy)rescueText(path,(u,v)=>side(xmark-s*u,.552+v,.01),paint,.235)
    const nz=(B+Math.max(ax1+radius+.044,wind+.24))/2
    const cab=(u,v)=>new V(s*(w+.009),.549+v,nz-s*u)
    if(k===2||k===4||boxy)starLife(cab,.143,blue)
    else cross(panel,cab,red,.128)
    if(boxy)number120(panel,(u,v)=>new V(s*(w+.013),.895+v,ax1-s*u),paint,.141)
    for(const z of [F+corner+.13,D-.204]){
      b(vinyl,gasket,s*(w+.006),.497,z,.021,.062,.117,.009)
      b(lens,amber,s*(w+.017),.497,z,.016,.041,.092,.007)
    }
  }
  // Bonnet cross projected onto the curve, and a stencilled 120 on the brow.
  if(!flat)cross(panel,(x,y)=>{
    const pt=bonnet(-x,.49+y/hood)
    pt.y+=.009
    return pt
  },red,Math.min(.162,hood*.325))
  if(!flat&&!boxy){
    const height=H-crown-top
    const center=top+height*.55
    number120(panel,(u,v)=>{
      const t=(center+v-top)/height
      return new V(-u,center+v,mix(header,capFront,t)-.047)
    },paint,Math.min(.155,height*.69))
  }

  // Front bumper with a separate chin, lower air intake and foglight wells.
  const bumperY=boxy?.489:flat?.414:.42,bumperH=boxy?.307:flat?.219:.272
  b(vinyl,edgeColor,0,bumperY,F+.034,w*2+.014,bumperH,.246,.078,undefined,3)
  b(vinyl,dark,0,bumperY-bumperH*.46,F+.041,w*1.78,.067,.173,.029)
  if(k===0||k===2||k===4)b(body,pearl,0,.527,F+.011,w*1.944,.081,.174,.033)
  b(vinyl,dark,0,bumperY-.023,F-.09,.862,.141,.034,.017)
  for(const y of [-.063,-.026,.011])b(vinyl,line,0,bumperY+y,F-.107,.787,.011,.014)
  const zx=[half,0,0]
  for(const s of sides){
    const x=s*(w-.224)
    b(vinyl,dark,x,bumperY,F-.077,.265,.148,.053,.026,[0,s*.117,0],2)
    cy(alloy,chrome,x,bumperY,F-.105,.061,.033,zx)
    cy(lens,ice,x,bumperY,F-.122,.048,.012,zx)
    ring(alloy,steel,x,bumperY,F-.128,.048,.004)
    if(boxy)b(alloy,steel,s*.412,.427,F-.116,.081,.105,.054,.016)
  }
  const plate=(z,y,s)=>{
    b(vinyl,gasket,0,y,z,.372,.116,.027,.011)
    b(body,0x185694,0,y,z+s*.014,.345,.094,.009,.003)
    number120(panel,(u,v)=>new V(s*u,y+v,z+s*.02),white,.068)
    for(const a of sides)cy(alloy,chrome,a*.144,y+.016,z+s*.022,.007,.006,zx,8)
  }
  plate(F-.106,bumperY+.01,-1)
  // Profile-specific masks: swept hexagon, stacked truck grille, broad
  // inverted trapezoid, horizontal cab-over slots, low V and vertical ribs.
  const grilles=[
    [[-.417,.823],[.417,.823],[.494,.734],[.385,.549],[-.385,.549],[-.494,.734]],
    [[-.397,.864],[.397,.864],[.371,.569],[.24,.537],[-.24,.537],[-.371,.569]],
    [[-.478,.853],[.478,.853],[.419,.571],[-.419,.571]],
    [[-.347,.833],[.347,.833],[.347,.617],[-.347,.617]],
    [[-.448,.829],[.448,.829],[.385,.63],[0,.548],[-.385,.63]],
    [[-.445,.967],[.445,.967],[.445,.616],[-.445,.616]]
  ]
  const grille=rounded(grilles[k],boxy?.024:.042)
  panel(alloy,chrome,grille,(x,y)=>nose(x,y,.013))
  panel(vinyl,dark,inset(grille,.92),(x,y)=>nose(x,y,.02))
  const gy=[.688,.711,.711,.725,.706,.798][k]
  if(boxy) {
    for(let i=-5;i<=5;i++)b(alloy,steel,i*.072,gy,F-.029,.018,.264,.019,.006)
  } else {
    const lengths=[[.689,.773,.828,.797],[.61,.641,.653],[.764,.79,.835],[.59,.59,.59,.59],[.29,.655,.711,.76]][k]
    lengths.forEach((width,j)=>{
      const y=[.587,.609,.606,.655,.611][k]+j*[.061,.092,.098,.043,.06][k]
      b(alloy,k===1||k===2?chrome:steel,0,y,F-.028,width,k===2?.043:flat?.015:.021,.021,.007)
    })
    for(let j=-5;j<=5;j++)b(vinyl,trim,j*.051,gy,F-.022,.009,.14,.006)
  }
  if(!k) {
    const oval=Array.from({length:36},(_,i)=>[.116*cos(i*pi/18),.772+.044*sin(i*pi/18)])
    panel(alloy,chrome,oval,(x,y)=>nose(x,y,.045))
    panel(lens,0x14427b,inset(oval,.865),(x,y)=>nose(x,y,.049))
    number120(panel,(u,v)=>nose(-u,.772+v,.052),white,.041)
  } else {
    cy(alloy,chrome,0,gy,F-.049,.068,.018,zx)
    cy(lens,windowBlue,0,gy,F-.059,.052,.013,zx)
    cross(panel,(x,y)=>nose(x,gy+y,.068),chrome,.039)
  }
  // Faceted polycarbonate assemblies including projector barrels and DRLs.
  const lightProfiles=[
    [[.436,.806],[.681,.886],[.793,.856],[.776,.705],[.514,.656]],
    [[.429,.842],[.672,.91],[.789,.872],[.764,.627],[.432,.593]],
    [[.494,.831],[.735,.85],[.814,.777],[.766,.612],[.49,.645]],
    [[.374,.834],[.728,.834],[.728,.611],[.374,.611]],
    [[.457,.808],[.634,.875],[.773,.873],[.766,.713],[.439,.637]],
    [[.474,.95],[.735,.95],[.735,.64],[.474,.64]]
  ]
  for(const s of sides){
    const form=rounded(lightProfiles[k],flat?.019:.033)
    // Return the outside edges to the curved wing, enclosing each optical pod.
    grid(vinyl,gasket,form.length,1,(u,v)=>{
      const [x,y]=form[Math.round(form.length*u)%form.length]
      return nose(s*x,y,.019-v*.183)
    })
    const projectorY=[.756,.74,.733,.728,.751,.797][k]
    const map=d=>(x,y)=>nose(s*x,y,d)
    panel(vinyl,gasket,form,map(.019))
    panel(alloy,chrome,inset(form,.912),map(.022))
    panel(lens,0x48657c,inset(form,.839),map(.026))
    const x0=flat?.455:k===1?.518:boxy?.569:.557
    for(let i=0;i<2;i++){
      const x=s*(x0+i*(boxy?.105:.113)),y=projectorY+i*(flat||high?0:.021)
      const r=(boxy||k===1?.074:flat?.069:.058)*(i?.716:1)
      cy(alloy,chrome,x,y,F-.032,r,.014,zx)
      cy(lens,0x6785a2,x,y,F-.041,r*.81,.007,zx)
      cy(light,ice,x,y,F-.046,r*.626,.007,zx)
      ring(alloy,white,x,y,F-.052,r*.761,.004,zx.map(()=>0),18,5)
      cy(light,white,x-s*.011,y+.012,F-.051,r*.235,.008,zx,12)
    }
    const ix=flat?.666:boxy?.689:.739
    b(lens,amber,s*ix,projectorY+.002,F-.034,.047,high?.133:.081,.021,.01)
    const cornerY=flat?.647:boxy?.68:k===1?.634:.697
    path(light,white,[map(.052)(x0-.045,cornerY),map(.052)(x0+.095,cornerY),map(.052)(ix+.008,cornerY+.024)],.009)
    b(vinyl,trim,s*(w-.053),.672,F+.096,.107,.129,.145,.049)
    b(lens,amber,s*(w-.007),.691,F+.122,.031,.066,.131,.014)
    if(high) {
      const x=s*.508
      rod(alloy,steel,new V(x,.37,F-.143),new V(x,.566,F-.143),.019)
    }
  }
  // Split tailgate, external hinge plates, diagonal conspicuity and rear step.
  const tailWidth=boxy?W:edge
  const gateTop=Math.min(top+.037,H-.151), gateWidth=tailWidth-.134
  b(vinyl,edgeColor,0,.362,D+.001,W*1.986,.163,.166,.052,undefined,2)
  b(vinyl,trim,0,.304,D+.059,1.193,.076,.16,.035)
  for(let j=-9;j<=9;j++)b(alloy,steel,j*.058,.345,D+.102,.023,.008,.058)
  const gateFrame=rect(0,(gateTop+.454)/2,gateWidth*2,gateTop-.454,.049)
  outline(path,vinyl,line,gateFrame,(x,y)=>back(x,y,.008),.008)
  path(vinyl,gasket,[back(0,.447,.011),back(0,gateTop,.011)],.008)
  const rearGlassY=(gateTop+1.121)/2
  for(const s of sides) {
    const center=s*(gateWidth*.5)
    const win=rect(center,rearGlassY,gateWidth-.083,gateTop-1.206,.057)
    panel(vinyl,gasket,win,(x,y)=>back(x,y,.014))
    panel(lens,windowBlue,inset(win,.899),(x,y)=>back(x,y,.019))
    if(s===1)number120(panel,(u,v)=>back(center+u,rearGlassY+v,.026),white,.16)
    else cross(panel,(u,v)=>back(center+u,rearGlassY+v,.026),white,.117)
    panel(body,paint,rect(center,1.037,gateWidth-.019,.134,.008),(x,y)=>back(x,y,.008))
    panel(body,yellow,rect(center,.582,gateWidth-.023,.184,.006),(x,y)=>back(x,y,.012))
    for(let j=0;j<4;j++){
      const a=.012+j*(gateWidth-.026)/4,d=(gateWidth-.026)/8
      panel(body,red,[[a,.674],[a+d,.674],[a+2*d,.49],[a+d,.49]],(x,y)=>back(s*x,y,.018))
    }
    for(const y of [.737,1.52])b(alloy,steel,s*gateWidth,y,D+.027,.104,.056,.038,.013)
    const tx=s*(tailWidth-.066),ty=flat?.838:1.021
    b(vinyl,gasket,tx,ty,D-.018,.122,flat?.48:.718,.098,.042,undefined,2)
    for(let j=0;j<4;j++){
      const h=flat?.103:.158,y=ty+(j-1.5)*(h+.009)
      b(lens,[red,ice,red,amber][j],tx,y,D+.038,.093,h,.039,.017)
      for(let i=-2;i<=2;i++)b(lens,j===1?white:j===3?yellow:0xff6859,tx,y+i*h*.149,D+.058,.066,.006,.004)
    }
    b(lens,red,s*.645,.356,D+.084,.175,.048,.013,.006)
    b(vinyl,gasket,s*.109,.908,D+.016,.151,.046,.046,.018)
  }
  plate(D+.031,.785,1)
  if(!flat)rescueText(path,(u,v)=>back(u,gateTop+.085+v,.017),paint,.104)
  // Die-cast rims. Each tyre has two rows of angled shoulder blocks and
  // uninterrupted circumferential grooves, separate brake disc and lug nuts.
  for(const z of [ax1,ax2])for(const s of sides) {
    const pivot=new T.Group(),wheel=new T.Group()
    pivot.position.set(s*(w-.081),R,z);root.add(pivot);pivot.add(wheel)
    const front=z===ax1
    wheels.push({pivot,wheel,front})
    const {box,ring,cylinder}=batch(wheel)
    const axle=[0,0,half],side=[0,half,0],width=boxy?.253:.207
    const hub=R*(flat?.536:boxy?.512:.571),outer=width*.5
    cylinder(vinyl,rubber,0,0,0,R-.019,width-.042,axle,48)
    for(const sign of sides) {
      ring(vinyl,rubber,sign*(outer-.034),0,0,R-.054,.049,side,48,10)
      ring(vinyl,0x2e3439,sign*(outer+.005),0,0,R-.072,.006,side,48,5)
      ring(vinyl,dark,sign*(outer-.003),0,0,hub+.005,.015,side,48,6)
    }
    for(let j=-1;j<=1;j++)cylinder(vinyl,0x242b31,j*width*.215,0,0,R-.006,width*.174,axle,56)
    const steps=boxy?29:38
    for(let j=0;j<steps;j++)for(const side of sides){
      const a=pi*2*(j+(side>0?.28:0))/steps
      box(vinyl,0x292e34,side*width*.317,(R-.011)*cos(a),(R-.011)*sin(a),width*.338,.021,boxy?.053:.028,0,[a,side*.29,0])
    }
    const face=(offset,y,z,r,h,c,n=36,mat=alloy)=>cylinder(mat,c,s*(outer+offset),y,z,r,h,axle,n)
    face(.002,0,0,hub,.032,trim,42,vinyl)
    face(.019,0,0,hub*.815,.019,steel)
    face(.031,0,0,hub*.699,.011,line)
    ring(alloy,chrome,s*(outer+.023),0,0,hub-.01,.012,side,48,8)
    const spokes=flat?10:k===0?6:boxy?8:k===2?5:7
    for(let j=0;j<spokes;j++){
      const a=2*pi*j/spokes
      const r=hub*.642
      box(alloy,chrome,s*(outer+.033),r*cos(a),r*sin(a),.023,hub*.609,flat?.032:.048,.008,[a+.104,0,0])
      if(k===0||k===2) {
        const angle=a-.259
        box(alloy,chrome,s*(outer+.034),r*cos(angle),r*sin(angle),.02,hub*.63,.017,.006,[angle-.092,0,0])
      }
    }
    face(.043,0,0,hub*.46,.026,chrome)
    const nuts=high?6:5
    for(let j=0;j<nuts;j++){
      const a=j*2*pi/nuts
      const y=cos(a)*hub*.341,z=sin(a)*hub*.341
      face(.056,y,z,.015,.006,trim,12)
      face(.063,y,z,.011,.012,steel,6)
    }
    face(.062,0,0,hub*.218,.023,steel)
    face(.076,0,0,hub*.166,.007,windowBlue)
  }
  // Low-profile emergency light rail. The LEDs alternate in double pulses.
  const railZ=capFront+(boxy?.263:k===2?.175:.279), railY=topCab+.101
  const beacons=flat||boxy, swept=k===4||k===2
  if(beacons){
    b(vinyl,trim,0,railY-.071,railZ,1.274,.068,.237,.031)
    b(body,pearl,0,railY-.014,railZ,.43,.147,.249,.039)
  } else if(swept){
    b(body,pearl,0,railY-.055,railZ+.064,1.307,.138,.368,.061,undefined,3)
    b(body,pearl,0,railY,railZ,.279,.123,.249,.036,undefined,2)
  } else {
    b(vinyl,trim,0,railY-.051,railZ,1.307,.042,.256,.017)
    b(alloy,chrome,0,railY+.059,railZ,1.297,.023,.247,.011)
    b(body,white,0,railY,railZ,.279,.114,.24,.035,undefined,2)
  }
  for(const s of sides) {
    const left=s<0, channel=left?0:1, c=left?red:blue
    if(beacons){
      const x=s*.466
      cy(alloy,chrome,x,railY-.025,railZ,.142,.033)
      cy(flash[channel],c,x,railY+.041,railZ,.127,.123)
      ring(flash[channel],c,x,railY+.09,railZ,.112,.016,[half,0,0])
      cy(flash[channel],c,x,railY+.103,railZ,.11,.012)
      for(let j=0;j<16;j++){
        const a=2*pi*j/16
        b(flash[channel],left?0xff8877:0x6ec5ff,x+.127*sin(a),railY+.032,railZ+.127*cos(a),.017,.067,.007,0,[0,a,0])
      }
    } else if(swept){
      for(let i=0;i<3;i++){
        const x=s*(.216+i*.162),z=railZ+i*.026
        b(flash[channel],c,x,railY+.023,z,.162,.099,.262,.035,[0,-s*.158,0],2)
        b(flash[channel],left?0xff9284:0x91dfff,x-s*.017,railY+.023,z-.13,.102,.037,.011,.005,[0,-s*.158,0])
      }
    } else {
      b(vinyl,gasket,s*.438,railY-.091,railZ,.111,.083,.135,.021)
      b(flash[channel],c,s*.391,railY+.007,railZ,.533,.099,.237,.041,undefined,3)
      for(let i=0;i<9;i++)for(const t of sides) {
        b(flash[channel],left?0xff9284:0x91dfff,s*(.171+i*.055),railY+.007,railZ+t*.118,.029,.054,.009,.003)
      }
    }
    b(vinyl,gasket,s*.594,H-.087,D-.016,.206,.107,.093,.031)
    b(flash[channel],c,s*.594,H-.084,D+.026,.171,.081,.037,.015)
    b(flash[channel],c,s*.252,gy,F-.045,.085,.039,.021,.008)
    for(const z of [B+.411,D-.328]) {
      const x=boxy?W:edge
      b(vinyl,gasket,s*x,H-.116,z,.041,.099,.241,.019)
      b(flash[channel],c,s*(x+.024),H-.116,z,.027,.073,.202,.013)
    }
    if(!boxy)b(body,pearl,s*.557,H+.001,.699,.038,.022,1.352,.011)
    if(k===1||boxy) {
      // Anti-slip grab handles for the tall transfer vans.
      const x=s*(gateWidth-.085)
      path(alloy,chrome,[back(x,.692,.024),back(x,.734,.088),back(x,1.108,.088),back(x,1.144,.024)],.014)
    }
  }
  for(let j=-3;j<=3;j++)b(vinyl,dark,j*.031,railY,railZ-.125,.017,.067,.009)
  b(lens,red,0,H-.018,D-.033,.417,.051,.099,.019)
  if(boxy) {
    // Wrap-around protection bar and two recovery eyes.
    for(const s of sides){
      const x=s*.667
      path(vinyl,trim,[nose(x,.329,.134),nose(x,.553,.134),nose(x-s*.214,.591,.134)],.023)
      ring(alloy,amber,s*.42,.35,F-.137,.052,.011)
    }
    rod(vinyl,trim,nose(-.469,.591,.134),nose(.469,.591,.134),.024)
  }
  const equipment=batch(roofGear)
  const roofY=H
  equipment.box(vinyl,trim,0,H+.012,.665,.808,.047,.859,.022)
  equipment.box(body,pearl,0,H+.065,.665,.85,.112,.884,.055,undefined,3)
  if(high||k===2){
    for(const s of sides) {
      equipment.cylinder(vinyl,trim,s*.194,H+.122,.635,.163,.013,[0,0,0],32)
      equipment.ring(alloy,steel,s*.194,H+.134,.635,.164,.009,[half,0,0])
      for(let j=0;j<10;j++)equipment.box(alloy,steel,s*.194,H+.139,.635,.009,.009,.303,0,[0,j*pi/10,0])
      equipment.cylinder(body,pearl,s*.194,H+.153,.635,.045,.024)
    }
    for(let j=-4;j<=4;j++)equipment.box(vinyl,gasket,j*.061,H+.068,1.107,.024,.054,.011)
  } else {
    equipment.box(body,red,0,H+.124,.665,.487,.012,.157,.005)
    equipment.box(body,red,0,H+.125,.665,.157,.012,.487,.005)
  }
  // Include a rear-facing work light and a rubber radio whip behind the cargo area.
  if(!flat) {
    b(vinyl,trim,.346,H+.009,D-.268,.075,.047,.126,.022)
    rod(vinyl,gasket,new V(.346,H+.023,D-.268),new V(.346,H+.177,D-.109),.008)
    b(vinyl,gasket,0,H-.097,D+.007,.137,.052,.036,.013)
    cy(lens,windowBlue,0,H-.098,D+.033,.018,.019,zx,12)
  }
  finish()
  function update(dt,{speed=0,steer=0,time=0,lights=false,action=0}={}){
    for(const {pivot,wheel,front} of wheels) {
      wheel.rotation.x-=speed*dt/R
      if(front)pivot.rotation.y=-steer*.411
    }
    const blink=Math.floor(time*14)%8
    for(let i=0;i<2;i++) {
      const pulse=blink===4*i||blink===4*i+2
      materials[flash[i]].emissiveIntensity=(lights||action)&&pulse?2.34:.067
    }
    materials.light.emissiveIntensity=lights?1.36:.158
  }
  update(0)
  return {root,update,roofY,roofGear}
}
