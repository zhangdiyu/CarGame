import * as T from 'three'

const {abs, min, max, cos, sin, hypot, floor, PI} = Math
const clamp = t => min(1,max(0,t))
const smooth = t => (t=clamp(t),t*t*(3-2*t))
const mix = (a,b,t) => a+(b-a)*t

// A small linear-space sand grain tile. Use the same scalar detail as a
// bump field so the pinprick highlights follow the light, even offline.
function grainMap(rand) {
  const n=256, data=new Uint8Array(n*n*4)
  for(let i=0;i<data.length;i+=4){
    const grit=rand()
    const light=grit<.019 ? 69+94*rand() : grit>.967 ? 255 : 182+71*rand()
    data[i]=light
    data[i+1]=light*(.95+.05*rand())
    data[i+2]=light*(.89+.11*rand())
    data[i+3]=255
  }
  const map=new T.DataTexture(data,n,n,T.RGBAFormat)
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function sandbank(seed=42) {
  let state=seed|0
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const group=new T.Group()
  group.name='sandbank'
  const field=Float32Array.from({length:4096},()=>rand()*2-1)
  const lattice=(x,z)=>field[(x&63)+64*(z&63)]
  function noise(x,z){
    const i=floor(x),j=floor(z),u=smooth(x-i),v=smooth(z-j)
    return mix(mix(lattice(i,j),lattice(i+1,j),u),mix(lattice(i,j+1),lattice(i+1,j+1),u),v)
  }
  function mesh(name,geometry,material){
    const obj=new T.Mesh(geometry,material)
    obj.name=name
    obj.castShadow=obj.receiveShadow=true
    group.add(obj)
    return obj
  }
  // Map a jittered square lattice onto a disk. Unlike a radial fan, this
  // keeps enough vertices on the outer slopes to resolve a bucket scrape.
  const cells=74, row=cells+1, count=row*row
  const p=new Float32Array(count*3), colors=new Float32Array(count*3)
  const uv=new Float32Array(count*2), indices=[]
  const dune=new T.Color(0xe8b566), quartz=new T.Color(0xffdb91)
  const ochre=new T.Color(0xba7835), c=new T.Color()
  const phase=rand()*2*PI
  // At a warped grid corner choose the diagonal with two upward faces.
  const area=(a,b,c)=>(p[b*3+2]-p[a*3+2])*(p[c*3]-p[a*3])-
    (p[b*3]-p[a*3])*(p[c*3+2]-p[a*3+2])
  let peak=0
  for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++){
    const k=j*row+i, edge=!i||!j||i===cells||j===cells
    const u=2*(i+(edge?0:(rand()-.5)*.286))/cells-1
    const v=2*(j+(edge?0:(rand()-.5)*.286))/cells-1
    const horizontal=abs(u)>abs(v)
    const radius=horizontal?u:v
    const angle=radius===0?0:horizontal?PI*.25*v/u:PI*.5-PI*.25*u/v
    const a=radius*cos(angle),b=radius*sin(angle)
    const r=abs(radius),t=Math.atan2(b,a)
    const outline=1+.045*sin(3*t+phase)+.026*sin(7*t-phase)+.015*cos(11*t+phase)
    const x=a*1.72*outline-.135*(1-r*r), z=b*1.5*outline-.074*(1-r*r)
    const coarse=noise(x*2.17,z*2.17), fine=noise(x*8.1,z*8.1)
    const slope=1.11*(1-r**1.23)
    const wash=r*(.035*sin(t*9+coarse)+.019*cos(t*14-phase))+.068*coarse+.026*fine
    const y=edge?-.041:max(-.017,slope+wash*smooth((1-r)*7)+.026*(rand()-.5)-.019)
    p[k*3]=x;p[k*3+1]=y;p[k*3+2]=z
    peak=max(peak,y)
    uv[k*2]=x*.94+coarse*.022;uv[k*2+1]=z*.94+fine*.008
    const strata=noise(x*3.1+1.4,y*8.7+z*1.86)
    c.copy(dune).lerp(quartz,clamp(.22+.23*strata+.17*coarse+.19*y))
      .lerp(ochre,.32*smooth((r-.78)/.22)+.21*max(0,-fine))
      .multiplyScalar(.925+rand()*.144+fine*.044).toArray(colors,k*3)
    if(i&&j){
      const l=k-row-1
      const first=min(area(l,l+row,k),area(l,k,l+1))
      const second=min(area(l,l+row,l+1),area(l+1,l+row,k))
      if(first>=second)indices.push(l,l+row,k,l,k,l+1)
      else indices.push(l,l+row,l+1,l+1,l+row,k)
    }
  }
  for(let k=1;k<p.length;k+=3)p[k]*=1.08/peak
  const original=p.slice(), dry=colors.slice()
  const bank=new T.BufferGeometry()
  const dynamic=a=>new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage)
  bank.setAttribute('position',dynamic(p))
  bank.setAttribute('color',dynamic(colors))
  bank.setAttribute('uv',new T.BufferAttribute(uv,2))
  bank.setIndex(indices)
  bank.computeVertexNormals()
  const grain=grainMap(rand)
  mesh('sand',bank,new T.MeshStandardMaterial({
    vertexColors:true,map:grain,bumpMap:grain,bumpScale:.0037,roughness:.91
  }))

  // Each clast has its own random distortion and mineral tint, but all
  // clasts are drawn as one mesh. Attach their bases to actual triangles.
  const chip=new T.IcosahedronGeometry(1,0), stone=new T.IcosahedronGeometry(1,1)
  const chips=[],rgb=[],anchors=[]
  const minerals=[0x8e7763,0xa58c72,0xc7aa7c,0xd3a06a,0x766b60,0xe8cb9e,0xc69760]
  const v=new T.Vector3(), norm=new T.Vector3()
  for(let j=0;j<154;j++){
    const large=j<14
    const attr=(large?stone:chip).attributes.position
    const index=3*floor(rand()*(indices.length/3))
    const a=indices[index]*3,b=indices[index+1]*3,d=indices[index+2]*3
    const x=(p[a]+p[b]+p[d])/3,z=(p[a+2]+p[b+2]+p[d+2])/3
    const y=(p[a+1]+p[b+1]+p[d+1])/3
    const radius=(large?.045+.062*rand():.009+.036*rand()**2)*(.85+.21*(1-y))
    const yaw=rand()*PI*2, distortion=rand()*12
    const scale=new T.Vector3(radius,radius*(.44+.38*rand()),radius*(.53+.47*rand()))
    const rotation=new T.Euler(rand()-.5,yaw,rand()-.5)
    const base=new T.Color(minerals[floor(rand()*minerals.length)])
    anchors.push({a,b,d,y,offset:chips.length,length:3*attr.count})
    for(let i=0;i<attr.count;i++){
      v.fromBufferAttribute(attr,i)
      const warp=1+.145*sin(5*v.x+distortion)*cos(3.4*v.z+v.y)
      v.multiply(scale).multiplyScalar(warp).applyEuler(rotation)
      chips.push(x+v.x,y+.057*radius+v.y,z+v.z)
      c.copy(base).multiplyScalar(.83+.15*v.y/radius+.13*warp).toArray(rgb,rgb.length)
    }
  }
  chip.dispose();stone.dispose()
  const rocks=new T.BufferGeometry()
  const rest=new Float32Array(chips), moved=rest.slice()
  rocks.setAttribute('position',dynamic(moved))
  rocks.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  rocks.computeVertexNormals()
  // Soften the facet boundaries without rounding away the fracture planes.
  for(const {offset,length,a,b,d,y} of anchors){
    const x=(p[a]+p[b]+p[d])/3,z=(p[a+2]+p[b+2]+p[d+2])/3
    const n=rocks.attributes.normal
    for(let k=offset;k<offset+length;k+=3){
      v.set(rest[k]-x,rest[k+1]-y,rest[k+2]-z).normalize()
      norm.fromBufferAttribute(n,k/3).lerp(v,.41).normalize()
      n.setXYZ(k/3,norm.x,norm.y,norm.z)
    }
  }
  mesh('pebbles',rocks,new T.MeshStandardMaterial({vertexColors:true,roughness:.83}))

  function refresh(){
    for(const {a,b,d,y,offset,length} of anchors){
      const dy=(p[a+1]+p[b+1]+p[d+1])/3-y
      for(let i=offset+1;i<offset+length;i+=3)moved[i]=rest[i]+dy
    }
    bank.attributes.color.needsUpdate=true
    bank.computeVertexNormals()
    for(const geometry of [bank,rocks]){
      geometry.attributes.position.needsUpdate=true
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
    }
  }
  let cuts=0
  group.userData.dig=(x=0,z=0)=>{
    if(!Number.isFinite(x)||!Number.isFinite(z))return
    // The tip may have curled toward the cab by the time the load registers.
    // Keep the bite on the near slope, extending out of the pile toward +Z.
    const k=max(1,hypot(x/1.16,z/1.09))
    x/=k;z=min(z/k,.69)
    const width=cuts?.59:.48
    const depth=cuts?.365:.476
    for(let i=0;i<p.length;i+=3){
      if(original[i+1]<=.003)continue
      const dz=p[i+2]-z
      const dx=p[i]-x+.029*sin(4.2*dz+phase)
      const u=abs(dx)/(width+.088*clamp(dz))
      const length=smooth((dz+.385)/.48)*smooth((1.65-dz)/.788)
      if(!length||u>1.39)continue
      const scoop=(1-smooth((u-.43)/.63))*(1-.18*u*u)
      const teeth=.048*(.5+.5*cos(2*PI*dx/.171))
      const berm=.068*max(0,1-((u-1.085)/.291)**2)**2
      const removed=length*scoop*(depth+teeth)
      const before=p[i+1]
      p[i+1]=max(.007,before-removed+length*berm)
      const shade=clamp((original[i+1]-p[i+1])*2.62)
      colors[i]=dry[i]*(1-shade*.324)
      colors[i+1]=dry[i+1]*(1-shade*.397)
      colors[i+2]=dry[i+2]*(1-shade*.418)
    }
    cuts++
    refresh()
  }
  group.userData.restore=()=>{
    cuts=0
    p.set(original);colors.set(dry)
    refresh()
  }
  return group
}
