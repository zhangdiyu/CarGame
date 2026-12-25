import * as THREE from 'three'

// The whole courtyard is one static mesh, including the exposed ends of
// the beams. Roof UVs are in metres so tile courses match across buildings.
function masonry(){
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,envMapIntensity:.89,side:THREE.DoubleSide})
 mat.onBeforeCompile=s=>{
   s.vertexShader='attribute vec4 shelter; varying vec4 vShelter; attribute vec3 finish; varying vec3 vFinish; varying vec3 vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vFinish=finish; vLocal=position; vShelter=shelter;
   `)
   s.fragmentShader=`
     varying vec4 vShelter;
     varying vec3 vFinish;
     varying vec3 vLocal;
     float mottling(vec3 p) {
       p=fract(p*vec3(.1031,.1030,.0973));
       p+=dot(p,p.yzx+33.33);
       return fract((p.x+p.y)*p.z);
     }
   `+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     // Attenuate fine details before their spacing drops below a pixel.
     vec2 tile=vFinish.xy*vec2(5.4,4.7);
     vec2 resol=1.-smoothstep(vec2(.075),vec2(.39),fwidth(tile));
     vec2 course=vFinish.z< -1.5?vFinish.xy*vec2(2.4,5.2):vLocal.xz*vec2(1.45,2.9);
     // Take derivatives before offsetting alternate rows. Otherwise the
     // half-brick discontinuity is misread as a very large pixel footprint.
     vec2 footprint=fwidth(course);
     float relief=0.;
     float grain=mottling(floor(vLocal*23.))-.5;
     diffuseColor.rgb*=1.+.13*grain*(1.-smoothstep(.014,.09,length(fwidth(vLocal))));
     if(vFinish.z>.5){
       float roll=cos(tile.x*6.283185);
       float cap=pow(max(0.,roll),2.);
       float seam=smoothstep(.83,.99,fract(tile.y));
       relief=.019*cap*resol.x*resol.x-.004*seam*resol.y*resol.y;
       diffuseColor.rgb*=1.+(.17*roll+.09*cap)*resol.x-.27*seam*resol.y;
     }else if(vFinish.z<-.5){
       course.x+=.5*mod(floor(course.y),2.);
       vec2 edge=abs(fract(course)-.5);
       vec2 aa=max(vec2(.012),.5*footprint);
       vec2 joint=smoothstep(vec2(.478)-aa,vec2(.478)+aa,edge);
       float visibility=1.-smoothstep(.08,.48,max(footprint.x,footprint.y));
       float blockTone=mottling(vec3(floor(course),0.))-.5;
       diffuseColor.rgb*=.985+visibility*(.105*blockTone-.21*max(joint.x,joint.y));
     }
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
     vec3 aTile=cross(ty,normal),bTile=cross(normal,tx);
     float detTile=dot(tx,aTile);
     vec3 slopeTile=dFdx(relief)*aTile+dFdy(relief)*bTile;
     normal=normalize(max(1.e-8,abs(detTile))*normal-sign(detTile)*slopeTile);
   `).replace('#include <aomap_fragment>',`
     #include <aomap_fragment>
     // Analytic ambient visibility inside the timber bays. Only indirect
     // lighting is affected. Direct illumination uses the sun's shadow map.
     float foot=1.-smoothstep(.0,.44,vShelter.x*4.);
     float eaves=1.-smoothstep(.0,1.14,vShelter.y*4.);
     float ends=smoothstep(.74,1.,abs(vShelter.z));
     float skyAccess=vShelter.w*(1.-.27*foot)*(1.-.34*eaves)*(1.-.16*ends);
     if(vFinish.z>.5 && !gl_FrontFacing)skyAccess*=.67;
     // Enclosed areas receive a little more warm stone bounce than blue sky.
     reflectedLight.indirectDiffuse*=skyAccess*mix(vec3(1.08,1.,.91),vec3(1.),skyAccess);
     reflectedLight.indirectSpecular*=skyAccess*skyAccess;
   `)
 }
 return mat
}

export function pavilion(parent,colliders,{world,height}){
 const {sin,cos,PI,tan,ceil}=Math
 const V=(x,y,z)=>new THREE.Vector3(x,y,z)
 const stone=0xb4a288,ash=0x796c5f,lime=0xdfc69e,wood=0x774430,dark=0x452c23,
       lattice=0x995d39,pane=0x292525,tile=0x676665,ridge=0x8f8779,bronze=0xb48c50
 const pos=[],rgb=[],indices=[],finish=[],shelter=[],tint=new THREE.Color()
 // A frame's local +z always faces out of the building.
 function frame(u,v,a=0){
   const c=cos(a),s=sin(a)
   const f=(x,y,z=0)=>V(u+c*x+s*z,y,v-s*x+c*z)
   f.angle=a
   return f
 }
 function shift(f,x,z,a=0){
   const p=f(x,0,z)
   return frame(p.x,p.z,f.angle+a)
 }
 function block(f,x,z,r){
   const p=f(x,0,z),[wx,wz]=world(p.x,p.z)
   colliders.push({x:wx,z:wz,r})
 }
 // Store distances to floor and soffit, signed bay coordinate and
 // openness in four signed bytes per vertex. Interpolate distances before
 // evaluating falloff, so long wall faces need no geometric subdivision.
 function bay(start,f,floor,ceiling,width=0,access=1){
   const origin=f(0,0),sx=cos(f.angle),sz=-sin(f.angle)
   const byte=n=>Math.round(127*Math.min(1,Math.max(-1,n)))
   for(let i=start,k=4*start/3;i<pos.length;i+=3,k+=4){
     const x=(pos[i]-origin.x)*sx+(pos[i+2]-origin.z)*sz
     shelter[k]=byte((pos[i+1]-floor)/4)
     shelter[k+1]=byte((ceiling-pos[i+1])/4)
     shelter[k+2]=width?byte(2*x/width):0
     shelter[k+3]=byte(access)
   }
 }
 function face(c,a,b,d,e,uv){
   const n=pos.length/3
   const brick=c===ash&&a.y!==d.y
   tint.setHex(c)
   let j=0
   for(const p of e?[a,b,d,e]:[a,b,d]){
     pos.push(p.x,p.y,p.z)
     shelter.push(127,127,0,127)
     rgb.push(tint.r,tint.g,tint.b)
     if(brick)finish.push(a.distanceTo(b)*(p===b||p===d?1:0),p.y,-2)
     else if(uv===-1)finish.push(0,0,-1)
     else if(uv)finish.push(uv[j++],uv[j++],1)
     else finish.push(0,0,0)
   }
   indices.push(n,n+1,n+2)
   if(e)indices.push(n,n+2,n+3)
 }
 function prism(c,a,b,d,e,A,B,D,E,paved=false){
   face(c,a,b,B,A);face(c,b,d,D,B);face(c,d,e,E,D);face(c,e,a,A,E)
   face(c,A,B,D,E,paved?-1:null);face(c,e,d,b,a)
 }
 // Y denotes the base of a member.
 function box(f,c,x,y,z,w,h,d,paved=false){
   const l=x-w/2,r=x+w/2,p=z+d/2,q=z-d/2,t=y+h
   prism(c,f(l,y,p),f(r,y,p),f(r,y,q),f(l,y,q),
           f(l,t,p),f(r,t,p),f(r,t,q),f(l,t,q),paved)
 }
 function beam(c,a,b,w,h=w){
   const dx=b.x-a.x,dz=b.z-a.z,m=w*.5/Math.hypot(dx,dz)
   const p=(v,s,y)=>V(v.x+s*dz*m,v.y+y*h*.5,v.z-s*dx*m)
   prism(c,p(a,-1,-1),p(a,1,-1),p(b,1,-1),p(b,-1,-1),
           p(a,-1,1),p(a,1,1),p(b,1,1),p(b,-1,1))
 }
 function round(f,c,x,y,z,r,h,R=r,n=8){
   const p=(i,r,y)=>f(x+r*sin(2*PI*i/n),y,z+r*cos(2*PI*i/n))
   for(let i=0;i<n;i++){
     const a=p(i,r,y),b=p(i+1,r,y),d=p(i+1,R,y+h),e=p(i,R,y+h)
     face(c,a,b,d,e);face(c,e,d,f(x,y+h,z))
   }
 }
 function post(f,x,y,h,r=.135){
   const start=pos.length
   round(f,ash,x,y,0,r*1.47,.18,r*1.26)
   round(f,wood,x,y+.18,0,r,h-.18,r*.88)
   box(f,dark,x,y+h-.46,0,.34,.14,.36)
   box(f,lattice,x,y+h-.32,0,.57,.11,.64)
   box(f,wood,x,y+h-.21,0,.32,.11,.87)
   box(f,lattice,x,y+h-.1,0,.83,.1,.46)
   bay(start,f,y,y+h,0,.94)
 }
 function rail(f,w,y,bays,rock=false){
   const start=pos.length,c=rock?stone:lattice
   for(let j=0;j<=bays;j++){
     const x=w*(j/bays-.5)
     box(f,c,x,y,0,.132,.89,.132)
     box(f,c,x,y+.89,0,.17,.07,.17)
     if(j===bays)break
     for(let k=1;k<5;k++)box(f,c,x+w*k/(5*bays),y+.19,0,.049,.49,.05)
   }
   for(const h of [.12,.63,.77])box(f,c,0,y+h,0,w,.075,.085)
   bay(start,f,y,y+2.4,w,.97)
 }
 function doors(f,w,y,h,cells){
   const start=pos.length,gap=w/cells
   // A recessed transom, sill and openwork shutters in every bay.
   box(f,dark,0,y+.08,0,w,h-.13,.1)
   for(let i=0;i<cells;i++){
     const x=-w*.5+gap*(i+.5)
     box(f,pane,x,y+h*.28,.063,gap-.09,h*.56,.032)
     box(f,wood,x,y+.15,.064,gap-.09,h*.21,.048)
     for(let j=-1;j<=1;j++)box(f,lattice,x+j*gap*.235,y+h*.28,.089,.027,h*.56,.024)
   }
   for(const t of [.26,.4,.74,.84,.93])box(f,wood,0,y+h*t,.1,w,.055,.038)
   bay(start,f,y,y+h+.12,w,.85)
 }
 // t runs inward from the drip edge. Each slope shares the adjoining
 // slope's hip curve, including the lift of the corner rafter.
 function slope(f,span,rise,depth,half,lift,rows,cols,limit=1){
   const point=(s,t,dy=0)=>f(half(t)*s,span+rise*t**1.82+lift*s**6*(1-t)**2+dy,-t*depth)
   for(let j=0;j<rows;j++){
     const t=limit*j/rows,T=limit*(j+1)/rows
     for(let i=0;i<cols;i++){
       const s=2*i/cols-1,S=2*(i+1)/cols-1
       face(tile,point(s,t),point(S,t),point(S,T),point(s,T),
           [s*half(t),t*depth,S*half(t),t*depth,S*half(T),T*depth,s*half(T),T*depth])
       if(!j){
         const edge=pos.length
         beam(wood,point(s,0,-.123),point(S,0,-.123),.13,.146)
         bay(edge,f,span-2,span+.18,0,.94)
         beam(ridge,point(s,0,-.025),point(S,0,-.025),.16,.078)
       }
     }
   }
   return point
 }
 function hip(point,s,to=1){
   for(let j=0;j<8;j++)beam(ridge,point(s,to*j/8,.07),point(s,to*(j+1)/8,.07),.19,.175)
   const p=point(s,0,.13)
   round(frame(p.x,p.z),ridge,0,p.y,0,.095,.28,.04)
 }
 function octagon(f,y,r,h,c){
   for(let k=0;k<8;k++){
     const g=shift(f,0,0,k*PI/4),w=r*tan(PI/8)
     face(c,g(-w,y,r),g(w,y,r),g(w,y+h,r),g(-w,y+h,r))
     face(c,g(-w,y+h,r),g(w,y+h,r),g(0,y+h))
     face(c,g(w,y,r),g(-w,y,r),g(0,y))
   }
 }
 function pagoda(f){
   const k=tan(PI/8)
   block(f,0,0,6.15)
   const foundation=pos.length
   octagon(f,-.33,6.12,2.12,ash)
   bay(foundation,f,.305,2.08)
   octagon(f,.41,6.18,.27,stone)
   octagon(f,1.79,6.26,.27,stone)
   octagon(f,2.06,6.1,.09,ash)
   octagon(f,2.15,3.37,10.96,dark)
   octagon(f,5.5,5.16,.36,wood)
   octagon(f,6.25,3.95,1.12,wood)
   octagon(f,7.37,4.73,.17,dark)
   octagon(f,7.54,4.86,.19,lattice)
   octagon(f,10.63,3.87,.38,wood)
   octagon(f,12.54,3.62,.32,dark)
   for(let j=0;j<8;j++){
     const g=shift(f,0,0,j*PI/4)
     if(j)rail(shift(g,0,5.98),11.96*k,2.15,3,true)
     rail(shift(g,0,4.74),9.48*k,7.73,3)
     for(const [y,h,r] of [[2.15,3.61,4.97],[7.73,3.15,3.74],[11.37,1.41,3.47]]){
       const row=shift(g,0,r)
       post(row,-k*r,y,h)
       const lintel=pos.length
       box(row,dark,0,y+h-.12,0,2*k*r+.22,.21,.37)
       box(row,lattice,0,y+h-.26,0,2*k*r,.071,.22)
       bay(lintel,row,y,y+h+.1,2*k*r,.92)
       if(h>2)doors(shift(g,0,3.38),2.71,y,h-.3,4)
       else for(let q=-4;q<=4;q++)box(row,wood,q*.29,12.13,0,.065,.46,.08)
       for(const s of [-1,1]){
         const x=s*k*r*.84
         beam(wood,row(x,y+h-.23,.08),row(x*1.19,y+h+.13,1.04),.108,.123)
         box(row,lattice,x,y+h-.21,.44,.18,.107,.27)
       }
       for(let n=-3;n<=3;n++){
         const x=n*r*k/4
         box(row,wood,x,y+h-.087,.56,.091,.145,1.25)
       }
     }
     for(const [y,r,d,h,l] of [[5.91,6.68,2.93,1.18,.72],[11.04,5.25,2.11,1.09,.68],[12.92,4.79,4.75,2.59,.66]]){
       const curve=slope(shift(g,0,r),y,h,d,t=>(r-t*d)*k,l,8,12)
       hip(curve,1)
     }
   }
   // Projecting porch over the stairs, with a pair of supporting posts.
   const porch=shift(f,0,5.98)
   for(const s of [-1,1]){
     post(porch,s*2.1,2.15,2.87)
     beam(wood,porch(s*2.1,4.83,-1.88),porch(s*2.1,5.1,.93),.18,.18)
     const g=shift(porch,s*2.6,1.26)
     round(g,bronze,0,4.96,0,.028,.53)
     round(g,bronze,0,4.9,0,.111,.15,.045)
   }
   box(porch,wood,0,4.86,0,4.46,.22,.31)
   const canopy=slope(shift(porch,0,1.39),5.18,1.26,3.02,t=>2.72-.92*t,.36,9,14)
   for(const s of [-1,1]){
     hip(canopy,s)
     for(let i=0;i<9;i++){
       const a=canopy(s,i/9),b=canopy(s,(i+1)/9)
       face(dark,a,b,porch(s*2.1,5.01,-1))
     }
   }
   // Gilded lotus base, spindle and pearl.
   round(f,bronze,0,15.44,0,.48,.36,.18,12)
   round(f,bronze,0,15.78,0,.119,1.57,.038,12)
   for(let j=0;j<5;j++)round(f,bronze,0,15.88+j*.122,0,.24-j*.022,.076,.16-j*.02)
   round(f,bronze,0,16.52,0,.105,.21,.265,12)
   round(f,bronze,0,16.73,0,.265,.22,.094,12)
   // Stone stair flight and sloped parapets.
   for(let i=0;i<12;i++)box(f,stone,0,.28,6.26+(i+.5)*.31,3.86,1.87-i*.152,.314)
   for(const s of [-1,1]){
     const x=s*1.94
     for(const y of [2.23,2.91])beam(stone,f(x,y,6.1),f(x,y-1.78,9.94),.21,.164)
     for(let i=0;i<=6;i++)box(f,stone,x,2.04-i*.296,6.1+i*.64,.18,1.04,.18)
   }
   block(f,0,8.1,1.95)
 }
 // A hip-and-gable roof changes section at the foot of the gable.
 // Continue the long slopes up to the ridge and close the triangular
 // timber tympanum above each half-hip.
 function hipGable(f,y,a,b,rise){
   const foot=.5,run=b*foot,tip=a-run
   const half=t=>a-b*Math.min(foot,t)
   for(const s of [-1,1]){
     const front=shift(f,0,b*s,s>0?0:PI)
     const long=slope(front,y,rise,b,half,.43,10,18)
     for(const sign of [-1,1]){
       hip(long,sign,foot)
       for(let i=4;i<8;i++)beam(wood,long(sign,i/8,-.05),long(sign,(i+1)/8,-.05),.128,.132)
     }
     const g=shift(f,s*a,0,s*PI/2)
     const short=slope(g,y,rise,b,t=>b*(1-t),.43,5,10,foot)
     // A half-hip reaches only as far as the gable.
     const bottom=short(0,foot),peak=g(0,y+rise,-run)
     for(const sign of [-1,1]){
       const p=t=>g((1-t)*b*sign,y+rise*t**1.82+.43*(1-t)**2,-run)
       for(let j=4;j<8;j++){
         const u=p(j/8),v=p((j+1)/8)
         face(lime,bottom,u,v)
         beam(dark,u,v,.113,.134)
       }
       beam(wood,bottom,p(foot),.12,.123)
     }
     box(g,wood,0,bottom.y,-run,.089,peak.y-bottom.y,.18)
   }
   box(f,ridge,0,y+rise-.045,0,tip*2+.38,.203,.215)
   for(const s of [-1,1]){
     const p=tip+.097
     round(f,ridge,s*p,y+rise+.08,0,.114,.34,.055)
     beam(ridge,f(s*(p-.26),y+rise+.115),f(s*(p+.23),y+rise+.43),.097,.114)
   }
 }
 // The gate tablet is part of the mesh so it also renders in the
 // reflection and offscreen builds without browser fonts or canvas.
 function tablet(f,y,z){
   const glyphs=[
     [[2,0,2,6,1.5,8,0,10],[2,1,9,1,9,9.5,7.5,9],[2,3.8,9,3.8],[2,6.5,9,6.5]],
     [[5,0,4,1.6],[2,1.6,8,1.6,8,5,2,5,2,1.6],[2,3.3,8,3.3],[5,5,5,10,3.6,9.6],
      [0,6.4,3.7,6.4,2.5,8,.2,9.4],[9,5.5,7,7],[5,5.5,7,8,10,9.4]],
     [[1,0,2,1],[.6,2,.6,10],[3,.8,9.6,.8,9.6,10,8.2,9.6],[4,2,2.5,4],
      [3.6,2.6,7.2,2.6,5.5,4.8,2,6],[3.4,3.1,5.5,4.8,8.4,5.9],[3.4,6,7,6,7,8.5,3.4,8.5,3.4,6]]
   ]
   glyphs.forEach((letter,index)=>{
     for(const path of letter)for(let i=0;i<path.length-2;i+=2){
       const dx=path[i+2]-path[i],dy=path[i+3]-path[i+1]
       const r=.33/Math.hypot(dx,dy)
       const point=(j,s)=>f((index-1)*.49+(path[j]-5+s*r*dy)*.032,
                              y+(.5-path[j+1]*.1+s*r*dx*.1)*.32,z)
       face(0xe2be74,point(i,-1),point(i,1),point(i+2,1),point(i+2,-1))
     }
   })
 }
 function hall(f,w,d,h,bays,gate=false){
   const floor=gate?.58:.68,Y=floor+h,span=w/bays
   const a=w/2,b=d/2
   const foundation=pos.length
   box(f,ash,0,-.42,0,w+.83,floor+.32,d+.82)
   bay(foundation,f,.23,floor+1,w+.83)
   box(f,stone,0,floor-.1,0,w+.97,.1,d+.98,true)
   box(f,dark,0,Y-.31,0,w+.3,.36,d+.2)
   for(let j=0;j<bays;j++){
     const x=span*(j+.5)-a
     if(gate&&j===1)continue
     const start=pos.length
     box(f,lime,x,floor,0,span-.02,h-.22,d-1.32)
     box(f,ash,x,floor,0,span,.32,d-1.26)
     bay(start,shift(f,x,0),floor,Y-.08,span,.96)
     block(f,x,0,Math.min(span*.64,b+.25))
   }
   for(const side of [-1,1]){
     const g=shift(f,0,b*side,side>0?0:PI)
     for(let j=0;j<=bays;j++){
       const x=span*j-a
       post(g,x,floor,h)
       if(j===bays)continue
       if(!gate||j!==1)doors(shift(g,x+span/2,-.655),span*(side>0?.87:.63),floor,h-.42,side>0?4:3)
     }
     const lintel=pos.length
     box(g,wood,0,Y-.29,0,w+.39,.27,.24)
     box(g,lattice,0,Y-.16,.13,w+.32,.053,.032)
     const e=shift(f,side*a,0,side*PI/2)
     box(e,wood,0,Y-.26,0,d+.35,.32,.24)
     for(let j=-1;j<=1;j++)box(e,wood,j*(b-.69),floor,0,.12,h,.14)
     box(e,dark,0,floor+.24,0,d-1.24,.15,.093)
     bay(lintel,g,floor,Y+.1,0,.94)
   }
   // Carved lintel and a pair of silk lanterns under the gate rafters.
   if(gate){
     box(f,wood,0,Y-.75,b,span,.53,.18)
     box(f,bronze,0,Y-.71,b+.1,2.12,.454,.044)
     box(f,pane,0,Y-.679,b+.13,2.05,.395,.038)
     tablet(f,Y-.482,b+.157)
     for(const s of [-1,1]){
       const x=s*(span*.5+.45)
       round(f,bronze,x,Y-1.44,b,.029,1.41)
       round(f,0x942e19,x,Y-1.24,b,.16,.18,.255,12)
       round(f,0xab3620,x,Y-1.06,b,.255,.29,.255,12)
       round(f,0x962b17,x,Y-.77,b,.255,.17,.16,12)
       for(const h of [-1.291,-.62])round(f,bronze,x,Y+h,b,.15,.068)
     }
     const end=height(-34,43)
     for(let j=0;j<3;j++)box(f,stone,0,end-.35,b+.49+(j+.5)*.32,4.12,
                             .35+(floor-end)*(3-j)/4,.32)
     block(f,0,b+.56,1.54)
   }else{
     for(let j=0;j<3;j++)box(f,stone,0,.28,b+.49+(j+.5)*.308,span+.4,.298-j*.092,.309)
   }
   hipGable(f,Y+.09,a+.99,b+.92,h*.65)
 }
 function wall(f,w){
   const start=pos.length
   box(f,lime,0,-.35,0,w,2.41,.43)
   box(f,ash,0,-.36,0,w,.99,.49)
   box(f,wood,0,2.05,0,w,.16,.56)
   bay(start,f,.18,2.22,w)
   const n=ceil(w/2.1)
   for(let j=0;j<n;j++)block(f,w*((j+.5)/n-.5),0,.42)
   for(const s of [-1,1])slope(shift(f,0,s*.44,s>0?0:PI),2.15,.21,.44,()=>w/2,0,2,2)
   box(f,ridge,0,2.35,0,w+.06,.088,.09)
 }
 function lanternStand(f){
   block(f,0,0,.32)
   round(f,ash,0,.26,0,.42,.28,.25)
   round(f,stone,0,.54,0,.12,.83,.104)
   round(f,ash,0,1.37,0,.19,.11,.38)
   box(f,stone,0,1.48,0,.49,.4,.49)
   for(let j=0;j<4;j++){
     const g=shift(f,0,0,j*PI/2)
     box(g,pane,0,1.54,.25,.31,.28,.028)
     for(const x of [-.061,.061])box(g,ash,x,1.54,.27,.026,.28,.022)
   }
   round(f,ash,0,1.88,0,.47,.26,.12)
   round(f,stone,0,2.14,0,.095,.146,.049)
 }
 // Small courtyard junipers in stone planters. Short sprays overlap
 // around the trunk, with the paler new growth concentrated at their tips.
 function juniper(x,z,h){
   const f=frame(x,z)
   block(f,0,0,.58)
   round(f,ash,0,.28,0,.46,.44,.57)
   round(f,stone,0,.72,0,.61,.12)
   round(f,dark,0,.84,0,.51,.025)
   round(f,dark,0,.86,0,.072,h*.85,.022)
   let seed=Math.round(-x*211+z*59)
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   for(let i=0;i<148;i++){
     const t=(i+random())/148,g=shift(f,0,0,i*2.39996)
     const reach=(.61+.21*random())*(1-t)**.52
     const y=.96+t*h,base=g(0,y-.09),a=.17+.18*random()
     const left=g(-a,y+.04,reach*.71),right=g(a,y+.07,reach*.72)
     const tip=g(.06,y+.24+random()*.3,reach)
     face(0x344523,base,left,tip,right)
     face(random()>.5?0x58602c:0x495630,left,g(.04,y-.04,reach),right,tip)
     face(0x3b5125,left,g(-a*.45,y+.33,reach),g(0,y+.01,reach*.93))
   }
 }
 // West and east wings frame the approach. Keep a clear view of the
 // octagonal balconies from the spring across the back of the compound.
 const pad=frame(-35.85,26.76)
 box(pad,stone,0,-.56,0,37.7,.865,27.52,true)
 pagoda(frame(-40,19.63))
 hall(frame(-25.05,16.95),12.1,5.8,3.22,5)
 hall(frame(-21.25,29.57,-PI/2),14.25,6.14,3.65,5)
 hall(frame(-51.39,24.75,PI/2),17.52,5.6,3.16,7)
 hall(frame(-34,38.5),8.91,6.1,3.41,3,true)
 hall(frame(-46.69,38.23),11.19,5.08,2.72,5)
 wall(frame(-23.22,39.16),12.73)
 wall(frame(-17.02,29.54,PI/2),19.36)
 wall(frame(-54.59,36.81,PI/2),7.21)
 wall(frame(-53.39,40.26),2.42)
 wall(frame(-40.26,40.27),3.58)
 wall(frame(-41.79,12.92),25.63)
 wall(frame(-54.58,14.57,PI/2),3.42)
 for(const u of [-42.78,-37.22])lanternStand(frame(u,30.13))
 juniper(-45.24,28.86,3.27)
 juniper(-34.85,28.23,3.07)
 juniper(-28.11,35.02,3.63)
 juniper(-39.68,33.06,2.55)
 juniper(-29.6,23.14,3.73)
 juniper(-32.23,17.29,3.45)
 const geo=new THREE.BufferGeometry()
 for(const [key,values] of Object.entries({position:pos,color:rgb,finish})){
   geo.setAttribute(key,new THREE.Float32BufferAttribute(values,3))
 }
 geo.setAttribute('shelter',new THREE.Int8BufferAttribute(shelter,4,true))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 const mesh=new THREE.Mesh(geo,masonry())
 const [x,z]=world(0,0),[x1,z1]=world(1,0)
 mesh.position.set(x,0,z)
 mesh.rotation.y=Math.atan2(z-z1,x1-x)
 mesh.name='月泉阁 · Yuequan Pavilion'
 mesh.castShadow=mesh.receiveShadow=true
 parent.add(mesh)
}
