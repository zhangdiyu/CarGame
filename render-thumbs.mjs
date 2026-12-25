// Run with node render-thumbs.mjs. No browser, game canvas or external
// art is needed. The PNGs are generated directly from the playable models.
import * as T from 'three'
import {deflateSync,crc32} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fleet,makeFleet} from './src/fleet.js'
import {american,makeUSA} from './src/american.js'
import {chinese,makeCN} from './src/chinese.js'
import {machines,makeMachine} from './src/machines.js'
import {courier,makeCourier} from './src/courier.js'

const out=new URL('./assets/thumbs/',import.meta.url)
mkdirSync(out,{recursive:true})
const width=300,height=165,ss=3,W=width*ss,H=height*ss
const depth=new Float32Array(W*H),pixels=new Float32Array(W*H*4)
const {min,max,sqrt,floor,ceil}=Math
const timer=performance.now()
function int(n){
  const b=Buffer.alloc(4);b.writeUInt32BE(n);return b
}
function chunk(id,data){
  const block=Buffer.concat([Buffer.from(id),data])
  return Buffer.concat([int(data.length),block,int(crc32(block))])
}
function png(bytes){
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',Buffer.concat([int(width),int(height),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(bytes,{level:6})),chunk('IEND',Buffer.alloc(0))
  ])
}

// Use straight alpha only at output. Filtering premultiplied colours
// avoids fringes on both dark and light collection backgrounds.
function finish(scale){
  const bytes=Buffer.alloc(height*(width*4+1))
  let j=0
  const offsets=[-6,6,-6*W,6*W,15*W,16,-16,-15*W,11*W-11,11*W+11,-11*W-11,-11*W+11]
  for(let y=0;y<height;y++){
    j++
    for(let x=0;x<width;x++,j+=4){
      let r=0,g=0,b=0,a=0
      for(let dy=0;dy<ss;dy++)for(let dx=0;dx<ss;dx++){
        const i=(y*ss+dy)*W+x*ss+dx,p=i*4
        if(!pixels[p+3])continue
        // Short-range depth occlusion, especially around the wheel arches.
        let k=1
        for(const off of offsets){
          const dz=depth[i+off]-depth[i]
          if(dz>.052&&dz<.5)k-=.023*(1-1.72*dz)
        }
        r+=pixels[p]*k;g+=pixels[p+1]*k;b+=pixels[p+2]*k;a+=pixels[p+3]
      }
      if(!a)continue
      bytes[j]=min(255,r/a+.5);bytes[j+1]=min(255,g/a+.5);bytes[j+2]=min(255,b/a+.5)
      bytes[j+3]=min(255,255*a/(ss*ss)+.5)
    }
  }
  return png(bytes)
}

function raster(v,i,j,k,alpha){
  const x=v[i],y=v[i+1],bx=v[j]-x,by=v[j+1]-y,cx=v[k]-x,cy=v[k+1]-y
  const area=bx*cy-by*cx
  if(Math.abs(area)<.00001)return
  const x0=ceil(min(x,v[j],v[k])),x1=floor(max(x,v[j],v[k]))
  const y0=ceil(min(y,v[j+1],v[k+1])),y1=floor(max(y,v[j+1],v[k+1]))
  if(x0>x1||y0>y1)return
  const ux=cy/area,uy=-cx/area,vx=-by/area,vy=bx/area
  for(let py=y0;py<=y1;py++){
    let u=ux*(x0-x)+uy*(py-y),w=vx*(x0-x)+vy*(py-y)
    for(let px=x0;px<=x1;px++,u+=ux,w+=vx){
      const t=1-u-w
      if(u<0||w<0||t<0)continue
      const d=t*v[i+2]+u*v[j+2]+w*v[k+2],idx=py*W+px
      if(depth[idx]>=d)continue
      depth[idx]=d
      const o=idx*4
      for(let n=0;n<3;n++)pixels[o+n]=(1-alpha)*pixels[o+n]+alpha*(t*v[i+3+n]+u*v[j+3+n]+w*v[k+3+n])
      pixels[o+3]=alpha+(1-alpha)*pixels[o+3]
    }
  }
}

const vec=(x,y,z)=>new T.Vector3(x,y,z)
const key=vec(-.45,.86,-.32).normalize(),fill=vec(.18,.41,-.92).normalize()
const edge=vec(-.36,.57,.855).normalize()
const gamma=x=>min(267,255*(x<.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055))
function modelImage(spec,make){
  depth.fill(-Infinity);pixels.fill(0)
  const {root,update}=make(spec)
  update(0,{time:0,speed:0,steer:0,blade:.18,boom:.46,stick:.62,curl:.46,lights:false})
  root.updateMatrixWorld(true)
  const dig=spec.type==='digger'
  const eye=vec(dig?-.94:-.823,dig?.264:.325,dig?-.376:-.577).normalize()
  const right=vec(0,1,0).cross(eye).normalize(),up=eye.clone().cross(right)
  const gloss=key.clone().add(eye).normalize(),strip=edge.clone().add(eye).normalize()
  const p=vec(),n=vec(),norm=new T.Matrix3(),sets=[]
  let left=Infinity,rightX=-Infinity,bottom=Infinity,top=-Infinity
  function project(mesh,matrix){
    const {geometry:g,material:m}=mesh
    const {position,normal,color}=g.attributes
    const verts=new Float32Array(position.count*6)
    const reflect=m.metalness||0,rough=m.roughness??.6
    const emission=m.emissiveIntensity||0
    const er=(m.emissive?.r||0)*emission,eg=(m.emissive?.g||0)*emission,eb=(m.emissive?.b||0)*emission
    norm.getNormalMatrix(matrix)
    for(let i=0,j=0;i<position.count;i++,j+=6){
      p.fromBufferAttribute(position,i).applyMatrix4(matrix)
      n.fromBufferAttribute(normal,i).applyNormalMatrix(norm)
      const x=right.dot(p),y=up.dot(p)
      left=min(left,x);rightX=max(rightX,x);bottom=min(bottom,y);top=max(top,y)
      verts[j]=x;verts[j+1]=y;verts[j+2]=p.dot(eye)
      if(n.dot(eye)<0)n.negate()
      const diffuse=.365+.68*max(0,key.dot(n))+.214*max(0,fill.dot(n))+.14*n.y
      const reflected=.18*max(0,edge.dot(n))
      const specular=((1-rough)*.247+reflect*.36)*(
        Math.pow(max(0,n.dot(gloss)),47)+1.14*Math.pow(max(0,n.dot(strip)),32))
      const light=m.isMeshBasicMaterial?1:(diffuse+reflected)*min(1,.62+p.y*.62)
      const white=specular+reflect*.063*max(0,n.y+.44)
      verts[j+3]=gamma(m.color.r*(color?color.getX(i):1)*light*1.04+white+er)
      verts[j+4]=gamma(m.color.g*(color?color.getY(i):1)*light+white+eg)
      verts[j+5]=gamma(m.color.b*(color?color.getZ(i):1)*(light*.969+.041)+white*1.06+eb)
    }
    sets.push({verts,indices:g.index?.array,opacity:m.opacity})
  }
  root.traverseVisible(mesh=>{
    if(mesh.isInstancedMesh){
      const M=new T.Matrix4()
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,M);M.premultiply(mesh.matrixWorld)
        project(mesh,M)
      }
    }else if(mesh.isMesh)project(mesh,mesh.matrixWorld)
  })
  const scale=min((W-30)/(rightX-left),(H-24)/(top-bottom))
  if(!Number.isFinite(scale))throw Error('Invalid bounds '+spec.id)
  const dx=(W-1-scale*(left+rightX))*.5,dy=(H-1+scale*(top+bottom))*.5
  sets.sort((a,b)=>b.opacity-a.opacity)
  for(const {verts:v,indices,opacity} of sets){
    for(let i=0;i<v.length;i+=6){v[i]=v[i]*scale+dx;v[i+1]=dy-v[i+1]*scale}
    if(indices)for(let i=0;i<indices.length;i+=3)raster(v,indices[i]*6,indices[i+1]*6,indices[i+2]*6,opacity)
    else for(let i=0;i<v.length;i+=18)raster(v,i,i+6,i+12,opacity)
  }
  return finish(scale)
}
const ids=new Set()
for(const [family,build] of [[american,makeUSA],[chinese,makeCN],[fleet,makeFleet],[machines,makeMachine],[[courier],makeCourier]]){
  for(const spec of family){
    if(ids.has(spec.id))throw Error('Duplicate vehicle ID '+spec.id)
    ids.add(spec.id)
    writeFileSync(new URL(spec.id+'.png',out),modelImage(spec,build))
  }
}
console.log(ids.size+' thumbnails rendered in '+((performance.now()-timer)/1000).toFixed(2)+'s')
