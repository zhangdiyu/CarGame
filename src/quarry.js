import * as T from 'three'
import {SandField,Earthwork} from './earth.js'
import {Mission} from './mission.js'
import {tex} from './natural.js'
import {duneHeight,subsoil,horizon,crescent} from './dunes.js'
import {clamp} from './terrain.js'

const {sin,cos,abs,max,min}=Math
export const pitLevel={mode:'pit',theme:'dunes',name:'鸣沙山 · 月牙泉',seed:9107,
  points:[[0,12.55],[0,8.9]],weather:'sun',type:'digger'}

export function quarry(){
 const group=new T.Group(),colliders=[]
 const field=new SandField({n:896,dx:.15625,level:duneHeight,base:subsoil,dunes:true})
 group.add(field.mesh);horizon(group,field)
 const water=crescent(group,colliders)
 // A sky dome keeps the sun in the direction of the key light. Reflections
 // use a separate, full resolution lat-long radiance texture.
 const sky=new T.Mesh(new T.SphereGeometry(565,48,32),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{env:{value:tex.dunes||null}},
   vertexShader:`varying vec3 ray;void main(){
     ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
     gl_Position=vec4(p.xy,p.w*.999998,p.w);
   }`,
   fragmentShader:`varying vec3 ray;uniform sampler2D env;
   void main(){
     vec3 d=normalize(ray);float h=max(0.,d.y);
     float s=max(0.,dot(d,normalize(vec3(-.92,.43,.32))));
     vec2 st=vec2(.5+atan(d.z,d.x)*.159155,.58+asin(h)*.245);
     vec3 air=mix(vec3(.87,.69,.51),vec3(.17,.37,.6),smoothstep(0.,.58,h));
     vec3 c=mix(air,texture2D(env,st).rgb,.11);
     c+=vec3(1.,.76,.46)*(.22*pow(s,9.)+.27*pow(s,180.)+2.7*pow(s,4100.));
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
   }`}))
 sky.renderOrder=-10;sky.frustumCulled=false;group.add(sky)
 const height=(x,z)=>abs(x)<=70&&abs(z)<=70?field.sample(x,z):duneHeight(x,z)
 return {group,field,height,limit:64,surface:()=> 'sand',colliders,
   fogColor:0xe3cdb0,background:tex.dunes,water,
   animate(t,s,camera){
     water.material.uniforms.clock.value=t
     field.mesh.chooseDetail(camera.x,camera.y,camera.z)
   }}
}

export class Pit extends Mission {
 setup(){
   this.field=this.w.field
   this.soil=new Earthwork(this.field,this.root,this.model)
   this.targets=[{p:[0,-3.65]}]
   this.trackDistance=0;this.count=0
 }
 swap(model,s){
   this.soil.unloadHere()
   this.model=model;this.s=s
   this.soil.attach(model);this.got=false;this.trackDistance=0
 }
 // Assistance is solely a joint trajectory. It never credits a scoop
 // and never teleports a grain to a target.
 startDig(){
   const s=this.s
   if(s.auto||!this.model.solve)return
   s.auto=1;s.flow=null;s.leftX=s.leftY=s.rightX=s.rightY=0
   const a=s.swing,h=s.yaw+a
   const x=s.x+sin(h)*3.44+cos(h)*.195,z=s.z-cos(h)*3.44+sin(h)*.195
   const gap=this.w.height(x,z)-s.y-3.44*sin(s.pitch)*cos(a)-.195*sin(s.roll)
   const cut=clamp((gap-.47)/1.77,-.72,.61)
   this.frames=this.got?
    [[.42,a,.92,.84,1],[.68,a,.92,.84,0],[.31,a,.66,.64,0]]:
    [[.43,a,max(.67,cut+.33),.71,0],[.53,a,cut,.7,.03],[.64,a,cut,.44,1],[.54,a,.91,.65,1]]
   this.manualFrom=s.joints?{...s.joints}:null
   this.beginFrame()
 }
 tracks(dt){
   const {field:f,s}=this
   this.trackDistance+=dt*(abs(s.speed)+abs(s.steer)*.59)
   if(this.trackDistance<f.dx*.74)return
   this.trackDistance%=f.dx*.74
   const fx=sin(s.yaw),fz=-cos(s.yaw),right=cos(s.yaw),rz=sin(s.yaw)
   // Displace material at the leading track shoe to the outside ridge.
   for(const sign of [-1,1]){
     const motion=Math.sign(s.speed-sign*s.steer)
     for(let j=-1;j<=1;j++){
       const side=sign*.81+j*.119,u=motion*.93
       const x=s.x+fx*u+right*side,z=s.z+fz*u+rz*side
       const i=Math.round((x-f.x)/f.dx),l=Math.round((z-f.z)/f.dx),k=l*(f.n+1)+i
       const depth=min(.014*(1-f.scar[k]),f.y[k]-f.bed[k])
       if(depth<.00001)continue
       f.y[k]-=depth;f.scar[k]=min(1,f.scar[k]+.6);f.mark(k)
       f.put(x+right*sign*.29,z+rz*sign*.29,depth*f.a)
     }
   }
 }
 update(dt){
   this.tracks(dt);this.soil.update(dt,this.s)
   this.got=!!this.soil.payload&&this.soil.payload.volume>.00005
 }
}
