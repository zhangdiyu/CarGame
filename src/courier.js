import * as T from 'three'

export const courier={
  id:'post',type:'post',name:'松果邮车',desc:'山谷特快',prototype:'Pinecone · Express',
  color:'#df461c',origin:'松果湾'
}

const flame=courier.color,brick='#a82710',mandarin='#f25b22',cream='#fff1c9',
  green='#114b42',pine='#0c302f',brass='#dfaa59',honey='#ffcc5c',lake='#174260',teal='#34687b'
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
  // Soft radii for recessed handles and painted medallions, independent of
  // their shallow depth. A chamfered lip catches the evening sun.
  function panel(key,color,x,y,z,w,h,r,d=.008,n=7){
    start(key,color,x,y,z)
    const loops=[[0,-d],[0,0],[min(.012,d*.55,r*.333),min(.012,d*.55,r*.333)]]
    const base=buf.p.length/3,count=(n+1)*4
    for(const [inset,t] of loops){
      for(let q=0;q<4;q++)for(let j=0;j<=n;j++){
        const a=(q+j/n)*half,u=cos(a),v0=sin(a)
        const px=(q===0||q===3?1:-1)*(w/2-r)+(r-inset)*u
        const py=(q<2?1:-1)*(h/2-r)+(r-inset)*v0
        v(px,py,t,u,v0,inset?5:0)
      }
    }
    const center=buf.p.length/3
    v(0,0,loops[2][1],0,0,1)
    for(let i=0;i<count;i++){
      const a=base+i,b=base+(i+1)%count
      for(let j=0;j<count*2;j+=count)quad(a+j,b+j,b+j+count,a+j+count)
      buf.i.push(a+count*2,b+count*2,center)
    }
  }
  function oval(key,color,x,y,z,a,b,c,n=20,m=12){
    start(key,color,x,y,z)
    const base=buf.p.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
      const p=PI*j/m-half,t=tau*i/n,u=cos(t)*cos(p),w=sin(t)*cos(p),q=sin(p)
      v(a*u,b*q,c*w,u/a,q/b,w/c)
      if(j){
        const s=base+j*n+i,e=base+j*n+(i+1)%n
        if(j>1)buf.i.push(s-n,s,e-n)
        if(j<m)buf.i.push(s,e,e-n)
      }
    }
  }
  return {frame,box,lathe,disc,rim,bar,poly,plane,line,text,panel,oval,end}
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
    brake:make(.24,.16,{emissive:'#fb2116'}),signal:make(.18,.19,{emissive:'#ff890c'}),
    head:clear(.87,.24,.11,{emissive:'#ffda85'})
  }
}

const R=.349,axles=[-1.119,1.126],X=.803,back=1.746

function tyre(pivot,materials,side){
  const wheel=new T.Group(),hub=new T.Group()
  pivot.add(wheel);wheel.add(hub)
  hub.rotation.y=half*side
  const {box,frame,lathe,rim,disc,text,end}=kit(hub,materials)
  lathe('tyre',rubber,0,0,0,[[.168,-.118],[.241,-.137],[.288,-.129],[.319,-.101],[.333,-.077],
    [.333,.077],[.319,.101],[.288,.129],[.25,.138],[.195,.135],[.17,.124]],56)
  for(let i=0;i<34;i++)frame(0,0,0,0,0,tau*i/34,()=>{
    for(const s of both){
      box('tyre',tread,0,R-.013,s*.038,.041,.024,.078,.004,0,s*.41)
      box('tyre',tread,i%2?.012:-.012,.318,s*.093,.045,.023,.052,0,-s*.64,s*.093)
    }
  })
  for(const [r,d] of [[.212,.137],[.228,.138],[.283,.133],[.297,.125]])rim('tyre','#3c4345',0,0,d,r,.005,48)
  text('#bbc2ae','PINECONE',0,0,.141,.029,.117,.256)
  frame(0,0,0,0,0,PI,()=>text('#a8ac97','TRAIL 07',0,0,.141,.026,.132,.257))
  lathe('paint',cream,0,0,0,[[0,-.105],[.19,-.105],[.196,.138],[.184,.152],[.172,.155],[.157,.137],[.143,.127],[0,.127]],44)
  rim('metal',polish,0,0,.15,.191,.008,48)
  lathe('paint',flame,0,0,0,[[.155,.131],[.145,.146],[.122,.154],[.089,.163],[0,.163]],44)
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=.131*cos(a),y=.131*sin(a)
    disc('satin',brick,x,y,.154,.018,.008,14)
    disc('hard',dark,x,y,.158,.013,.008,13)
    const b=a+.393
    disc('metal',polish,.098*cos(b),.098*sin(b),.162,.011,.021,6)
  }
  lathe('metal',polish,0,0,0,[[.084,.157],[.081,.172],[.067,.181],[.045,.189],[0,.192]],30)
  disc('paint',green,0,0,.192,.039,.01,20)
  rim('metal',brass,0,0,.199,.036,.006,20)
  disc('metal',brass,0,0,.201,.017,.006,6)
  end()
  return wheel
}

export function makeCourier(spec=courier){
  const root=new T.Group(),roofGear=new T.Group(),mats=materials(),rotors=[]
  root.name=spec.id;root.add(roofGear)
  const k=kit(root,mats)
  const {frame,box,lathe,disc,rim,bar,poly,plane,line,text,panel,oval}=k
  const B=(...a)=>box('paint',...a),D=(...a)=>box('hard',...a),M=(...a)=>box('metal',...a)
  const side=(s,x,y,z,fn)=>frame(s*x,y,z,0,s*half,0,fn)
  const front=(y,z,fn)=>frame(0,y,z,0,PI,0,fn)

  // Copper seal with overlapping scales, a short stem and two spruce needles.
  function cone(x,y,z,r){
    disc('metal',brass,x,y,z,r,.012,28)
    disc('paint',green,x,y,z+.007,r*.846,.008,26)
    rim('metal',honey,x,y,z+.013,r*.903,r*.065,28)
    for(let j=0;j<4;j++){
      const count=[1,2,3,2][j]
      for(let t=0;t<count;t++){
        const dx=x+(t-(count-1)/2)*r*.307,dy=y+(j-1.92)*r*.234
        plane('ink',j%2?honey:brass,dx,dy,z+.013,r*.181,r*.181,PI*.25)
      }
    }
    for(const s of both)line('ink',cream,x,y+r*.339,x+s*r*.33,y+r*.549,z+.015,r*.071)
  }
  function letter(x,y,z,w,tilt=0){
    frame(x,y,z,0,0,tilt,()=>{
      const h=w*.595
      panel('ink',brick,.007,-.012,.002,w+.018,h+.018,w*.069,.005)
      panel('paint',cream,0,0,.011,w,h,w*.053,.006)
      for(const s of both){
        line('ink',mandarin,s*w*.451,h*.413,0,-h*.081,.017,w*.031)
        line('ink',mandarin,s*w*.447,-h*.393,s*w*.097,h*.036,.017,w*.019)
        for(let i=0;i<3;i++){
          const len=w*(.348-.074*i),y0=h*(.292-i*.276)
          const dx=w*.555
          line('ink',i===1?honey:cream,s*dx,y0,s*(dx+len),y0+h*.152,.012,w*(.063-i*.009))
        }
      }
      cone(0,-h*.086,.028,w*.118)
    })
  }
  function plate(x,y,z){
    panel('metal',brass,x,y,z,.415,.146,.031,.018)
    panel('paint',green,x,y,z+.014,.39,.123,.019)
    text(cream,'PINE 07',x,y,z+.022,.052,.154)
    for(const s of both)disc('metal',polish,x+s*.176,y,z+.022,.009,.009,9)
  }
  // Leaf springs, underbody pan, rear differential and exhaust.
  D(black,0,.331,0,1.338,.172,3.207,.068)
  for(const s of both){
    D(trim,s*.472,.314,.01,.104,.145,3.286,.029)
    M(nickel,s*.472,.281,0,.082,.052,2.896,.013)
    D(black,s*.712,.353,1.528,.273,.414,.038,.018)
  }
  bar('metal',nickel,.435,.251,.013,.435,.251,1.506,.029)
  bar('metal',polish,.435,.251,1.506,.577,.229,1.744,.043)
  disc('hard',dark,.577,.229,1.759,.035,.022,16)
  for(const [i,ax] of axles.entries()){
    bar('hard',trim,-.71,R,ax,.71,R,ax,.076,16)
    oval('hard',trim,0,R,ax,.133,.102,.129,16,9)
    for(const s of both){
      const pivot=new T.Group();root.add(pivot)
      pivot.position.set(s*.716,R,ax)
      rotors.push({pivot,wheel:tyre(pivot,mats,s),front:i===0})
      bar('metal',silver,s*.446,.566,ax-.117,s*.574,.295,ax,.023)
      bar('paint',mandarin,s*.446,.566,ax-.117,s*.502,.431,ax-.057,.037)
    }
  }
  // Body lower section, with open wells for the steering tyres.
  B(flame,0,.688,0,1.167,.607,3.364,.154)
  B(flame,0,.652,.012,1.573,.588,1.515,.089)
  B(flame,0,.626,1.582,1.556,.534,.332,.127)
  B(flame,0,.636,-1.555,1.457,.502,.392,.132)
  B(flame,0,.915,.16,1.602,.362,3.173,.129)
  for(const s of both){
    D(black,s*.775,.343,0,.223,.093,1.436,.034)
    M(polish,s*.79,.362,0,.214,.054,1.390,.019)
    for(let i=0;i<4;i++)D(trim,s*(.804+i*.024),.391,0,.011,.009,1.308)
    for(const [i,az] of axles.entries()){
      // Rolled fenders. The arch flares out over the shoulder, then turns
      // inward at the crown and along the lower edge of the valance.
      const cross=[[.374,-.269],[.374,.048],[.381,.082],[.396,.11],[.417,.122],
        [.441,.12],[.471,.096],[.496,.054],[.514,-.005],[.528,-.15]]
      const point=(a,[r,d])=>[s*(X+d),R+sin(a)*r,az+cos(a)*r*(i?1.005:1.075)]
      for(let j=0;j<46;j++){
        const a=PI*j/46,b=PI*(j+1)/46
        for(let k=1;k<cross.length;k++){
          const p=cross[k-1],q=cross[k]
          poly(k<3?'hard':'paint',k<3?black:k===3?brick:mandarin,[point(a,p),point(b,p),point(b,q),point(a,q)])
        }
        bar('metal',brass,...point(a,[.409,.122]),...point(b,[.409,.122]),.006,6)
      }
    }
  }
  // A coachbuilt delivery body with cream roof, pressed inset cargo panels
  // and a gently raked two-piece windshield. The cab is hollow.
  B(flame,0,1.298,.698,2*X,.961,2.096,.162)
  B(flame,0,1.234,-.251,1.598,.784,.397,.088)
  B(cream,0,1.765,.329,1.638,.237,2.871,.116)
  B(cream,0,1.831,.352,1.494,.175,2.682,.084)
  B(cream,0,1.688,.301,1.678,.078,2.952,.038)
  M(brass,0,1.669,.301,1.681,.042,2.96,.02)
  const belt=1.041,H=1.665,wind=-1.316,rake=.273
  function glassAt(u,t,push=0){
    return [u*(.733-.047*t),belt+t*(H-belt),wind+t*rake-(1-u*u)*.082-push]
  }
  for(let j=0;j<26;j++){
    const a=j/13-1,b=a+1/13
    for(const [y0,y1,key,color] of [[0,.038,'hard',green],[.038,.817,'glass',lake],[.817,.959,'glass','#135063'],[.959,1,'hard',pine]])
      poly(key,color,[glassAt(a,y0),glassAt(b,y0),glassAt(b,y1),glassAt(a,y1)])
    for(const t of [0,1]){
      bar('paint',cream,...glassAt(a,t),...glassAt(b,t),.032,9)
      bar('metal',brass,...glassAt(a,t,.032),...glassAt(b,t,.032),.007,7)
    }
  }
  bar('paint',cream,...glassAt(0,0,.007),...glassAt(0,1,.007),.024,10)
  bar('metal',brass,...glassAt(0,0,.033),...glassAt(0,1,.033),.005,7)
  for(const s of both){
    bar('hard',black,...glassAt(s*.843,.116,.018),...glassAt(s*.221,.23,.018),.01,8)
    bar('satin',silver,...glassAt(s*.834,.041,.022),...glassAt(s*.525,.167,.022),.007,8)
    bar('paint',cream,...glassAt(s,0),...glassAt(s,1),.061,14)
    bar('paint',cream,s*.741,belt,-.465,s*.714,H,-.465,.056,12)
    const A=[s*.782,belt,-1.26],B=[s*.728,H,-.998],C=[s*.731,H,-.46],E=[s*.782,belt,-.46]
    poly('glass',lake,[A,B,C,E])
    poly('paint',cream,[A,B,glassAt(s,1),glassAt(s,0)])
    for(const [a,b] of [[A,B],[B,C],[C,E],[E,A]])bar('hard',green,...a,...b,.014,8)
    bar('metal',polish,s*.785,belt,-1.026,s*.742,H,-.958,.011,8)
    // Wing mirrors with a top mount and an amber repeat lens.
    bar('metal',polish,s*.743,1.246,-1.173,s*.965,1.269,-1.182,.019,10)
    bar('metal',polish,s*.755,1.121,-1.21,s*.923,1.245,-1.178,.011,8)
    frame(s*.967,1.302,-1.17,0,-s*.277,0,()=>{
      oval('metal',polish,0,0,0,.109,.132,.056)
      oval('tint','#b4cfd1',0,0,.03,.094,.111,.03)
      oval('paint',mandarin,0,0,-.027,.101,.117,.051)
      disc('signal',orange,0,-.006,-.076,.032,.023,16)
    })
    // Cloth seats and stitched piping, a glimpse of the wheel through glass.
    D(green,s*.369,1.126,-.531,.416,.433,.169,.077,-.166)
    D('#397061',s*.369,1.156,-.622,.324,.327,.059,.029,-.166)
    D(green,s*.369,1.398,-.514,.258,.138,.149,.064,-.15)
    for(const j of both)bar('metal',silver,s*.369+.068*j,1.259,-.533,s*.369+.068*j,1.371,-.515,.008)
  }
  D(pine,0,1.018,-.885,1.472,.087,.849,.038)
  D(green,0,1.063,-1.257,1.364,.127,.242,.059)
  D(trim,0,1.577,-1.008,.221,.079,.041,.019)
  bar('metal',nickel,0,1.573,-1.029,0,1.663,-1.033,.009)
  frame(-.373,1.158,-1.023,-.467,0,0,()=>{
    lathe('paint',cream,0,0,0,[[.143,0],[.139,.015],[.12,.015],[.116,0],[.12,-.015],[.139,-.015],[.143,0]],30)
    for(let i=0;i<3;i++)bar('metal',polish,0,0,0,.13*cos(i*tau/3+.535),.13*sin(i*tau/3+.535),0,.011,9)
    disc('metal',brass,0,0,.004,.042,.052,18)
  })

  // Domed bonnet and faired-in headlamp pods. Curved chrome trim bands
  // wrap around the separate vertical radiator shell.
  B(flame,0,.838,-1.356,1.447,.402,.826,.193)
  B(mandarin,0,.886,-1.424,1.022,.383,.718,.181)
  B(flame,0,.881,-1.522,.839,.298,.604,.143)
  B(flame,0,.704,-1.589,.791,.551,.449,.176)
  M(brass,0,1.078,-1.435,.034,.018,.416,.009)
  for(const s of both){
    // Thin pinstriping follows the roll at the nose.
    const pt=t=>[s*(.228+.03*sin(t*half)),.897+.182*cos(t*half),-1.587-.197*sin(t*half)]
    bar('paint',cream,s*.228,1.079,-1.342,...pt(0),.008,7)
    for(let i=0;i<12;i++)bar('paint',cream,...pt(i/12),...pt((i+1)/12),.008,7)
  }
  for(const s of both){
    oval('paint',flame,s*.577,.794,-1.481,.219,.234,.321,32,19)
    oval('paint',mandarin,s*.591,.787,-1.656,.198,.208,.169,30,16)
    front(.798,-1.747,()=>{
      const x=s*.59
      lathe('metal',polish,x,0,0,[[.166,-.051],[.183,.014],[.175,.064],[.156,.079],[.141,.073],[.138,.062]],38)
      disc('hard',pine,x,0,.064,.147,.021,32)
      rim('metal',brass,x,0,.078,.143,.015,32)
      oval('head','#fff3be',x,0,.071,.124,.124,.048,24,14)
      for(let j=-3;j<=3;j++){
        const X=j*.028,h=Math.sqrt(.112**2-X**2)
        bar('glow','#fff7de',x+X,-h,.097,x+X,h,.097,.0036,6)
      }
      disc('metal',polish,x,-.196,.006,.057,.079,20)
      oval('signal',orange,x,-.196,.047,.046,.046,.032,18,11)
    })
    side(s,.758,.931,-1.435,()=>{
      for(let j=-1;j<=1;j++)panel('metal',brass,0,j*.034,.017,.16,.014,.007,.005,4)
    })
  }
  front(.737,-1.807,()=>{
    panel('metal',polish,0,0,0,.689,.481,.155,.068,10)
    panel('hard',pine,0,0,.018,.635,.434,.133,.021,9)
    panel('hard',dark,0,0,.032,.602,.402,.113,.018,9)
    for(let i=-6;i<=6;i++){
      const height=.354-.112*(i/6)**6
      panel('metal',i===0?brass:polish,i*.043,0,.056,i===0?.039:.021,height,.01,.022,5)
    }
    panel('paint',brick,0,.081,.074,.242,.133,.058,.022,6)
    text(cream,'POST',0,.081,.091,.059,.155)
    cone(0,.261,.008,.071)
  })
  front(.416,-1.793,()=>{
    M(polish,0,0,0,1.696,.134,.154,.064)
    D(pine,0,-.007,.077,1.545,.049,.023,.011)
    plate(0,0,.117)
    for(const s of both){
      disc('metal',polish,s*.658,-.007,.091,.024,.015,6)
      disc('satin',nickel,s*.658,-.007,.102,.012,.013,7)
      bar('metal',brass,s*.331,-.039,.05,s*.331,-.107,.05,.012)
      rim('metal',brass,s*.331,-.113,.05,.036,.012,22)
    }
  })
  for(const s of both){
    M(brass,s*.417,.416,-1.871,.073,.224,.112,.036)
    D(trim,s*.417,.416,-1.932,.042,.158,.036,.016)
  }
  function spruce(x,y,z,h,color){
    plane('ink',color,x,y+h*.153,z,h*.058,h*.294)
    for(let j=0;j<3;j++){
      const base=y+(j*.218+.151)*h,w=h*(.313-j*.058)
      poly('ink',color,[[x-w,base,z],[x+w,base,z],[x,base+h*.413,z]])
    }
  }
  function pull(x,y,z){
    panel('hard',brick,x,y,z,.204,.069,.034,.008)
    for(const j of both)disc('metal',brass,x+.076*j,y,z+.021,.023,.049,14)
    M(polish,x,y+.009,z+.05,.183,.033,.038,.016)
    disc('metal',nickel,x+.056,y-.038,z+.022,.013,.019,10)
  }
  for(const s of both){
    side(s,X,0,0,()=>{
      const d=s*.531
      // Rolled coachline continues across the driver's half door.
      line('ink',brick,s*.422,.463,s*.422,1.044,.001,.009)
      line('ink',brick,s*.423,.463,s*.599,.463,.001,.009)
      line('ink',cream,s*1.148,.996,-s*1.576,1.015,.005,.058)
      line('ink',brass,s*1.148,.949,-s*1.576,.968,.006,.013)
      pull(s*.565,.885,.006)
      cone(d,.702,.005,.087)
      text(cream,'07',d,.548,.011,.071,.177)
      const trunk=-s*.668
      panel('paint',brick,trunk,1.317,.007,1.741,.563,.134,.021,10)
      panel('paint',mandarin,trunk,1.317,.02,1.705,.532,.109,.016,9)
      letter(trunk,1.314,.035,.638,.053)
      text(cream,'P I N E   P O S T',trunk,.902,.009,.066,.203)
      for(const j of both)line('ink',honey,trunk+j*.551,.902,trunk+j*.674,.902,.01,.015)
      // Stamp perforations, a little forest and a hand-painted cancellation.
      const stamp=s*.026
      panel('paint',cream,stamp,.646,.01,.369,.317,.024,.011)
      panel('paint',green,stamp,.646,.021,.326,.277,.018,.009)
      for(const j of both){
        for(let i=-3;i<=3;i++)disc('ink',flame,stamp+.046*i,.646+j*.161,.022,.009,.009,8)
        for(let i=-2;i<=2;i++)disc('ink',flame,stamp+j*.183,.646+.045*i,.022,.009,.009,8)
      }
      disc('ink',honey,stamp+.076,.711,.028,.036,.007,17)
      spruce(stamp-.077,.528,.035,.171,cream)
      spruce(stamp+.005,.528,.036,.231,cream)
      spruce(stamp+.093,.528,.037,.125,honey)
      for(let i=0;i<3;i++)for(let j=0;j<12;j++){
        const x=u=>stamp-s*(.152+.042*u),y=u=>.684-i*.047+.014*sin(u*.82)
        line('ink',cream,x(j),y(j),x(j+1),y(j+1),.039,.009)
      }
      // Three recessed intake louvres ahead of the rear panel.
      for(let i=0;i<3;i++){
        const x=-s*1.619,y=.556+i*.053
        panel('hard',brick,x,y,-.041,.123,.031,.015,.014)
        M(brass,x,y+.012,-.028,.109,.011,.021,.005)
      }
    })
  }

  // The rear is the player's principal view: one folding tailgate, smoked
  // split glass, brass fasteners, parcel slot and ruby beehive lamps.
  frame(0,0,back,0,0,0,()=>{
    panel('hard',pine,0,1.01,.005,1.199,1.223,.159,.077,12)
    panel('metal',brass,0,1.01,.019,1.173,1.197,.151,.019,12)
    panel('paint',flame,0,1.01,.031,1.149,1.174,.143,.014,12)
    panel('paint',mandarin,0,1.051,.042,1.063,.999,.113,.016,11)
    panel('paint',cream,0,1.333,.059,1.03,.403,.108,.024,10)
    for(const s of both){
      const x=s*.246,y=1.333
      panel('hard',pine,x,y,.076,.462,.339,.086,.02,9)
      panel('tint',lake,x,y,.088,.431,.304,.069,.015,10)
      panel('ink',teal,x,y+.071,.101,.389,.108,.044,.004)
      for(let i=0;i<2;i++)line('ink',i?ice:'#a6d2d6',x-.124+.061*i,y+.062,x-.068+.061*i,y-.049,.107,i?.008:.016)
      for(let j=0;j<3;j++)spruce(x+.014+j*.064,y-.129,.109,.103+j*.041,pine)
      // Hinges, pressed corner flutes and amber side markers.
      for(const h of [.609,1.079]){
        panel('metal',polish,s*.579,h,.047,.102,.058,.013,.025,5)
        bar('metal',brass,s*.585,h-.055,.068,s*.585,h+.055,.068,.017,10)
        for(const j of both)disc('satin',nickel,s*.58+j*.029,h,.063,.006,.014,8)
      }
      const u=s*.672
      panel('paint',brick,u,.783,-.011,.193,.512,.084,.087,10)
      panel('metal',polish,u,.783,.004,.168,.481,.078,.029,10)
      panel('hard',pine,u,.783,.021,.142,.457,.068,.018,9)
      for(const j of [-1,0,1]){
        const y=.783+.142*j,r=j===0?.067:.052
        disc('metal',brass,u,y,.04,r,.042,28)
        const key=j===1?'signal':j===0?'brake':'tint',col=j===1?orange:j===0?red:cream
        oval(key,col,u,y,.066,r*.814,r*.814,.04,22,12)
        rim('metal',polish,u,y,.067,r*.911,.006,24)
        for(const t of both)bar('ink',j===0?'#ff5c3b':cream,u-.029,y+.012*t,.097,u+.029,y+.012*t,.097,.002,6)
      }
      panel('metal',brass,u,1.467,-.002,.132,.089,.037,.043)
      oval('signal',orange,u,1.467,.016,.051,.031,.03,16,10)
    }
    M(polish,0,1.336,.105,.018,.321,.018,.007)
    bar('hard',black,.361,1.16,.139,.111,1.222,.139,.011,8)
    disc('metal',brass,.361,1.163,.139,.024,.021,14)
    letter(0,.935,.064,.491,-.037)
    panel('paint',cream,0,.653,.057,.636,.154,.069,.021)
    panel('paint',green,0,.653,.073,.604,.121,.054,.014)
    text(cream,'PINE POST',0,.653,.085,.062,.141)
    pull(0,.481,.048)
    for(const s of both){
      panel('metal',brass,s*.405,.631,.063,.115,.062,.026,.014)
      panel('hard',brick,s*.405,.631,.076,.086,.028,.013,.01)
      plane('ink',cream,s*.411,.493,.046,.169,.014)
    }
    panel('paint',brick,0,1.698,.008,.354,.07,.033,.023)
    panel('brake',red,0,1.698,.025,.302,.045,.021,.009)
    M(polish,0,.357,.006,1.692,.157,.184,.071)
    D(green,0,.369,.088,1.599,.072,.031,.015)
    for(const s of both){
      M(brass,s*.519,.369,.088,.067,.211,.101,.032)
      D(black,s*.519,.369,.139,.044,.154,.021,.009)
      panel('brake',red,s*.674,.371,.109,.152,.044,.022,.013)
    }
    plate(0,.341,.113)
  })

  // Fixed cream roof with removable ash slats and brass railings.
  const roofY=1.93
  for(const s of both){
    for(let i=0;i<2;i++)B(cream,s*(.411+i*.116),1.919,.318,.04,.023,2.184,.011)
    M(polish,s*.607,1.892,.295,.023,.039,2.308,.01)
  }
  const gear=kit(roofGear,mats)
  for(const s of both){
    gear.box('metal',brass,s*.547,1.979,.594,.041,.067,1.476,.016)
    for(const j of [-1,0,1]){
      gear.box('hard',pine,s*.547,1.941,.594+j*.633,.097,.039,.148,.012)
      gear.bar('metal',brass,s*.547,1.961,.594+j*.672,s*.547,2.125,.594+j*.672,.015)
    }
    gear.bar('metal',brass,s*.547,2.125,-.095,s*.547,2.125,1.283,.017,12)
    gear.bar('metal',brass,-.547,2.125,.594+s*.689,.547,2.125,.594+s*.689,.017,12)
  }
  for(let i=-4;i<=4;i++){
    gear.box('satin',i%2?'#cd8b4a':'#e3a461',0,1.989,.594+i*.154,1.061,.033,.117,.012)
    for(const s of both)gear.disc('metal',polish,s*.472,2.007,.594+i*.154,.009,.012,8,-half)
  }
  gear.end()
  // A small amber rotating beacon stays forward of the parcel footprint.
  disc('hard',green,0,1.959,-.626,.13,.074,32,-half)
  disc('metal',brass,0,1.986,-.626,.134,.026,32,-half)
  lathe('signal',orange,0,1.991,-.626,[[.104,0],[.104,.087],[.093,.129],[.067,.15],[0,.163]],28,-half)
  for(const s of both){
    bar('metal',brass,s*.11,1.987,-.626,s*.086,2.144,-.626,.005)
    disc('metal',polish,s*.453,1.908,-.603,.037,.046,14,-half)
    bar('metal',brass,s*.453,1.914,-.603,s*.453,1.982,-.671,.009)
    disc('metal',polish,s*.453,1.982,-.687,.068,.083,24)
    disc('hard',pine,s*.453,1.982,-.733,.057,.014,22)
    oval('head','#ffebad',s*.453,1.982,-.738,.047,.047,.019,18,10)
  }
  disc('metal',brass,0,2.146,-.626,.087,.011,28,-half)
  k.end()
  function update(dt=0,{speed=0,steer=0,lights=false,time=0,braking=0}={}){
    for(const {wheel,pivot,front} of rotors){
      wheel.rotation.x-=speed*dt/R
      if(front)pivot.rotation.y=-steer*.39
    }
    mats.brake.emissiveIntensity=braking?1.83:lights?.51:.126
    mats.signal.emissiveIntensity=lights?.27+1.67*Math.pow(.5+.5*cos(time*8),4):.089
    mats.head.emissiveIntensity=lights?1.69:.296
  }
  update()
  return {root,roofY,roofGear,update}
}
