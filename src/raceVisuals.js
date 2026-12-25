import * as T from 'three'
import {clamp,rng} from './terrain.js'

const {sin,cos,abs,min,max,hypot}=Math
const basicVertex=`
 varying vec2 v;
 void main(){
   v=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`

// A bounded pool of quads per effect. Positions are allocated only once and
// stale trails are retired in the shader instead of splicing scene children.
function batch(root,name,size,clock,fragment,vertex=basicVertex,additive=false){
 const geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(size*12),3).setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array(size*8),2)
 const born=new T.BufferAttribute(new Float32Array(size*4).fill(-100),1).setUsage(T.DynamicDrawUsage)
 const indices=[]
 for(let j=0;j<size;j++){
   const i=j*4
   indices.push(i,i+1,i+2,i,i+2,i+3)
   uv.array.set([0,0,1,0,1,1,0,1],8*j)
 }
 geo.setIndex(indices);geo.setDrawRange(0,0)
 geo.setAttribute('position',pos);geo.setAttribute('uv',uv);geo.setAttribute('startTime',born)
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   blending:additive?T.AdditiveBlending:T.NormalBlending,
   uniforms:{clock},vertexShader:'uniform float clock;attribute float startTime;\n'+vertex,
   fragmentShader:'uniform float clock;varying vec2 v;\n'+fragment
 })
 const mesh=new T.Mesh(geo,material)
 mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=4+root.children.length
 root.add(mesh)
 let count=0,head=0,changed=false
 return {
   mesh,pos,uv,
   clear(){count=head=0},
   next(){
     const i=head*4
     born.array.fill(clock.value,i,i+4)
     head=(head+1)%size;count=min(count+1,size);changed=true
     return i
   },
   flush(){
     if(changed){pos.needsUpdate=born.needsUpdate=true;changed=false}
     geo.setDrawRange(0,count*6)
   }
 }
}

function boostLanes(root,track,clock){
 const count=10
 const strips=batch(root,'Induction strips',track.pads.length*count,clock,`
   void main(){
     float x=abs(v.x-.5)*2.;
     float stripe=3.*v.y+.73*x;
     float aa=min(.23,fwidth(stripe)*.54+.008);
     float arrow=1.-smoothstep(.155-aa,.155+aa,abs(fract(stripe)-.73));
     float flow=.5+.5*cos(6.28318*(v.y-clock*1.43));
     vec3 c=mix(vec3(.009,.072,.157),vec3(.012,.42,.71),.18+flow*.77);
     c+=vec3(.016,.28,.61)*pow(x,4.);
     c=mix(c,vec3(.26,1.12,1.48)*(1.+flow*.47),arrow*(1.-smoothstep(.72,.81,x)));
     c+=vec3(.17,.79,.88)*(1.-smoothstep(.019,.052,abs(x-.929)));
     gl_FragColor=vec4(c,.91);
     #include <colorspace_fragment>
   }`)
 for(const pad of track.pads)for(let j=0;j<count;j++){
   const start=strips.next()
   for(let k=0;k<4;k++){
     const u=k===1||k===2?1:0,v=(j+(k>1?1:0))/count
     const p=track.at(pad.distance+(v-.5)*6,pad.lane+(u-.5)*3.8)
     strips.pos.setXYZ(start+k,p.x,p.y+.019,p.z)
     strips.uv.setXY(start+k,u,v)
   }
 }
 strips.flush()
}

function skidMarks(root,clock){
 const marks=batch(root,'Tyre impressions',1152,clock,`
   varying float age;
   void main(){
     if(age>7.)discard;
     float fade=1.-smoothstep(3.,7.,age);
     float edge=smoothstep(.0,.115,min(v.x,1.-v.x));
     float groove=smoothstep(.022,.079,abs(abs(v.x-.5)-.221));
     gl_FragColor=vec4(.009,.012,.016,.51*fade*edge*(.61+.39*groove));
     #include <colorspace_fragment>
   }`,`
   varying vec2 v;
   varying float age;
   void main(){
     v=uv;age=clock-startTime;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`)
 marks.mesh.material.polygonOffset=true
 marks.mesh.material.polygonOffsetFactor=-1
 marks.mesh.material.polygonOffsetUnits=-1
 return marks
}

function tyreSmoke(root,clock){
 return batch(root,'Brake haze',192,clock,`
   varying float age;
   void main(){
     if(age>=1.)discard;
     vec2 q=2.*v-1.;
     float f=max(0.,1.-dot(q,q));
     float turbulence=.76+.16*cos(q.x*7.+age*5.)*sin(q.y*8.-age*3.);
     gl_FragColor=vec4(.61,.65,.7,.31*f*f*turbulence*(1.-age));
     #include <colorspace_fragment>
   }`,`
   varying vec2 v;
   varying float age;
   void main(){
     v=uv;age=clamp((clock-startTime)*1.42,0.,1.);
     vec4 center=modelViewMatrix*vec4(position,1.);
     float phase=dot(position.xz,vec2(18.12,9.07));
     center.xy+=vec2(.38*sin(phase),.65+.14*cos(phase))*age;
     center.xy+=(uv-.5)*(.61+age*1.95);
     gl_Position=projectionMatrix*center;
   }`)
}

function wake(root,clock,count){
 return batch(root,'Slipstream',count*4,clock,`
   void main(){
     float axis=abs(2.*v.x-1.);
     float core=1.-smoothstep(.0,.32,axis);
     float wave=.84+.16*cos(36.*v.y-clock*26.);
     float tail=1.-smoothstep(.04,1.,v.y);
     float alpha=(.41*(1.-axis)+.32*core)*tail*wave;
     vec3 c=mix(vec3(.011,.29,1.54),vec3(.41,1.42,1.75),core*tail);
     gl_FragColor=vec4(c,alpha);
     #include <colorspace_fragment>
   }`,basicVertex,true)
}

export function raceVisuals(track,states){
 const root=new T.Group(),clock={value:0},rand=rng(4580)
 boostLanes(root,track,clock)
 const marks=skidMarks(root,clock),smoke=tyreSmoke(root,clock),jets=wake(root,clock,states.length)
 let lastSkid=-10
 const wheels=states.map(()=>[-1,1].map(side=>({side,active:false,smoked:-1})))
 function update(dt){
   clock.value+=dt
   jets.clear()
   for(let i=0;i<states.length;i++){
     const s=states[i],c=cos(s.yaw),a=sin(s.yaw),y=s.y
     for(const wheel of wheels[i]){
       const side=wheel.side
       if(s.drifting&&s.speed>5){
         lastSkid=clock.value
         const x=s.x+c*side*.745-a*1.27,z=s.z+a*side*.745+c*1.27
         const distance=wheel.active?hypot(x-wheel.x,z-wheel.z):Infinity
         if(distance>.18){
           const dx=c*.118,dz=a*.118
           if(distance<3.3){
             const k=marks.next()
             marks.pos.setXYZ(k,wheel.x-wheel.dx,wheel.y,wheel.z-wheel.dz)
             marks.pos.setXYZ(k+1,wheel.x+wheel.dx,wheel.y,wheel.z+wheel.dz)
             marks.pos.setXYZ(k+2,x+dx,y,z+dz)
             marks.pos.setXYZ(k+3,x-dx,y,z-dz)
           }
           wheel.x=x;wheel.y=y;wheel.z=z;wheel.dx=dx;wheel.dz=dz;wheel.active=true
         }
         if(clock.value-wheel.smoked>.057){
           const k=smoke.next(),X=x+(rand()-.5)*.28,Z=z+(rand()-.5)*.28
           for(let j=k;j<k+4;j++)smoke.pos.setXYZ(j,X,y+.14,Z)
           wheel.smoked=clock.value
         }
       }else wheel.active=false
       if(s.boost>0&&s.speed>1){
         const strength=clamp(s.boost*8)*clamp(s.speed/14)
         const length=(3.1+.3*sin(23*s.time+i))*strength
         // Two tapered crossed strips remain visible from every chase angle.
         for(let j=0;j<2;j++){
           const start=jets.next()
           for(let k=0;k<4;k++){
             const tail=k>1?1:0,r=(k===1||k===2?1:-1)*(tail?.062:.246)*strength
             const w=side*(.638+.23*tail)+(j?0:r)
             const d=1.62+tail*length
             jets.pos.setXYZ(start+k,s.x+c*w-a*d,y+.31-.084*tail+(j?r:0),s.z+a*w+c*d)
           }
         }
       }
     }
   }
   marks.mesh.visible=clock.value-lastSkid<7
   smoke.mesh.visible=clock.value-lastSkid<.72
   marks.flush();smoke.flush();jets.flush()
 }
 return {root,update}
}
