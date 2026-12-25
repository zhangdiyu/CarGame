import * as T from 'three'
import {clamp,rng} from './terrain.js'
import {tex} from './natural.js'

const {PI,sin,cos,abs,min,max,hypot,round}=Math
const TAU=2*PI, navy=0x142943,teal=0x009a9e,ivory=0xfaf6e8,red=0xdb3d2f,steel=0x91a1a4
const flat={x:0,z:0,yaw:0}
const height=()=>0

// Positive u goes across the road to the right, positive d goes down the straight.
function frame({x,z,yaw}){
 const c=cos(yaw),s=sin(yaw)
 return (u,y,d=0)=>[x+c*u+s*d,y,z+s*u-c*d]
}

// Keep the whole circuit in a few batches, including all the painted graphics.
class Batch{
 constructor(){
   this.positions=[];this.colors=[];this.indices=[];this.uv=[];this.color=new T.Color()
 }
 quad(a,b,c,d,rgb,light=1){
   const i=this.positions.length/3
   this.positions.push(...a,...b,...c,...d)
   const {r,g,b:B}=this.color.setHex(rgb).multiplyScalar(light)
   for(let k=0;k<4;k++)this.colors.push(r,g,B)
   this.indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 box(p,x,y,z,w,h,l,rgb){
   const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2
   const A=p(a,c,e),B=p(b,c,e),C=p(b,c,f),D=p(a,c,f),E=p(a,d,e),F=p(b,d,e),G=p(b,d,f),H=p(a,d,f)
   this.quad(A,B,F,E,rgb);this.quad(B,C,G,F,rgb);this.quad(C,D,H,G,rgb);this.quad(D,A,E,H,rgb)
   this.quad(E,F,G,H,rgb);this.quad(A,D,C,B,rgb,.65)
 }
 mesh(group,name,params={},cast=true){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
   if(this.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
   geo.setIndex(this.indices);geo.computeVertexNormals()
   const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71,...params})
   const mesh=new T.Mesh(geo,mat)
   mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true
   group.add(mesh)
   return mesh
 }
}

function tile(width,height,pixel){
 const rgba=new Uint8Array(width*height*4)
 for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i+=4)pixel(rgba,i,x,y)
 const map=new T.DataTexture(rgba,width,height)
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
 map.magFilter=T.LinearFilter;map.anisotropy=4
 map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
 return map
}

// Rubber bands meander in pairs. V runs periodically around the circuit, whilst
// transverse UVs mark metres across the asphalt, even on a tight radius.
function asphalt(){
 const rand=rng(55031),n=512
 let slide,scuff,patch,gain
 return tile(n,2*n,(data,i,x,y)=>{
   if(!x){
     const a=PI*y/n
     slide=2.85*sin(a)+.72*cos(2*a)
     scuff=1.67*sin(a*2+.42)-2.65
     gain=clamp(1.4*sin(a+.63))
     patch=3*sin(2*a)+2*sin(6*a)+1.14*sin(39*a)
   }
   const u=x/n*2-1,d=u*7.5,rut=abs(abs(d-slide)-.85)
   const wear=clamp((.5-rut)*2)*11+clamp((.137-rut)*48)*7
      +clamp((.16-abs(abs(d-scuff)-.81))*43)*gain*24
   const joint=abs(abs(u)-.455)<.002?10:0
   const n1=rand()+rand()+rand()-1.5
   const v=86+patch+1.7*sin(d*5.3)+1.1*cos(d*32)+20*n1-wear-joint-17*clamp((abs(u)-.84)*6)
   data[i]=v;data[i+1]=v+2;data[i+2]=v+4;data[i+3]=255
 })
}

function ribbon(group,track){
 const {length,halfWidth:w}=track
 const asphaltBed=new Batch(),concrete=new Batch(),mark=new Batch(),metal=new Batch()
 const n=Math.ceil(length/1.46)*2,tiles=round(length/29)
 let prev=frame(track.at(0))
 for(let i=1;i<=n;i++){
   const d=length*i/n,next=frame(track.at(d)),v0=tiles*(i-1)/n,v1=tiles*i/n
   function band(m,a,b,y,Y,rgb,light=1){
     m.quad(prev(a,y),prev(b,Y),next(b,Y),next(a,y),rgb,light)
   }
   // Short transverse spans also keep near-plane clipping well conditioned.
   for(let j=0;j<8;j++){
     const u=j/8,U=(j+1)/8
     band(asphaltBed,(2*u-1)*(w+.5),(2*U-1)*(w+.5),0,0,0xffffff,.971+.029*sin(3*d/length*TAU))
     asphaltBed.uv.push(u,v0,U,v0,U,v1,u,v1)
   }
   for(const side of [-1,1]){
     // A painted edge followed by raised kerbing and a service apron.
     const edge=side*w
     band(mark,edge-side*.85,edge-side*.696,.007,.007,ivory)
     band(concrete,edge-side*.59,edge+side*.04,.016,.073,i%4<2?red:ivory)
     band(concrete,edge+side*.04,edge+side*.52,.073,-.02,0x7b8280)
     band(concrete,edge+side*.52,edge+side*.83,-.02,-.17,0x575957)
     const rail=side*(w+.56)
     // Profiled steel guardrail, mounted on posts instead of a solid wall.
     for(let k=0;k<2;k++){
       const h=.27+k*.27
       band(metal,rail,rail-side*.09,h,h+.124,steel,.70)
       band(metal,rail-side*.09,rail,h+.124,h+.27,steel)
     }
     if(i%4===0)metal.box(next,rail+side*.095,.35,0,.14,.96,.13,0x606b71)
     if(i%12===0)metal.box(next,rail-side*.024,.86,0,.111,.15,.09,side>0?0xffab39:ivory)
   }
   prev=next
 }
 const start=frame(track.at(0))
 const tileWidth=w/14
 for(let i=-13;i<13;i++)for(let j=-1;j<=0;j++){
   const u=i*tileWidth,d=j*tileWidth
   mark.quad(start(u,.013,d),start(u+tileWidth,.013,d),start(u+tileWidth,.013,d+tileWidth),start(u,.013,d+tileWidth),(i+j)%2?ivory:0x242731)
 }
 for(const d of [-.57,.57])mark.box(start,0,.011,d,13,.004,.081,ivory)
 for(const distance of [-4,-10,-16])for(const x of [-2.3,2.3]){
   const grid=frame(track.at(distance))
   mark.box(grid,x,.01,2.38,2.95,.005,.105,ivory)
   for(const s of [-1,1])mark.box(grid,x+1.43*s,.01,1.86,.09,.005,1,ivory)
 }
 // Outside of the bend, rotate the plaques halfway towards approaching drivers.
 for(let d=10;d<length-10;d+=5.8){
   const {curve}=track.at(d)
   if(abs(curve)<.021)continue
   const dir=Math.sign(curve),o=track.at(d,-dir*(w+1.13))
   const p=frame({...o,yaw:o.yaw-.87*dir})
   metal.box(p,0,.82,0,.077,1.72,.082,0x5a686d)
   metal.box(p,0,1.59,0,1.36,1.18,.079,0xffc43c)
   for(const y of [-1,1]){
     const f=(x,a)=>p(dir*x,1.59+y*a,-.047)
     metal.quad(f(.01,0),f(.48,0),f(-.005,.54),f(-.492,.54),0x202932)
   }
 }
 asphaltBed.mesh(group,'Track · rubbered line',{map:asphalt(),roughness:.84,side:T.FrontSide},false)
 mark.mesh(group,'Grid & lines',{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1},false)
 concrete.mesh(group,'Sawtooth kerbs',{},false)
 metal.mesh(group,'Armco & direction signs',{roughness:.47,metalness:.19})
}

// Vector lettering, so the start bridge also works in offline renderers.
function lettering(m,p){
 const glyph={
   P:['00063645433202'],I:['2026','0646','0040'],
   N:['00064046'],E:['46060040','0333'],C:['461605011040'],
   O:['361605011030414536'],B:['00063645443303','3342413000'],
   A:['002640','1333'],Y:['062346','2320']
 }
 const label='PINECONE BAY'
 for(let i=0;i<label.length;i++)for(const path of glyph[label[i]]||[]){
   const x=(i-5.5)*.86-.29
   const at=j=>[x+.134*(+path[j]+.116*path[j+1]),6.83+.156*path[j+1]]
   for(let j=2;j<path.length;j+=2){
     const [a,b]=at(j-2),[c,d]=at(j),k=.079/(hypot(c-a,d-b)||1)
     const u=(c-a)*k,v=(d-b)*k
     if(!u&&!v)continue
     const pt=(x,y,i,s)=>p(x+i*u*.73-s*v,y+i*v*.73+s*u,-.573)
     m.quad(pt(a,b,-1,-1),pt(c,d,1,-1),pt(c,d,1,1),pt(a,b,-1,1),i<8?ivory:0x59e7cf)
   }
 }
}

function paddock(group,track,rand){
 const mast=new Batch(),beam=new Batch(),p=frame(track.at(0)),w=track.halfWidth
 for(const side of [-1,1]){
   const u=(w+1.56)*side
   mast.box(p,u,3.99,0,1.26,8.36,1.39,navy)
   mast.box(p,u,1.37,0,1.39,3.01,1.55,teal)
   mast.box(p,u,5.84,-.735,.97,.92,.108,teal)
   for(const axis of [0,1])mast.box(p,u,5.84,-.805,axis?.64:.215,axis?.215:.64,.043,ivory)
   mast.box(p,u+side*.58,5.42,-.736,.097,4.85,.12,ivory)
   for(let i=0;i<5;i++)for(let j=0;j<4;j++)if((i+j)%2){
     beam.box(p,side*(5.68+i*.388),6.71+j*.388,-.563,.389,.389,.043,ivory)
   }
 }
 beam.box(p,0,7.29,0,2*w+2.07,1.7,1.09,navy)
 beam.box(p,0,8.19,0,2*w+4.42,.123,1.45,teal)
 beam.box(p,0,6.454,0,2*w+1.9,.082,1.21,0xf39e26)
 lettering(beam,p)
 const gate=beam.mesh(group,'Pinecone Bay · timing bridge')
 // Timing booth on the right and a bank of stepped seats under a cantilever.
 for(let section=-1;section<=1;section++){
   const q=frame(track.at(section*12.4))
   mast.box(q,w+8.1,1,0,8.8,2.5,12.25,0x788180)
   mast.box(q,w+8.1,2.39,0,9.43,.32,12.32,ivory)
   mast.box(q,w+8.1,3.59,0,7.43,2.1,12,0x295064)
   mast.box(q,w+8.1,4.67,0,9.23,.3,12.39,navy)
   mast.box(q,w+3.48,4.67,0,.17,.25,12.39,teal)
   for(let z=-6;z<=6;z+=2){
     mast.box(q,w+4.3,3.59,z,.24,2.24,.092,0x32404d)
     mast.box(q,w+3.63,1,z,.23,2.53,.11,0xcac9bd)
     mast.box(q,w+3.64,1,z+1,.091,.31,1.71,navy)
   }
   const side=-w-4.55
   for(let row=0;row<6;row++){
     const x=side-row*.74,y=.82+row*.49
     mast.box(q,x,y-.21,0,.81,.43,12.28,0x56606a)
     for(let i=0;i<20;i++){
       const z=(i-9.5)*.592
       mast.box(q,x-.17,y+.18,z,.11,.41,.49,section===0?0x24888d:0x26628c)
       if(rand()<.28)continue
       const palette=[0x413836,ivory,0xe9a926,0x235572,0xda5633,0x70884b,0xa9b7bb]
       const top=y+.36+rand()*.18
       mast.box(q,x,top-.28,z,.29,.56,.365,palette[Math.floor(rand()*palette.length)])
       mast.box(q,x+.03,top+.095,z,.193,.212,.184,rand()<.5?0xbd8669:0x966854)
       mast.box(q,x+.02,top+.192,z,.21,.075,.217,rand()<.85?0x302220:ivory)
     }
   }
   mast.box(q,side-2,5.74,0,6.77,.173,12.32,0xd6d8ce)
   mast.box(q,side+1.36,5.64,0,.19,.43,12.34,section===0?red:navy)
   for(const z of [-5.78,5.78]){
     mast.box(q,side-3.85,2.73,z,.18,5.96,.18,0x384657)
     mast.box(q,side-1.82,5.52,z,5.87,.32,.18,0x384657)
   }
 }
 // Brake-marker banners with fine stitched seams and a crease at the free edge.
 for(const side of [-1,1])for(let i=-3;i<=5;i++){
   if(!i)continue
   const q=frame(track.at(i*6.6,side*(w+1.99)))
   const flag=[teal,0xe25236,0xffad32][(i+3+side+1)%3]
   mast.box(q,0,2.27,0,.058,4.72,.058,0xd5d9d3)
   const point=(j,y)=>q(j*side*.22+.09*sin(j*2),y-.012*j*j,-j*.175)
   for(let j=0;j<4;j++)for(const [a,b,color] of [[1.51,2,flag],[2,2.17,ivory],[2.17,2.26,navy],[2.26,4.61,flag]]){
     mast.quad(point(j,a),point(j+1,a),point(j+1,b),point(j,b),color)
   }
 }
 mast.mesh(group,'Pits, race control & grandstand')
 return (s,camera)=>{
   // Only the span may cross the sight line in the overhead camera.
   const o=track.at(0),z=sin(o.yaw),c=cos(o.yaw)
   const d=(x,Z)=>(x-o.x)*z-(Z-o.z)*c
   const car=d(s.x,s.z),eye=d(camera.x,camera.z)
   gate.visible=!(camera.y>6.22&&min(eye,car)<1&&max(eye,car)>-1)
 }
}

// A feathered conifer silhouette, with its branches batched on crossed cards.
// The canopy normals below point outward, independent of the card normals.
function pineSpray(rand){
 const n=256,pixels=new Uint8Array(n*n*4)
 function line(x,y,dx,dy,r,v){
   const steps=Math.ceil(hypot(dx,dy))
   for(let i=0;i<=steps;i++){
     const t=i/steps,a=x+dx*t,b=y+dy*t,k=max(.68,r*(1-t))
     for(let z=round(b-k);z<b+k;z++)for(let j=round(a-k);j<a+k;j++){
       if(z<0||j<0||z>=n||j>=n||(j-a)**2+(z-b)**2>k*k)continue
       const ix=(z*n+j)*4
       pixels[ix]=pixels[ix+1]=pixels[ix+2]=v;pixels[ix+3]=255
     }
   }
 }
 line(128,0,0,252,6.6,106)
 for(let j=0;j<92;j++){
   const h=38+2.28*j,w=(1-h/267)*131*(.54+rand()*.49)
   const side=j%2?-1:1,fall=rand()*8-3-w*.081
   line(128,h,side*w,fall,3.35,91)
   for(let k=0;k<32;k++){
     const t=rand(),d=(.19+.81*(1-t))*min(w,29)
     const x=128+side*w*t,y=h+t*fall
     const dx=side*d*(.33+.75*rand()),dy=d*(rand()-.45)*1.73+3.1
     line(x,y,dx,dy,2.7,123+rand()*128)
   }
 }
 return tile(n,n,(a,i)=>{for(let k=0;k<4;k++)a[i+k]=pixels[i+k]})
}

function coast(group,track,rand){
 const samples=[]
 let shore=-Infinity
 for(let d=0;d<track.length;d+=1.35){
   const q=track.at(d);samples.push(q);shore=max(shore,q.x)
 }
 const origin=track.at(0),sx=sin(origin.yaw),sz=cos(origin.yaw)
 const coastX=z=>shore+16+7*sin(z*.074)+4*cos(z*.115)
 function dist(x,z){
   let best=65*65
   for(let j=0;j<samples.length;j++){
     const dx=x-samples[j].x,dz=z-samples[j].z
     best=min(best,dx*dx+dz*dz)
   }
   return Math.sqrt(best)
 }
 function land(x,z,r){
   const rise=clamp((r-10)/28)
   const u=x-origin.x,v=z-origin.z
   const pit=clamp((abs(sx*u-sz*v)-25)*.1)+clamp((abs(sz*u+sx*v)-22)*.1)
   const mass=(.42+.48*track.index)*clamp(pit)*rise*rise
   const ridges=18+6*cos(x*.058+2*sin(.04*z))+7*cos(.082*z+.08*x)+3*sin(.36*x)*cos(.235*z)
   const bank=clamp((max(r-10,0))/24)*clamp((x-coastX(z))/13)
   return -.11+max(0,ridges*mass)*clamp((coastX(z)-x)/14)-bank*12
 }
 // Keep the distant elevations from intersecting the infield and the pits.
 const terrain=new T.PlaneGeometry(348,348,174,174).rotateX(-PI/2)
 const {position:pos,uv}=terrain.attributes,color=[]
 const tint=new T.Color(),covered=new Uint8Array(pos.count)
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),r=dist(x,z),y=land(x,z,r)
   covered[i]=r<track.halfWidth-.25
   pos.setY(i,y);uv.setXY(i,x*.064,z*.064)
   tint.setHex(y<-.2?0xb89b71:y>6?0x4e684b:track.index?0x7d8c50:0x87904b)
   tint.multiplyScalar((.79+.18*sin(x*.31)*cos(z*.25)+rand()*.21)*(.58+.42*clamp((r-7)*.77)))
   color.push(tint.r,tint.g,tint.b)
 }
 // No concealed turf under the asphalt, including on low-precision depth targets.
 const triangles=terrain.index.array,remaining=[]
 for(let i=0;i<triangles.length;i+=3){
   const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
   if(!covered[a]||!covered[b]||!covered[c])remaining.push(a,b,c)
 }
 terrain.setIndex(remaining)
 terrain.setAttribute('color',new T.Float32BufferAttribute(color,3))
 terrain.computeVertexNormals()
 const ground=new T.Mesh(terrain,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}))
 ground.name='Rolling forest & dunes';ground.receiveShadow=true;group.add(ground)
 if(tex.moss){
   ground.material.map=tex.moss
   ground.material.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
       vec3 mulch=texture2D(map,vMapUv).rgb;
       diffuseColor.rgb*=.57+mulch.g*2.6+mulch.r*.92;
     `)
   }
 }
 const pines=new Batch(),trees=track.index?1500:910
 for(let i=0;i<trees;i++){
   const x=rand()*300-150,z=rand()*300-150,r=dist(x,z)
   if(r<12||x>coastX(z)-8)continue
   if(abs((x-origin.x)*sx-(z-origin.z)*sz)<27&&abs((x-origin.x)*sz+(z-origin.z)*sx)<24)continue
   const y=land(x,z,r)-1.44,tall=6+rand()*11,w=tall*(.194+rand()*.123),a=rand()*PI
   const palette=track.index?[0x244f45,0x405935,0x3b663f]:[0x3a654d,0x4d6138,0x456542]
   const c=palette[i%3],gain=.85+rand()*.42
   for(let j=0;j<2;j++){
     const dx=cos(a+j*PI/2)*w,dz=sin(a+j*PI/2)*w
     pines.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+tall,z+dz],[x-dx,y+tall,z-dz],c,gain)
     pines.uv.push(0,0,1,0,1,1,0,1)
   }
 }
 const grove=pines.mesh(group,'Shore pines',{map:pineSpray(rand),roughness:.95,alphaTest:.37})
 const normals=grove.geometry.attributes.normal
 for(let i=0;i<normals.count;i+=4){
   const x=normals.getZ(i),z=-normals.getX(i)
   for(let j=0;j<4;j++){
     const side=(j===0||j===3?-1:1)*(j<2?.92:.67)
     normals.setXYZ(i+j,x*side,j<2?.39:.74,z*side)
   }
 }
 grove.material.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
 }
 const water=new T.Mesh(new T.PlaneGeometry(490,490).rotateX(-PI/2),new T.MeshStandardMaterial({color:0x26819a,roughness:.26}))
 water.name='Pinecone Bay';water.position.y=-1.73;group.add(water)
 const harbor=new Batch()
 const p=frame({...flat,x:shore+29,z:-8})
 // Broad white gallery and lantern on a striped tapered beacon.
 function ring(y,y1,r,r1,c){
   const vertex=(i,h,b)=>p(cos(i*TAU/24)*b,h,sin(i*TAU/24)*b)
   for(let j=0;j<24;j++)harbor.quad(vertex(j,y,r),vertex(j+1,y,r),vertex(j+1,y1,r1),vertex(j,y1,r1),c)
 }
 ring(-2,.15,9.7,8.7,0x605c52)
 for(let j=0;j<4;j++)ring(j*4.2,(j+1)*4.2,3.4-.35*j,3.05-.35*j,j%2?red:ivory)
 ring(16.8,17.3,2.7,2.7,navy);ring(17.3,20,1.75,1.75,0x364f60)
 ring(20,21.58,2.27,.12,red);ring(21.58,23,.115,.08,navy)
 for(let i=0;i<12;i++)harbor.box(p,1.8*cos(i*TAU/12),18.7,1.8*sin(i*TAU/12),.1,2.73,.1,ivory)
 for(let j=0;j<7;j++){
   const c=frame({x:shore+49+37*rand(),z:rand()*197-110,yaw:rand()*2})
   harbor.box(c,0,-1.29,0,1.8,.84,6.7,ivory)
   harbor.box(c,0,4.02,0,.066,10.28,.076,steel)
   for(const side of [-1,1])harbor.quad(c(0,-.51,0),c(0,9.03,0),c(.13,8.83,side*.21),c(.53,-.51,side*3.2),j%3?ivory:0xef7434)
 }
 harbor.mesh(group,'Lighthouse & regatta',{},false)
}

function sky(group){
 const material=new T.ShaderMaterial({
   depthWrite:false,depthTest:false,
   vertexShader:`varying vec3 ray;
    void main(){
      ray=vec3(position.xy/vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,.99999,1.);
    }`,
   fragmentShader:`varying vec3 ray;
    float hash21(vec2 p){
      vec3 z=fract(vec3(p.xyx)*.1031);
      z+=dot(z,z.yzx+33.33);return fract((z.x+z.y)*z.z);
    }
    float fluff(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
    }
    void main(){
      vec3 v=normalize(ray);
      float h=max(0.,v.y);
      vec3 c=mix(vec3(.626,.81,.914),vec3(.056,.343,.72),sqrt(h));
      vec2 p=v.xz*vec2(2.7,4.3)/(h+.089);
      float f=fluff(p)+.46*fluff(p*2.19)+.22*fluff(p*4.27)+.11*fluff(p*8.63);
      c=mix(c,vec3(1.,1.,.995),smoothstep(.88,1.38,f)*.8*smoothstep(.015,.22,h));
      float s=max(0.,dot(v,normalize(vec3(-12.,20.,8.))));
      c+=vec3(1.,.908,.77)*(.21*pow(s,8.)+.6*pow(s,185.)+4.*smoothstep(.99995,.99999,s));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
 })
 const dome=new T.Mesh(new T.PlaneGeometry(2,2),material)
 dome.name='Sea breeze';dome.frustumCulled=false;dome.renderOrder=-10;group.add(dome)
}

export function speedway(track){
 const group=new T.Group(),rand=rng(12802+track.index)
 sky(group);ribbon(group,track);coast(group,track,rand)
 const clearView=paddock(group,track,rand)
 return {group,height,surface:()=> 'street',colliders:[],fogColor:0xcbe5f1,
   background:tex.canopy||null,
   animate(t,s,camera){clearView(s,camera)}
 }
}
