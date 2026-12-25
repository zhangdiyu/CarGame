// Hospital buildings on either side of Fenglin Rd. Horizontal dimensions
// follow the two public site plans, heights and unseen faces are estimates.
import {Matrix4,Vector3} from 'three'
import {frame,toCampus} from './district.js'
const {min,max,sin,cos,PI,abs,round,hypot}=Math
const half=PI/2
const shift=(u,v,a=0)=>(x,z)=>frame(u+x*cos(a)-z*sin(a),v+x*sin(a)+z*cos(a))
const pt=(f,x,y,z)=>{const [u,v]=f(x,z);return [u,y,v]}
const bronze=0x695f54,iron=0x353e42,buff=0xd4b59b,lime=0xe5d5bd,red=0x9e4f3d
const panes=[0x3e5559,0x43545e,0x293f4b,0x596c72,0x40535b,0x303e49,0x375562]

// A long or high camera boom can intersect a bridge even while the
// vehicle is clear. Lower it before either end of the sightline reaches it.
const crossings=[[-131,4,7,24],[0,211,24,2.5],[0,281,25,2.5]]
export function bridgeClearance(pos,target){
 if(pos.y<5.22)return
 const a=toCampus(pos.x,pos.z),b=toCampus(target.x,target.z)
 for(const [u,v,w,d] of crossings){
   const gap=max(0,min(a[0],b[0])-u-w,u-w-max(a[0],b[0]),min(a[1],b[1])-v-d,v-d-max(a[1],b[1]))
   if(gap<16){
     const t=gap/16
     pos.y=min(pos.y,5.22+(pos.y-5.22)*t*t*(3-2*t))
   }
 }
}
export function fenglin({tile,terrain,sign,entrance}){
 const tree=(u,v,k=1)=>{
   const p=frame(u,v),m=new Matrix4().makeRotationY(v+u)
   m.scale(new Vector3(.88*k,k,.88*k)).setPosition(p[0],.04,p[1])
   tile(p).trees.push(m)
 }
 function panel(batch,f,x,y,z,w,h,color){
   batch.wall(f(x-w/2,z),f(x+w/2,z),y-h/2,y+h/2,color)
 }
 // place the windows behind the stone piers, with deep returns, transoms
 // and a sill. The reverse elevation uses a lower cost bay texture.
 function mass(u,v,w,d,h,c){
   const f=shift(u,v),t=tile(f(0,0))
   t.shell.flat(f,0,0,w,d,h,c)
   for(const [x,z,a,len] of [[0,d/2,0,w],[w/2,0,-half,d],[0,-d/2,PI,w],[-w/2,0,half,d]]){
     const face=shift(u+x,v+z,a),n=Math.ceil(len/12),m=Math.ceil(h/12)
     for(let i=0;i<n;i++)for(let j=0;j<m;j++){
       const l=len*(i/n-.5)
       t.shell.wall(face(l,0),face(l+len/n,0),j*h/m,(j+1)*h/m,c)
     }
   }
   const outline=[f(-w/2,d/2),f(w/2,d/2),f(w/2,-d/2),f(-w/2,-d/2)]
   for(let i=0;i<4;i++)terrain.stamp(outline[i],outline[(i+1)%4],h)
   t.shell.box(f,0,h+.21,0,w+.38,.44,d+.38,lime)
   return t
 }
 function wing(u,v,w,d,h,c,stories,a=0){
   const {shell:s,walls}=mass(u,v,w,d,h,c)
   const f=shift(u,v)
   for(const [x,z,b,l] of [[0,d/2,0,w],[w/2,0,-half,d],[0,-d/2,PI,w],[-w/2,0,half,d]]){
     const front=shift(u+x,v+z,b)
     walls.wall(front(-l/2,.025),front(l/2,.025),.58,h-.48,c,[0,0,max(1,round(l/3.29)),stories])
     if(b!==a)continue
     s.box(front,0,2.96,.79,6.45,.3,1.88,0xb8b3aa)
     s.box(front,0,1.48,.1,5.8,2.93,.25,iron)
     for(let i=-2;i<=2;i++)s.box(front,i*1.42,1.47,.23,.07,2.83,.14,0xb7a991)
   }
   s.box(f,-w*.16,h+1.5,-d*.13,w*.32,2.8,d*.35,c)
   s.box(f,w*.28,h+.96,d*.19,w*.22,1.43,d*.23,0x999689)
 }
 function arcade(f,w,n,top,c,base=.9){
   const {glass:g,shell:s,detail:t}=tile(f(0,0)),step=w/n
   const r=min(1.22,step*.32),y=top-r-.41
   s.box(f,0,.42,.07,w,.84,.29,0x766960)
   s.box(f,0,top+.15,.11,w+.12,.34,.49,lime)
   for(let j=0;j<n;j++){
     const x=step*(j+.5)-w/2
     const p=(a,k,z)=>pt(f,x+k*cos(a),y+k*sin(a),z)
     const radial=(m,a,b,lo,hi,z,col)=>m.face(p(a,lo,z),p(a,hi,z),p(b,hi,z),p(b,lo,z),col)
     panel(g,f,x,(base+y)/2,.029,2*r,y-base,panes[j%7])
     for(let i=0;i<16;i++){
       const a=PI*i/16,b=PI*(i+1)/16
       radial(g,a,b,0,r,.029,panes[j%7])
       radial(t,a,b,r-.063,r,.074,iron)
       radial(s,a,b,r,r+.164,.236,i%3===0?lime:c)
       s.face(p(a,r,.035),p(a,r,.236),p(b,r,.236),p(b,r,.035),0x887567)
       if(i%2===1)radial(t,a-.02,a+.02,.24,r,.083,bronze)
     }
     for(const k of [-1,1]){
       s.box(f,x+k*(r+.083),(y+base)*.5,.113,.166,y-base+.01,.251,lime)
       for(const h of [r-.032,.48*r])panel(t,f,x+k*h,(y+base)*.5,.077,.064,y-base,iron)
     }
     for(const h of [y,y-1.81,base+1.52])panel(t,f,x,h,.078,r*2,.075,iron)
     if(y-base>4.6)panel(s,f,x,base+3.23,.088,r*2,.86,0x323940)
     // Cast oval grille and the inner ribs at each arch's spring line.
     for(let i=0;i<20;i++){
       const a=PI*i/10,b=PI*(i+1)/10
       const oval=(u,k)=>pt(f,x+.58*r*k*cos(u),y-.28+.88*r*k*sin(u),.096)
       t.face(oval(a,.93),oval(a,1),oval(b,1),oval(b,.93),0x948a79)
     }
     s.box(f,x,base-.08,.17,2*r+.53,.18,.46,0xcabda8)
     if(j<n-1)s.box(f,x+step/2,top/2,.068,.48,top,.19,c)
   }
 }
 function windows(f,w,n,h,floors,start,c,shade=false){
   const {glass:g,shell:s,detail:t}=tile(f(0,0)),step=w/n,span=step*.66
   for(let i=0;i<floors;i++){
     const y=start+(i+.54)*h
     for(let j=0;j<n;j++){
       const x=step*(j+.5)-w/2
       panel(g,f,x,y,.034,span,h*.63,panes[(j*13+i*3+j*i)%7])
       for(const k of [-1,1]){
         panel(t,f,x+k*(span/2-.036),y,.061,.075,h*.63,iron)
         panel(t,f,x+k*span*.195,y,.07,.053,h*.63,bronze)
       }
       if(i===0&&j%4===3)panel(t,f,x,y-.11*h,.05,span*.976,h*.34,0xb0a994)
       panel(t,f,x,y+.125*h,.078,span,.069,iron)
       s.box(f,x,y-h*.326,.098,span+.24,.139,.33,0xb5a99b)
     }
     s.box(f,0,start+(i+1)*h-.105,.1,w+.18,.21,shade?.89:.37,c)
   }
   for(let j=0;j<=n;j++)s.box(f,step*j-w/2,start+floors*h*.5,.096,.28,h*floors,.31,c)
 }
 // 17: six-level clinical link with a lower two-storey arched hall facing
 // Fenglin. The southern joint terminates on building 16's shared core.
 {
   const {shell:s}=mass(37.5,237,33,60,24.78,buff),f=shift(21,237,half)
   arcade(f,60,15,9.07,buff)
   windows(f,60,15,3.81,4,9.43,0xc8aa93)
   windows(shift(54,237,-half),60,14,3.89,6,1.2,buff)
   for(const y of [9.25,24.96])s.box(f,0,y,.31,60.68,.49,1.07,0xc0a084)
   s.box(f,0,25.37,.22,60.87,.26,1.53,0x88512b)
   s.box(f,-6,26,-13,28,3,11,0xa48d7c)
   const bay=shift(17.1,234.5,half)
   mass(19.16,234.5,4.12,18,13.3,buff)
   arcade(bay,18,5,8.76,buff)
   windows(bay,18,5,3.76,1,9.13,buff)
   s.box(bay,0,13.37,.18,18.72,.45,1.22,0x795237)
   for(const side of [-1,1])windows(shift(19.05,234.5+side*9,side===1?0:PI),3.8,1,4.2,3,.41,buff)
   sign(bay,0,9.01,.43,5.2,.99,'17 号楼','#234163','BUILDING 17')
 }
 // 18: faceted fan looking towards the corner of Qingzhen. The arc is
 // constructed from straight curtain-wall units on a common radius.
 {
   const center=[76,157],radius=50,start=-.22,end=.944,count=15
   const {shell:s,detail:t,glass:g}=mass(66,158,34,32,18.42,buff)
   const arc=(a,r)=>[center[0]-r*cos(a),center[1]+r*sin(a)]
   for(let i=0;i<count;i++){
     const a=start+(end-start)*i/count,b=start+(end-start)*(i+1)/count
     const mid=(a+b)/2,angle=half-mid,span=2*radius*sin((b-a)/2)
     const f=shift(...arc(mid,radius*cos((b-a)/2)),angle)
     const h=i<=2?58.63:i>=12?55.2:62.19
     s.box(f,0,h/2,-9.3,span+.012,h,18.6,0xae6451)
     s.box(f,0,9.1,1.13,span+.24,18.2,2.42,buff)
     const base=shift(...arc(mid,radius*cos((b-a)/2)+2.34),angle)
     windows(base,span,1,4.31,4,.87,buff,true)
     s.box(f,0,18.28,1.31,span+.38,.43,3.23,lime)
     panel(g,f,0,(18.6+h)/2,.05,2.57,h-18.6,0x3c515a)
     s.box(f,-1.68,(h+18.3)/2,.19,.45,h-18.3,.84,0xc57e5d)
     const n=round((h-18.5)/3.64),dh=(h-18.5)/n
     for(let j=0;j<n;j++){
       const y=18.48+dh*j
       panel(s,f,0,y+.46,.09,2.6,.95,0x564e4b)
       panel(t,f,0,y+dh*.69,.102,2.58,.08,0xbcc2bb)
     }
     for(const x of [-.59,.59])panel(t,f,x,(h+18.5)/2,.13,.086,h-18.5,0x998675)
     s.box(f,0,h,.17,span+.27,.47,1.13,lime)
     s.box(f,0,h+.57,-8,span+.19,.7,16.6,0x867260)
   }
   wing(59,168,24,46,51.3,0xb8775d,13)
   wing(53,149,43,15,19.3,buff,4,PI)
   wing(42,198,29,18,18.55,buff,4,half)
   // The low round auditorium projects into the landscaped court.
   for(let i=0;i<24;i++){
     const a=i*PI/12,f=shift(65+sin(a)*15,190+cos(a)*15,-a)
     s.box(f,0,2.4,-3,4,4.8,6,buff)
     s.box(f,0,4.76,-6.8,4.19,.36,15.1,0x85786d)
     panel(g,f,0,2.73,.06,3.35,2.27,0x426166)
   }
 }
 wing(119,161,49,28,24.4,0xd8bd9e,6,PI)
 wing(230.5,160,38,29,18.2,0xb1a594,5,PI)
 wing(192,167,35,31,24.56,0xd6c8b6,6,PI)
 for(let i=0;i<3;i++)wing(168+31*i,212+4*i,31,20,20.18,0xd1c0ac,5)
 // West campus. Building 3 has long recessed red-brick bays with stone
 // bands and a hipped roof. Its centre meets the Yixueyuan bridge.
 {
   const {shell:s,detail:t}=mass(-110,37,164,16,16.6,red)
   for(const side of [-1,1]){
     const f=shift(-110,37+side*8,side===1?0:PI)
     windows(f,164,50,3.22,5,.42,0x974331)
     for(const y of [.65,3.73,16.32])s.box(f,0,y,.15,164.27,.265,.56,0xe2c39d)
     for(let i=-2;i<=2;i++){
       const x=i*32.8
       s.box(f,x,8.39,.82,6.64,16.72,1.75,0xa04f3a)
       const bay=(u,v)=>f(x+u,1.71+v)
       arcade(bay,6.6,2,6.59,0xddae88)
       windows(bay,6.6,2,3.17,3,6.92,0xb76343)
       s.box(bay,0,16.85,0,7.46,.33,.77,0xd9cdbc)
     }
     const eave=(x,y,z)=>pt(f,x,y,z)
     s.face(eave(-83,16.88,1),eave(83,16.88,1),eave(75,20.17,-8),eave(-75,20.17,-8),0x825327)
     for(let i=0;i<12;i++)t.box(f,0,16.9+i*.272,1-i*.75,166-i*1.33,.091,.12,0xba793f)
     s.box(f,0,16.76,.35,166,.35,1.41,0x733525)
     const a=eave(83,16.88,1)
     s.face(a,eave(83,16.88,-17),eave(75,20.17,-8),a,0x925e2c)
   }
   s.box(frame,-110,20.29,37,151,.35,.51,0xc8833b)
   const door=shift(-131,29,PI)
   s.box(door,0,4.73,1,14,9.42,2.15,0xc19a7c)
   arcade((x,z)=>door(x,z+2.08),14,4,6.11,buff)
   sign(door,0,4.16,2.57,6.53,.94,'3 号楼 · 住院部','#203c57','INPATIENT')
 }
 for(const [u,v,w,d,h,n] of [[-124,59,52,18,17,4],[-70,61,33,20,23,6],[-165,93,38,33,20,5],
  [-90,90,55,17,30,8],[-99,111,74,19,30,8],[-74,100,18,12,29,8],[-157,151,25,33,14,3],
  [-166,196,19,49,21,6]])wing(u,v,w,d,h,0xba7655,n)
 function ward(u,v,w,d,n,number){
   const h=n*3.62+1.1,stone=number===9?0xc9af98:0xd1c3ad
   const {shell:s,walls}=mass(u,v,w,d,h,stone)
   const f=shift(u+w/2,v,-half)
   windows(f,d,round(d/3.3),3.62,n,.72,stone,true)
   for(const k of [-1,1]){
     const side=shift(u,v+k*d/2,k>0?0:PI)
     walls.wall(side(-w/2,.03),side(w/2,.03),.68,h-.44,stone,[0,0,round(w/3),n])
     s.box(f,k*d/2,h*.5,.49,.95,h+.21,1.37,lime)
   }
   s.box(f,0,h+1.78,-w/2,14,3.6,10,0x998b80)
   s.box(f,0,h+3.68,-w/2,15,.29,11,lime)
   s.box(f,0,3.62,1.97,13,.55,4.31,0xa3917a)
   for(const k of [-1,1])s.box(f,k*5.32,1.78,3.55,.38,3.56,.38,lime)
   sign(f,0,3.67,4.14,5.82,.81,number+' 号楼  '+(number===9?'内科':'手术室'),'#194168')
 }
 ward(-35,92,31,69,8,10)
 ward(-40,193,40,43,7,9)
 // Street walls, iron railings and cut-throughs for the paired gates.
 function rail(f,w){
   const {shell:s,detail:t}=tile(f(0,0))
   s.box(f,0,.33,0,w,.64,.42,0x938377)
   s.box(f,0,.65,0,w,.1,.55,lime)
   const bays=round(w/5.2),l=w/bays
   for(let i=0;i<=bays;i++){
     const x=i*l-w/2
     s.box(f,x,1.29,0,.49,2.58,.55,buff)
     s.box(f,x,2.64,0,.66,.14,.72,lime)
     if(!i)continue
     for(const h of [.9,2.12,2.31])s.box(f,x-l/2,h,0,l,.051,.067,iron)
     for(let j=1;j<18;j++){
       const a=x-j*l/18
       panel(t,f,a,1.53,.04,.043,1.71,iron)
       panel(t,f,a,2.32,.049,.08,.123,bronze)
     }
   }
 }
 for(const [u,v,w] of [[-14,69,108],[-14,175,47],[-14,273,103],[14,171,56],[14,245,51],[14,307,43]]){
   const f=shift(u,v,u>0?half:-half)
   rail(f,w)
   for(let i=5;i<w;i+=10.83){
     const [x,z]=toCampus(...f(i-w/2,-1.65))
     tree(x,z,.72+.23*sin(i))
   }
 }
 for(const [v,u] of [[136,-14],[211,14]]){
   const f=shift(u,v,u>0?half:-half),{shell:s,glass:g,ground:p}=tile(f(0,0))
   entrance.push(f(0,0))
   p.flat(f,0,-1,26,13,.053,0xb3ada3)
   for(const k of [-1,1]){
     s.box(f,k*8.3,1.67,-1.35,4.4,3.34,3.82,0xb79982)
     panel(g,f,k*8.3,1.88,.57,3.72,1.66,0x375663)
     s.box(f,k*8.3,3.49,-1.22,5.21,.37,4.71,0x886b5c)
     s.box(f,k*8.3,3.77,-1.17,5.61,.21,4.99,lime)
   }
   sign(f,-8.3,3.46,1.15,4.33,.72,'中山医院 · '+(u>0?'5':'1')+' 号门','#183954')
 }
 // Enclosed links between east and west. Distinct ring beams, two lines
 // of glazing, soffit panels and bearings rather than a solid crossbar.
 for(const [v,x0,x1] of [[211,-20,21],[281,-23,21]]){
   const f=shift((x0+x1)/2,v),w=x1-x0+.38,{shell:s,clearGlass:g,detail:t}=tile(f(0,0))
   s.box(f,0,6.97,0,w,1.03,4.71,0x958978)
   s.box(f,0,10.91,0,w,.43,5.04,0xc2bcb2)
   for(const k of [-1,1]){
     const side=shift((x0+x1)/2,v+k*2.19,k===1?0:PI)
     s.box(side,0,7.24,.09,w,.69,.24,0xc9bba7)
     s.box(side,0,6.65,.066,w,.29,.39,0x685448)
     s.box(side,0,10.45,0,w,.48,.31,lime)
     for(const y of [7.98,9.95])s.box(side,0,y,.061,w,.097,.119,bronze)
     const count=round(w/1.57)
     for(let j=0;j<count;j++){
       const x=w*((j+.5)/count-.5)
       panel(g,side,x,8.93,0,w/count,2.79,panes[(j*3)%7])
       s.box(side,x-w/count*.5,8.91,.062,.113,2.78,.173,0x57545a)
       if(k>0)t.box(f,x,6.413,0,.075,.1,4.62,0x564d43)
     }
     const x=k*12.68
     for(const z of [-1.5,1.5])s.box(f,x,3.1,z,.844,6.2,.82,0xafa295)
     s.box(f,x,6.16,0,1.34,.61,4.52,0x9e8d7a)
   }
 }
 // The other vehicle entrance on Qingzhen Rd leads to the garage.
 {
   const gate=shift(151,145,PI),{shell:s,ground:p,glass:g,detail:t}=tile(gate(0,0))
   entrance.push(gate(0,6))
   p.flat(gate,0,-19,15,58,.08,0x797b7b)
   for(const k of [-1,1]){
     s.box(gate,k*5.87,2.31,-1.8,.72,4.62,.78,0xb9a38c)
     s.box(gate,k*5.87,2.31,-6.2,.72,4.62,.78,0xb9a38c)
     p.flat(gate,k*4.65,-17,.15,53,.097,0xede2c9)
     s.box(gate,k*3.86,.68,1,.33,1.36,.48,0x54514a)
     for(let j=0;j<6;j++)t.box(gate,k*(3.86-.56*j),1.28,1,.56,.13,.13,j%2?0xf1eae3:0xb8372e)
   }
   s.box(gate,0,4.69,-4.2,13.9,.75,9.11,0x505966)
   s.box(gate,0,4.11,-3.9,1.89,.6,.78,0x414748)
   sign(gate,0,4.72,.38,6.94,.77,'7 号门    车库入口','#1e4754')
   s.box(gate,0,1.6,-3.3,1.9,3.2,4.66,0x998473)
   s.box(gate,0,3.24,-3.31,2.29,.28,5.28,lime)
   panel(g,gate,0,1.96,-.95,1.61,1.49,0x283e46)
   rail(shift(84,137,PI),116)
   for(let i=0;i<12;i++)tree(31+i*9.67,139.1,.84+.15*sin(i))
 }
 // Mature plane trees frame the lawn at the west campus entrance.
 for(const [u,v,w,d] of [[-99,177,78,102],[99,229,76,61],[-36,150,36,41],[-100,16,163,11]]){
   const f=shift(u,v),{ground:p}=tile(f(0,0))
   p.flat(f,0,0,w,d,.13,0x667441)
   p.flat(f,0,0,2.5,d,.14,0xcdc5b3)
   for(let i=0;i<w*d/240;i++)tree(u+sin(7.5*i)*w*.422,v+cos(3.18*i)*d*.437,1+sin(i*3.91)*.31)
 }
 // Keep clear box and approach rails at the 120 entrance, aligned to
 // the Xietu carriageway. Flank the opening without crossing the drive.
 {
   const f=shift(59,355.07),{ground:p,detail:t}=tile(f(0,0))
   const paint=0xedb747
   const stripe=(a,b,c,d)=>{
     const length=hypot(c-a,d-b),x=(c+a)/2,z=(d+b)/2
     p.flat((u,v)=>f(x+((c-a)*u-(d-b)*v)/length,z+((d-b)*u+(c-a)*v)/length),0,0,length,.174,.026,paint)
   }
   for(const k of [-1,1]){
     stripe(-6,3*k,6,3*k);stripe(6*k,-3,6*k,3)
     for(let i=-6;i<=6;i+=3){
       const x0=max(i-3,-6),x1=min(i+3,6)
       stripe(x0,(x0-i)*k,x1,(x1-i)*k)
     }
     for(let i=0;i<8;i++){
       const x=(7.84+i*2.4)*k,z=-4.36
       t.box(f,x,.098,z,.25,.17,.45,0x535452)
       t.box(f,x,.473,z,.073,.89,.072,iron)
       t.box(f,x-1.2*k,.241,z,2.4,.042,.057,iron)
       for(let j=0;j<12;j++){
         const u=x-.2*j*k,h=.78+.116*sin(j*PI/12)
         t.box(f,u,.12+h*.5,z,.032,h-.22,.036,0x272a28)
         t.box(f,u-.1*k,h,z,.214,.045,.054,iron)
       }
     }
   }
 }
}
