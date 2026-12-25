import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI,abs,pow}=Math,tau=2*PI,H=PI/2
const V=(...p)=>new T.Vector3(...p),sides=[-1,1]
const coal=0x202738,iron=0x465363,zinc=0x9cacbc,steel=0xd2e0e6,black=0x171a20
const red=0xe43527,snow=0xfffaec,gold=0xffb620,ochre=0xef9212
function seeded(seed){
  let n=seed>>>0
  return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296)
}

// Combine stationary details by finish so fasteners and reflectors add no draw calls.
function workshop(name){
  const root=new T.Group(),batches=new Map()
  root.name=name
  const finishes={
    enamel:{roughness:.32,metalness:.21},alloy:{roughness:.29,metalness:.66},
    rubber:{roughness:.87},wood:{roughness:.93},stone:{roughness:.99},
    ember:{roughness:.87,emissive:0xd63909,emissiveIntensity:.63},
    tape:{roughness:.19,metalness:.19,emissive:0x561d0b,emissiveIntensity:.21}
  }
  function add(geometry,c,x,y,z,rx=0,ry=0,rz=0,finish){
    finish??=[iron,zinc,steel].includes(c)?'alloy':c===black?'rubber':'enamel'
    if(!batches.has(finish))batches.set(finish,[])
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.deleteAttribute('uv')
    if(c!==null){
      const C=new T.Color(c),rgb=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<rgb.length;i+=3)C.toArray(rgb,i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3))
    }
    const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
    batches.get(finish).push(g.applyMatrix4(mat.setPosition(x,y,z)))
    if(g!==geometry)geometry.dispose()
  }
  function box(c,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0,finish){
    add(r?new RoundedBoxGeometry(w,h,d,r>.045?2:1,r):new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz,finish)
  }
  function cyl(c,x,y,z,r,h,axis='y',n=16,finish){
    add(new T.CylinderGeometry(r,r,h,n),c,x,y,z,axis==='z'?H:0,0,axis==='x'?H:0,finish)
  }
  function rod(c,a,b,r,n=10,finish){
    const u=V(...a),v=V(...b),mid=u.clone().lerp(v,.5)
    const g=new T.CylinderGeometry(r,r,u.distanceTo(v),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.sub(u).normalize()))
    add(g,c,...mid,0,0,0,finish)
  }
  function finish(){
    for(const [key,batch] of batches){
      const geo=mergeGeometries(batch)
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({...finishes[key],vertexColors:true}))
      mesh.castShadow=mesh.receiveShadow=true
      root.add(mesh)
      batch.forEach(g=>g.dispose())
    }
    return root
  }
  return {box,cyl,rod,add,finish}
}

export function jobCart(){
  const {box,cyl,rod,add,finish}=workshop('Contractor dump trailer')
  // Recessed floor. Keep the interior free for the mission's changing soil fill.
  box(iron,0,.527,0,1.63,.099,2.25,.025)
  box(ochre,0,.594,0,1.944,.085,2.287,.025)
  box(0xb56d20,0,.639,0,1.868,.012,2.199)
  for(let i=-4;i<=4;i++)box(0xd18a30,i*.19,.649,0,.036,.011,2.153)
  for(const z of [-.619,0,.619]){
    cyl(coal,0,.287,z,.061,1.89,'x')
    for(const s of sides){
      const x=.896*s
      // Molded sidewall, alternating directional tread, dished rims and lug nuts.
      cyl(black,x,.288,z,.255,.317,'x',32)
      add(new T.TorusGeometry(.199,.066,8,30),black,x+s*.102,.288,z,0,H)
      for(let i=0;i<22;i++){
        const a=tau*i/22
        for(const row of sides){
          const g=new T.BoxGeometry(.164,.035,.052)
          g.rotateY(row*.266).rotateX(a)
          add(g,0x2a2f37,x+row*.078,.288+.269*cos(a),z+.269*sin(a),0,0,0,'rubber')
        }
      }
      cyl(zinc,x+s*.159,.288,z,.153,.039,'x',28)
      cyl(iron,x+s*.182,.288,z,.116,.028,'x',24)
      cyl(gold,x+s*.203,.288,z,.068,.047,'x',20)
      cyl(steel,x+s*.232,.288,z,.036,.016,'x',8)
      for(let j=0;j<6;j++){
        const a=j*PI/3
        cyl(steel,x+s*.199,.288+.089*cos(a),z+.089*sin(a),.014,.018,'x',6)
      }
      for(let k=0;k<3;k++)box(iron,s*.635,.369+k*.021,z,.112,.019,.41+k*.068)
    }
  }
  for(const s of sides){
    const x=s*.941
    box(coal,s*.611,.454,0,.097,.131,2.279,.016)
    box(gold,x,.839,0,.067,.475,2.31,.024)
    box(ochre,x,.619,0,.124,.086,2.328,.011)
    box(iron,x,1.077,0,.124,.06,2.336,.024)
    rod(steel,[x,1.106,-1.143],[x,1.106,1.143],.014)
    for(let j=-3;j<=3;j++){
      const z=j*.369
      box(ochre,s*.98,.849,z,.042,.388,.087,.015)
      box(gold,s*1.004,.845,z,.019,.376,.054)
      for(const y of [.717,.995])cyl(steel,s*1.019,y,z,.012,.014,'x',6)
    }
    box(iron,s*.995,.65,0,.025,.085,2.306)
    for(let j=0;j<12;j++)box(j%2?red:snow,s*1.012,.652,(j-5.5)*.188,.014,.056,.179,0,0,0,0,'tape')
    box(black,s*.88,.302,.953,.354,.457,.038,.014,.046)
    box(zinc,s*.88,.121,.982,.329,.036,.01)
    box(ochre,0,.852,s*1.115,1.872,.445,.078,.019)
    box(iron,0,1.075,s*1.13,1.915,.064,.074,.019)
    for(const y of [.689,.974])box(gold,0,y,s*1.158,1.799,.052,.029)
    // A-frame tongue and drawbar eye, folded close to the headboard.
    rod(iron,[s*.603,.432,-.771],[0,.432,-1.421],.058,8)
    rod(zinc,[s*.325,.439,-1.08],[0,.439,-1.08],.038,8)
    const gate=s*.451
    box(gold,gate,.839,1.164,.869,.305,.035,.014)
    for(let i=-2;i<=2;i++)box(ochre,gate+i*.143,.839,1.186,.059,.272,.018)
    cyl(iron,s*.797,.964,1.195,.043,.176,'x')
    cyl(steel,s*.797,.964,1.195,.029,.237,'x')
    box(iron,s*.808,.598,1.159,.31,.126,.064,.02)
    box(red,s*.841,.598,1.199,.152,.075,.025,.012,0,0,0,'tape')
    box(snow,s*.721,.598,1.199,.056,.075,.025,.012,0,0,0,'tape')
    cyl(iron,s*.122,.852,1.197,.018,.356)
    for(const y of [.727,.966])box(zinc,s*.122,y,1.201,.069,.032,.047)
    rod(steel,[s*.122,.838,1.223],[s*.29,.771,1.223],.014)
  }
  cyl(zinc,0,.429,-1.374,.072,.203,'z')
  add(new T.TorusGeometry(.073,.029,8,24),iron,0,.429,-1.531,H)
  return finish()
}

// A seeded, continuous multi-scale rock surface. Welded topology keeps grain,
// veins and the normals continuous across the original icosahedron seams.
function stone(seed,detail,smoked=false){
  const g=new T.IcosahedronGeometry(1,detail)
  g.deleteAttribute('uv');g.deleteAttribute('normal')
  const geo=mergeVertices(g),pos=geo.attributes.position
  g.dispose()
  const colors=new Float32Array(pos.count*3)
  const rand=seeded(7041+seed*997),a=rand()*tau,b=rand()*tau,c=rand()*tau
  const base=new T.Color(smoked?0x665f58:[0x928377,0xb28562,0x7a7b80][seed%3])
  const moss=new T.Color(0x707441),vein=new T.Color(0xd5c4a7),shade=new T.Color()
  const noise=(x,y,z)=>.33*(sin(x+a+sin(y+b))+sin(y+c+cos(z-b))+cos(z+a+sin(x-c)))
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const broad=noise(x*3,y*3,z*3),chips=noise(x*10,y*10,z*10)
    const grain=noise(x*38,y*38,z*38)
    const r=1+.159*broad+.049*chips+.023*grain
    const blunt=n=>Math.sign(n)*pow(abs(n),.849)
    pos.setXYZ(i,blunt(x)*r+.057*y,blunt(y)*r,blunt(z)*r-.044*x)
    const seam=abs(sin(5*y+2*x-z+chips*.48+a))
    shade.copy(base).multiplyScalar(1.03+grain*.32+chips*.24+broad*.19+rand()*.23)
    if(!smoked){
      shade.lerp(vein,Math.max(0,.16-seam)*2.25)
      shade.lerp(moss,Math.min(.68,Math.max(0,broad+.36*grain-.23*y-.3)))
    }
    shade.multiplyScalar(.87+.19*y).toArray(colors,i*3)
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.computeBoundingBox()
  const size=geo.boundingBox.getSize(V()),center=geo.boundingBox.getCenter(V())
  geo.translate(-center.x,-center.y,-center.z)
  geo.scale(1.2/size.x,1.1/size.y,1.16/size.z)
  geo.translate(0,.01,0)
  geo.computeVertexNormals()
  return geo
}
export function jobRocks(i=0){
  const {add,finish}=workshop('River boulder')
  add(stone(Math.abs(i|0),24),null,0,0,0,0,0,0,'stone')
  return finish()
}

export function jobLogs(){
  const {add,rod,finish}=workshop('Stone fire ring')
  const rand=seeded(263)
  for(let i=0;i<13;i++){
    const a=i*tau/13
    const g=stone(70+i,4,true)
    g.scale(.368+rand()*.082,.23+rand()*.099,.295+rand()*.055)
    add(g,null,1.012*sin(a),.112,1.012*cos(a),rand()*.26,a,0,'stone')
  }
  add(new T.CylinderGeometry(.878,.934,.083,36),0x382e2b,0,.022,0,0,0,0,'wood')
  for(let i=0;i<76;i++){
    const a=i*2.39996,r=.81*Math.sqrt(rand()),s=.036+rand()*.076
    const live=i%3===0
    add(new T.IcosahedronGeometry(s,0).scale(1.32,.62,1),live?0xfc5c17:0x4a3d37,r*sin(a),.078,r*cos(a),a,r,a,live?'ember':'wood')
  }
  // Saw cuts, off-center growth rings, radial checks and ridges in the bark.
  for(let i=0;i<4;i++){
    const a=.36+(i>>1)*H+(rand()-.5)*.153
    const h=i<2?.216:.467,L=.726+rand()*.065,r=.141+rand()*.014
    const shift=(i%2?1:-1)*.253
    const x=cos(a)*shift,z=-sin(a)*shift
    const along=(u,v,w)=>[x+u*cos(a)+w*sin(a),h+v,z-u*sin(a)+w*cos(a)]
    const wood=(g,col,u,v,w)=>add(g,col,...along(u,v,w),0,a,0,'wood')
    const bark=new T.CylinderGeometry(r*.94,r,L*2,24,7,true).rotateX(H)
    const p=bark.attributes.position,rgb=new Float32Array(p.count*3)
    const barkColor=new T.Color()
    for(let k=0;k<p.count;k++){
      const u=p.getX(k),v=p.getY(k),w=p.getZ(k)
      const grain=sin(11*Math.atan2(u,v)+.88*w)
      const taper=.996+.04*grain+.019*sin(w*14)
      p.setXYZ(k,u*taper,v*taper,w)
      barkColor.set(0x804526).lerp(new T.Color(0x251e22),Math.max(0,.95-abs(w)*1.8))
      barkColor.multiplyScalar(.9+.31*grain+.26*rand()).toArray(rgb,k*3)
    }
    bark.setAttribute('color',new T.BufferAttribute(rgb,3))
    bark.computeVertexNormals()
    wood(bark,null,0,0,0)
    for(let j=0;j<13;j++){
      const angle=j*tau/13,ridge=r*(.934+.064*rand())
      for(const s of sides){
        rod(j%2?0x623426:0x3c251b,along(ridge*cos(angle),ridge*sin(angle),s*(.197+rand()*.223)),along(ridge*cos(angle+.11),ridge*sin(angle+.11),s*(L-.036)),.006+rand()*.008,5,'wood')
      }
    }
    for(const s of sides){
      wood(new T.CylinderGeometry(r*.985,r*.985,.031,24).rotateX(H),0x482719,0,0,s*(L-.009))
      wood(new T.CylinderGeometry(r*.871,r*.871,.01,24).rotateX(H),0xd69759,0,0,s*(L+.008))
      for(let k=1;k<=5;k++){
        const ring=new T.TorusGeometry(r*.154*k,.003,4,18).scale(.924,1,1)
        wood(ring,k%2?0xb66b36:0xc38243,.009,.003,s*(L+.013))
      }
      const cut=rand()*tau
      rod(0x694125,along(.058*cos(cut),.058*sin(cut),s*(L+.015)),along(.129*cos(cut+.13),.129*sin(cut+.13),s*(L+.015)),.004,5,'wood')
    }
  }
  return finish()
}

export function jobKit(){
  const {box,cyl,rod,finish}=workshop('First aid case')
  box(snow,0,.302,0,1.018,.555,.61,.085)
  box(red,0,.591,0,1.029,.061,.622,.029)
  box(snow,0,.697,0,1.027,.187,.625,.074)
  box(coal,0,.562,0,1.025,.014,.616,.006)
  for(const s of sides){
    box(coal,s*.377,.028,0,.163,.056,.432,.022)
    box(red,s*.513,.321,0,.015,.248,.078,.007)
    box(red,s*.513,.321,0,.015,.078,.248,.007)
    box(red,0,.315,s*.308,.126,.404,.016,.007)
    box(red,0,.315,s*.308,.398,.127,.016,.007)
    box(iron,s*.343,.575,.308,.118,.167,.025,.012)
    box(zinc,s*.343,.584,.326,.098,.101,.022,.011)
    cyl(steel,s*.343,.623,.343,.018,.114,'x')
    box(coal,s*.343,.56,.339,.068,.026,.008)
    for(const side of sides){
      cyl(steel,s*.343+.036*side,.512,.326,.009,.014,'z',6)
      cyl(steel,s*.343+.036*side,.646,.326,.009,.014,'z',6)
      cyl(zinc,s*.199,.831,side*.071,.017,.01,'z',6)
    }
    cyl(zinc,s*.343,.583,-.318,.031,.175,'x')
    cyl(iron,s*.343,.583,-.318,.034,.072,'x')
    box(iron,s*.199,.799,0,.101,.042,.148,.019)
    cyl(steel,s*.199,.831,0,.026,.139,'z')
    rod(coal,[s*.199,.83,0],[s*.171,.918,0],.029)
    for(let j=0;j<3;j++)box(0xe8dec8,s*.394,.29-.055*j,.304,.123,.023,.015,.007)
  }
  box(coal,0,.919,0,.381,.073,.096,.035)
  for(let i=-4;i<=4;i++)box(iron,i*.031,.924,0,.013,.072,.098,.006)
  return finish()
}
