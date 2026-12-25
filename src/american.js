import * as T from 'three'

// Original scale models. Prototype names describe their proportions and
// equipment layouts. The rescue service, liveries and unit marks are fictional.
const atlas=[
  ['红杉重护','长头重型急救车','Ford F-550 · Type I','#c31829','#fffcf3','#e4ad51','51'],
  ['海岸之星','短头宽厢监护车','Chevrolet Express G4500 · Type III','#1365b2','#f9fdff','#25bcb2','24'],
  ['都会快线','流线高顶救护车','Ford Transit 350 · Type II','#f05823','#f5faff','#154671','36'],
  ['铁塔指挥','高驾驶室重症转运车','International MV · Medium Duty','#a60f22','#b41725','#ffd176','78'],
  ['荒野救援','双排越野救护车','Ram 5500 · 4×4 Type I','#dc9921','#1a354d','#ffefb3','62'],
  ['银翼经典','双圆灯复古救护车','Cadillac Miller-Meteor · 1959','#c7232d','#fff5dd','#bd9b64','09']
]
export const american=atlas.map(([name,desc,prototype,color],i)=>({id:'us'+(i+1),name,desc,prototype,color,origin:'美系',type:'med'}))
const {sin,cos,PI,atan2,hypot,max,min}=Math,half=PI/2,tau=2*PI
const V=(...args)=>new T.Vector3(...args)
const black='#131921',rubber='#191e24',trim='#25313b',tread='#292f36',silver='#a6b2bc',polish='#e3eaf1',
 nickel='#758594',ivory='#f8fbfe',red='#d01721',blue='#1056a3',orange='#ff9b15',yellow='#ffde32',ice='#a8dcff',dark='#070e15'
const both=[-1,1]
// Each material is batched within one moving part. Coordinates inside frame()
// follow the local surface (x right, y up, z toward viewer), including decals.
function kit(parent,mats){
  const sets=new Map(),mat=new T.Matrix4(),model=new T.Matrix4(),vec=V(),nor=V(),rgb=new T.Color()
  let buf
  function batch(key,color){
    if(!sets.has(key))sets.set(key,{p:[],n:[],c:[],i:[]})
    buf=sets.get(key);rgb.set(color)
  }
  function frame(x,y,z,rx,ry,rz,fn){
    const before=mat.clone()
    mat.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z))
    fn()
    mat.copy(before)
  }
  function start(key,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    batch(key,color)
    model.makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z).premultiply(mat)
  }
  function v(x,y,z,nx,ny,nz){
    vec.set(x,y,z).applyMatrix4(model);nor.set(nx,ny,nz).transformDirection(model)
    buf.p.push(vec.x,vec.y,vec.z);buf.n.push(nor.x,nor.y,nor.z);buf.c.push(rgb.r,rgb.g,rgb.b)
  }
  function quad(a,b,c,d){buf.i.push(a,b,c,a,c,d)}
  // Indexed rounded solids, with smooth quarter-circle fillets on large parts.
  function box(key,color,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
    start(key,color,x,y,z,rx,ry,rz)
    const dims=[w*.5,h*.5,d*.5]
    r=max(0,min(r,...dims)*.999)
    const steps=r>.037?6:r>0?4:2
    const pts=dims.map(a=>steps===6?[-a,-a+r*.36,-a+r,a-r,a-r*.36,a]:steps===4?[-a,-a+r,a-r,a]:[-a,a])
    for(let ax=0;ax<3;ax++)for(const side of both){
      const u=(ax+1)%3,w=(ax+2)%3,a=[0,0,0],n=[0,0,0],base=buf.p.length/3
      a[ax]=dims[ax]*side
      for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
        a[u]=pts[u][i]*side;a[w]=pts[w][j]
        if(r){
          for(let k=0;k<3;k++)n[k]=Math.sign(a[k])*max(0,Math.abs(a[k])-dims[k]+r)
          const f=r/hypot(...n)-1
          v(a[0]+n[0]*f,a[1]+n[1]*f,a[2]+n[2]*f,...n)
        }else{n[ax]=side;v(...a,...n)}
        const t=base+j*steps+i
        if(i&&j)quad(t-steps-1,t-steps,t,t-1)
      }
    }
  }
  // Turned profiles: a sequence of [radius, depth] samples about local Z.
  function lathe(key,color,x,y,z,profile,steps=24,rx=0,ry=0,rz=0){
    start(key,color,x,y,z,rx,ry,rz)
    for(let j=1;j<profile.length;j++){
      const [ra,za]=profile[j-1],[rb,zb]=profile[j],base=buf.p.length/3
      for(let k=0;k<steps;k++){
        const a=tau*k/steps,u=cos(a),w=sin(a),nx=u*(zb-za),ny=w*(zb-za)
        v(ra*u,ra*w,za,nx,ny,ra-rb)
        v(rb*u,rb*w,zb,nx,ny,ra-rb)
        const i=base+2*k,l=base+2*((k+1)%steps)
        if(ra)buf.i.push(i,l,l+1)
        if(rb)buf.i.push(ra?i:l,l+1,i+1)
      }
    }
  }
  const disc=(k,c,x,y,z,r,d,n=24,rx=0,ry=0)=>lathe(k,c,x,y,z,[[0,-d/2],[r,-d/2],[r,d/2],[0,d/2]],n,rx,ry)
  const rim=(k,c,x,y,z,r,width,steps=32)=>lathe(k,c,x,y,z,[[r-width,0],[r-width*.75,width*.54],[r-width*.24,width*.54],[r,0]],steps)
  function bar(k,c,x1,y1,z1,x2,y2,z2,r,n=8){
    const dx=x2-x1,dy=y2-y1,dz=z2-z1
    disc(k,c,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,r,hypot(dx,dy,dz),n,-atan2(dy,hypot(dx,dz)),atan2(dx,dz))
  }
  // Convex panel with explicit corner positions. Multiple adjacent quads
  // can loft a cab, sill or fender from cross sections without UV textures.
  function poly(k,c,points){
    start(k,c)
    const [a,b,d]=points,n=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize()
    const s=buf.p.length/3
    for(let j=0;j<points.length;j++){
      v(...points[j],n.x,n.y,n.z)
      if(j>=2)buf.i.push(s,s+j-1,s+j)
    }
  }
  function plane(k,c,x,y,z,w,h,angle=0){
    start(k,c,x,y,z,0,0,angle)
    const s=buf.p.length/3
    v(-w/2,-h/2,0,0,0,1);v(w/2,-h/2,0,0,0,1);v(w/2,h/2,0,0,0,1);v(-w/2,h/2,0,0,0,1)
    quad(s,s+1,s+2,s+3)
  }
  const line=(k,c,x,y,u,w,z,t)=>plane(k,c,(x+u)/2,(y+w)/2,z,hypot(u-x,w-y)+t*.45,t,atan2(w-y,u-x))
  function text(c,str,x,y,z,h,weight=.126,arc=0){
    const step=.895*h
    const draw=(ch)=>{
      for(const stroke of (glyphs[ch]||'').split('/')){
        for(let i=2;i<stroke.length;i+=2){
          const u=j=>(Number(stroke[j])*.1-.3)*h,w=j=>(Number(stroke[j])*.111111-.5)*h
          line('ink',c,u(i-2),w(i-1),u(i),w(i+1),0,weight*h)
        }
      }
    }
    for(let i=0;i<str.length;i++){
      const dx=(i-(str.length-1)/2)*step,a=arc?dx/arc:0
      frame(x+(arc?sin(a)*arc:dx),y+arc*cos(a),z,0,0,-a,()=>draw(str[i]))
    }
  }
  function end(){
    for(const [key,{p,n,c,i}] of sets){
      if(!i.length)continue
      const g=new T.BufferGeometry()
      for(const [attr,data] of [['position',p],['normal',n],['color',c]])g.setAttribute(attr,new T.Float32BufferAttribute(data,3))
      g.setIndex(i)
      const m=new T.Mesh(g,mats[key])
      m.name=key;m.castShadow=key!=='glass'&&key!=='ink'&&key!=='glow';m.receiveShadow=true
      parent.add(m)
    }
  }
  return {frame,box,lathe,disc,rim,bar,poly,plane,line,text,end}
}
// Compact engraved stroke lettering. Coordinates use a six by nine grid.
const glyphs={
  '0':'105061685919080110','1':'073930/0060','2':'0819596865040060','3':'095968655425/5463615000',
  '4':'590363/5950','5':'6909055564615000','6':'59190801105061645404','7':'096920',
  '8':'10506164541405081959686554140110','9':'05546568591908051454/64615010',
  A:'003960/1353',B:'00094968554504635000',C:'681908011061',D:'00093968613000',E:'69090060/0454',
  F:'000969/0454',G:'681908011050616434',H:'0900/6960/0464',I:'0969/3930/0060',J:'69611002',
  K:'0900/0469/2460',L:'090060',M:'0009346960',N:'00096069',O:'105061685919080110',
  P:'00095968655404',Q:'105061685919080110/3360',R:'00095968655404/3460',
  S:'685919080514546461501001',T:'0969/3930',U:'090110506169',V:'093069',W:'0910345069',X:'0960/0069',
  Y:'093469/3430',Z:'09690060','-':'1454'
}
function materials(){
  const make=(roughness,metalness,options={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide,...options})
  const clear=(c,m,r,flags={})=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:r,metalness:m,clearcoat:c,clearcoatRoughness:.165,side:T.DoubleSide,...flags})
  return {
    paint:clear(.76,.14,.325),metal:make(.21,.78),satin:make(.395,.46),
    hard:make(.525,.095),tyre:make(.815,.015),ink:make(.456,.04),
    glass:clear(.95,.19,.095,{transparent:true,opacity:.525,depthWrite:false,forceSinglePass:true}),
    tint:clear(.9,.24,.135),glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    left:make(.17,.18,{emissive:'#f31912'}),right:make(.17,.21,{emissive:'#0a72ff'})
  }
}

function axleWheel(parent,mats,radius,width,side,rear,classic,offroad){
  const wheel=new T.Group()
  parent.add(wheel)
  const model=new T.Group()
  model.rotation.y=side*half;model.scale.setScalar(radius)
  wheel.add(model)
  const {box,disc,rim,lathe,text,plane,frame,end}=kit(model,mats)
  const d=width/(radius*2),n=52
  // Curved tyre shoulders, raised bead and two grooves in the running surface.
  const path=[[.505,-d*.82],[.628,-d],[.813,-d],[.93,-d*.82],[.977,-d*.643],
    [.977,-d*.351],[.949,-d*.331],[.949,-d*.262],[.979,-d*.251],[.979,d*.251],
    [.949,d*.262],[.949,d*.331],[.977,d*.351],[.977,d*.643],[.93,d*.82],[.813,d],[.682,d*1.017],[.542,d*.959]]
  lathe('tyre',rubber,0,0,0,path,n)
  const blocks=offroad?36:48
  for(let j=0;j<blocks;j++){
    frame(0,0,0,0,0,j*tau/blocks,()=>{
      for(const s of both){
        box('tyre',tread,0,.977,s*d*.517,4.92/blocks,.044,d*.332,0,0,s*.18)
        box('tyre',tread,.013,.946,s*d*.756,4.27/blocks,.04,d*.231,0,-s*.55,s*.15)
      }
      box('tyre',tread,.028,.986,0,4.64/blocks,.024,d*.389,0,0,j%2?.235:-.235)
    })
  }
  for(const r of [.92,.883,.675,.608])rim('tyre',tread,0,0,d*(r>.85?.924:1.02),r,.012,n)
  if(classic)lathe('hard',ivory,0,0,d,[[.61,-.01],[.748,.015],[.829,-.003]],n)
  else {
    text('#9c9e99',offroad?'ALL TERRAIN':'ROAD SERVICE',0,0,d*1.032,.091,.118,.758)
    frame(0,0,0,0,0,PI,()=>text('#949796','RADIAL  245',0,0,d*1.032,.083,.122,.758))
    for(const s of both)for(let j=0;j<7;j++)
      plane('tyre','#49525a',s*.771*cos(.1*j-.3),.771*sin(.1*j-.3),d*1.037,.086,.016,s*(.1*j-.3)+.445)
  }
  const front=d*.982,depth=rear?.129:.044
  disc('hard',dark,0,0,0,.576,d*1.03,32)
  lathe('metal',polish,0,0,front,[[.607,-.063],[.595,.028],[.536,.028],[.515,0],[.455,-depth],[.26,-depth],[.223,.051],[0,.061]],n)
  rim('metal',silver,0,0,front+.027,.585,.027,n)
  if(classic){
    lathe('metal',polish,0,0,front,[[.533,0],[.414,.043],[.31,.109],[.178,.139],[0,.144]],42)
    disc('paint',red,0,0,front+.144,.138,.022,24)
    rim('metal',polish,0,0,front+.151,.142,.014)
  }else{
    for(let j=0;j<10;j++){
      const a=tau*j/10
      disc('satin',nickel,.391*cos(a),.391*sin(a),front-depth+.003,.078,.017,12)
      disc('hard',black,.391*cos(a),.391*sin(a),front-depth+.013,.063,.018,12)
      const x=.263*cos(a+.314),y=.263*sin(a+.314)
      disc('metal',silver,x,y,front-depth+.038,.046,.102,6)
      disc('metal',polish,x,y,front-depth+.095,.027,.027,8)
    }
    lathe('metal',silver,0,0,front,[[.218,.022],[.194,.105],[.176,.122],[0,.126]],24)
    disc('satin',nickel,0,0,front+.128,.135,.015,12)
    rim('metal',polish,0,0,front+.135,.142,.026,24)
    disc('metal',silver,0,0,front+.15,.093,.026,8)
  }
  end()
  return wheel
}

// nose and tail planes, half width of cab, module roof, wheel radius,
// front and rear axles, hood break, windshield rake, roof, belt, cab back
const profiles=[
  [-2.152,2.112,.778,2.072,.328,-1.596,1.288,-1.306,.302,1.556,1.043,-.354],
  [-2.039,2.063,.795,1.989,.304,-1.551,1.228,-1.522,.375,1.554,.975,-.565],
  [-2.028,2.039,.821,1.919,.307,-1.406,1.321,-1.533,.494,1.919,1.021,-.407],
  [-2.126,2.127,.788,2.206,.359,-1.555,1.34,-1.317,.253,1.712,1.184,-.421],
  [-2.159,2.095,.783,1.949,.353,-1.604,1.344,-1.398,.302,1.59,1.052,.122],
  [-2.092,2.094,.808,1.457,.285,-1.412,1.348,-.99,.299,1.457,.825,.013]
]

export function makeUSA(spec){
  const idx=american.findIndex(x=>x.id===spec.id)
  const [, , ,accent,paint,pin,unit]=atlas[idx]
  const [f,z,c,H,r,az,bz,base,rake,roof,belt,tail]=profiles[idx]
  const ford=idx===0,cut=idx===1,van=idx===2,heavy=idx===3,ram=idx===4,retro=idx===5
  const boxy=!van&&!retro,mx=boxy?.9:c,top=base+rake,start=tail+.029,mid=(start+z)/2,length=z-start
  const roofPaint=heavy?ivory:paint,mark=ram||heavy?ivory:blue,band=heavy?ivory:accent
  const root=new T.Group(),roofGear=new T.Group(),mats=materials(),rotors=[]
  root.name=spec.id;root.add(roofGear)
  const k=kit(root,mats),{frame,box,bar,disc,lathe,rim,text,poly,plane,line}=k
  const front=(y,depth,fn)=>frame(0,y,f-depth,0,PI,0,fn)
  const face=(s,x,y,z,fn)=>frame(s*x,y,z,0,s*half,0,fn)
  const B=(...p)=>box('paint',...p),M=(...p)=>box('metal',...p),D=(...p)=>box('hard',...p)
  const sideStart=az+r+.086,sideEnd=bz-r-.094,floor=retro?.247:.346
  // Frame rails, crossmembers, rear differential and steering knuckles
  for(const s of both){
    D(black,s*.446,.318,.065,.102,.145,z-f-.369,.024)
    if(s>0||retro){
      bar('satin',trim,s*.364,.287,f+.659,s*.364,.287,z-.379,.026)
      bar('satin',nickel,s*.364,.287,z-.379,s*.548,.239,z-.149,.041)
      lathe('metal',polish,s*.548,.239,z-.161,[[.044,0],[.044,.181],[.036,.185],[.035,.138]],16)
      disc('hard',dark,s*.548,.239,z-.024,.036,.007,16)
    }
  }
  D(trim,0,.366,.032,1.165,.179,z-f-.331,.049)
  for(const [i,ax] of [az,bz].entries()){
    const track=i?mx-.12:c-.075,w=ram?.252:retro?.181:.215
    bar('hard',trim,-track,r,ax,track,r,ax,.064,14)
    disc('satin',trim,0,r,ax,.112,.219,16)
    for(const s of both){
      const pivot=new T.Group()
      pivot.position.set(s*track,r,ax)
      root.add(pivot)
      const wheel=axleWheel(pivot,mats,r,w,s,!!i,retro,ram)
      rotors.push({wheel,pivot,front:i===0})
      bar('satin',silver,s*.413,r+.193,ax-.09,s*(track-.092),r-.045,ax,.019)
      bar('paint',ram?orange:red,s*.413,r+.193,ax-.09,s*.508,r+.081,ax-.05,.031)
      if(i&&boxy){
        disc('tyre',rubber,s*(track-w-.014),r,ax,r*.961,w,32,0,s*half)
        D(black,s*(track-.053),r*.762,ax+r+.064,.308,r*1.101,.029,.009)
      }
    }
  }
  // Fender inner liner, rolled lip and flared outside surface.
  function arch(s,ax,x,flared){
    const open=r+.058,roll=flared?.071:.043,width=flared?.094:.028
    const y=r-.002,count=32
    const point=(a,R,d)=>[s*(x+d),y+R*sin(a),ax+R*cos(a)]
    for(let i=0;i<count;i++){
      const a=i*PI/count,b=(i+1)*PI/count
      const skin=(key,color,ra,rb,da,db)=>poly(key,color,[point(a,ra,da),point(b,ra,da),point(b,rb,db),point(a,rb,db)])
      skin('hard',black,open-.016,open,-.299,width-.007)
      skin('hard',ram?trim:black,open,open+.016,width-.007,width)
      skin(ram?'hard':'paint',ram?trim:paint,open+.016,open+roll*.74,width,width-.009)
      skin(ram?'hard':'paint',ram?trim:paint,open+roll*.74,open+roll,width-.009,-.004)
      // Paint infill up to the shoulder, only above the liner.
      if(i>0&&i<count-1){
        const A=point(a,open+roll,-.007),E=point(b,open+roll,-.007)
        poly('paint',paint,[A,E,[E[0],r*2+.167,E[2]],[A[0],r*2+.167,A[2]]])
      }
    }
  }
  for(const s of both){
    arch(s,az,c,true);arch(s,bz,mx,false)
    const m=(sideStart+(boxy?tail:sideEnd))/2
    const span=(boxy?tail:sideEnd)-sideStart
    B(paint,s*(c-.081),(floor+belt)/2,m,.158,belt-floor,span,.026)
    const stepW=retro?.109:.169
    box('satin',trim,s*c,floor-.032,m,stepW,.064,span+.061,.019)
    M(polish,s*(c+.012),floor-.014,m,stepW,.023,span+.033,.009)
    for(let j=0;j<3;j++)D(trim,s*(c-.033+j*.047),floor+.001,m,.016,.011,span)
  }
  // The skirt is discontinuous at the axles, unlike a box hiding the wheel.
  const apron=(a,b,w,h)=>B(paint,0,(h+floor)/2,(a+b)/2,2*w-.008,h-floor,b-a,.022)
  apron(f+.022,az-r-.114,c,retro?.673:van?.626:heavy?.733:ram?.78:.764)
  apron(bz+r+.091,z-.006,mx,boxy?.958:belt)
  if(boxy)apron(start,sideEnd,mx,.941)
  B(paint,0,(belt+floor)/2,(sideStart+tail)/2,c*2-.061,belt-floor,tail-sideStart,.023)
  // A six-spoke Star of Life with a raised rod and serpent.
  function star(x,y,h,bg=mark){
    const ink=bg===ivory?blue:ivory
    for(const [t,col] of [[1,ink],[.92,bg]])for(let j=0;j<3;j++)plane('ink',col,x,y,.001+(1-t)*.009,h*.258*t,h*t,j*PI/3)
    line('ink',ink,x,y-h*.331,x,y+h*.331,.003,h*.034)
    const pts=[[-.104,.27],[.04,.219],[.089,.16],[.042,.103],[-.083,.045],[-.082,-.023],[.066,-.121],[.046,-.176],[-.043,-.239]]
    for(let i=1;i<pts.length;i++)line('ink',ink,x+h*pts[i-1][0],y+h*pts[i-1][1],x+h*pts[i][0],y+h*pts[i][1],.0035,h*.034)
    disc('ink',ink,x-h*.094,y+h*.267,.004,h*.032,.002,9)
  }
  function led(x,y,z,w,h,phase,lens,vertical=false){
    const g=phase>0?'right':'left'
    M(polish,x,y,z,w+.018,h+.018,.029,.009)
    D(black,x,y,z+.015,w,h,.021,.008)
    box(lens?'tint':g,lens||phase>0&&'#0b61cc'||'#d71020',x,y,z+.029,w-.013,h-.013,.019,.008)
    for(let j=-2;j<=2;j++){
      const offset=j*.168
      plane(lens?'ink':g,lens?orange:'#fbf1e1',x+(vertical?0:offset*w),y+(vertical?offset*h:0),z+.04,
        vertical?w*.49:w*.064,vertical?h*.064:h*.429)
    }
  }

  // Custom nose sections: depth, crown height, shoulder, side width,
  // hood width and swage height. The ridge runs back into the A pillars.
  const hood=base-f
  const nose=retro?.76:cut?.837:van?.808:heavy?.972:ram?.981:.996
  const wheelTop=r*2+.141
  const sections=[0,.038,.129,.288,.628,.913,1].map((u,j)=>{
    const w=c-(1-u)**3*(van?.127:cut?.108:heavy?.087:retro?.064:.051)
    const roundoff=[.041,.021,.006,0,0,0,.009][j]
    const rise=van||cut?u**1.32:1-(1-u)**1.5
    const crown=nose+(belt+.019-nose)*rise-roundoff
    const shoulder=crown-(retro?.025:heavy?.147:ram?.085:van?.075:.055)
    const lip=retro?.56:van?.577:heavy?.469:ram?.519:.536
    return [f+u*hood,crown,shoulder,w,lip*(.896+.104*u),wheelTop-.031]
  })
  for(const s of both){
    const profile=([z,y,b,w,g,a])=>[[0,y,z],[s*g*.536,y-.006,z],[s*g*.818,y+.002,z],[s*g*.902,y-.009,z],
      [s*g,y-.032,z],[s*(g+.014),y-.035,z],[s*(w-.069),b+.008,z],[s*(w-.024),b-.007,z],[s*w,b-.047,z],[s*w,a,z]]
    const cols=sections.map(profile)
    for(let j=1;j<cols[0].length-1;j++){
      const a=cols[0][j-1],e=cols[0][j]
      if(a[0]!==e[0])poly('paint',paint,[a,e,[e[0],.46,f],[a[0],.46,f]])
    }
    for(let i=1;i<cols.length;i++)for(let j=1;j<cols[i].length;j++){
      const A=cols[i-1],E=cols[i]
      poly('paint',paint,[A[j-1],A[j],E[j],E[j-1]])
      if(j===5)bar('hard',trim,...A[5],...E[5],.0044,6)
    }
    if(!retro&&!van){
      const u=base-.124
      face(s,c+.003,belt-.134,u,()=>{
        D(black,0,0,0,.201,.087,.017,.008)
        M(polish,0,.013,.012,.18,.019,.009)
        for(let j=-2;j<=2;j++)plane('ink',nickel,j*.032,-.018,.014,.013,.027,-.24)
      })
    }
  }
  B(paint,0,(wheelTop+belt)/2-.012,(base+tail)/2,c*2,belt-wheelTop+.062,tail-base,.032)
  B(paint,0,(wheelTop+nose)/2-.074,(f+base)/2,c*2-.214,max(.069,nose-wheelTop-.088),hood,.037)
  if(ford||ram){
    // A small enamel hood stencil follows the rising centre panel.
    const sa=sections[3],sb=sections[4],y=(sa[1]+sb[1])/2+.006
    frame(0,y,(sa[0]+sb[0])/2,-half+atan2(sb[1]-sa[1],sb[0]-sa[0]),PI,0,()=>{
      text(ford?accent:ivory,'EMS '+unit,0,0,.005,.086,.148)
      for(const j of both){
        plane('ink',pin,j*.349,0,.007,.142,.012)
        plane('ink',ford?accent:ivory,j*.331,-.022,.007,.106,.007)
      }
    })
  }
  // Windscreen is a curved glazed patch, with a genuine empty cabin behind.
  const glassTop=van?1.566:retro?1.224:roof-.071
  const glassW=c-.062,highW=c-(van?.139:retro?.154:.108)
  const glassBottom=belt+.014,dh=glassTop-glassBottom
  const bow=retro?.126:van?.084:.064
  const pane=(u,t,push=0)=>[u*(glassW+(highW-glassW)*t),glassBottom+t*dh,base+t*rake-bow*(1-u*u)-push]
  const cabRear=boxy?tail:z-.06
  const capY=van?roof-.218:retro?roof-.092:roof-.038
  const capFront=van?top+.059:retro?top+.039:top-.037
  const capRear=retro?z-.214:cabRear
  B(roofPaint,0,(capY+roof)/2,(capFront+capRear)/2,(highW+.048)*2,roof-capY+.066,capRear-capFront+.063,van?.108:retro?.074:.045)
  if(van||retro){
    const center=(top+capRear)/2
    B(roofPaint,0,(glassTop+capY)/2,center,(highW+.062)*2,capY-glassTop+.106,capRear-top+.043,.065)
    for(const s of both){
      const x=s*(highW+.051)
      poly('paint',paint,[[s*(c-.028),glassTop-.061,top],[x,capY+.051,top],[x,capY+.051,cabRear-.1],[s*(c-.028),glassTop-.061,cabRear-.1]])
    }
  }
  for(let i=0;i<20;i++){
    const u=i*.1-1,v=u+.1
    for(const [a,b,key,color] of [[0,.049,'hard',black],[.049,.823,'glass','#356282'],[.823,.96,'glass','#1f435d'],[.96,1,'hard',black]]){
      poly(key,color,[pane(u,a),pane(v,a),pane(v,b),pane(u,b)])
    }
    const p=pane(u,1),q=pane(v,1)
    poly('paint',roofPaint,[p,q,[q[0],glassTop+.062,top+.084],[p[0],glassTop+.062,top+.084]])
    bar('hard',trim,...pane(u,.017,.008),...pane(v,.017,.008),.008,8)
    bar('metal',retro?polish:nickel,...pane(u,1,.006),...pane(v,1,.006),retro?.012:.006,8)
  }
  for(const s of both){
    const a=s<0?-.816:.061,b=s<0?-.112:.807
    const A=pane(a,.118,.02),E=pane(b,.169,.02)
    bar('hard',black,...A,...E,.009,8)
    bar('hard',black,...pane(a+.084,.039,.018),...pane((a+b)/2,.152,.023),.009,8)
    const cp=(t,z,x=c-.007)=>[s*(x-.064*t),glassBottom+dh*t,z]
    const doorEnd=ram?tail-.521:van?tail:retro?.045:tail-.027
    // Sill trim, tinted visor and B-pillar return.
    bar('satin',nickel,s*(c-.004),belt+.001,base+.034,s*(c-.004),belt+.001,doorEnd-.017,.009)
    D(trim,s*.376,glassTop-.042,top+.091,.411,.068,.027,.013,-.36)
    if(boxy){
      B(roofPaint,s*(c-.071),glassTop+.017,(top+tail)/2,.112,.118,tail-top+.019,.038)
      bar('hard',black,s*(c-.017),belt+.016,tail-.018,s*(c-.087),glassTop,tail-.018,.029)
    }
    const first=(t)=>base+.054+(rake+.019)*t
    const trimCol=retro?polish:black
    poly('paint',paint,[pane(s,0),pane(s,1),cp(1,first(1)),cp(0,first(0))])
    bar('paint',paint,...pane(s,0),...pane(s,1),retro?.025:.031,10)
    bar('hard',trim,...cp(0,first(0)),...cp(1,first(1)),.018,8)
    const sideGlass=(a,b,d,e,opaque=false)=>{
      const A=cp(0,a),B=cp(1,b),C=cp(1,e),E=cp(0,d)
      poly(opaque?'tint':'glass',opaque?'#15354b':'#274968',[A,B,C,E])
      for(const [p,q] of [[A,B],[B,C],[C,E],[E,A]])bar('hard',trimCol,...p,...q,.014,8)
    }
    sideGlass(first(0),first(1),doorEnd-.056,doorEnd-.056)
    if(!ram)bar('hard',black,...cp(.02,first(0)+rake*.767),...cp(.72,first(0)+rake*.767),.012,7)
    const pillar=(a,b,color=paint)=>{
      poly('paint',color,[cp(0,a),cp(1,a),cp(1,b),cp(0,b)])
      bar('paint',color,...cp(0,(a+b)/2),...cp(1,(a+b)/2),min((b-a)/2,.041),10)
    }
    pillar(doorEnd-.054,doorEnd+.015)
    if(ram){
      sideGlass(doorEnd+.021,doorEnd+.021,tail-.055,tail-.055)
      pillar(tail-.054,tail)
    }
    if(boxy&&s===1)D(trim,0,(glassTop+glassBottom)/2,tail-.009,2*highW,dh,.047,.015)
    // Moulded towing mirror, two support struts and convex glass insert
    const mz=base+(retro?.316:.168),ms=retro?.914:.993,my=belt+(retro?.094:.165)
    if(!retro)D(black,s*(c+.008),belt+.063,mz,.064,.125,.123,.022)
    for(const j of retro?[1]:both){
      bar('hard',retro?silver:black,s*(c-.026),belt+.068+j*.029,mz,s*(ms-.051),my+j*.051,mz-.026,retro?.012:.017,9)
    }
    if(retro){
      disc('metal',polish,s*ms,my,mz-.032,.063,.042,24)
      disc('tint',ice,s*ms,my,mz-.008,.052,.014,24)
    }else{
      D(black,s*ms,my,mz-.025,.166,.254,.107,.034)
      M(ram?nickel:polish,s*ms,my+.042,mz-.068,.162,.137,.04,.018)
      box('tint',orange,s*ms,my+.013,mz-.092,.133,.025,.012,.006)
      for(const j of both)box('tint','#95bcd4',s*ms,my+(j===1?.039:-.073),mz+.028,.128,j===1?.131:.064,.013,.006)
      D(trim,s*ms,my-.041,mz+.036,.128,.009,.008)
    }
    // Seats with bolsters and adjustable headrests
    const sy=glassBottom-.044,sz=doorEnd-.151
    D('#263748',s*.395,sy,sz,.376,.464,.149,.064,-.117)
    D('#3c4d59',s*.395,sy+.049,sz-.071,.258,.295,.059,.027,-.117)
    D(trim,s*.395,sy+.287,sz+.024,.237,.144,.113,.045)
    for(const j of both)bar('metal',silver,s*.395+j*.057,sy+.159,sz,s*.395+j*.057,sy+.254,sz+.021,.008)
    // Beltline and door reveals sit above and behind the arch opening.
    face(s,c+.002,belt,0,()=>{
      const seams=ram?[doorEnd,tail-.04]:[doorEnd]
      for(const q of seams){
        const h=belt-floor-.055,x=-s*(q-.028)
        line('ink',trim,x,-.017,x,-h,.003,.008)
        line('ink',trim,x,-h,x+s*.171,-h,.003,.007)
        const hx=x+s*.116
        D(black,hx,-.065,.007,.158,.05,.018,.007)
        M(retro?polish:silver,hx,-.058,.024,.131,.022,.023,.009)
        disc('metal',polish,hx-s*.061,-.063,.036,.009,.006,9)
      }
      line('ink',retro?polish:trim,-s*(base+.029),-.011,-s*tail,-.011,.007,.014)
    })
  }
  D(trim,0,belt+.006,(base+tail)/2,1.417,.027,tail-base,.013)
  D(black,0,belt+.021,base+.132,1.397,.082,.379,.037)
  D(trim,-.396,belt+.047,base+.135,.459,.112,.213,.046)
  D(nickel,0,belt+.039,base+.263,.231,.166,.077,.021)
  D(black,0,belt+.043,base+.304,.197,.123,.022,.009)
  frame(-.393,belt+.065,base+.347,-.534,0,0,()=>{
    lathe('hard',black,0,0,0,[[.144,0],[.14,.017],[.119,.017],[.112,0],[.119,-.017],[.14,-.017],[.144,0]],28)
    disc('hard',trim,0,0,0,.053,.041,14)
    for(let i=0;i<3;i++)bar('hard',trim,0,0,0,.131*cos(i*tau/3+.571),.131*sin(i*tau/3+.571),0,.014)
  })
  D(black,0,glassTop-.095,top+.039,.211,.065,.049,.017)
  D(black,0,glassTop-.045,top+.055,.017,.069,.021)
  // Headlamps: turned reflector bowls, LED perimeter, central projector.
  function project(x,y,q,rad){
    lathe('metal',polish,x,y,q,[[rad,-.016],[rad,.019],[rad*.883,.024],[rad*.571,.002],[0,.001]],24)
    disc('tint',ice,x,y,q+.006,rad*.612,.018,22)
    disc('glow','#fff3d6',x,y,q+.019,rad*.421,.012,18)
    rim('metal',silver,x,y,q+.023,rad*.957,rad*.079,28)
  }
  const gW=heavy?.438:retro?.489:ram?.478:van?.45:cut?.406:.448
  const lowGrille=retro?.421:van?.396:heavy?.474:.488
  const highGrille=nose-(retro?.088:van?.121:cut?.107:.045)
  const gh=highGrille-lowGrille,gy=(lowGrille+highGrille)/2
  const by=retro?.344:heavy?.387:.371
  front(0,0,()=>{
    B(paint,0,(by+nose)/2-.121,-.071,c*2-(van?.18:.088),nose-by-.135,.128,.037)
    M(retro?polish:silver,0,by,-.009,2*c+.061,retro?.126:.187,.192,.046)
    D(black,0,by-.086,.002,2*c-.054,.091,.124,.023)
    if(!retro){
      D(trim,0,by+.034,.091,gW*1.98,.093,.053,.018)
      D(dark,0,by+.039,.119,gW*1.763,.052,.01)
      for(const s of both){
        const x=s*(c-.167)
        D(trim,x,by,.091,.219,.105,.036,.016)
        M(silver,x,by,.109,.158,.068,.02,.01)
        box('glow',ivory,x,by,.124,.111,.039,.009,.003)
        rim('metal',polish,s*.351,by+.029,.139,.042,.011,16)
        for(let j=0;j<2;j++)disc('satin',nickel,s*(c-.065-j*.212),by+.043,.091,.009,.013,8)
      }
    }
    const border=van?trim:polish
    box(van?'hard':'metal',border,0,gy,.002,gW*2+.063,gh+.053,.098,van?.064:.039)
    D(black,0,gy,.033,gW*2,gh,.063,.023)
    D(dark,0,gy,.069,gW*2-.048,gh-.036,.016,.007)
    for(let i=-12;i<=12;i++)D(trim,i*(gW-.047)/12,gy,.082,.009,gh-.051,.016)
    for(let j=1;j<16;j++)D(trim,0,lowGrille+.016+(gh-.032)*j/16,.088,gW*2-.043,.005,.012)
    if(heavy){
      for(let i=-7;i<=7;i++)M(polish,i*.053,gy,.093,.027,gh-.033,.029,.011)
    }else if(retro){
      for(let i=-10;i<=10;i++)for(const j of both)M(polish,i*.043,gy+j*.044,.091,.019,.019,.023,0,0,0,.78)
    }else{
      const rows=ram?3:van?4:cut?1:2
      for(let j=0;j<rows;j++){
        const yy=gy+(j-(rows-1)/2)*(gh/(rows+.279))
        M(van?nickel:polish,0,yy,.097,gW*2+.021,ford?.078:cut?.068:.023,.052,.011)
        if(ford)for(const p of both)D(trim,p*.271,yy,.124,.217,.023,.012,.005)
      }
      if(ram)M(polish,0,gy,.105,.068,gh,.052,.021)
    }
    if(!retro){
      D(black,0,gy,.113,.199,.155,.049,.018)
      frame(0,gy,.14,0,0,0,()=>star(0,0,.124,blue))
    }
    for(const s of both){
      const x=s*(gW+c-(van?.151:.028))/2,w=c-gW-(van?.119:.047)
      if(retro){
        for(const j of both)project(x+j*.071,.614,.045,.071)
        D(trim,x,.464,.049,.192,.057,.031,.011)
        box('tint',orange,x,.464,.066,.154,.033,.014,.006)
        M(polish,s*.423,by+.021,.095,.072,.181,.106,.027)
      }else{
        const tall=ford||cut,cy=tall?gy:nose-(heavy?.251:.213)
        const h=tall?gh-.052:.196
        D(black,x,cy,.005,w+.036,h+.028,.109,.041)
        M(polish,x,cy,.041,w+.009,h,.061,.028)
        D(nickel,x,cy,.066,w-.029,h-.027,.022,.011)
        const px=x-s*.019
        if(tall){
          project(px,cy+h*.214,.079,min(.073,h*.233))
          project(px,cy-h*.212,.079,min(.059,h*.221))
          M(polish,x,cy,.095,w,.019,.023,.008)
        }else{
          for(const j of both)project(px+j*.059,cy,.077,.053)
        }
        box('tint',orange,x+s*(w*.5-.022),cy,.085,.034,h*.777,.046,.014)
        for(let j=-3;j<=3;j++)plane('ink','#ffce5d',x+s*(w*.5-.022),cy+h*j*.096,.109,.031,.006)
        for(const j of both)box('glow',ivory,x-s*.022,cy+j*(h*.5-.019),.102,w-.046,.022,.012,.005)
        box('glow',ivory,x-s*(w*.5-.009),cy,.101,.016,h-.036,.015,.006)
        led(s*(gW-.11),heavy?gy:gy-.011,.117,.139,.053,s)
      }
    }
    D(black,0,by-.004,.136,.266,.102,.029,.01)
    M(ivory,0,by-.003,.151,.246,.088,.009)
    text('#142844','EMS '+unit,0,by-.003,.158,.039,.157)
  })

  if(!ford&&!retro){
    for(const s of both){
      // Turn signal lenses taper around the front corners on van bodies.
      const a=van?.104:cut?.086:.049,b=van?.224:cut?.168:.096
      const y=heavy?.714:ram?.755:van?.61:.632
      const x=c-a
      poly('tint',orange,[[s*x,y+.069,f-.035],[s*(c-.013),y+.057,f+b],[s*(c-.015),y-.027,f+b],[s*x,y-.058,f-.035]])
      bar('metal',polish,s*x,y+.073,f-.032,s*(c-.009),y+.058,f+b,.009)
      if(heavy||ram){
        bar('metal',nickel,s*.48,by-.022,f-.138,s*.48,by+.31,f-.143,.027,12)
        bar('metal',polish,s*.48,by+.31,f-.143,s*.612,by+.29,f-.128,.023,8)
        bar('metal',silver,s*.48,by+.115,f-.144,s*.612,by+.138,f-.121,.018,8)
      }
    }
    if(heavy||ram){
      bar('metal',polish,-.48,by+.31,f-.143,.48,by+.31,f-.143,.023,14)
      bar('metal',nickel,-.48,by+.168,f-.143,.48,by+.168,f-.143,.018,12)
    }
  }
  // Roof marker strip and twin strobe light clusters.
  const lightZ=top+(van?.243:.201)
  if(ford||heavy){
    disc('satin',nickel,-.605,roof+.01,tail-.136,.042,.035,16,-half)
    bar('satin',nickel,-.605,roof+.02,tail-.136,-.605,roof+.381,tail-.077,.005,7)
    bar('hard',trim,-.605,roof+.02,tail-.136,-.605,roof+.088,tail-.125,.013,9)
  }
  if(!retro){
    const y=roof+.04
    for(const s of both)D(black,s*.389,y-.017,lightZ,.126,.081,.138,.013)
    D(black,0,y+.018,lightZ,1.198,.046,.216,.017)
    M(silver,0,y+.032,lightZ,1.222,.018,.21,.008)
    M(polish,0,y+.143,lightZ,1.177,.022,.182,.01)
    for(let j=-4;j<=4;j++){
      const x=j*.131
      const key=j===0?'tint':j<0?'left':'right'
      box(key,j===0?ivory:j<0?'#d61023':'#0c65bb',x,y+.086,lightZ,.127,.089,.189,.017)
      for(let t=-1;t<=1;t++)for(const s of both)
        box(key,ivory,x+t*.033,y+.087,lightZ+s*.094,.016,.046,.009)
    }
    if(!van)for(const i of [-2,-1,0,1,2]){
      const x=(Math.abs(i)>1?.271:.134)*i
      D(trim,x,roof+.003,top+.039,.079,.048,.127,.02)
      box('tint',orange,x,roof+.021,top+.009,.058,.043,.086,.017)
    }
  }else{
    for(const s of both){
      const x=s*.318
      disc('metal',polish,x,roof+.057,lightZ,.131,.111,32,-half)
      lathe(s<0?'left':'right',red,x,roof+.107,lightZ,[[.108,0],[.103,.131],[.082,.156],[.043,.17],[0,.172]],28,-half)
      bar('metal',silver,s*.504,roof+.093,lightZ+.083,s*.504,roof+.093,lightZ-.288,.048,16)
      lathe('metal',polish,s*.504,roof+.093,lightZ-.274,[[.039,0],[.092,.061],[.093,.074],[.079,.074],[.032,0]],20,0,PI)
    }
  }
  function doorHandle(x,y,vertical=false){
    frame(x,y,.015,0,0,vertical?half:0,()=>{
      D(black,0,0,0,.122,.081,.022,.011)
      M(polish,0,.001,.011,.099,.065,.018,.008)
      D(trim,0,.004,.022,.072,.032,.008,.004)
      M(polish,0,.014,.03,.068,.015,.015,.006)
      disc('metal',silver,.04,-.023,.022,.008,.009,8)
    })
  }
  function access(x,y,w,h,alarm=false){
    // Isolated door seals and a powder coated frame. Repeated rivets and
    // piano hinges are solid so they still catch light at grazing angles.
    D(trim,x,y,.004,w,h,.018,.008)
    B(paint,x,y,.014,w-.018,h-.019,.017,.008)
    for(const s of both){
      const u=x+s*(w*.5-.014)
      M(silver,u,y,.024,.008,h-.033,.009)
      if(alarm)for(let j=0;j<3;j++)disc('metal',silver,u,y+(j-1)*h*.434,.031,.006,.006,8)
    }
    M(polish,x-w*.5+.009,y,.024,.019,h*.836,.019,.008)
    for(const j of both)M(nickel,x-w*.5+.009,y+j*h*.167,.032,.021,.019,.012)
    doorHandle(x+w*.5-.101,y-h*.235)
  }
  const stripeY=retro?.675:van?.885:heavy?1.008:.907
  function beltStripe(a,b,y,q,wide,ink=band){
    plane('ink',ink,(a+b)/2,y,q,b-a,wide)
    for(const j of both)plane('ink',pin,(a+b)/2,y+j*(wide/2+.024),q+.001,b-a,.014)
  }
  for(const s of both){
    const st=sideStart+.009,ed=boxy?tail-.021:z-.065
    face(s,c+.013,0,0,()=>{
      const width=retro?.072:.115
      beltStripe(-s*(s>0?ed:st),-s*(s>0?st:ed),stripeY,.004,width)
      const x=-s*(st+(min(ed,st+.69)-st)/2)
      star(x,retro?.478:.641,retro?.174:.222)
      text(mark,'MEDIC '+unit,x,retro?.345:.478,.004,.042,.162)
      if(ford){
        for(const j of both){
          plane('ink',pin,x+j*.174,.655,.006,.083,.009)
          plane('ink',accent,x+j*.163,.632,.006,.063,.008)
        }
      }
      if(van)text(ivory,'EMS  '+unit,-s*.693,stripeY,.008,.081,.142)
      if(boxy&&ram)text(ivory,'4X4',-s*(tail-.197),.647,.008,.101,.13)
    })
  }
  if(boxy){
    // Rounded extruded box cap with overhanging drip rails. The top of the
    // module steps over the cab on the cutaway; heavy duty units sit taller.
    const lower=r*2+.094
    B(paint,0,(H+lower)/2,mid,mx*2,H-lower,length,.061)
    const deck=H-.021
    M(silver,0,deck,mid,2*mx+.002,.058,length+.009,.024)
    B(roofPaint,0,H+.012,mid,2*mx-.051,.048,length-.057,.022)
    if(cut){
      B(paint,0,H-.127,start-.125,1.637,.253,.384,.091)
      M(polish,0,H-.046,start-.111,1.651,.047,.421,.021)
    }
    // Forward warning panel visible above the roof of the cab.
    frame(0,H-.159,start-(cut?.316:.016),0,PI,0,()=>{
      const count=cut?5:7
      for(let i=0;i<count;i++){
        const u=(i-(count-1)/2)*(cut?.265:.224)
        led(u,0,0,.184,.088,i%2?-1:1,i===(count-1)/2?orange:null)
      }
      if(!cut){
        text(heavy?ivory:accent,'AMBULANCE',0,-.162,.015,.104,.172)
        text(mark,unit,-.682,-.144,.016,.104,.138)
        text(mark,unit,.682,-.144,.016,.104,.138)
      }
    })
    for(const s of both){
      face(s,mx,0,mid,()=>{
        const lim=length/2,frontLocal=s*lim,rearLocal=-s*lim
        for(const j of both){
          M(polish,j*(lim-.047),(lower+H)/2,.003,.055,H-lower-.095,.029,.012)
          for(let t=0;t<4;t++)disc('satin',nickel,j*(lim-.047),lower+.175+t*.296,.021,.006,.008,8)
          box('tint',j===s?orange:red,j*(lim-.093),H-.091,.029,.076,.037,.02,.008)
          led(j*(lim-.195),H-.218,.016,.196,.105,j*s)
        }
        const winY=H-.56
        const a=frontLocal-s*.321,b=rearLocal+s*.267
        const width=ram?.39:.487
        access(a,(H+floor)/2-.087,width,H-floor-.336,true)
        access(b,H-.701,.36,.724)
        const center=(a+b)/2-s*.009
        const span=length-.579-(width+.36)/2
        if(s>0){
          D(black,a,winY,.029,width-.097,.34,.041,.018)
          box('tint','#12394e',a,winY,.057,width-.137,.291,.022,.01)
          plane('ink','#2d5772',a,winY+.099,.07,width-.153,.04)
          bar('metal',polish,a-s*width*.63,.69,.073,a-s*width*.63,1.214,.073,.013)
          for(const j of both)bar('metal',polish,a-s*width*.63,.953+j*.262,.073,a-s*width*.63,.953+j*.262,.016,.014)
        }else{
          text(mark,unit,a,winY,.048,.185,.159)
          if(!ram)text(mark,'RESCUE',a,winY-.165,.048,.056,.155)
        }
        const starSize=min(.404,span*.447)
        star(center,H-.539,starSize)
        const h=min(.104,(span-.088)/8.12)
        text(heavy||ram?ivory:accent,'AMBULANCE',center,H-.851,.006,h,.173)
        text(mark,'PARAMEDIC',center,H-.126,.012,h*.641,.124)
        text(mark,unit,b,H-.531,.033,.121,.144)
        // Thin band with outline above the diamond-plate rocker panels.
        beltStripe(-lim+.077,lim-.077,stripeY,.041,.129)
        text(heavy?accent:ivory,'EMS',center,stripeY,.043,.079,.166)
        const a0=-s*(start+.052-mid),a1=-s*(sideEnd-.019-mid),span0=Math.abs(a1-a0),q=(a1+a0)/2
        if(span0>.445){
          M(silver,q,floor+.044,.032,span0,.09,.048,.012)
          for(let i=0;i<Math.floor(span0/.045)-1;i++)for(let j=0;j<2;j++)
            plane('ink',j?polish:nickel,q-span0/2+.05+i*.045,floor+.02+j*.037,.058,.026,.007,(i+j)%2?.6:-.6)
          if(span0>width+.398){
            const x0=(a1+a0)/2-s*width*.49
            access(x0,floor+.263,span0-width-.069,.297)
          }
        }
        for(const j of both)led(-s*(bz-mid+j*(r+.16)),r+.169,.03,.113,.051,j,orange)
        for(let i=0;i<4;i++)D(trim,b,H-.69-i*.031,.03,.216,.014,.007)
        for(const j of both)led(j*lim*.471,H-.138,.011,.131,.069,j)
      })
    }
    // Flush roof identification remains visible from the driving camera.
    frame(0,H+.041,mid+.16,-half,0,0,()=>{
      star(0,0,.75,blue)
      text(heavy?red:mark,unit,0,.633,.004,.263,.159)
      for(const s of both){
        M(silver,s*.761,-.057,.003,.024,length-.248,.031,.01)
        for(let i=-1;i<=1;i++)D(trim,s*.757,-.066+i*length*.36,.024,.037,.054,.013)
      }
    })
  }else{
    // The high-roof van and coachbuilt wagon share neither a module nor an
    // exposed chassis. Both retain their own beltline and greenhouse.
    B(paint,0,(belt+wheelTop)/2,(tail+z)/2,c*2,belt-wheelTop+.055,z-tail,.019)
    for(const s of both){
      const W=(y)=>s*(c-.009-.061*(y-glassBottom)/dh)
      const a=retro?.071:tail+.019,b=z-(retro?.166:.093)
      const panel=(u,v,y0,y1,key,col,offset=0)=>{
        const Q=(x,y)=>[W(y)+s*offset,y,x]
        poly(key,col,[Q(u,y0),Q(v,y0),Q(v,y1),Q(u,y1)])
      }
      panel(a-.071,b+.044,belt,glassTop+.037,'paint',paint)
      const n=retro?3:1
      for(let i=0;i<n;i++){
        const x=a+i*(b-a)/n+.034,e=van?a+.683:a+(i+1)*(b-a)/n-.027
        panel(x,e,belt+.027,glassTop-.026,'hard',black,.008)
        panel(x+.021,e-.021,belt+.052,glassTop-.048,'tint',retro?'#345363':'#15314b',.012)
        panel(x+.023,e-.023,glassTop-.119,glassTop-.066,'ink','#638498',.014)
        if(retro){
          for(let j=0;j<8;j++)panel(x+.031+(e-x-.05)*j/8,x+.057+(e-x-.05)*j/8,belt+.06,glassTop-.146,'ink','#95a8b5',.016)
        }
      }
      frame(W((glassTop+belt)/2)+s*.021,(glassTop+belt)/2,(a+b)/2+.328,-atan2(.061,dh),s*half,0,()=>{
        if(van){
          star(0,.035,.356,blue)
          text(accent,'AMBULANCE',0,-.196,.009,.084,.164)
        }
      })
      if(van){
        face(s,c+.002,0,0,()=>{
          M(silver,-s*.97,.718,.006,1.632,.046,.028,.011)
          line('ink',black,-s*.492,.377,-s*.492,.956,.021,.009)
          D(black,s*.237,.765,.014,.147,.045,.02,.01)
        })
        frame(s*(highW+.078),roof-.145,.691,0,s*half,0,()=>text(blue,'RESCUE  '+unit,0,0,.006,.12,.168))
      }else{
        // Long chrome spears lead into raised rocket fins and bullet lamps.
        const X=s*(c+.004)
        poly('paint',accent,[[X,.79,.239],[X,1.102,z-.159],[X,.944,z+.029],[X,.711,z-.027]])
        bar('metal',polish,X,.796,.23,X,1.109,z-.163,.016,10)
        bar('metal',silver,X,1.109,z-.163,X,.953,z+.034,.019)
        for(const j of both)lathe('tint',red,X,.919+j*.069,z,[[.045,0],[.042,.117],[0,.155]],20)
        bar('metal',polish,s*(c+.016),.616,az+.348,s*(c+.016),.616,z-.047,.012)
        bar('metal',polish,s*(c-.066),glassTop-.009,.013,s*(c-.066),glassTop-.009,z-.184,.016)
      }
    }
    B(paint,0,(glassTop+belt)/2,(z+z-.142)/2,c*2-.085,glassTop-belt+.039,.167,.041)
    B(paint,0,(H+glassTop)/2,z-.118,highW*2+.071,H-glassTop,.244,.051)
    frame(0,H+.044,.834,-half,0,0,()=>star(0,0,.668,blue))
  }
  // Clipped diagonal rear markings stop at the door edges.
  function chevron(x,y,z0,w,h,s){
    const step=.107,dy=.627*w
    for(let i=-4;i<12;i++){
      const lower=i*step,upper=lower+step
      const polyPts=[[0,lower],[w,lower-dy],[w,upper-dy],[0,upper]]
      const clip=(points,edge,above)=>{
        const ans=[]
        for(let j=0;j<points.length;j++){
          const [u,v]=points[j],[a,b]=points[(j+1)%points.length]
          const inside=t=>above?t>=edge:t<=edge
          if(inside(v))ans.push([u,v])
          if(inside(v)!==inside(b))ans.push([u+(a-u)*(edge-v)/(b-v),edge])
        }
        return ans
      }
      const pts=clip(clip(polyPts,0,true),h,false).filter(([a,b],i,ring)=>{
        const [u,v]=ring[(i+1)%ring.length]
        return hypot(a-u,b-v)>1e-7
      })
      if(pts.length>=3)poly('ink',i%2?red:yellow,pts.map(([u,v])=>[x+s*u,y+v,z0]))
    }
  }
  const rearW=ram?.533:retro?.589:.555
  const rearHeight=retro?1.191:van?1.683:H-.277
  const doorBase=retro?.411:.499,handleY=retro?.661:van?.934:.998
  frame(0,0,z+.009,0,0,0,()=>{
    D(black,0,(rearHeight+doorBase)/2,.014,rearW*2+.047,rearHeight-doorBase+.036,.038,.016)
    for(const s of both){
      const x=s*rearW*.5,w=rearW-.017
      B(paint,x,(rearHeight+doorBase)/2,.034,w,rearHeight-doorBase,.044,.019)
      const windowH=retro?.281:van?.364:.416
      const wy=rearHeight-windowH/2-.075
      D(black,x,wy,.069,w-.084,windowH,.033,.016)
      box('tint','#143049',x,wy,.089,w-.127,windowH-.046,.021,.01)
      plane('ink','#335678',x,wy+windowH*.349,.101,w-.141,.042)
      frame(x,wy,.104,0,0,0,()=>star(0,0,windowH*.659,ivory))
      if(!retro){
        chevron(s*.009,doorBase+.027,.059,w,handleY-doorBase+.031,s)
        if(boxy||van){
          const row=wy-windowH*.5-.088
          text(heavy||ram?ivory:accent,s<0?'MEDIC':unit,x,row,.062,.079,.154)
        }
      }else beltStripe(x-w/2,x+w/2,.579,.057,.069)
      for(let j=0;j<3;j++){
        const y=doorBase+.099+j*(rearHeight-doorBase-.198)/2
        M(polish,s*rearW,y,.071,.091,.058,.035,.01)
        bar('satin',nickel,s*rearW,y-.043,.097,s*rearW,y+.043,.097,.015,8)
        for(const t of both)disc('hard',black,s*rearW+t*.031,y,.092,.0045,.008,7)
      }
      if(!retro){
        const x=s*(mx-.136)
        D(black,x,.761,.019,.179,.584,.057,.025)
        for(const j of [-1,0,1]){
          const y=.761+j*.18
          if(j>0)led(x,y,.058,.118,.155,s,null,true)
          else{
            M(polish,x,y,.047,.144,.155,.026,.009)
            box('tint',j===0?red:ivory,x,y,.064,.116,.134,.021,.009)
            for(let t=-2;t<=2;t++)plane('ink',j===0?'#f65a42':silver,x,y+.024*t,.077,.096,.007)
          }
        }
        if(boxy){
          M(polish,s*(mx-.049),H*.573,.012,.061,H-floor-.103,.029,.011)
          bar('metal',polish,s*(mx-.201),1.205,.089,s*(mx-.201),1.62,.089,.017)
          for(const j of both)bar('metal',polish,s*(mx-.201),1.414+j*.207,.087,s*(mx-.201),1.414+j*.207,.012,.016)
          led(s*(mx-.128),H-.199,.017,.134,.156,s,null,true)
        }
      }
      if(!retro)led(s*.429,H-.136,.016,.245,.109,-s)
    }
    frame(.079,handleY,.068,0,0,0,()=>doorHandle(0,0,true))
    if(!retro){
      for(const j of [-1,0,1])box('tint',red,j*.088,H-.078,.016,.065,.039,.027,.012)
      D(black,0,H-.166,.025,.136,.082,.051,.016)
      disc('tint','#245b88',0,H-.166,.058,.03,.024,12)
    }
    // Fold-down step with safety strip and drilled aluminium tread.
    const stepY=retro?.325:.376
    D(trim,0,stepY,.016,2*mx+.013,.126,.158,.031)
    M(polish,0,stepY+.017,.076,2*mx,.091,.095,.023)
    M(silver,0,stepY+.052,.122,1.133,.061,.178,.011)
    for(let j=-11;j<=11;j++){
      D(trim,j*.045,stepY+.086,.152,.025,.009,.097)
      if(!retro)plane('ink',j%2?red:ivory,j*.045,stepY+.051,.213,.044,.032)
    }
    D(black,0,stepY-.036,.127,.257,.114,.037,.01)
    plane('ink',ivory,0,stepY-.033,.148,.222,.084)
    text('#142844','EMS '+unit,0,stepY-.033,.15,.043,.151)
  })
  if(retro){
    for(const s of both)disc('tint',red,s*.714,.534,z+.015,.061,.051,16)
  }
  // Optional roof fittings are grouped so cargo can replace them cleanly.
  const gear=kit(roofGear,mats)
  if(!retro){
    const gearZ=boxy?start+.241:.043
    gear.box('satin',silver,0,H+.066,gearZ,.595,.075,.333,.035)
    for(let i=-2;i<=2;i++)gear.box('hard',nickel,0,H+.109,gearZ+i*.041,.442,.013,.018,.005)
    if(heavy||ram){
      for(const s of both){
        gear.disc('hard',black,s*.598,H+.064,mid-.36,.051,.037,16,-half)
        gear.bar('satin',nickel,s*.598,H+.08,mid-.36,s*.598,H+.197,mid-.319,.006)
      }
    }
  }
  gear.end();k.end()
  function update(dt=0,{speed=0,steer=0,lights=false,time=0}={}){
    for(const {wheel,pivot,front} of rotors){
      wheel.rotation.x-=speed*dt/r
      if(front)pivot.rotation.y=-steer*.386
    }
    for(const [i,m] of [mats.left,mats.right].entries()){
      const a=Math.floor(time*12)%8
      const lit=lights&&(a===i*4||a===i*4+2)
      m.emissiveIntensity=lit?2.8:.048
      m.color.setScalar(lit?1.23:.833)
    }
  }
  update()
  return {root,update,roofY:H+.056,roofGear}
}
