import {ShapeUtils,Vector2} from 'three'

// 2004 outpatient / inpatient complex, looking north from Yixueyuan Road.
// Building A uses two R60 m arcs per the Shanghai Construction Group project
// retrospective. Setbacks, heights and the other radii are estimates.
// Local x runs east from the west edge of the parcel, z=0 is the south wall.
export function clinic20(b,{tile,sign,terrain,entrance}){
 if(b.name!=='20 号门诊楼')return false
 const {hypot,cos,sin,round,PI}=Math
 const [,,right,left]=b.points
 const length=hypot(right[0]-left[0],right[1]-left[1])
 const u=(right[0]-left[0])/length,v=(right[1]-left[1])/length
 const site=(x,z)=>[left[0]+x*u-z*v,left[1]+x*v+z*u]
 const {shell,detail,glass,ground,clearGlass}=tile(site(68,-29))
 const steel=0xabb5b3,enamel=0xe3e1d9,stone=0xc5a794,bronze=0x99745c,dark=0x424843
 const cyan=[0x35636b,0x3b6670,0x426a74,0x426974,0x385e68]
 const panes=[0x374e59,0x576469,0x657479,0x515f67,0x475863,0x787d7a,0x384951]
 const xyz=(f,x,y,z)=>{const [a,b]=f(x,z);return [a,y,b]}
 const wall=(m,f,a,b,l,h,col,z=0)=>m.wall(f(a,z),f(b,z),l,h,col)
 // Traverse clockwise in plan. The local +z of every edge faces outside.
 function edge(a,b){
   const dx=b[0]-a[0],dz=b[1]-a[1],w=hypot(dx,dz),i=dx/w,j=dz/w
   return {w,f:(x,z)=>site(a[0]+i*x-j*z,a[1]+j*x+i*z)}
 }
 function body(points,h,draw){
   for(let i=0;i<points.length;i++){
     const {f,w}=edge(points[i],points[(i+1)%points.length])
     terrain.stamp(f(0,0),f(w,0),h)
     draw(f,w,i)
   }
   const verts=points.map(([x,z])=>new Vector2(x,z))
   for(const [a,b,c] of ShapeUtils.triangulateShape(verts,[])){
     const [A,B,C]=[a,c,b].map(i=>xyz(site,points[i][0],h,points[i][1]))
     shell.face(A,B,C,A,0x858583)
   }
 }
 function bevel(f,x,y,z,w,h,d,col){
   // Street-facing strip with a top and a soffit. No hidden back faces.
   const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2
   wall(shell,f,a,b,l,t,col,z+d)
   shell.face(xyz(f,a,t,z+d),xyz(f,b,t,z+d),xyz(f,b,t,z),xyz(f,a,t,z),enamel)
   shell.face(xyz(f,a,l,z),xyz(f,b,l,z),xyz(f,b,l,z+d),xyz(f,a,l,z+d),0x76736f)
 }
 function banded(f,w,y,h,n,col){
   const stride=(h-y)/n,count=Math.max(1,round(w/2.8))
   for(let j=0;j<n;j++){
     const base=y+j*stride
     for(let i=0;i<count;i++)wall(glass,f,i*w/count,(i+1)*w/count,base,base+stride,cyan[(i*3+j)%5])
     wall(shell,f,0,w,base,base+stride*.17,col,.021)
     bevel(f,w/2,base+stride*.16,.014,w,.096,.23,steel)
     for(let k=1;k<=3;k++)wall(detail,f,0,w,base+k*stride/4,base+k*stride/4+.047,0x838f8f,.036)
   }
   for(let i=0;i<count;i++)wall(detail,f,i*w/count,i*w/count+.061,y,h,0x455d60,.05)
   bevel(f,w/2,h-.18,.01,w,.36,.28,0x808887)
 }

 // Folded, deeply recessed balconies with pale vertical fins. The terracotta
 // western end wall rises past the roof line, exposing its single stair stack.
 // Each chord has its own centre. The two ends coincide at the fold.
 const radiusA=60,bays=9
 function curvedBays(a,b){
   const dx=b[0]-a[0],dz=b[1]-a[1],w=hypot(dx,dz)
   const centre=Math.sqrt(radiusA*radiusA-w*w/4)
   return Array.from({length:bays},(_,i)=>{
     const along=w*i/bays,depth=Math.sqrt(radiusA*radiusA-(along-w/2)**2)-centre
     return [a[0]+(dx*along-dz*depth)/w,a[1]+(dz*along+dx*depth)/w]
   })
 }
 const leftEnd=[15,-5],fold=[33,-32],rightEnd=[65,-28]
 const wing=[...curvedBays(leftEnd,fold),...curvedBays(fold,rightEnd),rightEnd,
   [65,-49],[31,-56],[16,-52],[6,-43],[1,-30],[1,-12],[8,-5]]
 const pitch=3.88,top=pitch*22
 body(wing,top,(f,w,i)=>{
   if(i<2*bays){
     for(let j=0;j<22;j++){
       const y=j*pitch
       wall(glass,f,0,w,y,y+pitch,panes[(j*3+i*4)%panes.length])
       wall(detail,f,.43*w,.43*w+.086,y+.48,y+pitch-.3,0x9ca7a7,.048)
       wall(detail,f,0,w,y+2.78,y+2.89,steel,.06)
       wall(detail,f,.16,w-.16,y+.3,y+.97,0x857d73,.23)
       wall(detail,f,.16,w-.16,y+1.03,y+1.12,0xbcbab0,.69)
       bevel(f,w*.5,y+.13,.02,w+.064,.28,.89,0xc8bfad)
     }
     shell.box(f,0,top/2,.54,.38,top+.36,1.14,0xd4cec0)
     detail.box(f,0,top/2,1.108,.414,top+.46,.084,0xede9df)
     wall(shell,f,-.02,w+.02,top-3.34,top,0xbd8f74,.298)
     shell.box(f,w*.5,top+.52,-.56,.064,1.06,.064,steel)
     for(const y of [.44,1.02])shell.box(f,w/2,top+y,-.56,w+.06,.06,.06,steel)
     return
   }
   const end=i>=2*bays+3
   wall(shell,f,0,w,-.1,top,end?0xc79f83:0xb79d87)
   if(!end){
     const count=round(w/3.6)
     for(let j=0;j<22;j++){
       for(let k=0;k<count;k++){
         const a=w*(k+.17)/count,c=w*(k+.83)/count
         wall(glass,f,a,c,j*pitch+.86,j*pitch+3,panes[(j+k)%7],.05)
       }
     }
   }else{
     for(let j=0;j<22;j++)wall(detail,f,0,w,j*pitch,j*pitch+.052,bronze,.035)
     if(i!==wing.length-1)for(let j=1;j<21;j++)wall(glass,f,w*.72-.49,w*.72+.49,j*pitch+1,j*pitch+2.25,dark,.04)
     shell.box(f,w*.5,top+1.23,0,w+.16,2.56,.53,0xc79f83)
     shell.box(f,w*.5,top+2.49,0,w+.18,.17,.67,bronze)
   }
 })
 shell.box(site,34,top+1.32,-45,18,2.86,9,0x7d7e79)
 shell.box(site,34,top+2.8,-45,18.7,.27,9.34,0x9a9a90)
 // Individual characters follow the curve of the western parapet.
 for(const [i,letter] of Array.from('中山医院').entries()){
   const {f,w}=edge(wing[i+2],wing[i+3])
   sign(f,w*.5,top-1.7,1.21,12.2,3.2,letter,'transparent','','#9b4439')
 }

 // 15-storey asymmetric tower. A curved outer curtain peels away from
 // a stepped inner facade. The rose granite podium follows the same arc.
 const arc=t=>[72+60*cos(t),-4-60*sin(t)]
 const clinic=[[66,-39],[82,-39],[82,-35],[103,-35],[103,-38],[117,-38],[117,-24]]
 const panels=22,first=Math.asin(20/60),last=Math.acos(-6/60)
 for(let j=0;j<=panels;j++)clinic.push(arc(first+(last-first)*j/panels))
 const podium=17.8,roof=61.8
 // Open each stone bay and place the glazing behind the reveal. This
 // avoids coplanar window overlays even on a low-precision depth buffer.
 function recesses(f,w,y,h,windows,col=stone){
   let x=0
   for(const [a,b,shade] of windows){
     if(a>x)wall(shell,f,x,a,y,h,col)
     const d=-.183
     shell.wall(f(a,0),f(a,d),y,h,0x827568)
     shell.wall(f(b,d),f(b,0),y,h,0x8c8176)
     shell.face(xyz(f,a,y,0),xyz(f,b,y,0),xyz(f,b,y,d),xyz(f,a,y,d),0xb2aea3)
     shell.face(xyz(f,a,h,d),xyz(f,b,h,d),xyz(f,b,h,0),xyz(f,a,h,0),0x686564)
     wall(glass,f,a,b,y,h,shade,d)
     x=b
   }
   if(x<w)wall(shell,f,x,w,y,h,col)
 }
 body(clinic,roof,(f,w,i)=>{
   if(i<7||i===clinic.length-1){
     banded(f,w,0,roof,15,0x49666a)
     return
   }
   for(let j=0;j<4;j++){
     const y=j*4.26+1.4
     wall(shell,f,0,w,j===0?-.1:y-2.16,y,stone)
     recesses(f,w,y,y+2.1,[[.56,w-.56,panes[(i+j)%7]]])
     wall(detail,f,w/2-.056,w/2+.056,y,y+2.1,0x64645d,-.103)
   }
   wall(shell,f,0,w,16.28,podium,0x686462)
   banded(f,w,podium,roof,11,0x3d6869)
 })
 shell.box(site,84,roof+1.28,-48,24,2.46,8,0x8f9491)
 shell.box(site,84,roof+2.56,-48,24.53,.17,8.53,steel)
 // Eight-floor medical technology wing visible above the entrance sail.
 body([[45,-14],[96,-14],[96,-36],[45,-36]],32.8,(f,w,i)=>{
   const count=Math.max(1,round(w/3.48))
   for(let j=0;j<8;j++){
     const y=j*4.1+1.45,windows=[]
     for(let k=0;k<count;k++){
       const inset=i===0&&k>5?.02:.73
       windows.push([w*k/count+inset,w*(k+1)/count-inset,panes[(k+2*j)%7]])
     }
     wall(shell,f,0,w,j===0?-.09:y-2.59,y,0x504d4b)
     recesses(f,w,y,y+1.51,windows,0x504d4b)
   }
   wall(shell,f,0,w,31.66,32.8,0x504d4b)
   shell.box(f,w*.5,32.81,.01,w,.267,.39,0xb9b4ab)
 })

 function lobbyDoors(f,x,w){
   wall(shell,f,x-w/2-.17,x+w/2+.17,.1,4.58,0x484846,.09)
   for(let j=0;j<4;j++){
     const a=x+w*(j/4-.5)
     wall(glass,f,a+.052,a+w/4-.052,.25,4.47,0x293e46,.135)
     detail.box(f,a,2.35,.16,.095,4.28,.12,steel)
     detail.box(f,a+w/8,1.32,.21,w*.25,.087,.03,0x85a6ab)
   }
   for(const y of [.2,3.22,4.52])detail.box(f,x,y,.21,w,.105,.1,steel)
   for(const k of [-1,1])detail.box(f,x+.12*k,1.38,.27,.048,.68,.085,enamel)
   shell.box(f,x,.12,.58,w+.45,.28,1.23,0xb2b0a6)
 }
 function awning(f,w){
   const n=round(w/1.74)
   for(let k=0;k<n;k++){
     const x=(k+.5)*w/n
     glass.box(f,x,5.24,1.62,w/n-.024,.062,3.21,0x7b9690)
     detail.box(f,x,5.11,1.62,.085,.18,3.24,steel)
   }
   detail.box(f,w/2,5.14,3.24,w,.284,.117,0x555b58)
   detail.box(f,w/2,5.14,.65,w,.148,.112,steel)
   for(let i=0;i<4;i++){
     const x=w*(i+.5)/4
     // Thin cantilever stays, anchored in the stone over the ground floor.
     for(const s of [-1,1])detail.face(...[[6.4,.05],[5.36,3.22],[5.28,3.22],[6.32,.05]].map(([y,z],j,a)=>{
       const [h,d]=s<0?a[3-j]:[y,z]
       return xyz(f,x,h,d)
     }),steel)
     detail.box(f,x,6.34,.12,.23,.24,.18,0x525957)
   }
 }
 // The two raised red characters rise above the outpatient canopy on
 // separate stone courses. The neighbouring doorway is the east annex.
 const end=arc(first),base=[[97,-1],[132,-4],end,[97,-24]]
 body(base,podium,(f,w,i)=>{
   if(i>1){wall(shell,f,0,w,-.07,podium,stone);return}
   for(let j=0;j<4;j++){
     const y=1.36+j*4.16,windows=[]
     for(let k=1;k<w-1.72;k+=4.43){
       if(i===1&&k>w-6)continue
       windows.push([k,k+1.72,panes[(j+3)%7]])
       detail.box(f,k+.88,y+1.56,-.082,1.77,.075,.05,steel)
       detail.box(f,k+.53,y+1.1,-.084,.063,2.16,.068,steel)
     }
     wall(shell,f,0,w,j===0?-.1:y-2.04,y,stone)
     recesses(f,w,y,y+2.12,windows)
   }
   wall(shell,f,0,w,15.96,16.49,stone)
   wall(shell,f,0,w,16.49,podium,0x5e5854)
   for(let k=0;k<6;k++)wall(detail,f,0,w,16.58+k*.2,16.63+k*.2,0x93847d,.064)
   if(i===1){
     for(const [y,letter] of [[13.55,'门'],[8.71,'诊']]){
       sign(f,w-2.86,y,.148,22.2,5.95,letter,'transparent','','#a22b32')
     }
     awning(f,w)
   }
 })
 body([[110,-24.6],[132.7,-24.6],[132.7,-44.3],[110,-44.3]],16.65,(f,w,i)=>{
   wall(shell,f,0,w,.01,5.37,stone)
   wall(shell,f,0,w,16.12,16.65,stone)
   const step=w/5,windows=[]
   for(let k=0;k<5;k++){
     const a=k*step
     windows.push([a+.19,a+step-.19,0x3b648a])
     detail.box(f,a,10.83,.09,.127,10.56,.17,steel)
     detail.box(f,a,2.59,.082,.09,5.18,.091,bronze)
   }
   recesses(f,w,5.37,16.12,windows)
   for(let j=0;j<10;j++){
     const y=5.4+1.19*j
     detail.box(f,w*.5,y,.112,w,j%3===0?.31:.064,.157,steel)
   }
   detail.box(f,w/2,17.2,.06,w,.061,.08,dark)
   for(let j=0;j<=10;j++)detail.box(f,j*w/10,16.87,.06,.044,.69,.08,dark)
   if(i===1){
     lobbyDoors(f,w/2,5.7)
     awning(f,w)
     sign(f,w/2,4.87,.22,6,.59,'儿 科 中 心','#215477','PEDIATRIC CENTER')
   }
 })
 ground.flat(site,145,-23,25.9,49,.014,0xbab4a9)
 for(let i=0;i<8;i++)ground.flat(site,145,-2-i*6.12,25.86,.14,.026,0x817871)
 for(let i=0;i<6;i++)ground.flat(site,134+i*4.36,-23,.121,49,.028,0x907d6f)

 // Full-height 100 m lobby. Alternating laminated panels and slender
 // vertical stiffeners run uninterrupted past the mezzanine.
 const sail=[[24,0],[124,0],[124,-16],[24,-16]]
 body(sail,14,(f,w,i)=>{
   if(i){
     wall(glass,f,0,w,0,14,0x547373)
     return
   }
   const shades=[0x668583,0x73918a,0x648380,0x6f8b86,0x718a84]
   for(let k=0;k<50;k++){
     const x=k*2
     wall(glass,f,x,x+2,.05,14,shades[(k*3+Math.floor(k/5))%5])
     detail.box(f,x,7.03,.11,.083,13.9,.24,0x8c9d96)
     if(k%5===0)detail.box(f,x,7.03,.01,.14,14.05,.55,0x5e7472)
   }
   for(const y of [3.63,6.95,10.43,13.85])detail.box(f,50,y,.073,100,.049,.08,0x8fa89f)
   bevel(f,50,13.96,.016,100,.19,.38,steel)
   shell.box(f,50,.35,.03,100,.72,.46,0x767d78)
   for(const x of [11,19,46,78])lobbyDoors(f,x,5.74)
   sign(f,46,4.94,.3,6.9,1.18,'20 号楼 · 门诊','#163e60','OUTPATIENT')
   for(let j=0;j<3;j++)ground.flat(f,50,1.3+j*.41,100,.43,.16-.042*j,0xc1bfb6)
 })

 // Suspended footbridge over Yixueyuan Road. The centre of its glazed
 // drum hangs directly below a real opening in the portal roof.
 const cx=40,cz=10.4,deck=6.39,radius=4.12
 const portal=(x,z)=>site(cx+x,cz+z)
 const soffit=19.45,cap=20.27,half=10.64
 entrance.push(portal(0,0))
 for(const end of [-1,1]){
   const outside=(x,z)=>portal(end*(half+z),-end*x)
   for(const s of [-1,1]){
     const x=s*(half-.64)
     shell.box(portal,x,soffit*.5,end*9.65,1.22,soffit,1.2,enamel)
     detail.box(portal,x,.93,end*9.65,1.246,1.88,1.23,0x8e918b)
     for(let j=1;j<11;j++)detail.box(portal,x,j*1.83,end*9.65,1.229,.033,1.21,0xb0afa7)
   }
   for(const y of [10.4,14.55,18.96])shell.box(portal,0,y,end*9.65,2*half,.72,.64,enamel)
   for(const x of [-5,0,5])shell.box(portal,x,14.58,end*9.65,.38,8.66,.51,enamel)
   shell.box(portal,end*(half-.58),19.03,0,1.16,1.01,half*2,enamel)
   for(const x of [-8,-5,5,8])shell.box(portal,x,19.2,end*5.2,.287,.51,10.7,0xc8c8c0)
   // Leave two atlas cells for legible lettering across the lintel.
   sign(outside,-4.69,19,.035,9.72,1.16,'ZHONGSHAN HOSPITAL','transparent','','#86512e')
   sign(outside,4.92,19,.035,9.16,1.16,'FUDAN UNIVERSITY','transparent','','#86512e')
   for(const x of [-2.47,2.47])for(const z of [-5.32,5.32]){
     shell.box(portal,x,18.95,z,.24,.86,10.65,0xd8d8cb)
     detail.box(portal,x,18.46,z,.62,.15,.64,0x989996)
   }
 }
 const radial=(a,r)=>[r*cos(a),r*sin(a)]
 const square=a=>radial(a,half/Math.max(Math.abs(cos(a)),Math.abs(sin(a))))
 const point=([x,z],y)=>xyz(portal,x,y,z)
 for(let i=0;i<32;i++){
   const a=PI*i/16,b=PI*(i+1)/16
   const A=radial(a,radius),B=radial(b,radius),C=square(b),D=square(a)
   shell.face(point(A,cap),point(B,cap),point(C,cap),point(D,cap),enamel)
   shell.face(point(A,soffit),point(D,soffit),point(C,soffit),point(B,soffit),0xd4d4cc)
   shell.wall(portal(...A),portal(...B),soffit-.12,cap,steel)
   shell.wall(portal(...C),portal(...D),soffit,cap,enamel)
   // Faceted drum, red fascia, clear verticals, radial suspension rods.
   const p=portal(...B),q=portal(...A)
   clearGlass.wall(p,q,deck+.69,8.48,i%4===0?0x8aa3ab:0x76949e)
   clearGlass.wall(p,q,8.55,11.32,i%4===0?0x5b7178:0x667c86)
   detail.wall(p,q,8.48,8.55,steel)
   shell.wall(p,q,deck,deck+.71,0xcf1833)
   detail.wall(p,q,deck-.08,deck+.05,0xfcf6e8)
   shell.wall(p,q,11.32,11.46,steel)
   shell.face(point(A,deck),point(B,deck),point([0,0],deck),point(A,deck),0x575b59)
   shell.face(point(B,11.46),point(A,11.46),point([0,0],11.46),point(B,11.46),0x8d9694)
   if(i%2===0)detail.box(portal,A[0],9.22,A[1],.082,4.42,.082,steel)
   if(i%4===0)detail.box(portal,A[0],15.39,A[1],.098,8.37,.098,steel)
 }
 // Four metres clear inside the crossing. Extend into the opposing old
 // brick ward so a sliver of sky cannot appear at the far abutment.
 for(const s of [-1,1]){
   const start=s<0?-11:-31.5,finish=s<0?31.5:11
   const bridge=(x,z)=>portal(s*(2.59+z),-s*x)
   const count=Math.ceil((finish-start)/1.55),span=(finish-start)/count
   for(let k=0;k<count;k++){
     const a=start+span*k,b=a+span
     wall(clearGlass,bridge,a,b,deck+.64,8.48,k%3?0xa7b9b9:0x90acb6)
     wall(clearGlass,bridge,a,b,8.48,10.47,k%4?0x8297a3:0x8ba4af)
     detail.box(bridge,a,8.8,.065,.067,3.72,.114,steel)
     detail.box(bridge,a,7.48,-.53,.052,1.28,.052,0x24383b)
   }
   wall(shell,bridge,start,finish,deck,deck+.69,0xcd1230,.038)
   wall(shell,bridge,start,finish,deck-.08,deck+.035,0xf7ede0,.042)
   detail.box(bridge,(start+finish)/2,8.13,-.53,finish-start,.084,.086,0x354241)
   detail.box(bridge,(start+finish)/2,10.34,-1.59,finish-start,.074,.217,0xf4edc3)
   for(const y of [deck+.66,8.48,9.66,10.44])detail.box(bridge,(start+finish)/2,y,.052,finish-start,.074,.108,steel)
 }
 shell.box(portal,0,deck+.24,10.25,5.17,.45,42.5,0x616665)
 shell.box(portal,0,10.51,10.25,5.2,.17,42.5,steel)
 for(let j=0;j<16;j++)detail.box(portal,0,deck-.06,-9.85+2.65*j,5.22,.19,.156,0x70736e)
 // Bikes parked in the lee of the elevated walkway. Build them directly
 // in the near-detail batch, including the tyres, rims and step-through frame.
 function bicycle(foot,x,a,col){
   const bike=(p,q)=>foot(x+p*cos(a)-q*sin(a),.28+p*sin(a)+q*cos(a))
   const ink=0x282d2d,chrome=0xa0a59f
   function tube(x,y,X,Y,width,paint,z=0){
     const r=width/(2*hypot(X-x,Y-y)),dx=(y-Y)*r,dy=(X-x)*r
     const A=xyz(bike,x-dx,y-dy,z),B=xyz(bike,X-dx,Y-dy,z)
     const C=xyz(bike,X+dx,Y+dy,z),D=xyz(bike,x+dx,y+dy,z)
     detail.face(A,B,C,D,paint)
     detail.face(D,C,B,A,paint)
   }
   for(const hub of [-.53,.53]){
     const ring=(t,r,z)=>xyz(bike,hub+r*cos(t),.425+r*sin(t),z)
     for(let k=0;k<16;k++){
       const a=k*PI/8,b=(k+1)*PI/8
       detail.face(ring(a,.338,-.022),ring(b,.338,-.022),ring(b,.338,.022),ring(a,.338,.022),ink)
       for(const s of [-1,1]){
         const p=s<0?b:a,q=s<0?a:b
         detail.face(ring(p,.338,.022*s),ring(q,.338,.022*s),ring(q,.295,.022*s),ring(p,.295,.022*s),ink)
         detail.face(ring(p,.295,.022*s),ring(q,.295,.022*s),ring(q,.278,.022*s),ring(p,.278,.022*s),chrome)
       }
       if(k<6)tube(hub-.285*cos(k*PI/6),.425-.285*sin(k*PI/6),hub+.285*cos(k*PI/6),.425+.285*sin(k*PI/6),.009,chrome)
     }
   }
   tube(-.53,.425,-.12,.41,.056,col,.052)
   tube(-.53,.425,-.19,.74,.038,col,.052)
   tube(-.1,.41,-.23,.98,.052,col)
   tube(-.1,.41,.32,.77,.076,col)
   tube(.53,.425,.29,1.155,.056,ink,.051)
   detail.box(bike,-.23,.98,0,.24,.073,.152,ink)
   detail.box(bike,.29,1.15,0,.046,.041,.54,ink)
   detail.box(bike,.518,.93,0,.265,.21,.33,dark)
   detail.box(bike,.518,1.04,0,.28,.037,.35,ink)
   detail.box(bike,-.42,.831,0,.37,.038,.16,0x676763)
   detail.box(bike,-.61,.78,0,.056,.058,.09,0xab3627)
   detail.box(bike,-.1,.413,0,.08,.047,.41,ink)
 }
 for(const s of [-1,1]){
   // Cantilevered pole and traffic camera beside the bridge pier.
   const pole=(x,z)=>portal((12.2+x)*s,(6.86+z)*s-1.4)
   shell.box(pole,0,2.93,0,.17,5.86,.17,0x71716a)
   detail.box(pole,0,5.68,-1.92,.107,.121,4.36,0x52565a)
   for(const z of [-3.88,-3.23,-1.67]){
     detail.box(pole,0,5.79,z,.13,.38,.128,0x676b6a)
     detail.box(pole,0,6.04,z,.54,.25,.294,0xd2d2bd)
     detail.box(pole,.27,6.03,z,.042,.17,.229,0x2b3231)
   }
   // Follow the skew of the road so even the end bollards clear the lane.
   const foot=(x,z)=>portal(x*s,-1+(9.20+z+.051*x)*s)
   ground.flat(foot,0,.79,34,7.25,.082,0xb3aca1)
   for(let i=-10;i<=10;i++){
     ground.flat(foot,i*1.6,.79,.032,7.25,.093,0x817e75)
     if(Math.abs(i)<4)continue
     detail.box(foot,i*1.6,.58,-2.65,.15,1.04,.15,0x555a56)
     detail.box(foot,i*1.6,.79,-2.65,.157,.063,.157,0xd6c6a2)
   }
   ground.flat(foot,0,-2.73,34,.156,.097,0xe0ded2)
   ground.flat(foot,0,-1.05,34,.29,.099,0xb39863)
   for(const y of [.43,.65,1.01])for(const k of [-1,1])detail.box(foot,11.2*k,y,-2.65,9.6,.047,.047,0x777e78)
   if(s>0){
     const bikes=[0x569ab3,0xbd9837,0x924b45,0x565d5d,0x3e818e,0xc49f49]
     bikes.forEach((color,i)=>bicycle(foot,11.61+i*.905,1.22+.18*sin(i*3.8),color))
   }
 }
 return true
}
