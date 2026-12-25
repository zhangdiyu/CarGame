import * as T from 'three'
import {tex} from './natural.js'
import {rng,clamp} from './terrain.js'

const {sin,cos,abs,min,max,hypot,ceil,floor,round,PI}=Math
const distances=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const point=(p,y)=>[p[0],y,p[1]]
const local=([x,z],u=1,v=0)=>(d,r=0)=>[x+u*d-v*r,z+v*d+u*r]
const standard=options=>new T.MeshStandardMaterial({vertexColors:true,roughness:.82,...options})

// Group surfaces by neighbourhood. Facade details use material coordinates in
// window units, so the number of storeys need not increase the mesh complexity.
class Batch {
 constructor(){this.p=[];this.c=[];this.uv=[];this.idx=[];this.ink=new T.Color()}
 face(a,b,c,d,col,uv=[0,0,1,1]){
   const k=this.p.length/3,l=this.ink.setHex(col),[u,v,x,y]=uv
   this.p.push(...a,...b,...c,...d)
   for(let j=0;j<4;j++)this.c.push(l.r,l.g,l.b)
   this.uv.push(u,v,x,v,x,y,u,y)
   this.idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 wall(a,b,base,top,col,uv){this.face(point(a,base),point(b,base),point(b,top),point(a,top),col,uv)}
 flat(f,x,z,w,d,y,color){
   if(w>9){this.flat(f,x-w/4,z,w/2,d,y,color);this.flat(f,x+w/4,z,w/2,d,y,color);return}
   if(d>9){this.flat(f,x,z-d/4,w,d/2,y,color);this.flat(f,x,z+d/4,w,d/2,y,color);return}
   const a=x-w*.5,b=x+w*.5,c=z-d*.5,e=z+d*.5
   this.face(point(f(a,e),y),point(f(b,e),y),point(f(b,c),y),point(f(a,c),y),color)
 }
 box(f,x,y,z,w,h,d,col){
   const a=x-w*.5,b=x+w*.5,c=z-d*.5,e=z+d*.5,l=y-h*.5,t=y+h*.5
   const A=f(a,e),B=f(b,e),C=f(b,c),D=f(a,c)
   this.face(point(A,t),point(B,t),point(C,t),point(D,t),col)
   if(l>.2)this.face(point(D,l),point(C,l),point(B,l),point(A,l),col)
   this.wall(A,B,l,t,col);this.wall(B,C,l,t,col)
   this.wall(C,D,l,t,col);this.wall(D,A,l,t,col)
 }
 geometry(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
   g.setIndex(this.idx);g.computeVertexNormals()
   return g
 }
}

// Analytic glazing keeps mullions, blinds and cooling units sharp when
// parked. Fade to a filtered wall tone before sub-pixel windows shimmer.
function facadeMaterial(){
 const material=standard({roughness:.7})
 material.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 windowUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n windowUV=uv;')
   s.fragmentShader=`
   varying vec2 windowUV;
   float paneHash(vec2 p){vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.31);return fract((v.x+v.y)*v.z);}
   float paneBox(vec2 p, vec2 size,vec2 aa){
     vec2 k=1.-smoothstep(size-aa,size+aa,abs(p));
     return k.x*k.y;
   }
   `+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 id=floor(windowUV),cell=fract(windowUV),aa=max(vec2(.002),fwidth(windowUV)*.53);
     vec3 wallColor=diffuseColor.rgb;
     bool curtainWall=wallColor.g>wallColor.r+.021;
     float tone=paneHash(id);
     vec2 p=cell-vec2(.463,.512);
     vec2 boxSize=curtainWall?vec2(.50,.389):vec2(.318,.263);
     float frame=paneBox(p,boxSize,aa);
     float glass=paneBox(p,boxSize-vec2(.019,.018),aa);
     float mullion=paneBox(p,vec2(.008,.42),aa)+paneBox(p-vec2(0.,.144),vec2(.55,.008),aa);
     glass*=1.-min(1.,mullion);
     vec3 panel=vec3(.049,.098,.122)*(.55+.83*tone);
     panel+=vec3(.13,.18,.21)*smoothstep(-.21,.31,p.y)*(.38+.62*tone);
     if(!curtainWall){
       float blind=step(.71,tone)*step(.92-tone,p.y);
       panel=mix(panel,vec3(.42,.44,.416)*(.78+.22*sin(cell.y*90.)),blind);
     }
     vec3 wall=wallColor*(.78+.22*smoothstep(.0,.18,cell.y))*(.64+.36*smoothstep(0.,1.3,windowUV.y));
     wall*=1.-.29*paneBox(p+vec2(.0,.026),boxSize+.025,aa);
     wall=mix(wall,vec3(.18,.193,.193),frame);
     wall=mix(wall,panel,glass);
     if(!curtainWall&&tone>.34){
       vec2 unit=cell-vec2(.884,.303);
       float vent=paneBox(unit,vec2(.089,.079),aa);
       float fan=1.-smoothstep(.045,.057+aa.y,length(unit));
       wall*=1.-.49*paneBox(unit+vec2(.012,.026),vec2(.103,.09),aa);
       wall=mix(wall,vec3(.56,.53,.47)*(1.-fan*.7),vent);
     }
     float farMix=smoothstep(.08,.43,max(aa.x,aa.y));
     diffuseColor.rgb=mix(wall,mix(wallColor,vec3(.062,.108,.136),curtainWall?.76:.4),farMix);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=mix(roughnessFactor,.32,glass);
   `)
 }
 return material
}

// A low frequency ground irradiance mask covers streets beyond the dynamic
// shadow camera. The primary sun points toward (-12,20,8) in this scene.
function streets(bounds){
 const [x0,z0,x1,z1]=bounds,n=1024
 const dx=n/(x1-x0+80),dz=n/(z1-z0+80)
 const pixels=new Uint8Array(n*n).fill(255),work=new Uint8Array(n*n)
 function stamp(p,q,height){
   const dx1=height*.6,dz1=-height*.4
   const corners=[p,q,[q[0]+dx1,q[1]+dz1],[p[0]+dx1,p[1]+dz1]]
   const pt=corners.map(([x,z])=>[(x-x0+40)*dx,(z-z0+40)*dz])
   const lo=max(0,ceil(min(...pt.map(p=>p[1])))),hi=min(n-1,floor(max(...pt.map(p=>p[1]))))
   for(let i=lo;i<=hi;i++){
     let a=n,b=0
     for(let j=0;j<4;j++){
       const [l,h]=pt[j],[r,k]=pt[(j+1)%4]
       if((h>i)===(k>i))continue
       const x=l+(r-l)*(i-h)/(k-h)
       a=min(a,x);b=max(b,x)
     }
     if(b>a)pixels.fill(137,i*n+clamp(floor(a),0,n),i*n+clamp(ceil(b),0,n))
   }
 }
 function material(){
   for(let i=1;i<n*n-1;i++)work[i]=(pixels[i-1]+2*pixels[i]+pixels[i+1])/4
   for(let i=n;i<n*n-n;i++)pixels[i]=(work[i-n]+2*work[i]+work[i+n])/4
   const map=new T.DataTexture(pixels,n,n,T.RedFormat)
   map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
   const mat=standard({map})
   mat.onBeforeCompile=s=>{
     s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=(modelMatrix*vec4(position,1.)).xz;')
     s.uniforms.projectionArea={value:new T.Vector4(x0-40,z0-40,dx/n,dz/n)}
     s.fragmentShader=`
       uniform vec4 projectionArea;
       float grit(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.31);return fract((a.x+a.y)*a.z);}
     `+s.fragmentShader.replace('#include <map_fragment>',`
       vec2 streetPoint=vMapUv;
       vec2 st=(streetPoint-projectionArea.xy)*projectionArea.zw;
       diffuseColor.rgb*=texture2D(map,st).r;
       float speck=grit(floor(streetPoint*48.));
       float dust=grit(floor(streetPoint*9.));
       float footPrint=length(fwidth(streetPoint));
       diffuseColor.rgb*=1.+(.35*(speck-.5)+.14*(dust-.5))*(1.-smoothstep(.021,.18,footPrint));
     `)
   }
   return mat
 }
 return {stamp,material}
}

// Signs are laid out once, not per frame. Pure geometry tests have no canvas.
function signAtlas(){
 const canvas=typeof document!=='undefined'&&document.createElement('canvas')
 if(!canvas)return null
 canvas.width=canvas.height=2048
 const c=canvas.getContext('2d'),items=new Map()
 if(!c||c.canvas!==canvas||typeof c.fillText!=='function')return null
 const draw=(text,bg,subtitle='')=>{
   const key=text+'|'+bg
   if(items.has(key))return items.get(key)
   if(items.size>=64)return null
   const i=items.size,x=i%4*512,y=floor(i/4)*128
   c.fillStyle=bg;c.fillRect(x,y,512,128)
   c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
   c.font='bold '+(subtitle?60:74)+'px "PingFang SC","Microsoft YaHei",sans-serif'
   c.fillText(text,x+256,y+(subtitle?48:68),472)
   if(subtitle){
     c.font='bold 24px sans-serif';c.fillText(subtitle,x+256,y+98,473)
   }
   const uv=[(x+3)/2048,1-(y+125)/2048,(x+509)/2048,1-(y+3)/2048]
   items.set(key,uv);return uv
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return {draw,material:standard({map:tex})}
}

// Maintain an index of nearby carriageways for junctions and setbacks. A
// segment can share an endpoint or intersect the middle of another polyline.
function roadIndex(roads){
 const edges=[],cells=new Map()
 const indexes=([x,z])=>[floor(x/36),floor(z/36)]
 const key=(i,j)=>i*10000+j
 for(const road of roads){
   const w=road.width*.5
   for(let i=1;i<road.points.length;i++){
     const p=road.points[i-1],q=road.points[i],d=distances(p,q)
     if(d<.02)continue
     const u=(q[0]-p[0])/d,v=(q[1]-p[1])/d
     const edge={p,q,u,v,d,w,at:local(p,u,v),road,cuts:[]}
     edges.push(edge)
     const [a,b]=indexes(p),[c,e]=indexes(q)
     for(let j=min(a,c)-1;j<=max(a,c)+1;j++)for(let k=min(b,e)-1;k<=max(b,e)+1;k++){
       const id=key(j,k)
       if(!cells.has(id))cells.set(id,[])
       cells.get(id).push(edge)
     }
   }
 }
 function nearby(p){return cells.get(key(...indexes(p)))||[]}
 function near(p,e){
   const a=p[0]-e.p[0],b=p[1]-e.p[1],d=clamp(a*e.u+b*e.v,0,e.d)
   return hypot(a-e.u*d,b-e.v*d)-e.w
 }
 function clear(p,margin,except=null){
   return !nearby(p).some(e=>e.road!==except&&near(p,e)<margin)
 }
 const junctions=[]
 for(const e of edges){
   const candidates=new Set()
   const n=ceil(e.d/24)
   for(let i=0;i<=n;i++)for(const o of nearby(e.at(i*e.d/n)))candidates.add(o)
   for(const o of candidates){
     if(e.road===o.road)continue
     const dot=e.u*o.v-e.v*o.u
     if(abs(dot)<.34)continue
     const a=o.p[0]-e.p[0],b=o.p[1]-e.p[1]
     const d=(a*o.v-b*o.u)/dot,t=(a*e.v-b*e.u)/dot
     if(d<-.75||d>e.d+.75||t<-.75||t>o.d+.75)continue
     const p=e.at(d)
     if(!junctions.some(j=>distances(j.p,p)<4))junctions.push({p,e,o})
   }
 }
 // Carry the junction across short polyline edges so curbs/intersection
 // stripes don't depend on how many intermediate points a road contains.
 for(const j of junctions)for(const e of nearby(j.p)){
   if(e.road!==j.e.road&&e.road!==j.o.road)continue
   const other=e.road===j.e.road?j.o:j.e
   const x=j.p[0]-e.p[0],z=j.p[1]-e.p[1],d=x*e.u+z*e.v
   const size=other.w/max(.62,abs(e.u*other.v-e.v*other.u))
   if(abs(x*e.v-z*e.u)>3||d<-size-16||d>e.d+size+16)continue
   e.cuts.push({d,size,other})
 }
 // Keep the camera boom on the carriageway. The union of all approach
 // strips lets the boom extend fully through intersections, even on turns.
 function clearCamera(pos,target,s){
   const dx=pos.x-s.x,dz=pos.z-s.z,range=hypot(dx,dz)
   if(range<2.14)return
   const candidates=nearby([s.x,s.z])
   let limit=range
   for(let i=1;i<=9;i++){
     const k=i/9,p=[s.x+dx*k,s.z+dz*k]
     let gap=30
     for(const e of candidates)gap=min(gap,near(p,e))
     if(gap>-.44){
       limit=min(limit,range*k-max(.04,gap+.44))
       break
     }
   }
   if(limit<range){
     const u=max(2.14,limit)/range
     pos.x=s.x+dx*u;pos.z=s.z+dz*u
     pos.y=min(pos.y+(1-u)*1.06,max(pos.y,4.47))
   }
 }
 return {edges,clear,clearCamera}
}

function branch(batch,a,b,r,t,col){
 const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
 const side=new T.Vector3(0,0,1).cross(axis).normalize(),front=axis.clone().cross(side)
 const vertex=(p,d,angle)=>p.map((v,j)=>v+d*(cos(angle)*side.getComponent(j)+sin(angle)*front.getComponent(j)))
 for(let i=0;i<6;i++){
   const lo=i*PI/3,hi=(i+1)*PI/3
   batch.face(vertex(a,r,lo),vertex(a,r,hi),vertex(b,t,hi),vertex(b,t,lo),col)
 }
}

// Cutout cards with a broad, irregular leaf silhouette. A tree and its trunk
// are each instanced as one object, with shared geometry across street blocks.
function planeTree(){
 const rand=rng(3821),n=128,data=new Uint8Array(n*n*4)
 function leaf(x,y,w,h,a,l,stem=false){
   const r=ceil(max(w,h))
   for(let j=max(0,floor(y)-r);j<min(n,ceil(y)+r);j++)for(let i=max(0,floor(x)-r);i<min(n,ceil(x)+r);i++){
     const u=((i-x)*cos(a)+(j-y)*sin(a))/w,v=((j-y)*cos(a)-(i-x)*sin(a))/h
     if(stem?(abs(u)>1||abs(v)>1):u*u+v*v>1+.25*cos(5*Math.atan2(v,u)))continue
     const k=(j*n+i)*4
     data[k]=data[k+1]=data[k+2]=l*(u<0?.8:1);data[k+3]=255
   }
 }
 for(let j=0;j<9;j++){
   const dx=(rand()-.5)*93,dy=66+rand()*47,a=Math.atan2(-dx,dy)
   leaf(64+dx*.5,dy*.5,1.4,hypot(dx,dy)*.5,a,95,true)
   for(let i=0;i<24;i++){
     const t=rand()*.8+.2
     leaf(64+dx*t+(rand()-.5)*24,dy*t,5+rand()*4,5+rand()*5,a+(rand()-.5)*2,121+rand()*116)
   }
 }
 const map=new T.DataTexture(data,n,n)
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
 const trunk=new Batch(),leaves=new Batch()
 branch(trunk,[0,0,0],[.13,2.35,.08],.244,.171,0x867963)
 for(let j=0;j<5;j++){
   const a=j*2.4,x=cos(a),z=sin(a),y=3.28+j*.24
   branch(trunk,[.13,2.31,.08],[x*.93,y,z*.93],.149,.097,0x897966)
   branch(trunk,[x*.93,y,z*.93],[x*1.85,y+1.45,z*1.85],.098,.03,0x685945)
   branch(trunk,[x*.93,y,z*.93],[x*.94-z*.69,y+1.99,z*.94+x*.69],.065,.02,0x6e604c)
 }
 const palette=[0x92a14c,0x737f34,0x78883d,0x8a9c3d,0x5f722e]
 for(let i=0;i<90;i++){
   const a=i*2.4,r=Math.sqrt(rand())*2.62,h=4.01+rand()*1.96+.4*(2.62-r)
   const x=cos(a)*r,z=sin(a)*r,yaw=rand()*PI
   const f=local([x,z],cos(yaw),sin(yaw)),w=.79+rand()*.73,t=(rand()-.5)*2
   const top=h+1.05+rand()*1.05
   leaves.face(point(f(-w),h),point(f(w),h),point(f(w,t),top),point(f(-w,t),top),palette[floor(rand()*palette.length)])
 }
 const foliage=leaves.geometry(),normal=foliage.attributes.normal,p=foliage.attributes.position
 for(let i=0;i<p.count;i++){
   const m=new T.Vector3(p.getX(i),p.getY(i)-4.3,p.getZ(i)).normalize()
   normal.setXYZ(i,m.x,m.y,m.z)
 }
 const leafMaterial=standard({map,side:T.DoubleSide,alphaTest:.38})
 leafMaterial.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal*=faceDirection;
   `)
 }
 return [[trunk.geometry(),standard()],[foliage,leafMaterial]]
}

function parkedCar(b,f,rand){
 const color=[0xebe9e2,0x40444b,0x929fa8,0xe7edef,0x253e53,0x8d2826][floor(rand()*6)]
 const shape=[[-2.12,.76],[-1.99,.89],[-1.14,.951],[-.57,1.39],[.72,1.42],[1.71,.99],[2.16,.91]]
 const p=(i,j)=>point(f(shape[i][0],j*(shape[i][1]>1?.685:.843)),shape[i][1])
 b.box(f,0,.494,0,4.23,.535,1.69,color)
 for(let i=0;i<shape.length-1;i++){
   b.face(p(i,1),p(i+1,1),p(i+1,-1),p(i,-1),i===2||i===4?0x2e4350:color)
   for(const side of [-1,1]){
     const a=i+(side<0?1:0),z=i+(side<0?0:1)
     b.face(point(f(shape[a][0],.845*side),.751),point(f(shape[z][0],.845*side),.751),p(z,side),p(a,side),color)
     if(i>=2&&i<=4){
       const win=j=>point(f(shape[j][0],(shape[j][1]>1?.71:.855)*side),shape[j][1]-.04)
       b.face(point(f(shape[a][0],.8*side),.915),point(f(shape[z][0],.8*side),.915),win(z),win(a),0x344650)
     }
   }
 }
 for(const side of [-1,1]){
   b.box(f,1.92*side,.708,0,.365,.278,1.651,color)
   b.box(f,2.127*side,.495,0,.028,.142,.421,0x235ea8)
   for(const k of [-1,1]){
     b.box(f,side*2.115,.684,.589*k,.068,.142,.422,side>0?0xb82529:0xd0d9d8)
     const ax=1.34*side
     const rim=(a,d,z)=>point(f(ax+cos(a)*d,z*k),.318+sin(a)*d)
     for(let i=0;i<10;i++){
       const a=i*.62832,c=a+.62832
       for(const [w,r,col] of [[.318,.193,0x252525],[.193,.02,0x99a0a4]]){
         const t=[rim(a,w,.875),rim(c,w,.875),rim(c,r,.875),rim(a,r,.875)]
         b.face(...(k>0?t:t.reverse()),col)
       }
       b.face(rim(a,.318,.875),rim(a,.318,.617),rim(c,.318,.617),rim(c,.318,.875),0x252525)
     }
   }
 }
}

const stores=[
 ['街角咖啡','#22493e','CORNER COFFEE'],['鲜果铺','#547949','FRUIT & JUICE'],
 ['眼镜','#255887','OPTICS'],['社区药房','#0b7d72','PHARMACY'],
 ['本帮面馆','#993b27','NOODLES'],['花店','#976054','FLORIST'],
 ['小超市','#b13328','MARKET'],['便利店','#336c91','OPEN 24 H'],
 ['裁缝铺','#343737','TAILOR'],['早点','#c8741b','BREAKFAST']
]
const roadNames={枫林路:'FENGLIN RD',医学院路:'YIXUEYUAN RD',肇嘉浜路:'ZHAOJIABANG RD',斜土路:'XIETU RD',小木桥路:'XIAOMUQIAO RD',东安路:'DONGAN RD',清真路:'QINGZHEN RD',平江路:'PINGJIANG RD',太原路:'TAIYUAN RD',零陵路:'LINGLING RD',瑞金南路:'RUIJIN SOUTH RD'}
function streetFurniture(net,tile,sign,rand,entrance){
 const white=0xe0dfd0,post=0x575f63,asphalt=0x565859
 const claimed=[]
 const inFront=p=>entrance.some(q=>distances(p,q)<16.4)
 function place(p,d){
   if(claimed.some(t=>abs(t[0][0]-p[0])<max(d,t[1])&&distances(p,t[0])<max(d,t[1])))return false
   claimed.push([p,d]);return true
 }
 for(const e of net.edges){
   const {at,d,w,u,v}=e
   const mid=at(.5*d)
   const b=tile(mid).ground

   // A round shoulder joins two differently oriented paving strips.
   if(w>2){
     for(let i=0;i<12;i++){
       const a=i*PI/6,e=a+PI/6
       b.face(point(at(0),0),point(at(cos(e)*w,sin(e)*w),0),point(at(cos(a)*w,sin(a)*w),0),point(at(0),0),asphalt)
     }
   }
   const chunks=max(1,ceil(d/4)),length=d/chunks
   for(let i=0;i<chunks;i++){
     const t=(i+.5)*length,slot=tile(at(t)),g=slot.ground
     const strips=ceil(w/3)
     for(let j=0;j<strips;j++){
       const sw=w*2/strips,offset=-w+sw*(j+.5)
       const first=i===0?.42:0,last=i===chunks-1?.42:0
       g.flat(at,t+(last-first)/2,offset,length+first+last+.002,sw+.002,0,asphalt)
     }
     const junction=e.cuts.some(j=>abs(t-j.d)<j.size+6.85)
     if(!junction&&w>=3.7){
       for(const k of (w>=6.3?[-.115,.115]:[0])){
         g.flat(at,t,k,length+.006,.112,.012,0xe3b74c)
       }
       if(w>=6.1)for(const side of [-1,1])g.flat(at,t,side*w*.49,length*.52,.132,.012,white)
     }
     for(const side of [-1,1]){
       const p=at(t,(w+1.27)*side)
       if(!net.clear(p,1.65,e.road))continue
       if(!junction&&w>3.5)g.flat(at,t,(w-.34)*side,length+.01,.1,.013,white)
       if(inFront(p))continue
       const f=local(p,u*side,v*side)
       // Offset each sidewalk outwards. Paving joints are modelled except
       // across vehicle entrances, which are kept flush with the roadway.
       const sw=w>=5?3.8:2.46
       g.flat(f,0,sw*.5-1.27,length+.008,sw,.112,0x989691)
       g.flat(f,0,-1.17,length-.033,.216,.134,0xbfbab0)
       g.wall(f(length*.5,-1.27),f(-length*.5,-1.27),0,.134,0x888581)
       g.flat(f,0,sw*.57-1.27,length-.023,.28,.119,0xb69b61)
       if(w<3.1||junction)continue
       const q=at(t,(w+.85)*side),o=tile(q),detail=o.detail
       if(!net.clear(q,.52,e.road))continue
       if(rand()<.144&&place(q,5.4)){
         detail.box(f,0,3.79,-.42,.13,7.38,.13,post)
         detail.box(f,0,7.48,-1.43,.083,.104,2.18,post)
         detail.box(f,0,7.44,-2.57,.36,.119,.831,0x384045)
         detail.box(f,0,7.386,-2.62,.33,.073,.664,0xe4ebee)
         detail.box(f,0,.625,-.42,.208,1.18,.208,0x394447)
       }else if(sw>3.6&&rand()<.111&&net.clear(f(0,.46),.8,e.road)&&place(q,5.7)){
         parkedCar(detail,(x,z)=>f(x,z+.41),rand)
       }else if(rand()<.83&&place(q,6.34)){
         const t=.83+.36*rand()
         const m=new T.Matrix4().makeRotationY(rand()*PI*2)
         m.scale(new T.Vector3(t,.92+rand()*.21,t)).setPosition(q[0],.08,q[1])
         o.trees.push(m)
         g.flat(f,0,-.42,1.46,1.25,.127,0x645842)
         g.flat(f,0,-.42,1.24,1.03,.131,0x4b4336)
       }
     }
   }
   for(const j of e.cuts)for(const k of [-1,1]){
     const offset=j.d+k*(j.size+2.72)
     if(offset<0||offset>=d||w<3.5||j.other.w<3.5)continue
     const f=local(at(offset),u*k,v*k)
     const {ground:g,detail:m}=tile(at(offset))
     // Inbound stop line. With +x pointing away from the junction the
     // inbound travel direction is -x, its right side is -z.
     for(let y=-w+.61;y<w-.45;y+=.88)g.flat(f,0,y,3.62,.435,.018,white)
     g.flat(f,2.52,-w*.48,.286,w*.91,.019,white)
     if(w>4.8){
       const y=-w*(w>6.1?.25:.5)
       g.flat(f,9.8,y,3.4,.24,.019,white)
       g.face(point(f(7.1,y),.02),point(f(8.97,y+.57),.02),point(f(8.97,y-.57),.02),point(f(7.1,y),.02),white)
     }
     const pos=f(-.6,-w-.78)
     if(inFront(pos)||!place(pos,2.4))continue
     m.box(f,-.6,3.37,-w-.78,.185,6.59,.185,post)
     m.box(f,-.6,6.62,-w*.66,.14,.16,w*.68+1.61,post)
     m.box(f,-.492,6.158,-w*.57,.21,.54,1.42,0x1b2528)
     for(let n=0;n<3;n++){
       m.box(f,-.37,6.165,-w*.57+.45*(n-1),.055,.253,.252,n===2?0x38c783:0x0b1417)
     }
     if(j.other.road.name){
       const side=(x,z)=>f(-.48+z,-w-.761-x)
       m.box(side,0,3.36,0,2.37,.638,.123,0x1f4e87)
       sign(side,0,3.36,.069,2.32,.6,j.other.road.name,'#1652a0',roadNames[j.other.road.name]||'')
     }
   }
 }
}

// Reserve road surfaces before filling only uncharted lots. Existing
// footprints are left intact and suppress any procedural infill beneath them.
function lots(bounds,edges){
 const [x0,z0,x1,z1]=bounds,scale=.5
 const width=ceil((x1-x0+180)*scale),height=ceil((z1-z0+180)*scale)
 const occupied=new Uint8Array(width*height)
 const idx=([x,z])=>floor((x-x0+90)*scale)+floor((z-z0+90)*scale)*width
 function sample(f,w,d,test){
   const n=ceil(w*scale),m=ceil(d*scale)
   for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
     const k=idx(f(w*(i/n-.5),d*(j/m-.5)))
     if(test){if(occupied[k]!==0)return false}
     else occupied[k]=1
   }
   return true
 }
 for(const {at,d,w} of edges)sample((x,z)=>at(x+d*.5,z),d+3,2*w+3,false)
 function reserve(points){
   const x=points.map(p=>p[0]),z=points.map(p=>p[1])
   for(let i=min(...x)-1;i<=max(...x)+1;i+=1.94){
     for(let j=min(...z)-1;j<=max(...z)+1;j+=1.94)occupied[idx([i,j])]=1
   }
 }
 return {sample,reserve}
}

function cityBlocks(map,net,terrain,tile,sign,rand){
 const {hospital:gate,buildings=[],bounds}=map
 const parcels=lots(bounds,net.edges)
 const facadeColors=[0xbca99b,0xb19b84,0xb0988c,0xab795f,0xe5d7c4,0xbfbbb0,0x997061,0xdbd4c9]
 const pick=list=>list[floor(rand()*list.length)]
 function building(points,height,clinic=false,glass=false){
   const outline=points.map(p=>new T.Vector2(...p))
   if(outline.length>1&&outline.at(-1).equals(outline[0]))outline.pop()
   if(outline.length<3)return
   if(T.ShapeUtils.isClockWise(outline))outline.reverse()
   const pts=outline.map(p=>p.toArray())
   const {walls,shell}=tile(pts[0])
   const color=glass?0x7c999e:clinic?0xd6d4cb:pick(facadeColors)
   const floors=max(1,round(height/(clinic?3.88:3.25)))
   for(let i=0;i<pts.length;i++){
     const p=pts[i],q=pts[(i+1)%pts.length],d=distances(p,q)
     if(d<.005)continue
     terrain.stamp(p,q,height)
     // Counterclockwise x/z footprints have their outside on the
     // right of the traversed edge. Reverse these edges for the wall.
     walls.wall(q,p,-.07,height,color,[0,0,max(1,round(d/(glass?2.12:3.13))),floors])
     shell.wall(q,p,height,height+.31,clinic?0xebe6de:0x858484)
     shell.wall(q,p,-.05,.486,0x646465)
   }
   const roof=T.ShapeUtils.triangulateShape(outline,[])
   for(const [a,b,c] of roof)shell.face(...[a,c,b,a].map(i=>point(pts[i],height+.28)),0x888884)
 }
 function rectangle(f,w,d,h,clinic=false,glass=false){
   building([f(-w/2,-d/2),f(w/2,-d/2),f(w/2,d/2),f(-w/2,d/2)],h,clinic,glass)
   const b=tile(f(0,0)).shell
   b.box(f,w*.117,h+1.78,-d*.17,w*.34,3.05,d*.33,0xb8b4aa)
   b.box(f,w*.117,h+3.4,-d*.17,w*.36,.21,d*.35,0x9c978f)
   b.box(f,-w*.261,h+1,d*.18,w*.226,1.47,d*.235,0x94948f)
   if(h>45)b.box(f,w*.21,h+5.61,-d*.17,.092,5.2,.092,0x5e6263)
 }
 for(const b of buildings){
   if(!b.points||b.points.length<3)continue
   const h=b.height||3.33*(3+floor(rand()*5))
   const clinic=/院|医|诊|病|门|急|教学|研究|号楼/.test(b.name)
   building(b.points,h,clinic,h>30&&!clinic&&rand()<.34)
   parcels.reserve(b.points)
 }
 function retail(f,w,clinic){
   const m=tile(f(0,0)).detail
   m.box(f,0,2.087,.034,w*.974,4.15,.24,0x756f68)
   const count=max(1,floor(w/6.26))
   for(let j=0;j<count;j++){
     const x=w*((j+.5)/count-.5),s=w/count-.29
     m.box(f,x,1.71,.215,s,3.13,.25,0x263635)
     m.box(f,x,3.73,.39,s,1.092,.73,0xe8e7df)
     for(const k of [-1,0,1])m.box(f,x+k*s*.249,1.74,.353,.081,3.01,.067,0x867c70)
     const item=clinic?stores[j%2?3:2]:pick(stores)
     sign(f,x,3.73,.771,s-.08,1.052,...item)
   }
 }
 function portico(f,wide){
   const m=tile(f(0,0)).shell,w=wide?18:12
   m.box(f,0,2.7,-.13,w,5.47,.53,0x455e68)
   for(let j=0;j<=8;j++)m.box(f,w*(j/8-.5),2.59,.154,.136,4.96,.174,0xa8bec1)
   // Sliding doors recessed under the ambulance canopy.
   m.box(f,0,1.65,.223,6.71,3.34,.183,0x17323b)
   m.box(f,0,4.19,.267,w,.162,.236,0xcbd4d3)
   m.box(f,0,3.34,.31,6.8,.33,.23,0x849899)
   m.box(f,0,.106,.21,w,.187,.33,0xabb8ba)
   for(const k of [-1,1]){
     for(const y of [1.24,1.42]){
       m.box(f,k*w*.25,y,.359,w*.48,.084,.039,0x67b8b4)
     }
     for(const x of [0,1.55,3.12])m.box(f,k*x,1.64,.38,.089,3.29,.083,0xb4c2c1)
     m.box(f,4.54*k,2.18,.359,1.5,.91,.078,0x277476)
     sign(f,4.54*k,2.18,.41,1.47,.87,k<0?'接诊':'急诊','#156674')
     for(const j of [1.33,3.56])m.box(f,k*j,4.786,3.22,.42,.057,4.63,0xfff7e7)
   }
   m.box(f,0,5.06,2.9,w+.24,.53,6.32,0xd8d9d3)
   m.box(f,0,5.36,5.795,w+.25,.96,.64,0x14636c)
   m.box(f,0,5.63,6.14,w+.31,.084,.105,0xf5f1e9)
   for(const side of [-1,1]){
     const x=side*(w/2-.72)
     m.box(f,x,2.4,4.85,.52,4.86,.54,0xd9d8d1)
     m.box(f,x,.709,4.85,.62,1.42,.64,0x737877)
     m.box(f,x,1.3,5.2,.55,.25,.041,0xffb648)
     for(let i=0;i<3;i++)m.box(f,x-side*(.44+i*.946),.463,5.62,.153,.92,.153,0x838586)
   }
   sign(f,0,5.33,6.17,6.76,.855,'急 诊 通 道','#a3292a','EMERGENCY · 24H')
   m.box(f,0,7.16,.205,w,2.74,.45,0xe5e4dc)
   sign(f,0,7.22,.455,w-.18,2.57,'复旦大学附属中山医院','#166567','ZHONGSHAN HOSPITAL · FUDAN UNIVERSITY')
 }
 // Use each campus footprint's real orientation in this local frame.
 // The right face of an edge points out to the street, on the west side
 // of the east campus and vice versa on the opposite side.
 function frontage(block){
   let nearest=Infinity,f,width
   for(let i=0;i<block.points.length;i++){
     const a=block.points[i],b=block.points[(i+1)%block.points.length],d=distances(a,b)
     if(d<7)continue
     const u=(a[0]-b[0])/d,v=(a[1]-b[1])/d
     const t=clamp((gate[0]-b[0])*u+(gate[1]-b[1])*v,min(13,d/2),max(d-13,d/2))
     const p=[b[0]+u*t,b[1]+v*t],r=distances(gate,p)
     if(r<nearest){nearest=r;f=local(p,u,v);width=d}
   }
   return {f,width}
 }
 const entrance=[gate]
 for(const block of buildings){
   const {f,width}=frontage(block)
   if(!f)continue
   const h=block.height||19.5,m=tile(f(0,0)).shell
   const east=block.name==='中山医院东院区'
   const west=block.name==='中山医院西院区'
   if(!east&&!west){
     if(block.name&&width>15)sign(f,0,h-2.3,.045,10,1.66,block.name,'#276575')
     continue
   }
   const long=width>=42
   const r=long?19:width*.35
   m.box(f,0,h+1.75,-5,18.9,3,8.58,0x999c9b)
   m.box(f,0,h+3.33,-5,19.6,.27,8.88,0xb3b3ab)
   m.box(f,0,h+1.73,.18,min(31,width-.8),3.06,.64,0x236270)
   sign(f,0,h+1.75,.52,min(30,width-1),2.92,block.name,'#1a6471')
   // Vertical ribbing, tall glazed entrance stair and exposed spandrels.
   for(const k of [-1,1]){
     m.box(f,k*r,h/2,.24,1.36,h,.68,0xede9df)
     m.box(f,k*7.2,h/2,.38,1.02,h,1.03,0xcad3cd)
   }
   rectangle((x,z)=>f(x,z-.21),11,2.63,h+.76,true,true)
   for(let j=10.42;j<h;j+=3.61)m.box(f,0,j,1.173,12.92,.19,.29,0x9eb8b8)
   if(east){
     const front=(x,z)=>f(x,z+1.37)
     entrance.push(f(0,12))
     for(const k of [-1,1]){
       // Low planters flank the emergency entrance and stay off the apron.
       const green=tile(f(10*k,3))
       green.detail.box(f,10.46*k,.31,4.11,1.69,.6,5.42,0x827d72)
       green.detail.box(f,10.46*k,.67,4.11,1.5,.22,5.29,0x455334)
       for(let j=0;j<3;j++){
         const p=f(10.46*k,2.37+j*1.78)
         const mat=new T.Matrix4().makeRotationY(2.6*j+k)
         mat.scale(new T.Vector3(.24,.196,.24)).setPosition(p[0],-.07,p[1])
         green.trees.push(mat)
       }
     }
     portico(front,true)
     const ground=tile(f(0,0)).ground
     ground.flat(f,0,6,25.3,12.57,.019,0xa7a49e)
     for(let j=0;j<6;j++)ground.flat(f,0,8.24+j*.653,5.53,.324,.033,0xe6e0d3)
     // Street-facing and perpendicular hospital signs can both be read
     // when approaching along Fenglin Road.
     for(const k of [-1,1]){
       const pole=(x,z)=>f(k*(12.64+z),7.9-k*x)
       m.box(pole,0,2.35,0,2.23,4.7,.44,0xd4d9cf)
       m.box(pole,0,3.49,0,2.34,2.48,.52,0x156776)
       sign(pole,0,3.43,.272,2.29,1.07,'中山医院','#156776','ZHONGSHAN HOSPITAL')
       sign(pole,0,2.658,.272,2.29,.536,k>0?'急诊 →':'← 急诊','#a4232d')
       m.box(pole,0,4.336,.31,.604,.167,.087,0xffffff)
       m.box(pole,0,4.336,.315,.167,.612,.089,0xffffff)
     }
   }else{
     m.box(f,0,5.46,2,23,1.36,4.58,0x1b6973)
     sign(f,0,5.46,4.31,13,1.34,'中山医院 · 西院区','#166770')
     for(const k of [-1,1])m.box(f,k*10.4,2.52,3.4,.587,5.05,.61,0xc8cac2)
   }
 }
 for(const e of net.edges){
   // Sampling at a fixed frontage interval handles roads that arrive as
   // a single long line and roads made of many short line segments.
   for(const side of [1,-1])for(let t=min(e.d*.5,10);t<e.d;){
     const w=14+rand()*20,d=11+rand()*8
     const offset=e.w+5.12+rand()*4.2+d*.5
     const p=e.at(t,side*offset),f=local(p,-e.u*side,-e.v*side)
     t+=w+3.67
     if(!parcels.sample(f,w+1,d,true))continue
     parcels.sample(f,w+1,d+1,false)
     const clinic=distances(gate,p)<89&&rand()<.68
     const tower=rand()<.167
     const h=clinic?23+floor(rand()*6)*3.81:tower?29+floor(rand()*11)*3.24:3.24*(3+floor(rand()*5))
     rectangle(f,w,d,h,clinic,tower&&rand()<.51)
     if(!clinic&&rand()<.62)retail((x,z)=>f(x,z+d/2),w,distances(p,gate)<116)
     else{
       const b=tile(p).detail
       b.box(f,0,1.67,d/2+.12,3.5,3.32,.35,0x374952)
       b.box(f,0,3.42,d/2+.88,4.18,.19,1.97,0xc2beb6)
       b.box(f,0,1.67,d/2+.31,.127,3.21,.172,0xbebdb7)
     }
   }
 }
 const [x0,z0,x1,z1]=bounds
 for(let x=x0-28;x<x1+40;x+=33)for(let z=z0-28;z<z1+40;z+=32){
   const u=rand()*.26-.13,a=rand()>.5?u:u+PI*.5
   const f=local([x+rand()*10,z+rand()*8],cos(a),sin(a)),w=17+rand()*13,d=12+rand()*7
   if(!parcels.sample(f,w+5,d+5,true))continue
   parcels.sample(f,w+3,d+3,false)
   const high=rand()<.22
   rectangle(f,w,d,high?36+3.16*floor(rand()*15):13+3.19*floor(rand()*4),false,high&&rand()<.35)
 }
 return entrance
}

function addSky(group,air){
 const mat=new T.ShaderMaterial({
   uniforms:{air:{value:new T.Color(air)}},depthTest:false,depthWrite:false,
   vertexShader:`varying vec3 ray;
   void main(){
     ray=vec3(position.xy/vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.)*mat3(viewMatrix);
     gl_Position=vec4(position.xy,.99999,1.);
   }`,
   fragmentShader:`uniform vec3 air;varying vec3 ray;
   void main(){
     vec3 d=normalize(ray);
     float h=max(d.y,0.);
     vec3 sky=mix(air,vec3(.08,.29,.56),pow(h,.48));
     float mu=max(0.,dot(d,normalize(vec3(-12.,20.,8.))));
     sky+=vec3(1.,.91,.67)*(.31*pow(mu,6.)+.6*pow(mu,147.)+7.*smoothstep(.99995,.99998,mu));
     gl_FragColor=vec4(sky,1.);
     #include <colorspace_fragment>
   }`})
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 sky.name='Xuhui sky';sky.frustumCulled=false;sky.renderOrder=-10;group.add(sky)
}

export function shanghai(map){
 const rand=rng(2347763),group=new T.Group(),cells=new Map()
 const net=roadIndex(map.roads),terrain=streets(map.bounds),atlas=signAtlas()
 const fogColor=0xd7e1e7,cellSize=136
 const layers=['ground','walls','shell','detail','signs']
 function tile([x,z]){
   const i=floor(x/cellSize),j=floor(z/cellSize),key=i*10000+j
   if(!cells.has(key)){
     const cell={x:(i+.5)*cellSize,z:(j+.5)*cellSize,trees:[]}
     for(const k of layers)cell[k]=new Batch()
     cells.set(key,cell)
   }
   return cells.get(key)
 }
 function sign(f,x,y,z,w,h,txt,bg,sub){
   const uv=atlas?.draw(txt,bg,sub)
   if(!uv)return
   tile(f(x,z)).signs.wall(f(x-w/2,z),f(x+w/2,z),y-h/2,y+h/2,0xffffff,uv)
 }
 const entrance=cityBlocks(map,net,terrain,tile,sign,rand)
 streetFurniture(net,tile,sign,rand,entrance)
 const materials={ground:terrain.material(),walls:facadeMaterial(),shell:standard(),detail:standard(),signs:atlas?.material}
 const vegetation=planeTree(),chunks=[]
 for(const cell of cells.values()){
   const {x,z}=cell
   function register(mesh,range,shadow){
     mesh.castShadow=shadow;mesh.receiveShadow=true
     mesh.matrixAutoUpdate=false
     group.add(mesh);chunks.push({mesh,x,z,range})
   }
   for(const k of layers){
     if(!cell[k].p.length)continue
     const g=cell[k].geometry(),mesh=new T.Mesh(g,materials[k])
     mesh.name='Xuhui '+k
     g.computeBoundingSphere()
     const extra=max(0,g.boundingSphere.radius-100)
     register(mesh,extra+(k==='detail'||k==='signs'?225:542),k!=='ground'&&k!=='signs')
   }
   if(cell.trees.length)for(const [geo,mat] of vegetation){
     const trees=new T.InstancedMesh(geo,mat,cell.trees.length)
     trees.name='Plane trees'
     cell.trees.forEach((m,i)=>trees.setMatrixAt(i,m))
     register(trees,291,true)
   }
 }
 const terrainMesh=new T.PlaneGeometry(cellSize,cellSize,28,28).rotateX(-PI*.5)
 const count=terrainMesh.attributes.position.count,tint=new Float32Array(count*3),neutral=new T.Color(0x95948a)
 for(let i=0;i<count;i++)neutral.toArray(tint,3*i)
 terrainMesh.setAttribute('color',new T.BufferAttribute(tint,3))
 // One shared grid under the shoulders. Local tessellation avoids a
 // near-plane intersection across kilometre-long triangles when pitching.
 const [x0,z0,x1,z1]=map.bounds
 for(let i=floor(x0/cellSize)-3;i<=ceil(x1/cellSize)+3;i++){
   for(let j=floor(z0/cellSize)-3;j<=ceil(z1/cellSize)+3;j++){
     const x=(i+.5)*cellSize,z=(j+.5)*cellSize
     const mesh=new T.Mesh(terrainMesh,materials.ground)
     mesh.position.set(x,-.045,z);mesh.receiveShadow=true;group.add(mesh)
     chunks.push({mesh,x,z,range:510})
   }
 }
 addSky(group,fogColor)
 group.name='徐汇 · 中山医院'
 return {group,fogColor,background:tex.canopy||null,height:()=>0,surface:()=> 'street',colliders:[],clearCamera:net.clearCamera,
   animate(t,s,camera){
     for(const q of chunks){
       const x=camera.x-q.x,z=camera.z-q.z
       q.mesh.visible=x*x+z*z<q.range*q.range
     }
   }}
}
