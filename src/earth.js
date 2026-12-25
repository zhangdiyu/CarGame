// Dry granular soil. World units are metres, seconds and cubic metres.
// Each cell owns a column above an immovable base. A cut transfers its volume
// to a tool or another column. Steep faces yield by downhill frictional flow.
import * as T from 'three'
import {tex} from './natural.js'
const {min,max,abs,floor,ceil,sqrt,sin,cos,hypot}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const slope=Math.tan(34*Math.PI/180)
const vec=()=>new T.Vector3()
const empty=()=>[Infinity,Infinity,-Infinity,-Infinity]
function include(r,i,j){
 r[0]=min(r[0],i);r[1]=min(r[1],j);r[2]=max(r[2],i);r[3]=max(r[3],j)
}

export function sandMaterial(tint=0xf0e4d2,wind=false){
 const mat=new T.MeshStandardMaterial({color:tint,vertexColors:true,roughness:.94,metalness:0,side:T.DoubleSide})
 if(wind){
   mat.color.setRGB(1.29,1.024,.72)
   // Forward-facing sand already receives directional lighting. Rasterising
   // this same side into a wide shadow map creates large interference bands.
   mat.shadowSide=T.BackSide
 }
 if(tex.sand){
   mat.map=tex.sand
   if(!wind){mat.bumpMap=tex.sand;mat.bumpScale=.006}
   mat.customProgramCacheKey=()=>wind?'aeolian':'loose'
   // Break the repeat on the large slopes, with a finer layer of mineral grit.
   mat.onBeforeCompile=shader=>{
     if(wind)shader.vertexShader=shader.vertexShader
       .replace('#include <common>','#include <common>\n varying vec3 duneWorld; varying vec3 duneNormal;')
       .replace('#include <begin_vertex>','#include <begin_vertex>\n duneWorld=(modelMatrix*vec4(position,1.)).xyz; duneNormal=normalize(mat3(modelMatrix)*normal);')
     if(wind)shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
       #include <common>
       varying vec3 duneWorld; varying vec3 duneNormal;
       uniform vec3 desertSun; uniform vec4 rigPose;
       float quartz(vec2 p){
         vec3 z=fract(p.xyx*vec3(.1031,.103,.0973));
         z+=dot(z,z.yzx+33.33); return fract((z.x+z.y)*z.z);
       }
       float sandNoise(vec2 p){
         vec2 k=floor(p),t=fract(p);
         t=t*t*(3.-2.*t);
         return mix(mix(quartz(k),quartz(k+vec2(1,0)),t.x),
                    mix(quartz(k+vec2(0,1)),quartz(k+1.),t.x),t.y);
       }
     `)
     if(wind){
       // Oren–Nayar rough diffuse response for quartz grains. Leave the
       // dielectric specular lobe to Three's microfacet BRDF.
       const physical=T.ShaderChunk.lights_physical_pars_fragment.replace(
         'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',`
         float nv=max(.001,dot(geometryNormal,geometryViewDir));
         float tangent=max(0.,dot(directLight.direction,geometryViewDir)-dotNL*nv);
         float retro=tangent/max(.18,max(dotNL,nv));
         reflectedLight.directDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor)*(.803+.316*min(1.58,retro));
       `)
       shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',physical)
         .replace('#include <aomap_fragment>',`
           #include <aomap_fragment>
           // Project a pair of diffuse contact lobes onto the actual live
           // sand surface underneath the track shoes, including on slopes.
           vec2 localRig=mat2(rigPose.w,rigPose.z,rigPose.z,-rigPose.w)*(duneWorld.xz-rigPose.xy);
           vec2 trackGap=max(abs(vec2(abs(localRig.x)-.81,localRig.y))-vec2(.19,1.22),0.);
           float occluded=.77*exp(-dot(trackGap,trackGap)*9.)+.33*exp(-.65*dot(localRig,localRig));
           reflectedLight.indirectDiffuse*=1.-min(.91,occluded);
           reflectedLight.indirectSpecular*=1.-min(.83,occluded);
         `)
     }
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
       vec2 st=vMapUv;
       vec3 granules=texture2D(map,st).rgb;
       vec3 layer=texture2D(map,mat2(.23,.31,-.31,.23)*st+.37).rgb;
       vec3 dust=texture2D(map,st*4.6).rgb;
       diffuseColor.rgb*=mix(mix(granules,layer,.29),dust,.16);
       ${wind?`
         // Wind-ripple trains disappear under fresh cuts and at grazing
         // viewing angles where their wavelengths would alias.
         vec2 p=duneWorld.xz;
         float facing=dot(duneNormal,desertSun);
         float shade=1.-smoothstep(-.35,.42,facing);
         float steep=1.-clamp(duneNormal.y,0.,1.);
         vec3 ancient=texture2D(map,mat2(.71,.7,-.7,.71)*st*.075+.31).rgb;
         float mineral=ancient.r*.72+ancient.g*.28;
         float field=sandNoise(p*.037);
         float sheet=sandNoise(p*.128+field);
         float crest=sandNoise(vec2(p.x*.19,p.y*.72)+field*2.);
         float drift=sandNoise(p*.67+vec2(sheet,.35*crest));
         float strata=sin(duneWorld.y*.57+p.x*.034-p.y*.028+field*3.+sheet*.87);
         float distant=smoothstep(40.,170.,length(vViewPosition));
         diffuseColor.rgb*=mix(vec3(.85,.77,.775),vec3(1.09,1.05,.98),clamp(.7-shade*.66+mineral*.18,0.,1.));
         diffuseColor.rgb*=1.+strata*.024*smoothstep(.035,.27,steep)+.078*(field-.5)+.051*(sheet-.5)+.033*(crest-.5)+.05*(drift-.5);
         float bend=.09*sin(.72*p.y+.36*p.x)+.033*sin(2.1*p.y+.2*p.x);
         float phase=34.*(p.x-.26*p.y+bend)+3.1*sheet+2.5*drift+1.1*sin(2.5*p.x+.32*p.y);
         float strength=(1.-smoothstep(.5,2.38,fwidth(phase)))*smoothstep(.79,.96,vColor.r);
         strength*=smoothstep(.006,.93,crest*.59+drift*.45+.15*sheet)*.78;
         float wave=.04*sin(phase)-.019*sin(2.*phase+.81);
         diffuseColor.rgb*=1.+strength*wave;
         // Site-space bands follow the identical parabola as the water mesh.
         vec2 site=p+vec2(10.,40.);
         float u=clamp(site.x/50.,-1.,1.);
         float margin=12.5*pow(max(0.,1.-u*u),.7);
         float mid=25.*u*u-12.+1.55*u;
         float rim=max(abs(site.x)-50.,abs(site.y-mid)-margin);
         float fleck=(granules.r-.55)*1.32+(mineral-.51)*1.6;
         float meadow=length((site-vec2(3.,14.))/vec2(20.,13.3))+.13*(drift-.5)+.19*(sheet-.5);
         float grove=1.-smoothstep(.85,1.11,meadow+fleck*.18);
         float strip=1.-smoothstep(1.05,2.35,rim+fleck+.33*sin(.51*site.x));
         float grass=max(strip*smoothstep(.02,1.27,rim),grove*smoothstep(5.1,6.4,rim));
         float wet=1.-smoothstep(.15,2.5,rim+fleck*.72);
         diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.48,.39),wet);
         vec3 sage=mix(vec3(.078,.111,.03),vec3(.27,.29,.068),clamp(.42+fleck*.67+.19*sin(site.x+site.y*.47),0.,1.));
         diffuseColor.rgb=mix(diffuseColor.rgb,sage*(.4+granules.g),grass);
         vec2 plaza=abs(site-vec2(-35.85,26.76))-vec2(18.9,13.9);
         float base=1.-smoothstep(-.6,1.5,max(plaza.x,plaza.y));
         float road=abs(site.x+34.-.18*(site.y-43.)-3.*sin((site.y-43.)*.043));
         float track=(1.-smoothstep(2.,3.5,road+fleck*.5))*smoothstep(42.,43.,site.y);
         diffuseColor.rgb*=1.-.42*base-.24*track;
         // Scuffed sand where the approach forks below the courtyard.
         float trail=site.y-30.4+.29*site.x+.72*sin(.27*site.x)+2.4*sheet;
         float beaten=(1.-smoothstep(1.1,3.,abs(trail)+fleck))*(1.-smoothstep(18.,42.,abs(site.x-9.)));
         float traces=1.-smoothstep(.015,.113,abs(abs(trail)-.83)+.09*fleck);
         float noise=sandNoise(p*2.6);
         diffuseColor.rgb*=1.+beaten*(.13*(noise-.7)-.12*traces*drift);
         diffuseColor.rgb*=1.-.24*grove-.11*strip;
         diffuseColor.rgb*=1.+.071*(noise-.5)*(1.-smoothstep(90.,207.,length(vViewPosition)));
         float grains=fract(52.982*fract(dot(floor(p*732.),vec2(.0671,.00583))))-.5;
         diffuseColor.rgb*=1.+.066*grains*(1.-smoothstep(9.,27.,length(vViewPosition)));

       `:''}
     `).replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       ${wind?'roughnessFactor=mix(roughnessFactor,.78,strength*.6);':''}
     `).replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       ${wind?'normal=normalize(normal+mat3(viewMatrix)*vec3(-.092*cos(phase)*strength,0.,.022*cos(phase)*strength));':''}
     `)
   }
 }
 return mat
}

// A block covers 112 cells per side. Neighbouring blocks duplicate just
// the shared row/column of vertices, whose heights and normals always come
// from the same global simulation. Both detail levels use one vertex buffer
// set per block. All equal-size blocks share two 16-bit index buffers.
function tiledSurface(f,material){
 const group=new T.Group(),size=112,blocks=ceil(f.n/size),len=(f.n+blocks)**2
 const arrays=f.geometry,topologies=new Map()
 arrays.setAttribute('position',new T.BufferAttribute(new Float32Array(len*3),3))
 arrays.setAttribute('normal',new T.BufferAttribute(new Int16Array(len*3),3,true))
 arrays.setAttribute('color',new T.BufferAttribute(new Uint16Array(len*3),3,true))
 arrays.setAttribute('uv',new T.BufferAttribute(new Float32Array(len*2),2))
 const topology=(w,h,step)=>{
   const key=w+':'+h+':'+step
   if(topologies.has(key))return topologies.get(key)
   const indices=[],stride=w+1
   for(let v=0;v<h;v+=step)for(let u=0;u<w;u+=step){
     const a=v*stride+u,b=a+step*stride,c=b+step,d=a+step
     if(step===1||u&&v&&u+step<w&&v+step<h){indices.push(a,b,d,b,c,d);continue}
     // Never skip an edge vertex, even when the adjacent block is distant.
     const center=a+step*.5*(stride+1)
     const edge=(i,j,fine)=>{
       const n=fine?step:1,k=(j-i)/n
       for(let l=0;l<n;l++)indices.push(center,i+l*k,i+(l+1)*k)
     }
     edge(a,b,!u);edge(b,c,v+step===h);edge(c,d,u+step===w);edge(d,a,!v)
   }
   const attr=new T.BufferAttribute(new Uint16Array(indices),1)
   topologies.set(key,attr)
   return attr
 }
 let offset=0
 for(let z=0;z<f.n;z+=size)for(let x=0;x<f.n;x+=size){
   const w=min(f.n-x,size),h=min(f.n-z,size),count=(w+1)*(h+1)
   const a=new T.BufferGeometry(),b=new T.BufferGeometry()
   for(const [name,source] of Object.entries(arrays.attributes)){
     const k=source.itemSize,view=source.array.subarray(offset*k,(offset+count)*k)
     const attr=new T.BufferAttribute(view,k,source.normalized)
     if(name!=='uv')attr.setUsage(T.DynamicDrawUsage).onUpload(()=>attr.clearUpdateRanges())
     a.setAttribute(name,attr);b.setAttribute(name,attr)
   }
   offset+=count
   a.setIndex(topology(w,h,1));b.setIndex(topology(w,h,w%4||h%4?1:4))
   const x0=f.x+x*f.dx,z0=f.z+z*f.dx
   a.boundingBox=b.boundingBox=new T.Box3(new T.Vector3(x0,Infinity,z0),new T.Vector3(x0+w*f.dx,-Infinity,z0+h*f.dx))
   a.boundingSphere=b.boundingSphere=new T.Sphere()
   const fine=new T.Mesh(a,material),coarse=new T.Mesh(b,material)
   fine.castShadow=fine.receiveShadow=coarse.castShadow=coarse.receiveShadow=true
   group.add(fine,coarse)
   fine.visible=false
   f.tiles.push({x,z,w,h,geometry:a,fine,coarse})
 }
 group.chooseDetail=(x,y,z,vehicleX,vehicleZ)=>{
   for(const {fine,coarse,geometry} of f.tiles){
     const c=geometry.boundingSphere.center
     // Hysteresis prevents rapid index changes while crossing a ridge.
     const distance=fine.visible?37:32
     const near=(x-c.x)**2+(y-c.y)**2+(z-c.z)**2<distance**2
     const working=vehicleX!=null&&(vehicleX-c.x)**2+(vehicleZ-c.z)**2<22**2
     fine.visible=near||working
     coarse.visible=!fine.visible
   }
 }
 return group
}

export class SandField {
 constructor({n=512,dx=.125,cx=0,cz=0,base=()=>-2.4,level=()=>0,cover=false,dunes=false}={}){
   this.n=n;this.dx=dx;this.a=dx*dx;this.x=cx-n*dx*.5;this.z=cz-n*dx*.5
   this.cover=cover;this.dunes=dunes
   const len=(n+1)**2
   const y=this.y=new Float64Array(len),bed=this.bed=new Float64Array(len)
   this.scar=new Float32Array(len)
   this.revision=0;this.dirty=[0,0,n,n];this.flow=empty()
   for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
     const x=this.x+i*dx,z=this.z+j*dx
     bed[k]=base(x,z);y[k]=max(bed[k],level(x,z,bed[k]))
   }
   this.start=y.slice()
   const g=this.geometry=dunes?new T.BufferGeometry():new T.PlaneGeometry(n*dx,n*dx,n,n).rotateX(-Math.PI/2)
   this.tiles=[]
   if(dunes)this.mesh=tiledSurface(this,sandMaterial(undefined,true))
   else{
     g.attributes.position.setUsage(T.DynamicDrawUsage)
     g.attributes.normal.setUsage(T.DynamicDrawUsage)
     g.setAttribute('color',new T.BufferAttribute(new Float32Array(len*3),3).setUsage(T.DynamicDrawUsage))
     this.tiles.push({x:0,z:0,w:n,h:n,geometry:g})
     this.mesh=new T.Mesh(g,sandMaterial())
   }
   this.mesh.name='Excavatable sand'
   this.mesh.castShadow=this.mesh.receiveShadow=true
   g.boundingBox=new T.Box3(new T.Vector3(this.x,Infinity,this.z),new T.Vector3(this.x+n*dx,-Infinity,this.z+n*dx))
   g.boundingSphere=new T.Sphere()
   this.flush(true)
 }
 volume(){
   let v=0
   for(let i=0;i<this.y.length;i++)v+=this.y[i]-this.bed[i]
   return v*this.a
 }
 sample(x,z,a=this.y){
   const u=clamp((x-this.x)/this.dx,0,this.n-1e-6),v=clamp((z-this.z)/this.dx,0,this.n-1e-6)
   const i=floor(u),j=floor(v),p=u-i,q=v-j,k=j*(this.n+1)+i,l=k+this.n+1
   // Match the fine mesh diagonal at a sharp cut instead of interpolating
   // through material on the opposite side of the cell.
   if(this.dunes)return p+q<=1?a[k]*(1-p-q)+a[k+1]*p+a[l]*q:
     a[l+1]*(p+q-1)+a[l]*(1-p)+a[k+1]*(1-q)
   return (a[k]*(1-p)+a[k+1]*p)*(1-q)+(a[l]*(1-p)+a[l+1]*p)*q
 }
 mark(k){
   const j=floor(k/(this.n+1)),i=k-j*(this.n+1)
   include(this.dirty,i,j);include(this.flow,i,j)
 }
 // Area-weighted placement avoids snapping streams to the nearest grid node.
 put(x,z,volume){
   if(!(volume>0))return
   const u=clamp((x-this.x)/this.dx,1,this.n-1.01),v=clamp((z-this.z)/this.dx,1,this.n-1.01)
   const i=floor(u),j=floor(v),p=u-i,q=v-j,k=j*(this.n+1)+i,l=k+this.n+1
   const add=(id,f)=>{this.y[id]+=f*volume/this.a;this.scar[id]*=.93;this.mark(id)}
   add(k,(1-p)*(1-q));add(k+1,p*(1-q));add(l,(1-p)*q);add(l+1,p*q)
 }
 // Width follows the actual edge of the tool. Interpolate motion to avoid
 // skipping a ridge at high speed. Each sample cuts only its swept area.
 sweep(from,to,side,width,depth,capacity,collect,dt,blade=false,tilt=0){
   const {n,dx,y,bed,a}=this,dist=from.distanceTo(to)
   if(dist<1e-5||dist>1.8||capacity<=0)return 0
   const steps=max(1,ceil(dist/(dx*.46))),rx=side.x,rz=side.z,fx=rz,fz=-rx
   const forward=(to.x-from.x)*fx+(to.z-from.z)*fz
   const contact=clamp((abs(forward)+max(0,from.y-to.y)*.54+dist*.09)/(steps*dx),0,1)
   if(contact<.0001)return 0
   const dir=forward>0?1:-1
   const half=width*.5,band=dx*.92,cutRate=blade?1.9:1.24
   let total=0
   for(let l=1;l<=steps;l++){
     const t=l/steps,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t,h=from.y+(to.y-from.y)*t-depth
     const reach=half+2*dx
     const i0=max(1,ceil((x-this.x-reach)/dx)),i1=min(n-1,floor((x-this.x+reach)/dx))
     const j0=max(1,ceil((z-this.z-reach)/dx)),j1=min(n-1,floor((z-this.z+reach)/dx))
     for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
       const X=this.x+i*dx,Z=this.z+j*dx,u=(X-x)*rx+(Z-z)*rz,v=(X-x)*fx+(Z-z)*fz
       if(abs(u)>half+dx*.45||abs(v)>band)continue
       const k=j*(n+1)+i,lip=h+u*side.y
       const bite=min(y[k]-bed[k],y[k]-lip,blade?.91:.52)
       if(bite<=0)continue
       const share=clamp((half-abs(u))/dx+.5)*(1-abs(v)/band)
       const dv=min(capacity-total,bite*a*min(1,share*contact*cutRate))
       if(dv<=0)continue
       y[k]-=dv/a;total+=dv
       this.scar[k]=min(1,this.scar[k]+dv/a*4);this.mark(k)
       if(!collect){
         // A yawed blade sheds to one side. Overfilled piles spill past its ends.
         const sideFlow=clamp(u/half,-1,1)*.19+tilt*.27
         const push=dir*(.24+.28*clamp(bite/.64))
         const shift=sideFlow*(.42+bite)
         this.put(X+fx*push+rx*shift,Z+fz*push+rz*shift,dv)
       }
       if(total>=capacity-1e-12)return total
     }
   }
   return total
 }
 // Conserve volume pairwise. Check all eight directions; alternating the
 // traversal cancels directional bias. Flux is limited by the time step.
 relax(dt){
   if(this.flow[0]===Infinity)return
   const {y,bed,n,dx}=this,row=n+1
   const gain=min(.245,dt*13),maxSlip=dt*1.8
   const flip=this.flip=!this.flip
   const region=this.flow;this.flow=empty()
   const loX=max(0,region[0]-1),hiX=min(n,region[2]+1),loZ=max(0,region[1]-1),hiZ=min(n,region[3]+1)
   const move=(k,l,threshold)=>{
     const diff=y[k]-y[l],excess=abs(diff)-threshold
     if(excess<.00045)return
     const hi=diff>0?k:l,low=diff>0?l:k
     const flux=min(excess*gain,maxSlip,y[hi]-bed[hi])
     if(flux<1e-10)return
     y[hi]-=flux;y[low]+=flux;this.mark(hi);this.mark(low)
   }
   const d=dx*slope
   for(let b=loZ;b<=hiZ;b++)for(let a=loX;a<=hiX;a++){
     const j=flip?hiZ+loZ-b:b,i=flip?hiX+loX-a:a,k=j*row+i
     if(i<n)move(k,k+1,d)
     if(j<n){
       move(k,k+row,d)
       if(i<n)move(k,k+row+1,d*Math.SQRT2)
       if(i)move(k,k+row-1,d*Math.SQRT2)
     }
   }
 }
 flush(initial=false){
   const {n,dx,y,bed,dirty:r}=this
   if(r[0]===Infinity)return
   this.revision++
   const row=n+1
   for(const tile of this.tiles){
     const {x,z,w,h,geometry:g}=tile
     const x0=max(x,r[0]-1),x1=min(x+w,r[2]+1),z0=max(z,r[1]-1),z1=min(z+h,r[3]+1)
     if(x0>x1||z0>z1)continue
     const {position:P,normal:N,color:C,uv}=g.attributes
     const bounds=g.boundingBox
     for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
       const k=j*row+i,id=(j-z)*(w+1)+i-x,elev=y[k]
       const dx0=y[i?k-1:k],dx1=y[i<n?k+1:k],dz0=y[j?k-row:k],dz1=y[j<n?k+row:k]
       const nx=(dx0-dx1)*(i===0||i===n?2:1),ny=2*dx,nz=(dz0-dz1)*(j===0||j===n?2:1),len=sqrt(nx*nx+ny*ny+nz*nz)
       N.setXYZ(id,nx/len,ny/len,nz/len)
       const surface=this.cover&&elev-bed[k]<.001?elev-.064:elev
       if(initial){
         const X=this.x+i*dx,Z=this.z+j*dx
         P.setXYZ(id,X,surface,Z);uv.setXY(id,X*.74,Z*.74)
       }else P.setY(id,surface)
       bounds.min.y=min(bounds.min.y,surface);bounds.max.y=max(bounds.max.y,surface)
       const concave=clamp((dx0+dx1+dz0+dz1-4*elev)/dx),cut=clamp((this.start[k]-elev)*1.72)
       const wear=this.scar[k],strata=this.dunes?.009*sin(.037*i+.015*j)+.009*sin(.032*j-.011*i):sin(8*elev+.12*i)*.018+sin(.068*i+.035*j)*.027
       const c=.97+strata-.32*concave-.135*wear-.17*cut
       const wet=this.dunes?clamp(-elev*4)*.56:0
       C.setXYZ(id,c*(1-wet),c*(1-.09*cut-wet*.96),c*(1-.14*cut-wet*.8))
     }
     bounds.getBoundingSphere(g.boundingSphere)
     if(this.dunes)this.geometry.boundingBox.union(bounds)
     if(!initial)for(const attr of [P,N,C]){
       // Until the tile becomes visible again, keep earlier pending rows.
       const old=attr.updateRanges[0]
       const start=min(((z0-z)*(w+1)+x0-x)*3,old?old.start:Infinity)
       const end=max(((z1-z)*(w+1)+x1-x+1)*3,old?old.start+old.count:0)
       attr.clearUpdateRanges()
       attr.addUpdateRange(start,end-start)
       attr.needsUpdate=true
     }
   }
   this.geometry.boundingBox.getBoundingSphere(this.geometry.boundingSphere)
   this.dirty=empty()
 }
 reset(){
   this.y.set(this.start);this.scar.fill(0);this.dirty=[0,0,this.n,this.n];this.flow=empty();this.flush()
 }
}

// The interior profile follows the bucket's real side plates in local Y/Z.
// The free surface is clipped against this liner at every sample. Volume,
// slope, opening angle and lateral tilt decide how much sand it can hold.
function liner(v){return -.454+.085*Math.pow(1-v,5)+.19*Math.pow(v,7)}
const bucketLength=.615
export class Payload {
 constructor(model){
   this.volume=0
   this.width=model.toolWidth*.87
   this.capacity=this.width*bucketLength*.224
   const g=new T.PlaneGeometry(1,1,20,24),C=new T.BufferAttribute(new Float32Array(21*25*3),3)
   g.setAttribute('color',C)
   for(let j=0;j<=24;j++)for(let i=0;i<=20;i++){
     const k=j*21+i
     C.setXYZ(k,.83,.78,.72);g.attributes.uv.setXY(k,i/22,j/28)
   }
   const m=this.mesh=new T.Mesh(g,sandMaterial())
   m.visible=false;m.frustumCulled=false;m.castShadow=m.receiveShadow=true
   m.name='Loose sand inside bucket';model.tip.parent.add(m)
 }
 draw(tilt,roll){
   const {volume,width,mesh}=this
   mesh.visible=volume>1e-7
   if(!mesh.visible)return
   const n=21*25,g=mesh.geometry,P=g.attributes.position
   const z=this.z??=new Float32Array(n)
   let lo=-1.2,hi=.89
   for(let j=0;j<=24;j++)for(let i=0;i<=20;i++){
     const v=j/24,u=i/20-.5,k=j*21+i
     const ripple=.006*sin(i*1.33+j*.77)*sin(j*1.4+i*.95)
     z[k]=.088*(1-4*u*u)*sin(v*Math.PI)-.015*abs(u)+ripple-liner(v)+
       clamp(tilt,-.54,.54)*(.5-v)*bucketLength-clamp(roll,-.3,.3)*u*width
   }
   for(let q=0;q<12;q++){
     const h=.5*(lo+hi)
     let sum=0
     for(let k=0;k<n;k++)sum+=max(0,h+z[k])
     if(sum*width*bucketLength/n>volume)hi=h;else lo=h
   }
   for(let j=0;j<=24;j++)for(let i=0;i<=20;i++){
     const k=j*21+i,v=j/24,u=i/20-.5
     const edge=clamp(min(i,20-i,j,24-j)*.8)
     P.setXYZ(k,u*width,-.595+v*bucketLength,liner(v)+max(0,lo+z[k])*edge)
   }
   P.needsUpdate=true;g.computeVertexNormals()
 }
}

// A packet stands for a known volume of grains. Only grains in flight need
// individual velocities. Resting material belongs to a grid or the bucket.
class Stream {
 constructor(root,seed){
   this.packets=[];this.seed=seed|0;this.volume=0
   const g=new T.BufferGeometry(),N=12000
   g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage))
   const col=new T.BufferAttribute(new Float32Array(N*3),3)
   for(let i=0;i<N;i++){
     const b=.37+.61*this.random()
     col.setXYZ(i,b,b*.728,b*.412)
   }
   g.setAttribute('color',col);g.setDrawRange(0,0)
   const model=this.mesh=new T.Points(g,new T.PointsMaterial({vertexColors:true,size:.034,sizeAttenuation:true}))
   model.frustumCulled=false;model.name='Falling mineral grains';root.add(model)
 }
 random(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296}
 release(v,a,side,width,velocity){
   if(v<=0)return
   const n=max(1,ceil(v/.00024))
   for(let j=0;j<n;j++){
     const d=((j+this.random())/n-.5)*width*.94
     const x=a.x+side.x*d,z=a.z+side.z*d
     this.packets.push({x,y:a.y+side.y*d,z,v:v/n,
       vx:velocity.x+(this.random()-.5)*.54,
       vy:velocity.y-.21-this.random()*.34,
       vz:velocity.z+(this.random()-.5)*.54,phase:this.random()*19})
   }
   this.volume+=v
 }
 advance(dt,ground,cart){
   let n=0,w=0,landed=0
   const g=this.mesh.geometry,p=g.attributes.position
   if(!this.packets.length&&!g.drawRange.count)return 0
   for(const a of this.packets){
     a.vy-=9.81*dt;a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt
     const inside=cart&&abs(a.x-cart.cx)<.902&&abs(a.z-cart.cz)<1.07&&a.y>=cart.base-.2
     const field=inside?cart.field:ground
     if(a.y<=field.sample(a.x,a.z)){
       field.put(a.x,a.z,a.v);this.volume-=a.v
       if(inside)landed+=a.v
       continue
     }
     this.packets[n++]=a
     const d=.012+.022*clamp(-a.vy*.24)
     for(let i=0;i<9&&w<p.count;i++){
       const t=a.phase+i*2.39996
       p.setXYZ(w++,a.x+d*cos(t),a.y+d*1.86*sin(t*7.4),a.z+d*sin(t*1.27))
     }
   }
   this.packets.length=n
   if(!n)this.volume=0
   g.setDrawRange(0,w);p.needsUpdate=true
   return landed
 }
}

export class Earthwork {
 constructor(field,root,model,cart=null,seed=231){
   this.field=field;this.cart=cart
   this.air=new Stream(root,seed)
   this.moved=0;this.delivered=0;this.resistance=0;this.engaged=false
   this.edge=vec();this.last=vec();this.side=vec();this.velocity=vec()
   this.attach(model)
 }
 attach(model){
   this.model=model
   this.payload=model.loadAnchor?new Payload(model):null
   this.invalidate()
 }
 invalidate(){this.tracking=false;this.velocity.set(0,0,0);this.resistance=0}
 total(){return this.field.volume()+(this.payload?.volume||0)+this.air.volume+(this.cart?.field.volume()||0)}
 unloadHere(){
   if(this.payload?.volume){
     this.model.tip.getWorldPosition(this.edge)
     this.air.release(this.payload.volume,this.edge,this.side,this.payload.width,vec())
     this.payload.volume=0;this.payload.mesh.visible=false
   }
 }
 update(dt,s){
   const {field,cart,air,payload,model,edge,last,side,velocity}=this
   model.tip.getWorldPosition(edge)
   const m=model.tip.matrixWorld.elements
   side.set(m[0],m[1],m[2]).normalize()
   if(!this.tracking||last.distanceTo(edge)>1.8){
     last.copy(edge);this.tracking=true;velocity.set(0,0,0)
   }
   const speed=clamp(1-Math.exp(-dt*12))
   this.tmp??=vec()
   this.tmp.subVectors(edge,last).multiplyScalar(1/max(.001,dt)).clampLength(0,7)
   velocity.lerp(this.tmp,speed)
   const forward=(edge.x-last.x)*side.z-(edge.z-last.z)*side.x
   const down=last.y-edge.y
   let displaced=0
   if(payload){
     const pitch=Math.atan2(m[9],m[5]),roll=side.y
     const gravity=clamp((pitch-.48)/.93)
     const cap=payload.capacity
     const retaining=cap*gravity*gravity*(3-2*gravity)*clamp(1-abs(roll)*.43)
     const contact=field.sample(edge.x,edge.z)-edge.y
     const cutting=(s.auto||s.hydraulic||abs(s.speed)>.01)&&(forward<-.0001||down>.00013)
     this.engaged=contact>-.012&&pitch<1.71
     // Capture only with a moving inward edge. A stationary submerged
     // bucket cannot keep filling, and a full bucket pushes the excess.
     if(cutting&&pitch<1.86&&contact>-.07){
       const intake=min(max(0,cap-payload.volume),max(0,-forward+.21*down)*model.toolWidth*.34)
       if(intake>0){
         displaced=field.sweep(last,edge,side,model.toolWidth,0,intake,true,dt)
         payload.volume+=displaced
       }
       if(payload.volume>cap*.98&&contact>.07)
         field.sweep(last,edge,side,model.toolWidth,0,dt*.22,false,dt)
     }
     if(payload.volume>retaining&&(!this.engaged||!cutting&&contact<.035)){
       const overspill=payload.volume-retaining
       const rate=cap*(.7+4.1*(1-gravity))*Math.sqrt(overspill/cap)
       const v=min(overspill,max(.00006,rate*dt))
       payload.volume-=v
       const launch=this.launch??=vec()
       launch.copy(velocity).multiplyScalar(.46).clampLength(0,1.95)
       launch.x-=side.z*.24;launch.z+=side.x*.24
       air.release(v,edge,side,payload.width,launch)
     }
     s.load=payload.volume/cap
     payload.draw(m[5],roll)
   }else{
     // Down pressure at the lowest blade setting, cutting on both forward
     // passes and back-dragging. Lifting the blade leaves a windrow behind.
     const pressure=.122*clamp(1-s.blade*4)
     const push=forward>=0?1:.44
     if(abs(s.speed)>.01||abs(s.steer)>.02||s.hydraulic)
       displaced=field.sweep(last,edge,side,model.toolWidth,pressure,dt*2.85*push,false,dt,true,s.tilt)
     this.engaged=displaced>0
   }
   last.copy(edge)
   this.moved+=displaced
   const drag=clamp(displaced/(max(dt,.001)*(payload?.4:1.85)))
   this.resistance+=(drag-this.resistance)*(1-Math.exp(-dt*8))
   s.resistance=this.resistance;s.falling=clamp(air.volume*17)
   const steps=max(1,ceil(dt*75-1e-6))
   let delivered=0
   for(let i=0;i<steps;i++){
     delivered+=air.advance(dt/steps,field,cart)
     field.relax(dt/steps)
     if(cart)cart.field.relax(dt/steps)
   }
   field.flush()
   if(cart){cart.field.flush();cart.field.mesh.visible=this.delivered+delivered>1e-8}
   this.delivered+=delivered
   return delivered
 }
}

export function trainingGround(root,world,level,p){
 const [cx,cz]=level.points[0],sites=level.deposits||[p]
 const f=new SandField({
   n:194,dx:.085,cx,cz,cover:true,base:world.height,
   level:(x,z,h)=>{
     let v=0
     for(const [a,b] of sites){
       const r=hypot((x-a)*.94,z-b)
       v=max(v,1.073-.629*r+.016*sin(5*x+z)*cos(4*z))
     }
     return h+v
   }
 })
 root.add(f.mesh)
 return f
}
export function trailer(root,x,z,y){
 const base=y+.66
 const f=new SandField({n:32,cx:x,cz:z,dx:.055,base:()=>base,level:()=>base,cover:true})
 root.add(f.mesh);f.mesh.visible=false
 return {cx:x,cz:z,base,field:f}
}
