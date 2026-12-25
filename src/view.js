import * as T from 'three'
import {V,put,box,ball,dispose,clamp,sin,cos,hypot,PI,abs,min,max,mix,rng} from './terrain.js'
import {finishCar} from './natural.js'
import {wrap,dist} from './drive.js'
const tmp=V(),F=V(),A=V(),dummy=new T.Object3D()
function contact(){
 const cv=document.createElement('canvas');cv.width=cv.height=128
 const c=cv.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#0d0d09fa');g.addColorStop(.54,'#090a08c8');g.addColorStop(.88,'#100c073a');g.addColorStop(1,'#1c0e0500')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 const a=new T.Mesh(new T.PlaneGeometry(3.4,5.1).rotateX(-PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
 return a
}
function post(){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const m=new T.ShaderMaterial({uniforms:{src:{value:null},depthMap:{value:null},focus:{value:10},pixel:{value:new T.Vector2()},home:{value:0},luma:{value:1}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;uniform sampler2D src;uniform sampler2D depthMap;uniform vec2 pixel;uniform float home,luma,focus;
 float readZ(vec2 uv){return (.15*248.)/(248.-texture2D(depthMap,uv).r*(248.-.15));}
 void main(){
 vec2 q=v-.5; float z=readZ(v);
 float depthBlur=smoothstep(.19,.81,abs(z-focus)/max(1.,z));
 float amount=mix(.38,1.23,home)*depthBlur;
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
 if(z<29.){
  float occ=0.;
  for(int i=0;i<8;i++){
   float a=float(i)*2.4;
   vec2 d=vec2(cos(a),sin(a))*(.85+.55*float(i));
   float h=z-readZ(v+pixel*d);
   occ+=smoothstep(.045,.22,h)*(1.-smoothstep(.24,1.13,h));
  }
  c*=1.-.046*occ;
 }
 float gray=dot(c,vec3(.21,.72,.07));c=mix(vec3(gray),c,1.105);
 c*=1.018-.41*dot(q,q);
 c*=luma*vec3(1.025,1.012,.997);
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
  this.target=new T.WebGLRenderTarget(1,1,{samples:this.gl.capabilities.isWebGL2?4:0})
  this.target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  this.post.m.uniforms.depthMap.value=this.target.depthTexture
  this.target.texture.colorSpace=T.SRGBColorSpace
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
   m.count=wet?610:snow?496:wind||flower?138:80
   m.material.color.set(wet?0xcde9ff:snow?0xffffff:wind?0xff9932:flower?0xffbadc:night?0xffe150:0xfff8bc)
   m.material.opacity=wet?.39:snow?.88:wind||flower?.83:night?.88:.55
   for(let i=0;i<m.count;i++){
    let [a,b,c,k]=this.winds[i],speed=wet?1.43:snow?.16:wind||flower?.09:-.015
    let dx=((a+t*(wind?.144:.004)+sin(t+b*6)*.025)%1-.5)*31,dz=(c-.5)*31
    dummy.position.set(x+dx,y+((b-speed*t)%1+1)%1*11-1,z+dz)
    let size=(.5+k)* (snow?.05:wet?.014:wind||flower?.068:.025)
    dummy.scale.set(size,wet?.24:size*(wind?2.2:1),size);dummy.rotation.set(0,0,wet?-.12:wind?t*3+a*5:0)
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
 change(l,w){
   if(this.world)dispose(this.world.group)
   this.level=l;this.world=w;this.scene.add(w.group)
   let night=l.theme==='night',rain=l.weather==='rain',dusk=l.theme==='dusk'
   this.home=l.mode==='home';this.snap=true;this.bits=[]
   this.sun.color.set(night?0xa4c9ff:rain?0xcfe4ff:dusk?0xffb366:0xffefd2)
   this.sun.intensity=night?1.03:rain?1.43:dusk?2.5:2.24
   this.hemi.color.set(night?0x809de9:rain?0xd2e4ff:dusk?0xffdecf:0xfffcf7)
   this.hemi.groundColor.set(night?0x5670a0:rain?0x9eacb4:0xe1c193)
   this.hemi.intensity=night?1.06:rain?1.91:1.59
   this.rim.intensity=night?.44:dusk?1.3:.74
   this.scene.fog=new T.FogExp2(w.fogColor,night?.045:rain?.03:l.theme==='forest'?.014:.024)
   if(l.theme==='forest'){
    this.sun.color.set(rain?0xdcefff:0xffedcd);this.sun.intensity=rain?1.18:2.65
    this.hemi.intensity=rain?1.48:1.11;this.hemi.groundColor.set(0xb4af99);this.rim.position.set(8,8,12);this.rim.intensity=1.05;this.rim.color.setHex(0xe4f1ff)
   }else {this.rim.position.set(5,8,-14);this.rim.color.setHex(0xffefcb)}
   this.post.m.uniforms.home.value=this.home?1:0
 }
 setModel(model){
   if(this.model)dispose(this.model.root)
   finishCar(model.root);this.model=model;this.scene.add(model.root);this.snap=true
 }
 pose(s,dt){
   let car=this.model.root
   car.position.set(s.x,s.y,s.z);car.rotation.order='YXZ';car.rotation.set(s.pitch,-s.yaw,s.roll)
   this.model.update(dt,s)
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
     s.camYaw+=wrap(s.yaw-s.camYaw)*(this.snap?1:1-Math.exp(-dt*(s.machine?5:4.42)))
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
     cam.position.lerp(A,this.snap?1:1-Math.exp(-dt*9.3))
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
   if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
   this.focus.lerp(target,this.snap||home?1:1-Math.exp(-dt*12))
   cam.lookAt(this.focus);cam.updateMatrixWorld();this.snap=false
   this.post.m.uniforms.focus.value=!home&&isDig&&far?3.6:cam.position.distanceTo(F.set(s.x,s.y+1,s.z))
   if(this.level.theme==='forest')this.sun.position.set(s.x-8,s.y+17,s.z-14)
   else this.sun.position.set(s.x-12,s.y+(this.level.theme==='dusk'?12:20),s.z+8)
   this.sun.target.position.set(s.x,s.y,s.z)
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
   else {gl.setRenderTarget(this.target);gl.render(scene,cam);gl.setRenderTarget(null);gl.render(this.post.scene,this.post.camera)}
 }
 project(x,y,z){return tmp.set(x,y,z).project(this.camera)}
}
