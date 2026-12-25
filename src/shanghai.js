import * as T from 'three'
import {streetHouse,flatMaterial} from './neighborhood.js'
import {clinic20} from './clinic20.js'
import {xietu} from './xietu.js'
import {fenglin,bridgeClearance} from './fenglin.js'
import {frame} from './district.js'
import {planeTree} from './planeTree.js'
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

// Opaque proxies for a double-glazed unit with a dark room behind it. Reflect
// the directional sky and a distant skyline rather than the forest HDRI used
// for the cars. Bake the small variation between units into the vertex tint.
function glassMaterial(){
 const mat=standard({roughness:.205,metalness:.15})
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 panePosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n panePosition=position;')
   s.fragmentShader=`
     varying vec3 panePosition;
     float paneRand(vec2 cell){
       vec3 v=fract(cell.xyx*vec3(.113,.103,.097));
       v+=dot(v,v.yzx+31.4);
       return fract((v.x+v.y)*v.z);
     }
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 eye=normalize(vViewPosition);
     float nv=max(0.,dot(eye,normal));
     vec3 r=normalize(reflect(-eye,normal)*mat3(viewMatrix));
     vec3 n=normal*mat3(viewMatrix);
     vec2 across=vec2(n.z,-n.x);
     // Project reflected rays onto an offset elevation so the reflections
     // in adjacent windows move together as the viewer passes.
     vec3 hit=panePosition+r*(38./max(nv,.19));
     vec2 wall=vec2(dot(hit.xz,across),hit.y);
     vec2 bay=wall/vec2(3.31,3.82);
     float block=floor(wall.x/31.);
     float cornice=8.+25.*paneRand(vec2(block,1.));
     float fresnel=pow(1.-nv,3.);
     float edge=max(fwidth(hit.y),1.3);
     float sky=smoothstep(cornice-edge,cornice+edge,wall.y);
     vec2 band=1.-smoothstep(vec2(.22),vec2(.4),abs(fract(bay)-.5));
     float panes=band.x*band.y*(1.-smoothstep(.12,1.1,length(fwidth(bay))));
     vec3 masonry=mix(vec3(.19,.185,.17),vec3(.056,.081,.105),panes);
     masonry*=.84+.32*paneRand(floor(bay));
     vec3 horizon=mix(masonry,vec3(.83,.93,1.1),sky);
     horizon=mix(horizon,vec3(.24,.52,.83),smoothstep(.28,.97,r.y));
     float level=smoothstep(-.02,.19,r.y);
     float variation=paneRand(floor(vec2(dot(panePosition.xz,across)*.48,panePosition.y*.26)));
     float blinds=smoothstep(.67,.71,variation)*(1.-smoothstep(.47,.52,fract(panePosition.y*.26)));
     vec3 inside=outgoingLight*(.65+.38*variation)+blinds*vec3(.065,.058,.043);
     outgoingLight=inside+horizon*(.096+.187*level+.38*fresnel)*(.63+.5*variation);
     #include <opaque_fragment>
   `)
 }
 return mat
}

// Metre-scale stone courses on large panels only. Filter out joints at a
// grazing angle rather than letting a distant grid shimmer over the street.
function masonry(){
 const mat=standard()
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 stonePosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n stonePosition=position;')
   s.fragmentShader=`
     varying vec3 stonePosition;
     float mineral(vec2 p){
       vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
       a+=dot(a,a.yzx+19.31);
       return fract((a.x+a.y)*a.z);
     }
   `+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 axis=normalize((vNormal*mat3(viewMatrix)).xz+vec2(.00001));
     vec2 xy=vec2(dot(stonePosition.xz,vec2(axis.y,-axis.x)),stonePosition.y);
     vec2 unit=xy/vec2(1.22,.62);
     vec2 slope=max(fwidth(unit),vec2(.001));
     vec2 joint=1.-smoothstep(vec2(0.),slope+.007,.5-abs(fract(unit)-.5));
     float panel=min(.84,.008/slope.x)*joint.x+min(.84,.008/slope.y)*joint.y;
     float grain=(mineral(floor(xy*57.))-.5)*(1.-smoothstep(.02,.16,length(slope)));
     float visibility=smoothstep(.15,.35,diffuseColor.r)*(1.-smoothstep(.11,.55,length(slope)));
     diffuseColor.rgb*=1.+visibility*(.13*grain+.067*(mineral(floor(unit))-.5)-.46*panel);
     diffuseColor.rgb*=.74+.26*smoothstep(0.,1.4,stonePosition.y);
   `)
 }
 return mat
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
   const dx1=height*.484,dz1=-height*.747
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
 const draw=(text,bg,subtitle='',ink='#ffffff')=>{
   const key=[text,bg,subtitle,ink].join('|')
   if(items.has(key))return items.get(key)
   if(items.size>=64)return null
   const i=items.size,x=i%4*512,y=floor(i/4)*128
   if(bg!=='transparent'){c.fillStyle=bg;c.fillRect(x,y,512,128)}
   c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
   c.font='bold '+(subtitle?60:74)+'px "PingFang SC","Microsoft YaHei",sans-serif'
   c.fillText(text,x+256,y+(subtitle?48:68),472)
   if(subtitle){
     c.font='bold 24px sans-serif';c.fillText(subtitle,x+256,y+98,473)
   }
   const uv=[(x+3)/2048,1-(y+125)/2048,(x+509)/2048,1-(y+3)/2048]
   items.set(key,uv);return uv
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return {draw,material:standard({map:tex,alphaTest:.38})}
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
   if(range<2.14){bridgeClearance(pos,target);return}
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
   bridgeClearance(pos,target)
 }
 return {edges,clear,clearCamera}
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
       if(w>=6.1)for(const side of [-1,1])if(side>0||e.road.name!=='斜土路'||distances(at(t),entrance[0])>7)g.flat(at,t,side*w*.49,length*.52,.132,.012,white)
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
       const side=(x,z)=>f(-.48+z,-w-1.37-x)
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
 const entrance=[gate],env={tile,sign,terrain,entrance}
 // Keep the service drives, courts and gardens free of generated frontage.
 for(const [u,v,w,d] of [[-102,-44,188,75],[-102,174,190,328],[141,239,256,216]]){
   parcels.sample((x,z)=>frame(u+x,v+z),w,d,false)
 }
 for(const b of buildings){
   if(xietu(b,env)||clinic20(b,env))continue
   if(b.name.includes('医学院')){
     parcels.reserve(b.points)
     building(b.points,b.height,true)
   }
 }
 fenglin(env)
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
     streetHouse({tile,sign,terrain,f,w,d,road:e.road.name,near:distances(gate,p)<116,setback:offset-d*.5-e.w})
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
     float mu=max(0.,dot(d,normalize(vec3(-44.,91.,68.))));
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
 const layers=['ground','walls','shell','detail','signs','flats','glass','clearGlass']
 function tile([x,z]){
   const i=floor(x/cellSize),j=floor(z/cellSize),key=i*10000+j
   if(!cells.has(key)){
     const cell={x:(i+.5)*cellSize,z:(j+.5)*cellSize,trees:[]}
     for(const k of layers)cell[k]=new Batch()
     cells.set(key,cell)
   }
   return cells.get(key)
 }
 function sign(f,x,y,z,w,h,txt,bg,sub,ink){
   const uv=atlas?.draw(txt,bg,sub,ink)
   if(!uv)return
   tile(f(x,z)).signs.wall(f(x-w/2,z),f(x+w/2,z),y-h/2,y+h/2,0xffffff,uv)
 }
 const entrance=cityBlocks(map,net,terrain,tile,sign,rand)
 streetFurniture(net,tile,sign,rand,entrance)
 const balustrade=glassMaterial()
 // The pedestrian bridges are lit through both sides. Interior handrails
 // and the far steelwork remain visible behind single-sided near glazing.
 Object.assign(balustrade,{transparent:true,opacity:.53,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 const materials={clearGlass:balustrade,ground:terrain.material(),walls:facadeMaterial(),shell:masonry(),detail:standard(),flats:flatMaterial(),glass:glassMaterial(),signs:atlas?.material}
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
     delete cell[k]
     mesh.name='Xuhui '+k
     g.computeBoundingSphere()
     const extra=max(0,g.boundingSphere.radius-100)
     register(mesh,extra+(k==='detail'||k==='signs'?225:542),k!=='ground'&&k!=='signs'&&k!=='clearGlass')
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
