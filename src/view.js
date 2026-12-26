import * as T from 'three'
import {V,put,box,ball,dispose,clamp,sin,cos,hypot,PI,abs,min,max,mix,rng} from './terrain.js'
import {finishCar,tex} from './natural.js'
import {wrap,dist} from './drive.js'
const tmp=V(),F=V(),A=V(),upAxis=V(0,1,0),dummy=new T.Object3D()
function contact(){
 const cv=document.createElement('canvas');cv.width=cv.height=128
 const c=cv.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#0d0d09fa');g.addColorStop(.54,'#090a08c8');g.addColorStop(.88,'#100c073a');g.addColorStop(1,'#1c0e0500')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 const a=new T.Mesh(new T.PlaneGeometry(3.4,5.1).rotateX(-PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
 return a
}
// Two low-resolution passes keep highlight bloom local. The scene stays
// in linear light until the depth-aware lens and highlight rolloff.
function glow(type){
 const buffers=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const m=new T.ShaderMaterial({
   uniforms:{source:{value:null},axis:{value:new T.Vector2()},first:{value:1}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 v;uniform vec2 axis;uniform sampler2D source;uniform float first;
   void main(){
     vec3 sum=vec3(0.);
     for(int i=-5;i<=5;i++){
       float k=float(i);
       vec3 c=texture2D(source,v+k*axis).rgb;
       if(first>.5){
         float peak=max(c.r,max(c.g,c.b));
         c=min(c,vec3(4.))*smoothstep(.48,1.54,peak);
       }
       sum+=c*exp(-.105*k*k);
     }
     gl_FragColor=vec4(sum*.184,1.);
   }`
 })
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),m))
 return {output:buffers[1].texture,
   resize(w,h){for(const b of buffers)b.setSize(max(1,Math.floor(w/5)),max(1,Math.floor(h/5)))},
   draw(gl,src){
     for(let i=0;i<2;i++){
       const b=buffers[i]
       m.uniforms.axis.value.set(i?0:1.3/b.width,i?1.3/b.height:0)
       m.uniforms.first.value=1-i;m.uniforms.source.value=i?buffers[0].texture:src
       gl.setRenderTarget(b);gl.render(scene,camera)
     }
   }}
}
function post(){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const m=new T.ShaderMaterial({uniforms:{pixelAngle:{value:0},desert:{value:0},bloom:{value:null},sunUv:{value:new T.Vector3()},range:{value:248},clipStart:{value:.15},forest:{value:0},src:{value:null},depthMap:{value:null},focus:{value:10},pixel:{value:new T.Vector2()},home:{value:0},luma:{value:1}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;uniform sampler2D src;uniform sampler2D depthMap;uniform vec2 pixel;uniform float home,luma,focus,range,clipStart,forest,desert,pixelAngle;
 uniform sampler2D bloom;uniform vec3 sunUv;
 float readZ(vec2 uv){return (clipStart*range)/(range-texture2D(depthMap,uv).r*(range-clipStart));}
 void main(){
 vec2 q=v-.5; float z=readZ(v);
 float depthBlur=smoothstep(.19,.81,abs(z-focus)/max(1.,z));
 float amount=mix(.095+.13*forest,.27,home)*depthBlur;
 vec3 c=texture2D(src,v).rgb;vec3 b=c*1.5;float w=1.5;
 if(amount>.012){
  for(int i=0;i<12;i++){
   float a=float(i)*2.39996;
   vec2 d=vec2(cos(a),sin(a))*sqrt(float(i)+.5)*amount;
   vec3 t=texture2D(src,v+pixel*d).rgb;
   float wk=1.+dot(t,t)*.7;b+=wk*t;w+=wk;
  }
  c=mix(c,b/w,min(1.,amount*3.));
 }
 if(desert>.5&&z<120.){
   // Opposing depth samples cancel the gradient of a planar slope.
   // Clamp the radius in metres, rejecting distant silhouettes.
   float metres=max(.001,z*pixelAngle);
   float occ=0.;
   for(int i=0;i<6;i++){
     float k=float(i);
     float angle=1.19998*k;
     float r=clamp((.053+.024*k*k)/metres,1.,11.);
     vec2 offset=pixel*vec2(cos(angle),sin(angle))*r;
     vec2 dz=z-vec2(readZ(v+offset),readZ(v-offset));
     float radius=metres*r;
     vec2 slope=dz*inversesqrt(dz*dz+vec2(radius*radius));
     slope*=1.-smoothstep(vec2(radius+.18),vec2(3.*radius+.45),abs(dz));
     occ+=max(0.,slope.x+slope.y-.08);
   }
   c*=1.-min(.39,.078*occ)*(1.-smoothstep(34.,120.,z));
 }else if(z<29.){
  float occ=0.;
  for(int i=0;i<8;i++){
   float a=float(i)*2.4;
   vec2 d=vec2(cos(a),sin(a))*(.85+.55*float(i));
   float h=z-readZ(v+pixel*d);
   occ+=smoothstep(.028,.19,h)*(1.-smoothstep(.24,1.13,h));
  }
  c*=1.-.054*occ;
 }
 // The sun is projected from the same direction as the shadow camera.
 // Light leaks through visible gaps only. Nearby subjects stay in focus.
 vec3 light=texture2D(bloom,v).rgb;
 c+=light*(.13+forest*.12-.052*desert);
 if(sunUv.z>.001){
   vec2 dir=sunUv.xy-v;
   float halo=exp(-dot(dir,dir)*2.8)*sunUv.z;
   float scattering=0.;
   for(int i=1;i<=9;i++){
     vec2 uv=v+dir*(float(i)*.066);
     float path=smoothstep(7.,52.,readZ(uv));
     scattering+=path*clamp(texture2D(bloom,uv).g*1.4+.18,0.,1.);
   }
   c+=vec3(1.,.767,.441)*halo*(1.-.53*desert)*(.045+.038*scattering)*smoothstep(1.,12.,z);
 }
 // Neutral highlight rolloff after linear light accumulation.
 c=max(vec3(0.),c*luma);
 float peak=max(c.r,max(c.g,c.b));
 if(desert>.5){
   // Luminance-preserving shoulder. Keep subtle tonal separation in shade
   // and let only the brightest highlights approach white.
   float y=dot(c,vec3(.2126,.7152,.0722));
   float tone=y*(2.05*y+.24)/(y*(2.05*y+1.06)+.285);
   c*=tone/max(.0001,y);
   float high=max(c.r,max(c.g,c.b));
   if(high>.79){
     float roll=1.-.0441/(high-.58);
     c*=roll/high;
     c=mix(c,vec3(roll),.26*(1.-exp(.79-high)));
   }
 }else if(peak>.67){
   float rolled=1.-.1089/(peak-.34);
   c*=rolled/peak;
   c=mix(c,vec3(rolled),.14*(1.-exp(.67-peak)));
 }
 float gray=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(gray),c,.936-forest*.037);
 c*=mix(vec3(.969,.982,1.021),vec3(1.024,1.008,.976),smoothstep(.025,.75,gray));
 c*=.93+.105*smoothstep(.015,.37,gray)+desert*.032;
 c*=1.006-.25*dot(q,q);
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <colorspace_fragment>
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),m))
 return {scene,camera,m}
}
export class View{
 constructor(canvas){
  this.gl=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
  this.gl.outputColorSpace=T.SRGBColorSpace
  this.gl.shadowMap.enabled=true;this.gl.shadowMap.type=T.PCFSoftShadowMap
  const scene=this.scene=new T.Scene()
  this.followEye=V();this.followFocus=V();this.resetLook()
  this.camera=new T.PerspectiveCamera(38,1,.15,248)
  this.sun=put(scene,new T.DirectionalLight(0xffefc4,2.08),-10,18,8)
  this.hemi=put(scene,new T.HemisphereLight(0xfffbef,0xe3cfb6,1.72))
  this.rim=put(scene,new T.DirectionalLight(0xffefcb,.96),5,8,-14)
  const sh=this.sun.shadow
  this.sun.castShadow=true;scene.add(this.sun.target);sh.mapSize.set(2048,2048);sh.normalBias=.026;sh.bias=-.00024
  Object.assign(sh.camera,{near:.5,far:85,left:-19,right:19,top:19,bottom:-19});sh.camera.updateProjectionMatrix()
  this.contact=contact();scene.add(this.contact)
  this.head=put(scene,new T.SpotLight(0xffedac,0,22,.67,.64,1.35));scene.add(this.head.target)
  this.fill=put(scene,new T.PointLight(0xffce70,0,7))
  this.post=post()
  const hdr=this.gl.capabilities.isWebGL2&&this.gl.extensions?.has('EXT_color_buffer_float')
  this.hdr=!!hdr
  this.target=new T.WebGLRenderTarget(1,1,{samples:this.gl.capabilities.isWebGL2?(hdr?2:4):0,type:hdr?T.HalfFloatType:T.UnsignedByteType})
  this.glow=glow(this.target.texture.type)
  this.post.m.uniforms.bloom.value=this.glow.output
  this.target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  this.post.m.uniforms.depthMap.value=this.target.depthTexture
  this.target.texture.colorSpace=hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace
  this.post.m.uniforms.src.value=this.target.texture
  this.scale=1;this.samples=0;this.slow=0;this.focus=V();this.zoom=0;this.light=false;this.resize()
  this.effects()
 }
 size(){return min(devicePixelRatio||1,this.light?1:1.85,Math.sqrt((this.light?1310000:3280000*this.scale*this.scale)/innerWidth/innerHeight))}
 budget(ms){
   if(ms>180||ms<5||this.light||document.hidden||this.snap)return
   this.slow+=Math.min(65,ms)
   if(++this.samples<60)return
   const avg=this.slow/this.samples;this.slow=0;this.samples=0
   const old=this.scale
   if(avg>32)this.scale=max(.65,this.scale-.14)
   else if(avg<17.4)this.scale=min(1,this.scale+.05)
   if(abs(old-this.scale)>.001)this.resize()
 }
 resize(){
   const w=innerWidth,h=innerHeight,px=this.size()
   this.gl.setPixelRatio(px);this.gl.setSize(w,h,false)
   this.target.setSize(this.light?1:Math.floor(w*px),this.light?1:Math.floor(h*px))
   this.glow.resize(this.target.width,this.target.height)
   this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
   this.post.m.uniforms.pixel.value.set(.00206*h/w,.00206)
 }
 effects(){
   let g=this.scene
   let pb=this.dust=new T.InstancedMesh(new T.IcosahedronGeometry(.072,0),new T.MeshBasicMaterial(),200)
   pb.frustumCulled=false;g.add(pb);pb.count=0
   this.bits=[]
   this.stream=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshStandardMaterial({color:0x6bdfff,emissive:0x1489be,emissiveIntensity:.54,roughness:.15}),56)
   g.add(this.stream);this.stream.frustumCulled=false;this.stream.visible=false
   this.motes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xfff3bb,transparent:true,opacity:.67,depthWrite:false}),610)
   this.motes.frustumCulled=false;g.add(this.motes)
   const rand=rng(716)
   this.winds=Array.from({length:610},()=>[rand(),rand(),rand(),rand()])
 }
 burst(x,y,z,kind,n=25){
   const colors=kind==='snow'?[0xf3ffff,0xc2eeff]:kind==='sand'?[0xffcf71,0xbe7433,0xe7a84a]:kind==='splash'?[0x4eccea,0xd9f9ff]:kind==='dirt'?[0xcfab79,0xd4ac84]:[0xf94c51,0xffca20,0x33b9cb,0x9de339,0xf9eeee,0xff9754]
   for(let i=0;i<n;i++){
    let a=Math.random()*PI*2,k=1+Math.random()*(kind==='win'?7:3),j=kind==='dirt'?.18:1
    this.bits.push({x,y,z,vx:sin(a)*k*j,vz:cos(a)*k*j,vy:(2+Math.random()*5)*j,s:(.58+Math.random())*(kind==='win'?1.7:1),life:kind==='win'?1.44:j*(.38+Math.random()*.37),color:new T.Color(colors[i%colors.length])})
   }
 }
 weather(s,dt,mission){
   let {x,y,z,yaw,time:t}=s,cl=this.level.theme,wet=this.level.weather==='rain',snow=cl==='snow',wind=cl==='autumn',flower=cl==='blossom',night=cl==='night'
   const m=this.motes
   m.count=s.sandbox||s.race||s.patrol?0:wet?435:snow?496:wind||flower?138:80
   m.material.color.set(wet?0xcde9ff:snow?0xffffff:wind?0xff9932:flower?0xffbadc:night?0xffe150:0xfff8bc)
   m.material.opacity=wet?.217:snow?.88:wind||flower?.83:night?.88:.55
   for(let i=0;i<m.count;i++){
    let [a,b,c,k]=this.winds[i],speed=wet?1.43:snow?.16:wind||flower?.09:-.015
    let dx=((a+t*(wind?.144:.004)+sin(t+b*6)*.025)%1-.5)*31,dz=(c-.5)*31
    dummy.position.set(x+dx,y+((b-speed*t)%1+1)%1*11-1,z+dz)
    let size=(.5+k)* (snow?.05:wet?.0065:wind||flower?.068:.025)
    dummy.scale.set(size,wet?.13:size*(wind?2.2:1),size);dummy.rotation.set(0,0,wet?-.12:wind?t*3+a*5:0)
    dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
   }
   m.instanceMatrix.needsUpdate=true
   this.stream.visible=s.type==='fire'&&s.action>.05&&!!mission
   if(this.stream.visible){
     if(this.model.nozzle)this.model.nozzle.getWorldPosition(F)
     else F.set(s.x,s.y+2.22,s.z).addScaledVector(A.set(sin(yaw),0,-cos(yaw)),1.4)
     let goal=mission.target.p
     if(!mission.finished&&dist(s,goal)<9)A.set(goal[0],this.world.height(...goal)+.36,goal[1])
     else A.set(x+sin(yaw)*7.6,y+.1,z-cos(yaw)*7.6)
     for(let i=0;i<56;i++){
       let u=(t*1.75+i/56)%1,d=.071+u*.067
       dummy.position.lerpVectors(F,A,u)
       dummy.position.y+=u*(1-u)*6;dummy.position.x+=sin(i*65)*u*.21;dummy.position.z+=cos(i*73)*u*.19
       dummy.scale.setScalar(d);dummy.updateMatrix();this.stream.setMatrixAt(i,dummy.matrix)
     }
     this.stream.instanceMatrix.needsUpdate=true
     if(Math.random()<dt*27)this.burst(A.x,A.y,A.z,'splash',3)
   }
   if(!this.home&&abs(s.speed)>1.7&&Math.random()<dt*16){
      const a=Math.random()>.5?1:-1
      this.burst(x-sin(yaw)*1.46+a*cos(yaw)*.76,y+.16,z+cos(yaw)*1.46+a*sin(yaw)*.76,wet||s.surface==='puddle'?'splash':snow?'snow':'dirt',1)
   }
   let n=0
   for(let i=max(0,this.bits.length-200);i<this.bits.length;i++)if(this.bits[i].life>0)this.bits[n++]=this.bits[i]
   this.bits.length=n
   const mesh=this.dust;mesh.count=this.bits.length
   this.bits.forEach((o,i)=>{
     o.life-=dt;o.x+=o.vx*dt;o.z+=o.vz*dt;o.y+=o.vy*dt;o.vy-=14*dt
     dummy.position.set(o.x,o.y,o.z)
     const scale=o.s*clamp(o.life*3);dummy.scale.set(scale,scale*1.55,scale*.74);dummy.rotation.set(t*8,i+t*3,i)
     dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,o.color)
   })
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }
 resetLook(){
   this.lookYaw=0;this.lookPitch=0;this.lookHold=0
 }
 // Stick input changes the view, never the steering or the follow heading.
 lookAround(s,k,dt){
   const dx=k.rx*dt*2.6,dy=k.ry*dt*1.45
   const q=this.aerial?this.overlook:this.orbit
   if(q){
     this.resetLook()
     if(!dx&&!dy)return
     q.yaw=wrap(q.yaw+dx)
     // Street cameras turn in place. The other cameras orbit a subject.
     if(q.spot)q.pitch=clamp(q.pitch-dy,-1.35,1.45)
     else if(this.aerial)q.pitch=clamp(q.pitch+dy,-.09,1.53)
     else q.pitch=clamp(q.pitch+dy,s.patrol?.04:-.08,1.46)
     return
   }
   if(dx||dy){
     this.lookYaw=wrap(this.lookYaw+dx)
     this.lookPitch+=dy
     this.lookHold=.55
   }else if(this.lookHold>0)this.lookHold-=dt
   else if(this.lookYaw||this.lookPitch){
     const decay=Math.exp(-dt*6.5)
     this.lookYaw*=decay;this.lookPitch*=decay
     if(abs(this.lookYaw)+abs(this.lookPitch)<.0005)this.resetLook()
   }
 }
 applyLook(s,cabin){
   const eye=this.camera.position,focus=this.focus
   const pivot=cabin?A.copy(eye):A.set(s.x,s.y+1.2,s.z)
   const ref=cabin?focus:pivot
   const elevation=Math.atan2(eye.y-ref.y,hypot(eye.x-ref.x,eye.z-ref.z))
   this.lookPitch=clamp(this.lookPitch,(cabin?-1.22:.025)-elevation,1.43-elevation)
   const right=F.set(eye.z-focus.z,0,focus.x-eye.x).normalize()
   const rotate=p=>p.sub(pivot).applyAxisAngle(right,-this.lookPitch).applyAxisAngle(upAxis,-this.lookYaw).add(pivot)
   rotate(focus)
   if(cabin)return
   rotate(eye)
   // Check the new sight line as well as the original follow shot.
   for(let i=1;i<=10;i++){
     const u=i/10,h=this.world.height(mix(s.x,eye.x,u),mix(s.z,eye.z,u))
     eye.y=max(eye.y,pivot.y+(h+.3-pivot.y)/u)
   }
 }
 setScenic(id){
   this.overlook=[
     null,
     {id:1,x:-17,y:15.9,z:-36,yaw:-.205,pitch:.312,r:119,fov:44},
     {id:2,x:-18,y:58,z:-220,yaw:1.53,pitch:-.063,r:152,fov:24},
     {id:3,x:-40,y:7,z:-22,yaw:-2.06,pitch:.036,r:72,fov:32}
   ][id]
   this.snap=true
 }
 change(l,w){
   this.world?.daylight?.dispose()
   if(this.world)dispose(this.world.group)
   this.level=l;this.world=w;this.scene.add(w.group)
   let night=l.theme==='night',rain=l.weather==='rain',dusk=l.theme==='dusk'
   this.home=l.mode==='home';this.snap=true;this.bits=[];this.orbit=null;this.aerial=false;this.setScenic(1)
   this.scene.background=['pit','race','patrol'].includes(l.mode)?null:w.background||null
   this.camera.far=l.mode==='pit'?1580:l.mode==='race'?450:l.mode==='patrol'?550:248;this.camera.updateProjectionMatrix()
   this.post.m.uniforms.range.value=this.camera.far
   this.post.m.uniforms.forest.value=l.theme==='forest'||l.mode==='dig'?1:0
   this.sun.color.set(night?0xa4c9ff:rain?0xcfe4ff:dusk?0xffb366:0xffefd2)
   this.sun.intensity=night?1.03:rain?1.43:dusk?2.5:2.24
   this.hemi.color.set(night?0x809de9:rain?0xd2e4ff:dusk?0xffdecf:0xfffcf7)
   this.hemi.groundColor.set(night?0x5670a0:rain?0x9eacb4:0xe1c193)
   this.hemi.intensity=night?1.06:rain?1.91:1.59
   this.rim.intensity=night?.44:dusk?1.3:.74
   this.scene.fog=new T.FogExp2(w.fogColor,night?.045:rain?.03:l.theme==='forest'?.014:.024)
   if(l.theme==='forest'||l.mode==='dig'){
    this.sun.color.set(rain?0xfff3db:0xffe2ae);this.sun.intensity=rain?2.3:3.05
    this.hemi.intensity=rain?1.21:1.04;this.hemi.groundColor.set(0xb4af99);this.rim.position.set(8,8,12);this.rim.intensity=.42;this.scene.fog.density=rain?.017:.014;this.rim.color.setHex(0xe4f1ff)
   }else {this.rim.position.set(5,8,-14);this.rim.color.setHex(0xffefcb)}
   if(l.mode==='patrol'||l.mode==='race'){
     this.scene.fog.density=l.mode==='race'?.007:.00285
     this.sun.intensity=l.mode==='patrol'?3.81:3.4;this.sun.color.setHex(0xffedd2)
     this.hemi.color.setHex(0xc3e2ff);this.hemi.groundColor.setHex(0xc1aea2)
     this.hemi.intensity=1.4;this.rim.intensity=.23
   }
   this.post.m.uniforms.desert.value=w.daylight?1:0
   this.post.m.uniforms.luma.value=1
   if(w.daylight)this.setDaylight(this.sunIndex||0)
   this.post.m.uniforms.home.value=this.home?1:0
 }
 setDaylight(index){
   const {world:w}=this
   const day=w.daylight
   if(!day)return
   this.sunIndex=index
   w.background=day.select(index,this.hdr)
   const t=day.time
   this.sun.color.setHex(t.sun);this.sun.intensity=t.power
   this.hemi.color.setHex(t.sky);this.hemi.groundColor.setHex(t.bounce)
   this.hemi.intensity=t.fill;this.rim.intensity=0
   this.scene.fog.color.setHex(t.mist);this.scene.fog.density=t.density
   this.post.m.uniforms.luma.value=t.exposure
   if(this.model&&this.modelDay===day)day.bind(this.model.root,true)
 }
 setModel(model){
   this.resetLook()
   if(this.model)dispose(this.model.root)
   this.modelDay=this.world?.daylight
   finishCar(model.root,this.world?.background||tex.canopy,!!this.modelDay)
   this.modelDay?.bind(model.root,true)
   this.model=model;this.scene.add(model.root);this.snap=true
 }
 pose(s,dt){
   let car=this.model.root
   car.position.set(s.x,s.y,s.z);car.rotation.order='YXZ';car.rotation.set(s.pitch,-s.yaw,s.roll)
   this.model.update(dt,s)
   this.contact.visible=!s.sandbox
   this.contact.scale.z=s.type==='med'&&s.real?1.16:1
   this.contact.position.set(s.x,s.y+.032,s.z);this.contact.rotation.order='YXZ';this.contact.rotation.set(s.pitch*.88,-s.yaw,s.roll*.85)
 }
 draw(s,dt,mission,view=0){
   let {camera:cam,scene,gl}=this,home=this.home,t=s.time
   const aspect=cam.aspect,isDig=s.type==='digger',high=view===2,far=view===1,working=isDig&&s.work
   let target=tmp.set(s.x,s.y,s.z),fov=39
   if(home){
     const narrow=aspect<1.34,distance=(isDig?10.66:s.type==='med'&&s.real?9.48:8.48)*max(1,1.57/aspect)
     cam.position.set(.07,distance*.337,distance)
     target.set(-.25*min(2,aspect),isDig?1.24:.868,0)
     fov=31
   }else{
     const travelYaw=s.race?s.yaw-.8*s.slide:s.yaw
     s.camYaw+=wrap(travelYaw-s.camYaw)*(this.snap?1:1-Math.exp(-dt*(s.race?8.9:s.machine?5:4.42)))
     let a=s.camYaw+(working?-.69:0),speed=abs(s.speed)
     let offset=high?9.6:working?9:far?11.1:s.machine?8.24:s.real?8.3+speed*.12:7.45+speed*.113
     let lift=high?15.7:working?7.86:far?8.1:s.machine?4.79:s.type==='post'?3.68+speed*.065:3.44+speed*.063
     let look=high?2.65:working?.98:far?2.41:1.72
     if(aspect<1.18){lift*=1.19;offset*=1.19}
     fov=high?42:working?40:far?43:39.5
     target.addScaledVector(F.set(sin(s.camYaw),0,-cos(s.camYaw)),look)
     target.y+=high?.11:working?.95:s.type==='post'?1.29:1.12
     if(working){target.x+=cos(s.camYaw)*.64;target.z+=sin(s.camYaw)*.64}
     A.set(s.x-sin(a)*offset,s.y+lift,s.z+cos(a)*offset)
     // Smooth the unrotated rig so the previous stick offset never feeds back.
     cam.position.copy(this.followEye.lerp(A,this.snap?1:1-Math.exp(-dt*9.3)))
   }
   if(s.race||s.patrol){
     const a=s.camYaw,boost=s.race?clamp(s.boost*3):0
     const d=(high?5.6:far?13:s.race?10.4:8.6)*max(1,1.11/aspect)
     const h=high?22:far?8.5:s.race?4.85:4.02
     const look=high?4:far?7:s.race?5.9:3.9
     target.set(s.x+sin(a)*look,s.y+(high?0:1.25),s.z-cos(a)*look)
     cam.position.set(s.x-sin(a)*d,s.y+h,s.z+cos(a)*d)
     this.lensBoost=mix(this.snap?0:this.lensBoost||0,boost,1-Math.exp(-dt*8))
     fov=(high?50:far?49:s.race?47:44)+this.lensBoost*6.5
   }else if(!home&&!s.machine&&view===0){
     // A low telephoto tracking shot, retaining the road above the vehicle.
     const rear=s.camYaw-.17,range=(s.type==='post'?9.95:10.16)*max(1,1.25/aspect)
     const eye=this.world.height
     A.set(s.x-sin(rear)*range,s.y+3.29+abs(s.speed)*.037,s.z+cos(rear)*range)
     target.y=s.y+(s.type==='post'?1.27:1.18)
     for(let j=1;j<=10;j++){
       const u=j/10,h=eye(mix(target.x,A.x,u),mix(target.z,A.z,u))
       A.y=max(A.y,target.y+(h+.43-target.y)/u)
     }
     cam.position.copy(A);fov=33
   }
   if(!home&&isDig&&far&&this.model.cabinEye){
     const a=s.yaw+s.swing+.21
     this.model.cabinEye.getWorldPosition(cam.position)
     target.copy(cam.position).add(A.set(sin(a),-.726,-cos(a)))
     fov=78;this.snap=true
   }
   if(!home&&isDig&&view===3){
     let a=s.yaw+s.swing-.91
     const q=s.yaw+s.swing
     target.set(s.x+sin(q)*1.45,s.y+1.25,s.z-cos(q)*1.45)
     cam.position.copy(target).add(A.set(-sin(a)*7.6,3.1,cos(a)*7.6))
     fov=40;this.snap=true
   }
   const station=s.patrol&&this.orbit?.spot
   if(s.patrol&&this.orbit){
     const {yaw,pitch,r}=this.orbit
     if(station){
       cam.position.set(station.x,station.y,station.z)
       target.copy(cam.position).add(A.set(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)).multiplyScalar(24))
       fov=r
     }else{
       target.set(s.x,s.y+1.32,s.z)
       cam.position.set(s.x-sin(yaw)*r*cos(pitch),target.y+r*sin(pitch),s.z+cos(yaw)*r*cos(pitch))
       fov=46
     }
   }
   if(s.sandbox&&(!far||!isDig||this.orbit)){
     const arm=s.yaw+(working?s.swing:0)
     const q=this.orbit,side=view===3
     const az=q?.yaw??(side?arm-1.38:working?arm-.922:s.camYaw-.45)
     const pitch=q?.pitch??(high?1.16:side?.21:working?.271:far?.5:.233)
     const r=(q?.r??(high?21:side?6.9:working?9.56:far?12:8.1))*max(1,1.22/aspect)
     const look=working?1.52:1.12
     target.set(s.x+sin(arm)*look,s.y+(high?.36:working?1.11:1.19),s.z-cos(arm)*look)
     const point=this.world.height
     const viewHeight=point(target.x,target.z)
     target.y=max(target.y,viewHeight+.28)
     A.set(target.x-sin(az)*r*cos(pitch),target.y+sin(pitch)*r,target.z+cos(az)*r*cos(pitch))
     // Maintain an unobstructed sight line when the camera swings uphill.
     for(let j=2;j<=14;j++){
       const u=j/14,h=point(mix(target.x,A.x,u),mix(target.z,A.z,u))
       A.y=max(A.y,target.y+(h+.23-target.y)/u)
     }
     cam.position.copy(A)
     fov=high?51:side?41:45
   }
   if(s.sandbox&&this.aerial){
     const {yaw,pitch,r,x,y,z}=this.overlook
     const range=r*max(1,1.49/aspect)
     target.set(x,this.overlook.id===1?min(y,r*.156):y,z)
     cam.position.set(target.x-sin(yaw)*range*cos(pitch),target.y+range*sin(pitch),target.z+cos(yaw)*range*cos(pitch))
     cam.position.y=max(cam.position.y,this.world.height(cam.position.x,cam.position.z)+2.6)
     fov=this.overlook.fov
   }
   // A longer near plane gives distant glazing and reliefs more depth
   // precision on mobile GPUs. Preserve the close cabin view elsewhere.
   const near=station?1.3:s.patrol?.48:.15
   if(cam.fov!==fov||cam.near!==near){
     cam.fov=fov;cam.near=near;cam.updateProjectionMatrix()
     this.post.m.uniforms.clipStart.value=near
   }
   this.post.m.uniforms.pixelAngle.value=.00412*Math.tan(fov*PI/360)
   this.focus.copy(this.followFocus.lerp(target,this.snap||home?1:1-Math.exp(-dt*12)))
   if(!home&&!this.orbit&&!this.aerial&&(this.lookYaw||this.lookPitch)){
     this.applyLook(s,isDig&&far&&this.model.cabinEye)
   }
   if(!station)this.world.clearCamera?.(cam.position,this.focus,s)
   cam.lookAt(this.focus);cam.updateMatrixWorld();this.snap=false
   this.post.m.uniforms.focus.value=station?24:!home&&isDig&&far?3.6:cam.position.distanceTo(F.set(s.x,s.y+1,s.z))
   if(s.sandbox)this.sun.position.set(s.x,s.y,s.z).addScaledVector(this.world.daylight.sun,43)
   else if(s.patrol){
     const centre=station?target:s
     this.sun.position.set(centre.x-44,centre.y+91,centre.z+68)
   }
   else if(this.level.theme==='forest'||this.level.mode==='dig')this.sun.position.set(s.x-3.5,s.y+8.2,s.z-19)
   else this.sun.position.set(s.x-12,s.y+(this.level.theme==='dusk'?12:20),s.z+8)
   if(station)this.sun.target.position.copy(target)
   else this.sun.target.position.set(s.x,s.y,s.z)
   // Keep high shadow resolution at the tool edge. The aerial preset
   // centres a wider shadow map over the reeds, roofs and courtyard instead.
   const shadow=this.sun.shadow.camera,extent=this.aerial?81:s.patrol?37:s.race?32:19
   if(shadow.right!==extent){
     Object.assign(shadow,{left:-extent,right:extent,bottom:-extent,top:extent,far:this.aerial?360:s.patrol?210:85})
     shadow.updateProjectionMatrix()
   }
   if(this.aerial){
     this.sun.target.position.copy(target)
     this.sun.position.copy(target).addScaledVector(this.world.daylight.sun,182)
   }
   if(s.sandbox){
     const day=this.world.daylight
     // Stabilise sub-texel motion in the dynamic projection on slow turns.
     const right=A.crossVectors(day.sun,cam.up).normalize(),up=F.crossVectors(right,day.sun)
     const anchor=this.sun.target.position,pixel=2*extent/this.sun.shadow.mapSize.width
     for(const axis of [right,up]){
       const d=axis.dot(anchor),shift=Math.round(d/pixel)*pixel-d
       anchor.addScaledVector(axis,shift);this.sun.position.addScaledVector(axis,shift)
     }
     day.prepare(gl,this.world.field.revision,s.time)
   }
   const sunUv=this.post.m.uniforms.sunUv.value
   sunUv.subVectors(this.sun.position,this.sun.target.position).normalize().multiplyScalar(60).add(cam.position).project(cam)
   const visible=sunUv.z<1&&sunUv.z>0&&this.level.weather!=='rain'
   sunUv.set(.5+.5*sunUv.x,.5+.5*sunUv.y,visible?clamp(1.9-abs(sunUv.x))*clamp(2.35-abs(sunUv.y)):0)
   const night=this.level.theme==='night'
   this.head.position.set(s.x+sin(s.yaw)*1.6,s.y+1.05,s.z-cos(s.yaw)*1.6)
   this.head.target.position.set(s.x+sin(s.yaw)*8.5,s.y-.31,s.z-cos(s.yaw)*8.5)
   this.head.intensity=night?112:this.level.theme==='dusk'||s.weather==='rain'?33:0
   this.fill.position.set(s.x,s.y+3.68,s.z);this.fill.intensity=night?11:0
   this.world.animate(t,s,cam.position);this.weather(s,dt,mission)
   if(home&&!this.snap&&this.lastShadow===s.yaw)this.gl.shadowMap.autoUpdate=false
   else this.gl.shadowMap.autoUpdate=true
   this.lastShadow=s.yaw
   if(this.light){gl.setRenderTarget(null);gl.render(scene,cam)}
   else {gl.setRenderTarget(this.target);gl.render(scene,cam);this.glow.draw(gl,this.target.texture);gl.setRenderTarget(null);gl.render(this.post.scene,this.post.camera)}
 }
 project(x,y,z){return tmp.set(x,y,z).project(this.camera)}
}
