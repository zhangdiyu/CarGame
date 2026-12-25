import * as T from 'three'
const {sin,cos,sqrt,PI,min,max,abs}=Math
export const tex={}
export async function loadLand(){
 if(typeof GAME_ASSETS==='undefined')return
 const loader=new T.TextureLoader()
 await Promise.all(Object.entries(GAME_ASSETS).map(async([name,src])=>{
    const m=await loader.loadAsync(src)
    m.colorSpace=T.SRGBColorSpace;m.anisotropy=8
    m.wrapS=m.wrapT=T.RepeatWrapping
    if(name==='canopy')m.mapping=T.EquirectangularReflectionMapping
    tex[name]=m
 }))
}
// Each rigid part has object-space finish coordinates, so dirt and grain
// travel with moving panels, bucket teeth, track links and wheel assemblies.
export function finishCar(root,environment=tex.canopy,desert=false){
 const installed=new Set()
 root.traverse(o=>{
   if(!o.isMesh||!o.material?.isMeshStandardMaterial)return
   const m=o.material
   if(installed.has(m))return
   installed.add(m)
   const machine=!!root.userData.machine
   const glass=m.transparent||o.name==='glass'||o.name==='tint'
   const metal=m.metalness>.4
   m.envMap=environment||null
   m.envMapIntensity=glass?1.22:metal?1.68:m.roughness<.39?.94:.38
   if(m.transparent){m.depthWrite=false;m.forceSinglePass=true;o.castShadow=false}
   m.fog=false
   if(desert&&machine){
     if(glass){
       m.envMapIntensity=1.34
       m.roughness=.17
       m.clearcoatRoughness=.16
       return
     }
     if(!m.vertexColors||m.emissive.getHex())return
     // Match the rigid-part batches built by makeMachine. Track links and
     // dark structural steel share one material, including instanced draws.
     if(m.isMeshPhysicalMaterial){
       m.setValues({roughness:.31,metalness:.035,clearcoat:.68,clearcoatRoughness:.225,envMapIntensity:.93})
     }else if(!metal){
       m.setValues({roughness:.84,metalness:.01,envMapIntensity:.64}) // rubber
     }else if(m.roughness<.25){
       m.setValues({roughness:.19,metalness:.92,envMapIntensity:1.17}) // piston rods
     }else if(m.roughness<.4){
       m.setValues({roughness:.325,metalness:.77,envMapIntensity:1.24}) // machined fittings
     }else{
       m.setValues({roughness:.56,metalness:.63,envMapIntensity:1.08}) // tracks and bucket
     }
     m.customProgramCacheKey=()=>'desert-machine'
     m.onBeforeCompile=shader=>{
       // Use the live chassis frame so raised tools stay clean and the dust
       // line follows the tracks even on a slope. mvPosition includes instances.
       shader.uniforms.chassis={value:root.matrixWorld}
       shader.vertexShader='uniform mat4 chassis; varying vec4 panel;\n'+
         shader.vertexShader.replace('#include <project_vertex>',`
           #include <project_vertex>
           vec3 fromBase=mvPosition.xyz-(viewMatrix*chassis[3]).xyz;
           panel=vec4(position,dot(fromBase,mat3(viewMatrix)*chassis[1].xyz));
         `)
       shader.fragmentShader='varying vec4 panel;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         float foot=1.-smoothstep(.04,1.18,panel.w);
         float detail=1.-smoothstep(.03,.12,length(fwidth(panel.xyz)));
         vec3 grain=sin(panel.xyz*vec3(11.,16.,9.)+panel.yzx*7.);
         float stain=detail*(grain.x*grain.y+.5*grain.z);
         float film=foot*(.085+.031*stain);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.194,.089),film);
       `).replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         roughnessFactor+=.53*film+.022*stain+.04*(1.-detail);
       `).replace('#include <metalnessmap_fragment>',`
         #include <metalnessmap_fragment>
         metalnessFactor*=1.-film;
       `).replace('#include <aomap_fragment>',`
         #include <aomap_fragment>
         reflectedLight.indirectDiffuse*=1.-.29*foot;
         reflectedLight.indirectSpecular*=1.-.19*foot;
       `)
     }
     return
   }
   if(glass||!m.vertexColors||m.emissive.getHex())return
   const mixed=!!m.userData.mixedFinish
   m.customProgramCacheKey=()=>['coachwork3',machine,mixed].join('-')
   m.onBeforeCompile=shader=>{
     const fields='varying vec3 panelPoint;'+(machine?'varying vec3 panelNormal;':'')
     shader.vertexShader=fields+
       (mixed?'attribute vec2 finish; varying vec2 panelFinish;':'')+'\n'+
       shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanelPoint=position;'+(machine?'panelNormal=normal;':'')+(mixed?'panelFinish=finish;':''))
     shader.fragmentShader=fields+`
       ${mixed?'varying vec2 panelFinish;':''}
       float paintNoise(vec3 q){
         q=fract(q*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
       }
       float fleck(vec3 q){
         vec3 i=floor(q),u=fract(q);u=u*u*(3.-2.*u);
         return mix(mix(mix(paintNoise(i),paintNoise(i+vec3(1,0,0)),u.x),
           mix(paintNoise(i+vec3(0,1,0)),paintNoise(i+vec3(1,1,0)),u.x),u.y),
           mix(mix(paintNoise(i+vec3(0,0,1)),paintNoise(i+vec3(1,0,1)),u.x),
           mix(paintNoise(i+vec3(0,1,1)),paintNoise(i+vec3(1)),u.x),u.y),u.z);
       }
     `+shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec3 shell=panelPoint;
       float patches=fleck(shell*8.5);
       float chips=fleck(shell*vec3(41.,79.,51.));
       float grit=paintNoise(floor(shell*365.));
       float foot=1.-smoothstep(.1,1.04,panelPoint.y+.32*patches);
       float specks=smoothstep(.67,.85,chips*.63+grit*.37);
       float film=(patches*.16+specks*.46+.042)*foot*${machine?'1.0':'.36'};
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.234,.161,.092),film);
       diffuseColor.rgb*=.975+.035*grit+.021*patches;
       ${machine?`float rim=1.-max(max(abs(panelNormal.x),abs(panelNormal.y)),abs(panelNormal.z));
       float wear=smoothstep(.071,.205,rim)*smoothstep(.47,.79,chips)*.51;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.207,.173),wear);`:''}
     `).replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       ${mixed?'roughnessFactor=panelFinish.x;':''}
       roughnessFactor=clamp(roughnessFactor+.27*film+.082*(patches-.5)+.064*(grit-.5),.075,.97);
     `).replace('#include <metalnessmap_fragment>',`
       #include <metalnessmap_fragment>
       ${mixed?'metalnessFactor=panelFinish.y;':''}
       metalnessFactor=mix(metalnessFactor,0.,film);
       ${machine?'metalnessFactor=mix(metalnessFactor,.86,wear);':''}
     `)
   }
 })
}
export function groundMaterial(l,original,geometry,road){
 const wild=['forest','autumn','night','dusk','blossom','farm'].includes(l.theme)
 const natural=wild||l.theme==='quarry'
 const mat=new T.MeshStandardMaterial({map:original,roughness:l.weather==='rain'?.58:.89})
 if(!tex.loam)return mat
 const a=geometry.attributes.position,mask=new Float32Array(a.count),dense=l.theme==='forest'||l.mode==='dig'
 for(let i=0;i<a.count;i++){
   const x=a.getX(i),z=a.getZ(i)
   mask[i]=road.nearest(x,z)+.3*sin(x*3.6+cos(z*.4))+.26*cos(z*3.1+sin(x))
 }
 geometry.setAttribute('boundary',new T.BufferAttribute(mask,1))
 mat.envMap=tex.canopy;mat.envMapIntensity=dense?.72:.43
 const kind=dense?0:wild?1:natural?2:l.theme==='snow'?3:4
 mat.customProgramCacheKey=()=>('floor'+kind)
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{dirtMap:{value:tex.loam},mossMap:{value:tex.moss},kind:{value:kind},rain:{value:l.weather==='rain'?1:0}})
   shader.vertexShader='attribute float boundary; varying float verge; varying vec3 terrainPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nverge=boundary;terrainPos=position;')
   shader.fragmentShader=`varying float verge;varying vec3 terrainPos;
    uniform sampler2D dirtMap;uniform sampler2D mossMap;uniform float kind;uniform float rain;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 st=terrainPos.xz;
    vec2 tu=st*.135+0.014*sin(st.yx*.83);
    vec3 dirt=texture2D(dirtMap,tu).rgb;
    vec3 broad=texture2D(dirtMap,vec2(-tu.y,tu.x)*.38).rgb;
    vec3 green=texture2D(mossMap,tu*1.24).rgb;
    vec3 fine=texture2D(dirtMap,tu*3.7+vec2(.13,.47)).rgb;
    float wet=smoothstep(.026,.096,broad.r)*.76+.18;
    float edge=smoothstep(3.34,4.27,verge+(dirt.r-.16)*1.4);
    float wetSpot=smoothstep(.025,.15,diffuseColor.b-diffuseColor.r);
    float speck=mix(dirt.r,green.g,edge);
    float tire=1.-smoothstep(.13,.48,abs(verge-.92));
    float mask=mix(1.,.0,edge);
    // Water first fills hollows and tyre paths. Drier patches keep their
    // rough normals, providing a broken reflection rather than a mirror.
    float pools=rain*mask*(1.-.48*tire)*smoothstep(.085,.19,broad.r*.74+dirt.r*.26);
    float filmWater=mask*max(wetSpot*.92,rain*(.18+.64*pools+.12*wet));
    vec3 base=diffuseColor.rgb;
    vec3 earth=mix(dirt,fine,.24)*vec3(1.48,1.41,1.28)*(.71+broad.r*1.88)*(.78+.48*base.r)*(1.-.16*tire);
    vec3 moss=green*vec3(1.18,1.08,.97)*(.48+base.g*1.5);
    if(kind<.5) {
      diffuseColor.rgb=mix(earth,moss,edge);
      diffuseColor.rgb*=.61+smoothstep(.047,.31,broad.r)*.46;
      float leafShadow=smoothstep(.088,.196,broad.g+.21*dirt.r);
      diffuseColor.rgb*=mix(vec3(.52,.66,.78),vec3(1.12,1.1,1.),leafShadow);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.064,.076,.054),wetSpot*.68);
      diffuseColor.rgb*=1.-filmWater*.34;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.065,.089,.081),pools*.38);
      diffuseColor.rgb*=.89+.23*smoothstep(.065,.31,fine.g);
    }else if(kind<1.5){
      diffuseColor.rgb=mix(mix(earth*1.46,moss*1.28,edge),base,.26);
    }else if(kind<2.5)diffuseColor.rgb=mix(earth*1.76,base,.34);
    else if(kind<3.5)diffuseColor.rgb*=.9+dirt.r*.55;
    else diffuseColor.rgb=mix(base*(.71+dirt.r*1.44),moss*1.14,edge);
    `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(kind<.5)roughnessFactor=mix(mix(.72+.11*wet-.09*tire,.94,edge),.12,smoothstep(.18,.79,filmWater));
    if(kind>2.5)roughnessFactor=mix(roughnessFactor,.21,mask*rain);
    `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 slope=vec2(dFdx(speck),dFdy(speck));
    slope+=vec2(dFdx(fine.g),dFdy(fine.g))*.42;
    float k=(kind<2.5?2.36:.58)*(1.-wetSpot*.84);
    if(kind<.5){
      k*=1.-.74*filmWater;
      vec2 ripples=vec2(sin(st.y*61.+2.3*sin(st.x*4.)),sin(st.x*26.+st.y*6.));
      normal=normalize(normal+mat3(viewMatrix)*vec3(ripples.x,0.,ripples.y)*(.026*filmWater));
    }
    normal=normalize(normal+vec3(-slope*k,0.0));
    `)
 }
 return mat
}
// Bent lanceolate leaflets, each with its own midrib. Geometry is shared by the plants.
function leaves(rand,type){
 const p=[],c=[],ix=[],up=new T.Vector3(0,1,0)
 const color=new T.Color()
 function vertex(x,y,z,lum){p.push(x,y,z);c.push(color.r*lum,color.g*lum,color.b*lum)}
 const strip=(base,vec,w,h,curve,n=6)=>{
  let side=new T.Vector3().crossVectors(up,vec).normalize()
  for(let j=0;j<=n;j++){
    const t=j/n,d=(j===0?.052:j===n?.003:Math.pow(sin(PI*t),.73))*w,l=.38+.65*t
    let a=base.x+vec.x*t,b=base.y+vec.y*t+curve*sin(PI*t),e=base.z+vec.z*t
    let i=p.length/3
    vertex(a-side.x*d,b-d*.21,e-side.z*d,l*.9);vertex(a,b+h*d,e,l*1.28);vertex(a+side.x*d,b-d*.18,e+side.z*d,l)
    if(j>0)ix.push(i-3,i,i-2,i,i+1,i-2,i-2,i+1,i-1,i+1,i+2,i-1)
  }
 }
 const count=type===0?7:type===1?13:9
 for(let i=0;i<count;i++){
   let a=i*2.4+rand()*.42,r=.52+rand()*.48,b=new T.Vector3(0,0,0),dir=new T.Vector3(cos(a),0,sin(a))
   color.setHSL(.196+.074*rand(),.55+rand()*.37,.15+rand()*.17)
   if(type===0){
    let d=dir.clone().multiplyScalar(r*1.45),h=.47+rand()*.46
    d.y=h;strip(b,d,.015,.12,.31,12)
    for(let j=2;j<10;j++){
     let k=j/10,origin=d.clone().multiplyScalar(k);origin.y+=.31*sin(PI*k)
     for(let sign of [-1,1]){
       let v=new T.Vector3(sin(a),0,-cos(a)).multiplyScalar(sign).addScaledVector(dir,.42)
       v.multiplyScalar(.235*(1.36-k)*r);v.y=.049
       strip(origin,v,.054*(1.25-k),.15,.039,3)
     }
    }
   }else if(type===1){
    let f=dir.multiplyScalar(.23+r*.58);f.y=rand()*.51+r*.22
    strip(b,f,.117*r,.17,.135,6)
   }else{
    let f=dir.multiplyScalar(.71*r);f.y=r*1.12
    strip(b,f,.044*r,.27,.24*r,4)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals()
 return g
}
function treeGeo(rand){
 const g=new T.CylinderGeometry(.63,1.19,25,29,21,true),p=g.attributes.position
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),h=p.getY(i)+12.5,z=p.getZ(i)
   let a=Math.atan2(x,z),r=(1+.43*Math.exp(-h*.74))*(1+.084*sin(9*a+sin(h*.61))+.039*sin(17*a+h*.34))
   p.setXYZ(i,x*r+.28*sin(h*.34),h-.36,z*r+.29*sin(h*.52))
 }
 g.computeVertexNormals();return g
}
function flower(rand){
 let pos=[],col=[],idx=[],c=new T.Color()
 function pt(x,y,z,f){pos.push(x,y,z);col.push(c.r*f,c.g*f,c.b*f)}
 for(let i=0;i<8;i++){
   let a=rand()*PI*2,r=rand()*.55,x=sin(a)*r,z=cos(a)*r,h=.33+.48*rand()
   c.set(0x486421)
   let k=pos.length/3;pt(x-.012,0,z,1);pt(x+.012,0,z,1);pt(x+.01,h,z,1);pt(x-.01,h,z,1)
   idx.push(k,k+1,k+2,k,k+2,k+3)
   for(let j=0;j<8;j++){
    let a=j*PI/4,x0=sin(a),z0=cos(a),d=.13*(.67+rand()*.44),k=pos.length/3
    c.set(0xffb426);pt(x,h+.022,z,.9);pt(x+x0*.043,h,z+z0*.043,1)
    c.set(i%4===0?0xf3a5cc:0xfff8e3)
    pt(x+x0*d*.88+z0*.041,h+.042,z+z0*d*.88-x0*.041,.91)
    pt(x+x0*d*1.15,h+.051,z+z0*d*1.15,1)
    pt(x+x0*d*.88-z0*.041,h+.042,z+z0*d*.88+x0*.041,.89)
    idx.push(k,k+1,k+2,k,k+2,k+3,k,k+3,k+4)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g
}
export function woodland(group,l,r,rand,colliders,occluders){
 if(!tex.loam)return
 const forest=l.theme==='forest'||l.mode==='dig',green=!['quarry','snow'].includes(l.theme)
 const poses=Array.from({length:10},()=>[]),o=new T.Object3D()
 const add=(k,x,z,scale,ys=scale,zs=scale,yaw=rand()*6.28,off=0,tilt=0)=>{
    o.position.set(x,r.height(x,z)+off,z);o.rotation.set(0,yaw,tilt);o.scale.set(scale,ys,zs);o.updateMatrix()
    poses[k].push(o.matrix.clone())
 }
 const D=r.path,home=l.mode==='home'
 const way=(distance,jitter=0)=>{
   const i=Math.floor(rand()*D.length),d=D[i],p=D[min(D.length-1,i+1)],pp=D[max(i-1,0)],a=Math.atan2(p.x-pp.x,pp.z-p.z)
   const x=d.x+cos(a)*distance+sin(a)*jitter,z=d.z+sin(a)*distance-cos(a)*jitter
   return [x,z]
 }
 if(forest){
   const trunks=[]
   for(let j=0;j<172;j++){
     let x=rand()*70-35,z=rand()*69-35,q=.42+rand()*1.58
     if(abs(x)>31||abs(z)>31||r.nearest(x,z)<6.7+q||trunks.some(t=>Math.hypot(t.x-x,t.z-z)<2.3+q)||colliders.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+q+1))continue
     if(home&&abs(x)<6&&z<-1||l.mode==='dig'&&Math.hypot(x-l.points[0][0],z-l.points[0][1])<8)continue
     trunks.push({x,z});colliders.push({x,z,r:q*1.15,kind:'oak'})
     add(4,x,z,q,.9+rand(),q)
     for(let i=0;i<6;i++){
       let a=rand()*PI*2,k=q*(1.4+.7*rand())
       add(5,x+sin(a)*q*.95,z+cos(a)*q*.95,.39*q,.43*q,k,a,.011)
     }
   }
   // Several organic breaks in the silhouette of the moss banks.
   for(let i=0;i<590;i++){
     let [x,z]=way((i%2?1:-1)*(4.4+rand()*7),rand()*3-1.5)
     if(l.mode==='dig'&&Math.hypot(x-l.points[0][0],z-l.points[0][1])<5.45||r.nearest(x,z)<3.94)continue
     let a=.28+rand()*1.14
     add(5,x,z,a,.14+rand()*.61,a*1.25,rand()*6.28,-.079)
   }
   for(let i=0;i<1700;i++){
     const [x,z]=way((i%2?1:-1)*(3.9+rand()*6.4),rand()*1.6-.8)
     if(abs(x)>32||abs(z)>32||r.nearest(x,z)<3.67||l.mode==='dig'&&Math.hypot(x-l.points[0][0],z-l.points[0][1])<5.5)continue
     const size=.052+rand()*.16
     add(7,x,z,size,.018+rand()*.026,size*(.7+rand()*.9),rand()*6.28,.012)
   }
   const dome=new T.Mesh(new T.SphereGeometry(111,64,36),new T.MeshBasicMaterial({side:T.BackSide,map:tex.canopy,fog:false,color:0xece4cc,depthWrite:false}))
   dome.position.y=1.8;dome.rotation.y=.72;dome.renderOrder=-9;group.add(dome)
 }
 for(let j=0;j<(forest?1900:630);j++){
  const k=rand(),side=j%2?1:-1,distance=side*((green?3.62:3.9)+rand()*(forest?5:2.85))
  const [x,z]=way(distance,rand()*.6)
  if(abs(x)>32||abs(z)>32||r.nearest(x,z)<3.44||l.mode==='dig'&&Math.hypot(x-l.points[0][0],z-l.points[0][1])<5)continue
  if(green){
    let n=k<.067?0:k<.348?1:k<.942?2:3,sc=(.41+rand()*.77)*(forest?1:.72)
    if(n===2)sc*=.64
    add(n,x,z,sc,sc,sc,rand()*6.28,-.035)
  }
  if(j%3===0){
    let d=(rand()-.5)*6.9,[x1,z1]=way(d)
    let sc=.027+rand()**2*.13
    add(6,x1,z1,sc,.55*sc,sc*1.16,rand()*6.28,.003,rand()-.5)
  }
 }
 if(home){
  for(let s of [-1,1]){
   for(let i=0;i<58;i++){
    let x=s*(3.32+rand()*3.12),z=rand()*6.2-3.1
    let a=.26+rand()*.8
    if(abs(z)>1.6&&z>0)a*=.67
    add(i%10===0?3:i%6===0?0:i%3===0?1:2,x,z,a)
   }
  }
 }
 function scatter(k,geo,mat,cast){
   const transforms=poses[k];if(!transforms.length)return
   const m=new T.InstancedMesh(geo,mat,transforms.length)
   m.castShadow=cast;m.receiveShadow=true
   transforms.forEach((matrix,i)=>{
     m.setMatrixAt(i,matrix)
     let a=.74+rand()*.38;m.setColorAt(i,k===7?new T.Color([0x987354,0x68513b,0xa08a59,0x576045][i%4]):new T.Color(a,a,a))
     if(k===4)occluders.push({o:{x:matrix.elements[12],y:matrix.elements[13],z:matrix.elements[14],scale:1.43},i,mesh:m,matrix,big:false})
   })
   group.add(m)
 }
 if(forest){
    const bark=tex.bark.clone();bark.repeat.set(2.25,6);bark.needsUpdate=true
    scatter(4,treeGeo(rand),new T.MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:.156,roughness:.9,side:T.DoubleSide,color:0xddd4ba}),true)
    scatter(5,new T.SphereGeometry(1,13,10),new T.MeshStandardMaterial({map:tex.moss,bumpMap:tex.moss,bumpScale:.051,color:0xbeda75,roughness:.94}),true)
 }
 if(forest)scatter(7,new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1,flatShading:true}),false)
 if(green)for(let n=0;n<4;n++){
   scatter(n,n<3?leaves(rand,n):flower(rand),new T.MeshStandardMaterial({vertexColors:true,roughness:.66,side:T.DoubleSide}),n!==2)
 }
 scatter(6,new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:l.theme==='snow'?0xa5b7bb:0x856853,flatShading:true}),false)
}
