// Xietu Rd: the numbered buildings have different structural grids. Plan
// stations come from the 2026 east campus circulation diagram. Storey counts,
// fenestration, roof profiles and gates are reconstructed from street photos.
// Heights and non-public elevations are estimates, not construction drawings.
const {cos,sin,PI,hypot,abs}=Math
const stone=0xd8c1ac, granite=0xbca494, limestone=0xc2ab8b
const brick=0xb36048, red=0xa13528, bronze=0xc6964b, charcoal=0x353437
const cream=0xe3d7bd, rail=0x333532, teal=0x305562
const tint=[0x436070,0x617685,0x354853,0x445d6a,0x70838a,0x3a545f,0x4a6070]
const shift=(f,u,v,a=0)=>(x,z)=>f(u+cos(a)*x-sin(a)*z,v+sin(a)*x+cos(a)*z)
const xyz=(f,x,y,z)=>{const [u,v]=f(x,z);return [u,y,v]}

export function xietu(block,{tile,terrain,sign,entrance}){
 const match=/^\s*(8|15|16)\s*号/.exec(block.name)
 if(!match)return false
 const n=Number(match[1])
 // Retain the campus plan's axis. Translation follows the reserved parcel.
 const [u,v]=n===16?[99.5,303]:n===15?[220,276]:[-92,291]
 const [a,b,,d]=block.points
 const origin=[(b[0]+d[0])/2,(b[1]+d[1])/2]
 const azimuth=Math.atan2(b[1]-a[1],b[0]-a[0])
 const map=(x,z)=>[origin[0]+(x-u)*cos(azimuth)-(z-v)*sin(azimuth),
                   origin[1]+(x-u)*sin(azimuth)+(z-v)*cos(azimuth)]
 const {shell:s,detail:t,glass:g,ground:p}=tile(origin)
 function panel(m,f,x,y,z,w,h,c){
   if(w>14||h>14){
     if(w>h){
       panel(m,f,x-w/4,y,z,w/2,h,c)
       panel(m,f,x+w/4,y,z,w/2,h,c)
     }else{
       panel(m,f,x,y-h/4,z,w,h/2,c)
       panel(m,f,x,y+h/4,z,w,h/2,c)
     }
     return
   }
   m.wall(f(x-w/2,z),f(x+w/2,z),y-h/2,y+h/2,c)
 }
 function line(m,f,x,y,r,h,z,w,col){
   const k=.5*w/(hypot(r-x,h-y)||1),i=(h-y)*k,j=(x-r)*k
   m.face(xyz(f,x+i,y+j,z),xyz(f,r+i,h+j,z),xyz(f,r-i,h-j,z),xyz(f,x-i,y-j,z),col)
 }
 function column(f,x,z,l,h,r,col,sides=12){
   for(let i=0;i<sides;i++){
     const at=j=>f(x+r*sin(j*PI*2/sides),z+r*cos(j*PI*2/sides))
     s.wall(at(i),at(i+1),l,h,col)
   }
 }
 function mass(f,x,z,w,d,y,h,c){
   // Subdivide the tall masonry backplanes to keep depth interpolation
   // stable against the metalwork when seen from the opposite block.
   s.flat(f,x,z,w,d,h,c)
   if(y>.2)s.flat((a,b)=>f(x-a,z+b),0,0,w,d,y,c)
   for(const k of [-1,1]){
     const end=shift(f,x+k*w/2,z,-k*PI/2)
     const front=shift(f,x,z+k*d/2,k>0?0:PI)
     panel(s,end,0,(y+h)/2,0,d,h-y,c)
     panel(s,front,0,(y+h)/2,0,w,h-y,c)
   }
   const pts=[f(x+w/2,z+d/2),f(x-w/2,z+d/2),f(x-w/2,z-d/2),f(x+w/2,z-d/2)]
   for(let i=0;i<4;i++)terrain.stamp(pts[i],pts[(i+1)%4],h)
 }
 function glazed(f,x,y,z,w,h,shade=0x3b505c,frame=charcoal){
   panel(g,f,x,y,z,w,h,shade)
   for(const k of [-1,1])panel(t,f,x+k*(w/2-.047),y,z+.018,.095,h,frame)
   panel(t,f,x,y,z+.025,.077,h,frame)
   panel(t,f,x,y+h*.19,z+.03,w,.078,frame)
 }
 // Windows sit behind physically projecting reveals. The bright sill and
 // painted frame of the sash are separate from the glass reflection layer.
 function rows(f,w,count,l,rise,rows,ww,hh,edge=granite){
   for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
     const x=w*((i+.5)/count-.5),y=l+rise*(j+.51)
     const c=tint[(i*5+j*3+i*j*2)%tint.length]
     panel(s,f,x,y,.039,ww+.18,hh+.21,charcoal)
     glazed(f,x,y,.084,ww,hh,c)
     for(const k of [-1,1]){
       const u=x+k*(ww/2+.065)
       s.wall(f(u-.06,.194),f(u+.06,.194),y-hh/2-.12,y+hh/2+.12,edge)
       s.wall(f(u+.05*k,.193),f(u-.05*k,.048),y-hh/2-.1,y+hh/2+.1,0x786459)
     }
     panel(s,f,x,y-hh/2-.095,.199,ww+.27,.142,edge)
   }
 }
 function otherSides(f,w,d,l,h,cols,rows,c=0xb4a295){
   for(const k of [-1,1]){
     const e=shift(f,w*k/2,0,-k*PI/2)
     tile(e(0,0)).walls.wall(e(-d/2,.026),e(d/2,.026),l,h,c,[0,0,Math.round(d/4.1),rows])
   }
   tile(f(0,0)).walls.wall(f(w/2,-d/2-.027),f(-w/2,-d/2-.027),l,h,c,[1,0,cols+1,rows])
 }
 function arc(f,x,y,z,r,width,col,steps=12,dy=r,fill=false){
   const pt=(i,a,b)=>xyz(f,x-a*cos(PI*i/steps),y+b*sin(PI*i/steps),z)
   for(let i=0;i<steps;i++){
     if(fill)g.face(pt(0,0,0),pt(i+1,r,dy),pt(i,r,dy),pt(0,0,0),col)
     else s.face(pt(i,r,dy),pt(i+1,r,dy),pt(i+1,r+width,dy+width),pt(i,r+width,dy+width),col)
   }
 }
 function arch(f,x,y,z,w,h,col,decorated){
   const r=w/2,l=y+h-r,window=0x263e48
   glazed(f,x,(l+y)/2,z,w,l-y,window)
   arc(f,x,l,z,r,0,window,12,r,true)
   arc(f,x,l,z+.056,r,.132,col)
   arc(f,x,l,z+.078,r-.085,.091,0x4b4846)
   for(const k of [-1,1])panel(s,f,x+k*(r+.069),(l+y)/2,z+.06,.138,l-y,col)
   if(decorated){
     panel(s,f,x,y+h*.475,z+.024,w,.92,0x353538)
     for(const j of [-1,1]){
       panel(t,f,x+j*w*.29,y+h*.186,z+.033,w*.375,h*.332,0x8e9184)
       for(let m=0;m<4;m++)panel(t,f,x+j*w*(.14+.088*m),y+h*.186,z+.04,.031,h*.332,0xb4aa97)
     }
     panel(t,f,x,l-.86,z+.035,w,.075,0x9e9280)
     for(let i=0;i<16;i++){
       const at=j=>[x+cos(j*PI/8)*r*.71,l-.35+sin(j*PI/8)*r*.88]
       line(t,f,...at(i),...at(i+1),z+.038,.052,0xbaa789)
       if(i%2===0)line(t,f,...at(i),x,l-.56,z+.038,.04,0xbab198)
     }
   }
 }
 // Masonry piers and infill panels share the Xietu property line. Keep the
 // drive-through gaps clear and remove generated trees at every gate.
 function fence(f,x0,x1,z,w=5.8,h=2.52){
   const count=Math.ceil((x1-x0)/w),pitch=(x1-x0)/count
   s.box(f,(x0+x1)/2,.22,z,x1-x0,.46,.46,granite)
   for(let i=0;i<=count;i++){
     const x=x0+pitch*i
     s.box(f,x,h*.49,z,.48,h,.54,stone)
     t.box(f,x,h,z,.67,.16,.67,cream)
     t.box(f,x,h+.225,z,.36,.32,.34,rail)
     panel(t,f,x,h+.225,z+.182,.25,.22,cream)
     if(i===count)break
     for(const y of [.5,h-.59,h-.28])panel(s,f,x+pitch/2,y,z+.04,pitch,.086,rail)
     for(let j=1;j<18;j++)panel(t,f,x+pitch*j/18,h*.5+.07,z+.073,.048,h-.56,rail)
     for(let j=0;j<8;j++){
       const a=x+pitch*j/8,b=a+pitch/8
       line(t,f,a,h-.32,b,h-.79,z+.089,.051,rail)
       line(t,f,a,h-.79,b,h-.32,z+.089,.051,rail)
     }
   }
 }
 function podium(f,w,d,y,h,mat){
   mass(f,0,-d/2,w,d,y,h,mat)
   s.box(f,0,y+.39,.076,w+.24,.82,.32,granite)
 }
 // Low, hipped glazed-tile roofs. Flared end sections, dark underside,
 // vermilion fascia and moulded ridge keep their silhouette at road level.
 function roof(f,w,d,h,rise){
   const x=w/2,z=d/2
   s.box(f,0,h-.44,0,w-.95,.75,d-.95,0x4f3124)
   const rows=[0,.29,.63,1],slope=[0,.18,.495,1]
   for(const k of [-1,1]){
     const e=shift(f,0,0,k>0?0:PI)
     const pt=(i,j)=>{
       const q=rows[j],dist=abs(i)
       return xyz(e,i*(x-q*z),h+rise*slope[j]+.5*(1-q)*Math.pow(dist,12),z*(1-q))
     }
     const pitch=2/Math.ceil(w/3)
     for(let i=0;i<Math.ceil(w/3);i++){
       const a=-1+i*pitch,b=a+pitch
       for(let j=0;j<3;j++)s.face(pt(a,j),pt(b,j),pt(b,j+1),pt(a,j+1),[0xaf5826,0xc87a32,0xe19748][j])
       const lower=(i,r)=>{const p=pt(i,0);p[1]-=r;return p}
       s.face(lower(a,.61),lower(b,.61),pt(b,0),pt(a,0),red)
       const trim=(i,r)=>xyz(e,i*x,h+.5*Math.pow(abs(i),12)-r,z+.023)
       t.face(trim(a,.13),trim(b,.13),trim(b,0),trim(a,0),bronze)
     }
     const back=j=>xyz(e,x-rows[j]*z,h+rise*slope[j]+.5*(1-rows[j]),-z*(1-rows[j]))
     for(let j=0;j<3;j++)s.face(pt(1,j),back(j),back(j+1),pt(1,j+1),0xc27934)
     if(w<42)for(let i=-x+.48;i<x-.32;i+=.38){
       const a=i/x
       const pt2=j=>{const v=pt(a,j);v[1]+=.037;return v}
       for(let j=0;j<3;j++){
         const offset=k=>{const p=pt(a+.074/x,k);p[1]+=.04;return p}
         t.face(pt2(j),offset(j),offset(j+1),pt2(j+1),0xbd7938)
       }
       t.box(e,i,h-.245+.5*Math.pow(abs(a),12),z-.064,.132,.116,.155,0xe1ae68)
     }
   }
   s.box(f,0,h+rise+.103,0,w-d+.48,.23,.33,0xac592d)
 }
 function east(){
   // The 15-storey ward bar straddles the five-storey clinical base.
   const ward=shift(map,110,280)
   mass(ward,0,0,121,26,21.7,61.1,brick)
   otherSides(ward,121,26,21.7,61.1,30,10,brick)
   for(const k of [-1,1]){
     const wing=shift(ward,k*34.5,13)
     rows(wing,51,13,21.7,3.94,10,1.86,2.19,0xbd6e54)
     for(const i of [-4.5,-1.5,1.5,4.5])s.box(wing,i*51/13,41.4,.074,.51,39.4,.29,0xa35240)
     s.box(wing,0,61.13,.05,52,.34,.44,0x915345)
     for(let i=-5;i<=5;i++)t.box(wing,i*4,62.22,-.36,.12,2.45,.14,0x5b514c)
   }
   mass(ward,0,13.31,15.8,1.6,21.6,61.36,limestone)
   panel(g,ward,0,42.51,14.148,15.54,40.32,0x466073)
   for(let i=-8;i<=8;i++)panel(s,ward,i*.96,42.51,14.18,.102,40.32,0x292f32)
   for(let i=0;i<20;i++)panel(s,ward,0,22.6+i*1.97,14.2,15.54,i%2?.14:.35,0x282d31)
   for(const i of [-1,0,1])mass(ward,i*3.87,14.59,.87,.87,22.15,57.65,stone)
   s.box(ward,0,57.64,14.66,10.24,1.24,1.27,cream)
   // Octagonal glazed head and projecting deck over the central lift core.
   const radius=14.97,edge=2*radius*sin(PI/8)
   for(let i=0;i<8;i++){
     const a=i*PI/4,f=shift(ward,radius*cos(PI/8)*sin(a),radius*cos(PI/8)*cos(a),-a)
     const pt=(x,y,z)=>xyz(f,x,y,z)
     panel(g,f,0,60.97,.58,edge+1.1,6.03,0x2b404c)
     for(let j=-4;j<=4;j++)panel(s,f,j*edge/8,60.97,.62,.121,6.03,charcoal)
     s.box(f,0,64,1.08,edge+1.38,.54,1.48,0x716962)
     const c=xyz(ward,0,64.23,0)
     s.face(pt(-edge/2,64.23,.975),pt(edge/2,64.23,.975),c,c,0x817e75)
   }
   for(const k of [-1,1])s.flat(ward,3*k,0,1.15,9,64.26,0xf6e7ad)
   s.flat(ward,0,0,6,1.16,64.27,0xf6e7ad)
   // Clinical base, western emergency wing and a forward central pavilion.
   mass(map,99.5,290.5,157,47,-.03,21.73,stone)
   otherSides(shift(map,99.5,290.5),157,47,.4,21.73,42,5,stone)
   rows(shift(map,99.5,314),155,39,13.07,4.32,2,2.12,2.53,stone)
   const main=shift(map,110,325)
   podium(main,116,19,0,14.48,stone)
   for(const k of [-1,1]){
     const wing=shift(main,k*46.72,0)
     for(let i=0;i<11;i++){
       const x=k*(13.25+4.18*i)
       arch(main,x,1.02,.041,2.27,8.11,granite,true)
       if(i%3===0)s.box(main,x-k*2.09,7.36,.11,.64,13.69,.32,0xd2bba4)
     }
     rows(shift(main,k*35,0),46,11,9.22,4.26,1,2.2,2.95,stone)
     const end=shift(main,58*k,-5.5,-k*PI/2)
     for(const x of [-2.86,1.5])arch(end,x,.86,.04,2.28,8.29,granite,false)
     rows(end,9,2,9.4,4.15,1,2.14,2.59,stone)
     s.box(wing,0,14.16,.25,22.63,.73,.61,teal)
   }
   const upper=shift(main,0,-2.63)
   mass(upper,0,-7.75,55,15.5,14,19.24,stone)
   rows(upper,53,13,14.54,4.23,1,2.12,2.66,stone)
   roof(shift(upper,0,-6.47),59,17.23,19.63,2.49)
   panel(s,main,0,14.11,.015,116,1.13,teal)
   roof(shift(main,0,-4.7),120,12.78,14.97,1.98)
   // Through the ambulance court the room-height glazing is set back.
   const er=shift(map,36.5,318)
   mass(er,0,-3,31,6,0,14.8,stone)
   for(let i=-5;i<=5;i++){
     glazed(er,i*2.47,6.98,.14,2.43,12.77,tint[(i+5)%tint.length])
     for(const y of [4.56,8.72,13.28])panel(s,er,i*2.47,y,.18,2.47,.45,0x95968d)
   }
   s.box(er,0,4.96,3.29,30,.57,7.24,0x887e75)
   s.box(er,0,5.88,6.84,10.17,1.68,.18,0x6c2a23)
   sign(er,0,5.88,6.945,10,1.58,'急 诊','#a82b28','EMERGENCY')
   for(const x of [-13.2,0,13.2])column(er,x,5.96,0,4.78,.37,0xada398)
   p.flat(map,101,335.5,169,28.4,.033,0xaaa39a)
   for(const x of [36,59,110,173])entrance.push(map(x,347))
   // Inset paving grids, entrance bollards and the return of the footpath.
   for(let i=0;i<76;i++)for(let j=0;j<3;j++){
     const x=17.5+i*2.18,z=346.47+1.94*j
     if(x>52&&x<66)continue
     p.flat(map,x,z,2.144,1.899,.041,((i+j)%3===1)?0xb4ada6:0xb8b2ab)
   }
   for(let i=0;i<13;i++){
     const x=91.8+i*3.04
     if(Math.abs(x-110)<3.3)continue
     column(map,x,347.3,.06,.86,.105,0x5c5d5b,8)
     column(map,x,347.3,.68,.76,.109,0xe2dfd9,8)
     column(map,x,347.3,.86,.91,.098,0x858786,8)
     s.box(map,x,.09,347.3,.38,.12,.39,0x766f67)
   }
   // The fence terminates in a carved pier with a projecting cap.
   for(const x of [48,66]){
     s.box(map,x,1.78,344.92,.91,3.47,.91,granite)
     s.box(map,x,1.73,345.39,.69,2.79,.11,0x977965)
     s.box(map,x,1.73,345.45,.56,2.63,.05,stone)
     s.box(map,x,3.55,344.92,1.17,.26,1.21,limestone)
     s.box(map,x,4.04,344.92,.89,.76,.89,rail)
     for(const k of [-1,0,1]){
       const cap=shift(map,x+.45*k,344.92+(1-abs(k))*.45,-k*PI/2)
       panel(t,cap,0,4.05,0,.75,.54,0xe8deba)
       panel(t,cap,0,4.05,.009,.47,.416,rail)
       panel(t,cap,0,4.05,.013,.37,.312,cream)
     }
   }
   temple(main)
   fence(map,18,48,344.9)
   fence(map,66,90.4,344.9)
   fence(map,129.6,164.5,344.9)
   // Rose granite sentry booth with tilted wrap-around glazing, rope
   // moulding, embossed parapet and roof-mounted lamps (3号门).
   const booth=shift(map,51,344.1)
   s.box(booth,0,1.74,0,4.14,3.48,3.24,0x9b685a)
   for(const k of [-1,0,1]){
     const side=shift(booth,2.07*k,1.62*(1-abs(k)),-k*PI/2),w=k?2.41:3.46
     panel(s,side,0,1.74,.037,w+.2,1.74,0x382d29)
     g.face(xyz(side,-w*.37,.96,.078),xyz(side,w/2,.96,.078),xyz(side,w/2,2.5,.081),xyz(side,-w/2,2.5,.081),0x32434b)
     panel(t,side,.16,1.73,.09,.091,1.59,charcoal)
   }
   s.box(booth,.47,3.56,.42,5.55,.64,4.37,0xaf9485)
   s.box(booth,.47,3.93,.42,5.78,.12,4.57,cream)
   for(let i=-5;i<=5;i++){
     const x=.47+i*.486
     panel(t,booth,x,3.56,2.62,.368,.395,stone)
     panel(t,booth,x,3.56,2.63,.207,.239,0x937c6c)
     panel(t,booth,x,3.56,2.64,.103,.118,cream)
   }
   for(const k of [-1,1]){
     s.box(booth,k*1.95,3.99,1.44,.13,.38,.13,rail)
     for(const j of [-1,0,1]){
       t.box(booth,k*1.95+.28*j,4.25,1.46,.25,.27,.39,rail)
       panel(t,booth,k*1.95+.28*j,4.25,1.665,.19,.18,0xeee1ac)
     }
   }
   s.box(booth,0,4.51,2.29,2.84,1.01,.12,0xb83225)
   sign(booth,0,4.51,2.37,2.77,.99,'急 诊','#ac3026')
   const sideSign=shift(booth,1.46,.28,-PI/2)
   s.box(sideSign,0,4.51,0,2.69,1.01,.12,0xb83225)
   sign(sideSign,0,4.51,.074,2.62,.99,'急 诊','#ac3026')
   sign(map,52.14,2.99,345.74,1.41,.49,'3 号门','#203756')
   for(const k of [-1,1]){
     const q=shift(map,59+6.14*k,345)
     s.box(q,0,.57,0,.47,1.14,.55,0x31353a)
     s.box(q,0,2.35,0,.132,3.11,.153,cream)
     for(let i=0;i<6;i++)t.box(q,0,1.38+i*.46,.092,.138,.214,.035,red)
   }
   s.box(map,67.6,1.05,345.4,1.86,1.96,.17,0x225a94)
   sign(map,67.6,1.36,345.51,1.8,.91,'120 专用','#195192','急救车辆通道')
   panel(t,map,67.6,.685,345.52,1.66,.27,red)
 }
 function temple(f){
   sign(f,-34,62.57,-31.56,29,3.52,'中 山 医 院','transparent','','#b02b27')
   sign(f,34,62.57,-31.56,39,3.36,'ZHONGSHAN HOSPITAL','transparent','','#a82921')
   for(let i=-4;i<=4;i++){
     glazed(f,i*2.4,5.05,.177,2.36,8.48,0x213236)
     panel(s,f,i*2.4,4.69,.21,2.42,.78,granite)
     panel(t,f,i*2.4,2.45,.216,2.42,.111,teal)
   }
   s.box(f,0,4.67,.244,21.75,1.16,.15,stone)
   sign(f,0,4.67,.336,11.92,1.08,'心血管病  ·  肝肿瘤门诊','transparent','OUTPATIENT DEPARTMENT','#28313b')
   s.box(f,0,.56,6.74,38.8,1.12,13.4,granite)
   // Recessed coffers in the underside of the painted wooden canopy.
   t.box(f,0,10.56,5.39,24.12,.29,10.27,0xb39c75)
   for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
     t.box(f,i*4.66,10.37,2.13+j*3.11,4.39,.11,2.77,cream)
     t.box(f,i*4.66,10.29,2.13+j*3.11,.81,.09,.78,0xffedb3)
   }
   for(let j=0;j<7;j++)s.box(f,0,.543-j*.075,13.64+j*.43,22.72,1.14-j*.15,.46,stone)
   // Turnstiles under the portico, brass frames of the lobby doors, and
   // waist-high steel rails on the landing leave the middle aisle open.
   for(const k of [-1,1]){
     for(let i=0;i<6;i++){
       const x=k*(1.73+i*1.41)
       t.box(f,x,1.62,4.29,.27,1.03,1.47,0x827f75)
       t.box(f,x,2.16,4.29,.29,.118,1.49,0xb4b4ac)
       t.box(f,x,2.23,4.64,.19,.038,.43,0x1d2d2d)
       t.box(f,x,1.88,5.036,.18,.067,.014,0x81aa5e)
       t.box(f,x,1.97,1.21,.062,1.68,.063,rail)
       if(i)for(const y of [1.34,2.04,2.81])t.box(f,x-.705*k,y,1.21,1.41,.044,.057,bronze)
     }
     for(let i=0;i<=9;i++){
       const x=k*(4.92+i*.69)
       t.box(f,x,1.61,10.51,.036,1.01,.036,0x858785)
       if(i%3===0)t.box(f,x,1.66,10.51,.064,1.08,.064,0x797d80)
     }
     for(const y of [1.31,2.16])t.box(f,k*8.03,y,10.51,6.29,.061,.063,0xa3a8a8)
     // Stepped stone plinths and a pair of small seated guardian lions.
     const plinth=shift(f,k*11.85,14.11)
     for(const [y,w,h,d] of [[.22,1.66,.47,1.96],[.53,1.44,.19,1.76],[.96,1.24,.74,1.51],[1.41,1.5,.19,1.71]]){
       s.box(plinth,0,y,0,w,h,d,0xaba295)
     }
     const stone=(x,y,z,a,b,c,col=0xbeb4a5,n=8)=>{
       const q=(i,j)=>{
         const th=PI*2*i/n,ph=PI*(j/5-.5)
         return xyz(plinth,x+sin(th)*cos(ph)*a,y+sin(ph)*b,z+cos(th)*cos(ph)*c)
       }
       for(let i=0;i<n;i++)for(let j=0;j<5;j++)t.face(q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1),col)
     }
     stone(0,1.84,-.16,.49,.44,.53)
     stone(0,2.17,.07,.412,.642,.39)
     stone(0,2.83,.23,.46,.44,.416)
     stone(0,2.69,.53,.361,.196,.233,0xd0c5b7)
     stone(0,2.79,.724,.138,.083,.08,0x756f62)
     for(const sign of [-1,1]){
       stone(.245*sign,1.95,.31,.147,.43,.17)
       stone(.255*sign,1.62,.425,.198,.143,.25)
       stone(.19*sign,2.93,.588,.062,.042,.036,0x7a7164,5)
     }
     for(let i=0;i<11;i++){
       const a=2*PI*i/11
       stone(.44*cos(a),2.77+.47*sin(a),.106,.153,.154,.193,0xa69e93,5)
     }
   }
   const crown=(x,w,depth,y)=>{
     const e=shift(f,x,depth)
     for(const k of [-1,1]){
       const xx=k*(w/2-1.88)
       column(e,xx,0,1.07,y,.37,red)
       column(e,xx,0,1.08,1.49,.52,cream)
       column(e,xx,0,y-1.34,y,.465,0x8a342c)
       if(w>20){
         column(e,xx*.35,0,1.07,y,.335,red)
         column(e,xx*.35,0,1.08,1.49,.514,cream)
       }
     }
     s.box(e,0,y-1,.05,w-2.06,1.31,.74,teal)
     for(let i=0;i<w-2.5;i+=1.26){
       const l=i-w/2+1.19
       for(const k of [-1,1]){
         line(t,e,l,y-1,l+.61,y-1+k*.42,.438,.067,bronze)
         line(t,e,l+.61,y-1+k*.42,l+1.22,y-1,.438,.067,bronze)
       }
       t.box(e,l,y-.28,.375,.38,.43,.84,0x803530)
       t.box(e,l,y-.23,.66,.49,.116,.52,0x284f54)
       for(const h of [-1,1]){
         line(t,e,l+.24,y-1,l+.61,y-1+h*.24,.451,.058,0x8f9c81)
         line(t,e,l+.61,y-1+h*.24,l+.98,y-1,.451,.058,0x8f9c81)
       }
       panel(t,e,l+.61,y-1,.465,.122,.122,0xf4bd5c)
     }
     s.box(e,0,y-1.63,.081,w-1.96,.12,.83,0x882d24)
   }
   crown(0,26.33,11.46,11.16)
   roof(shift(f,0,6.57),27.8,13.69,11.42,2.39)
   for(const k of [-1,1]){
     crown(k*15.71,8.72,11.43,7.32)
     roof(shift(f,k*15.71,9.1),9.12,7.74,7.65,1.66)
     for(let j=0;j<6;j++){
       s.box(f,k*(11.77+j*1.39),1.63,13.26,.26,1.22,.26,cream)
       if(j<5)s.box(f,k*(12.465+j*1.39),1.55,13.26,1.16,.79,.16,stone)
     }
     s.box(f,k*15.245,2.16,13.26,7.33,.19,.31,cream)
   }
   s.box(f,0,10.04,12.07,5.72,1.95,.24,bronze)
   sign(f,0,10.04,12.207,5.49,1.77,'中 山 医 院','#172f57','','#e8bc70')
 }
 function fifteen(){
   // East elevation faces Xiaomuqiao Rd; the front alternates projecting
   // stone cores, pairs of cantilever entrance slabs and a recessed arcade.
   const e=shift(map,238,276,-PI/2)
   podium(e,36,60,0,22.26,stone)
   otherSides(shift(e,0,-30),36,60,0,22.26,15,5,stone)
   rows(e,35,10,4.86,4.22,4,1.71,2.69,stone)
   s.box(e,-3.81,12.22,1.21,5.25,24.44,2.7,0xd5bca9)
   s.box(e,-3.81,24.48,1.21,5.62,.28,2.94,cream)
   s.box(e,0,22.37,-29.73,36.3,.36,60.08,stone)
   for(let i=0;i<3;i++)arch(e,9.49+i*3.27,.14,.051,2.71,4.39,granite,false)
   for(const k of [-1,1]){
     const x=k*7.97-3.81
     for(let j=-2;j<=2;j++)glazed(e,x+j*1.58,1.98,.19,1.56,3.98)
     s.box(e,x,4.11,2.19,10.49,.67,4.74,0xb5afa3)
     s.box(e,x,4.47,2.19,10.62,.11,4.88,cream)
     panel(t,e,x,1.41,.231,7.86,.16,teal)
   }
   sign(e,4.16,5.08,4.64,9.34,1.22,'生殖医学中心','transparent','REPRODUCTIVE MEDICINE','#17274c')
   sign(e,-11.87,5.08,4.64,9.34,1.22,'特需门诊','transparent','SPECIAL CLINIC','#17274c')
   for(const k of [-1,1]){
     for(let i=-3;i<=3;i++)t.box(e,k*7.97-3.81+i*1.41,4.93,4.31,.075,.98,.095,charcoal)
   }
   const gate=shift(e,7.5,20.84)
   s.box(gate,0,2.14,0,4.41,4.28,3.9,0x745e5b)
   glazed(gate,-.43,2.41,1.96,2.81,2.06)
   s.box(gate,0,4.27,.31,5.81,.34,5.36,0x5e605d)
   s.box(gate,-2.16,1.96,2.13,1.39,3.92,.44,0x344a69)
   sign(gate,-2.16,2.83,2.37,1.36,.96,'250 号','#344a69','小木桥路')
   sign(gate,-2.16,1.47,2.37,1.36,1.33,'8 号门','#344a69')
   for(const k of [-1,1]){
     s.box(e,-2.7+k*6.68,.6,21.77,.42,1.2,.58,rail)
     for(let j=0;j<4;j++)t.box(e,-2.7+k*6.68,.28+.22*j,22.07,.43,.121,.059,j%2?cream:red)
   }
   p.flat(e,0,11.62,42,23.58,.034,0x969490)
   fence(e,-20,-10,22.12)
   fence(e,9.91,20,22.12)
   entrance.push(e(-3.9,25))
 }
 function eight(){
   const f=shift(map,-92,0)
   // Paired V wings, 13 graded courses above a six-storey podium.
   for(const k of [-1,1]){
     const a=k*.411
     const r=shift(f,k*27.78,280.3,a)
     mass(r,0,-10.88,62.38,21.76,26.1,82.17,brick)
     otherSides(shift(r,0,-10.88),62.38,21.76,26.1,82.17,15,13,brick)
     for(let i=0;i<15;i++){
       const x=4.13*(i-7)
       for(let j=0;j<13;j++){
         const y=28.62+4.26*j
         glazed(r,x,y,.175,2.68,3.42,tint[(i+4*j)%7])
         panel(s,r,x,y-1.98,.221,2.82,.87,0x554746)
       }
       s.box(r,x+k*2.065,54.34,.24,1.54,55.79,1.1,0xb95c44)
       s.box(r,x+k*2.065,83.85,.16,1.35,3.79,1.28,limestone)
     }
     for(const y of [81.97,85.68])s.box(r,0,y,-10.85,64.37,.84,24.67,limestone)
     s.box(r,0,86.29,-10.85,64.92,.48,25.14,cream)
     const side=shift(r,k*31.19,-10.84,-k*PI/2)
     mass(side,-k*2.83,.26,13.35,.77,26.575,82.465,brick)
     for(let i=1;i<=13;i++)panel(t,side,-k*2.83,26.31+i*4.26,.65,13.35,.055,0x783d30)
     for(let i=0;i<4;i++)s.box(side,k*(4.32+i*1.95),54.52,.42,1.19,55.89,1.17,0xbf6248)
   }
   for(const x of [-3.47,3.47])s.box(f,x,54.18,271.03,1.51,56.11,2.83,limestone)
   // Broad main lobby arches below the rounded clinic floors.
   mass(f,0,277.5,117,84,0,26.27,limestone)
   otherSides(shift(f,0,277.5),117,84,0,26.27,35,6,limestone)
   mass(f,63,281,12,21,0,22.48,limestone)
   rows(shift(f,69,281,-PI/2),20,6,.24,3.67,6,1.53,2.35,limestone)
   for(let j=0;j<11;j++){
     const x=9.87*(j-5)
     arch(f,x,.19,319.55,9.15,10.28,0x824b40,false)
     for(let k=-2;k<=2;k++)panel(s,f,x+k*1.64,4.42,319.63,.119,8.39,charcoal)
     for(const y of [2.95,4.87])panel(s,f,x,y,319.64,9.16,.14,charcoal)
     if(j<10){
       const u=x+4.935
       column(f,u,322.99,.06,6.82,.42,0x4a4740)
       for(let i=0;i<6;i++)column(f,u,322.99,6.58+.46*i,7.04+.46*i,.52+.19*i,0x705342)
     }
   }
   for(const k of [-1,1]){
     // Three straight tongues joined by faceted corners. Build separate
     // reveals on these planes so the window spacing follows the curve.
     const angle=[0,.23,.74,1.24,PI/2],width=[44.5,6.86,6.86,6.86,32]
     let x=0,z=325.42
     for(let i=0;i<5;i++){
       const a=angle[i],w=width[i],dx=w*cos(a),dz=-w*sin(a)
       const face=shift(f,k*(x+dx/2),z+dz/2,-k*a)
       const l=xyz(face,-w/2,26.33,0),r=xyz(face,w/2,26.33,0)
       const base=xyz(f,k*30,26.33,285)
       s.wall(face(-w/2,0),face(w/2,0),10.16,26.31,limestone)
       s.face(l,r,base,base,0xab9c84)
       const bl=xyz(face,-w/2,10.16,0),br=xyz(face,w/2,10.16,0)
       const low=xyz(f,k*30,10.16,285)
       s.face(br,bl,low,low,0x655b53)
       const bays=Math.round(w/2.44)
       for(let j=0;j<bays;j++){
         const u=w*((j+.5)/bays-.5)
         for(let k=0;k<4;k++){
           const y=12.3+k*3.9
           panel(s,face,u,y,.026,1.43,2.7,0x534d45)
           panel(g,face,u,y,.056,1.26,2.46,tint[(j+2*k)%7])
           panel(t,face,u,y+.58,.081,1.37,.107,0x3c3530)
         }
       }
       for(const h of [10.42,26.13])s.box(face,0,h,0,w+.25,.41,.51,0xa49178)
       x+=dx;z+=dz
     }
   }
   // Recessed rotunda and the open gold-coloured rib dome.
   const drum=shift(f,0,292.5)
   column(drum,0,0,26.21,38.4,10.25,limestone,32)
   for(let j=0;j<24;j++){
     const a=PI*j/12,face=shift(drum,10.35*sin(a),10.35*cos(a),-a)
     arch(face,0,27.29,.025,1.46,9.36,0x876e53,false)
     const pt=(k,r,d)=>xyz(drum,r*cos(k*.1*PI)*sin(a+d),38.49+r*sin(k*.1*PI),r*cos(k*.1*PI)*cos(a+d))
     for(let i=0;i<5;i++){
       s.face(pt(i,10.13,-.021),pt(i,10.13,.021),pt(i+1,10.13,.021),pt(i+1,10.13,-.021),bronze)
       s.face(pt(i,10.14,0),pt(i,10.14,PI/12),pt(i,10.37,PI/12),pt(i,10.37,0),bronze)
     }
   }
   column(drum,0,0,37.84,38.67,10.72,bronze,32)
   // Limestone colonnade along the outer edge, with the pediment projecting
   // toward the kerb. The central opening stays open all the way to the foyer.
   p.flat(f,0,335,137,30,.033,0xaaa39a)
   entrance.push(f(0,346))
   for(const k of [-1,1]){
     s.box(f,k*39.56,10.41,342.86,55.32,.89,5.71,0x9d907e)
     s.box(f,k*39.56,10.93,342.86,55.78,.29,5.95,stone)
     for(let i=0;i<10;i++){
       const x=k*(13.19+i*5.85)
       s.box(f,x,5.18,343.34,1.03,10.36,1.43,limestone)
       for(const y of [.51,9.87])s.box(f,x,y,343.34,1.36,.87,1.81,stone)
       for(const d of [-.39,.39])panel(t,f,x+d,5.16,344.071,.12,8.59,cream)
     }
     for(const i of [0,1,2,3]){
       const x=k*(2.68+i*1.9)
       s.box(f,x,1.66,342.1,.148,3.32,.143,rail)
       for(let j=-3;j<=3;j++)panel(t,f,x+j*.246,1.43,342.16,.046,2.86,rail)
       for(const y of [.23,2.41,2.85])panel(s,f,x,y,342.2,1.9,.094,rail)
     }
     // Projecting front mouldings define the paired piers.
     for(const x of [9.85,11.61]){
       for(const j of [-1,1])panel(s,f,k*x+j*.5,6.02,345.97,.14,11.1,cream)
       s.box(f,k*x,6.02,343.73,1.3,12.04,4.42,stone)
       s.box(f,k*x,.53,343.73,1.56,1.06,4.68,granite)
       s.box(f,k*x,11.62,343.73,1.48,.61,4.68,cream)
     }
     fence(f,k>0?10:-66,k>0?66:-10,340.42,5.94,3.31)
   }
   s.box(f,0,12.69,343.76,29.6,1.69,5.91,stone)
   s.box(f,0,13.57,343.76,30.36,.33,6.23,cream)
   const apex=xyz(f,0,17.95,346.73)
   s.face(xyz(f,-14.97,13.65,346.73),xyz(f,14.97,13.65,346.73),apex,apex,stone)
   for(const k of [-1,1]){
     const x=k*15.38
     line(s,f,x,13.53,0,18.12,346.88,.5,0x957c60)
     line(s,f,x,13.85,0,18.44,346.91,.24,cream)
     line(t,f,x*.85,13.57,0,17.54,346.93,.14,cream)
     const left=xyz(f,x,13.77,346.99),right=xyz(f,x,13.77,340.61)
     const top=xyz(f,0,18.27,346.99),back=xyz(f,0,18.27,340.61)
     if(k<0)s.face(left,top,back,right,cream)
     else s.face(top,left,right,back,cream)
   }
   sign(f,0,15.01,346.98,12.55,1.75,'复旦大学附属中山医院','transparent','','#172b50')
   sign(f,0,12.61,346.75,23.86,1.26,'ZHONGSHAN HOSPITAL FUDAN UNIVERSITY','transparent','','#66594b')
 }
 if(n===16)east()
 else if(n===15)fifteen()
 else eight()
 return true
}
