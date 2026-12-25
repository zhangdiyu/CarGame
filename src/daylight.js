import * as T from 'three'

// Radiance and irradiance are in relative linear units. Each sun vector
// points from the ground toward the source, with a unit horizontal run.
export const times=[
 {name:'午后',direction:[-.47,.404,.883],sun:0xffead2,power:5.17,sky:0xa9d2ff,bounce:0xf7bf85,fill:1.045,
  zenith:[.024,.267,.552],horizon:[.611,.794,.955],ground:[.455,.245,.106],mist:0xf2dbbe,density:.00159,exposure:1.04},
 {name:'晴昼',direction:[.72,1.36,-.694],sun:0xfff4dd,power:4.18,sky:0xbfdbff,bounce:0xf1cf98,fill:1.21,
  zenith:[.044,.209,.481],horizon:[.66,.82,.95],ground:[.56,.32,.145],mist:0xd7e1e6,density:.00124,exposure:.844},
 {name:'日落',direction:[-.795,.302,-.607],sun:0xffc18a,power:5.7,sky:0x95baff,bounce:0xf7a369,fill:.91,
  zenith:[.067,.139,.326],horizon:[1.22,.526,.266],ground:[.302,.121,.044],mist:0xeeb997,density:.00164,exposure:1.2}
]
const {sin,cos,PI,min,max,pow}=Math
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}

// Lat-long radiance shared by the visible sky and the vehicle's filtered
// reflections. No browser canvas, external HDR files or per-frame capture.
function radiance(t,sun,hdr){
 const width=512,height=256
 const bytes=hdr?new Uint16Array(width*height*4):new Uint8Array(width*height*4)
 const encode=hdr?T.DataUtils.toHalfFloat:x=>Math.round(255*min(1,max(0,x)))
 const solar=new T.Color(t.sun).toArray()
 for(let i=0;i<width;i++){
   const phi=((i+.5)/width-.5)*2*PI,x=cos(phi),z=sin(phi)
   const edge=.078+.043*sin(phi*4.0+.71)+.021*cos(phi*9-.26)+.009*sin(phi*23)
   for(let j=0;j<height;j++){
     const theta=((j+.5)/height-.5)*PI,y=sin(theta),r=cos(theta)
     const mu=max(0,(sun.x*x+sun.z*z)*r+sun.y*y)
     const haze=1-pow(max(0,y),.57)
     const halo=(.24*pow(mu,8)+.45*pow(mu,76)+2.95*pow(mu,2250))*t.power*.203
     const k=(j*width+i)*4,land=smooth((edge-y)*83+.5)
     const albedo=.84+.15*sin(phi*5+2*theta)+.11*cos(13*phi-5*theta)+.06*sin(29*phi+2*theta)
     for(let c=0;c<3;c++){
       const sky=t.zenith[c]+(t.horizon[c]-t.zenith[c])*haze*haze+solar[c]*halo
       const sand=t.ground[c]*albedo*(.74+.26*max(0,1+y))
       bytes[k+c]=encode(sky+(sand-sky)*land)
     }
     bytes[k+3]=encode(1)
   }
 }
 const map=new T.DataTexture(bytes,width,height,T.RGBAFormat,hdr?T.HalfFloatType:T.UnsignedByteType)
 map.name=t.name+' · 沙海环境光'
 map.colorSpace=T.LinearSRGBColorSpace;map.mapping=T.EquirectangularReflectionMapping
 map.wrapS=T.RepeatWrapping;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}

// The wide atlas includes the coarse terrain so casts cross the border
// of the editable field. The local camera tracks moving parts at full detail.
export const atlasGLSL=`
 uniform sampler2D basinDepth;
 uniform float basinReady;
 float basinLight(vec3 v){
   if(basinReady<.5)return 1.;
   vec3 d=abs(v-.5);
   float border=max(max(d.x,d.y),d.z);
   if(border>=.5)return 1.;
   vec2 grid=v.xy*2048.-.5;
   vec2 q=(floor(grid)+.5)/2048.,f=fract(grid);
   const vec2 stepUV=vec2(1./2048.,0.);
   vec4 sampleZ=vec4(unpackRGBAToDepth(texture2D(basinDepth,q)),
                    unpackRGBAToDepth(texture2D(basinDepth,q+stepUV.xy)),
                    unpackRGBAToDepth(texture2D(basinDepth,q+stepUV.yx)),
                    unpackRGBAToDepth(texture2D(basinDepth,q+stepUV.xx)));
   vec4 lit=smoothstep(vec4(v.z-.00053),vec4(v.z-.00014),sampleZ);
   float light=mix(mix(lit.x,lit.y,f.x),mix(lit.z,lit.w,f.x),f.y);
   return mix(light,1.,smoothstep(.443,.499,border));
 }
`
const info='getDirectionalLightInfo( directionalLight, directLight );'
const shade=info+`
 #if UNROLLED_LOOP_INDEX == 0
   directLight.color*=basinLight(vBasin);
 #endif
`

export class Daylight {
 constructor(){
   this.sun=new T.Vector3()
   this.maps=[]
   this.casters=new T.Scene()
   this.casters.name='Mingsha static depth'
   this.casters.background=new T.Color(0xffffff)
   this.materials=new Map()
   this.atlas=new T.WebGLRenderTarget(2048,2048,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
   this.camera=new T.OrthographicCamera(-202,202,147,-147,2,910)
   this.uniforms={basinDepth:{value:this.atlas.texture},basinReady:{value:0},basinMatrix:{value:new T.Matrix4()},
     desertSun:{value:this.sun},beam:{value:new T.Color()},radianceMap:{value:null},skyFill:{value:new T.Color()},skyTop:{value:new T.Vector3()},skyEdge:{value:new T.Vector3()},rigPose:{value:new T.Vector4(0,0,0,1)}}
   this.installed=new WeakSet()
 }
 // Reuse immutable geometry and alpha test the actual leaf cutouts.
 addBlockers(list){
   for(const o of list){
     if(!o.isMesh||o.material.transparent)continue
     const cutout=o.material.alphaTest>0,terrain=o.material.shadowSide===T.BackSide
     const key=cutout?o.material.map:terrain?'ridge':'structure'
     if(!this.materials.has(key))this.materials.set(key,new T.MeshDepthMaterial({
       depthPacking:T.RGBADepthPacking,side:terrain?T.BackSide:T.DoubleSide,
       alphaTest:cutout?o.material.alphaTest:0,map:cutout?o.material.map:null
     }))
     o.updateMatrixWorld(true)
     const proxy=new T.Mesh(o.geometry,this.materials.get(key))
     proxy.matrixAutoUpdate=false;proxy.matrix.copy(o.matrixWorld)
     this.casters.add(proxy)
   }
 }
 prepare(renderer,revision,now){
   // Far-field edits coalesce. A vehicle reset may rewind simulation time.
   if(this.revision!==revision&&(now<this.lastUpdate||now-this.lastUpdate>1.2))this.pending=true
   if(!this.pending||!renderer.getRenderTarget)return
   const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
   try{
     renderer.shadowMap.autoUpdate=false
     renderer.setRenderTarget(this.atlas)
     renderer.render(this.casters,this.camera)
     this.uniforms.basinReady.value=1;this.pending=false
     this.revision=revision;this.lastUpdate=now
   }finally{
     renderer.setRenderTarget(target)
     renderer.shadowMap.autoUpdate=shadows
   }
 }
 select(index,hdr){
   const t=this.time=times[index]
   this.index=index;this.sun.fromArray(t.direction).normalize()
   const u=this.uniforms
   u.radianceMap.value=this.maps[index]??=radiance(t,this.sun,hdr)
   u.skyTop.value.fromArray(t.zenith);u.skyEdge.value.fromArray(t.horizon)
   u.beam.value.setHex(t.sun).multiplyScalar(t.power)
   u.skyFill.value.setHex(t.sky).multiplyScalar(t.fill)
   const cam=this.camera,center=new T.Vector3(0,20,-29)
   cam.position.copy(center).addScaledVector(this.sun,443)
   cam.lookAt(center);cam.updateMatrixWorld()
   u.basinMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
     .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
   u.basinReady.value=0;this.pending=true
   return u.radianceMap.value
 }
 bind(root,vehicle=false){
   root.traverse(o=>{
     const m=o.material
     if(!m?.isMeshStandardMaterial)return
     if(vehicle&&m.envMap)m.envMap=this.uniforms.radianceMap.value
     if(this.installed.has(m))return
     this.installed.add(m)
     const original=m.onBeforeCompile,key=m.customProgramCacheKey()
     m.customProgramCacheKey=()=>key+'-daylight'
     m.onBeforeCompile=(s,r)=>{
       original.call(m,s,r)
       Object.assign(s.uniforms,this.uniforms)
       s.vertexShader='uniform mat4 basinMatrix; varying vec3 vBasin;\n'+s.vertexShader
         .replace('#include <project_vertex>',`
           #include <project_vertex>
           vec4 basinPoint=vec4(transformed,1.);
           #ifdef USE_INSTANCING
             basinPoint=instanceMatrix*basinPoint;
           #endif
           vBasin=(basinMatrix*modelMatrix*basinPoint).xyz;
         `)
       s.fragmentShader=s.fragmentShader
         .replace('#include <packing>','#include <packing>\nvarying vec3 vBasin;\n'+atlasGLSL)
         .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
         .replace(info,shade)
     }
   })
 }
 dispose(){
   this.maps.forEach(tex=>tex.dispose())
   for(const m of this.materials.values())m.dispose()
   this.atlas.dispose()
 }
}
