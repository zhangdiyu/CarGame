// Xuhui streetscape, in metres. Original elevations informed by the bay
// windows on Xietu Rd, the sunshades in Fenglin and Pingjiang Rd lane houses.
// The infill is typological; no photographs are baked into the game.
import * as T from 'three'
import {rng} from './terrain.js'

const {min,max,floor,round,hypot,PI,sin}=Math
const pick=(list,r)=>list[floor(r()*list.length)]
const plaster=[0xe5dfd3,0xe1c7a7,0xd9d7ce,0xd6cbaf,0xd5c8bd,0xe0d0af,0xcabaaa]
const trim=[0x936b52,0xb38f74,0x807a72,0x858480,0xc4b397]
const shops=[
 ['社 区 药 房','#4a4846'],['鲜 花 礼 品','#4a4846'],['医 疗 器 械','#4a4846'],
 ['便 民 超 市','#a53126'],['生 鲜 果 蔬','#336349'],['面 包 工 房','#654536'],
 ['上 海 面 馆','#813727'],['眼 镜','#1d4c7b'],['咖 啡','#354340']
]

// Eight elevations × four variations, generated once and mipmapped. Alpha
// selects paint (255), untinted metal/wood (128) or glass (0), not opacity.
// This keeps the windows legible close up without meshes per window sash.
function streetAtlas(){
 const r=rng(101057),w=2048,h=1024,data=new Uint8ClampedArray(w*h*4)
 for(let col=0;col<8;col++)for(let row=0;row<4;row++){
   const index=(x,y)=>4*(col*256+x+(row*256+255-y)*w)
   function rect(x,y,s,t,c,mask=128){
     let a=max(x,0),b=min(x+s,256),end=min(y+t,256)
     const R=c>>16,G=c>>8&255,B=c&255
     for(let j=max(y,0);j<end;j++){
       let i=index(a,j)
       for(let k=a;k<b;k++){data[i++]=R;data[i++]=G;data[i++]=B;data[i++]=mask}
     }
   }
   function shade(x,y,s,t,mul){
     const end=min(y+t,256),a=max(x,0),b=min(x+s,256)
     for(let j=max(0,y);j<end;j++){
       let i=index(a,j)
       for(let k=a;k<b;k++,i+=4){data[i]*=mul;data[i+1]*=mul;data[i+2]*=mul}
     }
   }
   function window(x,y,s,t,n,wood=false){
     const frame=wood?0x734638:col===3||col===5?0x3e484d:0x999d99
     const tint=pick([0x495f66,0x40545b,0x46616a,0x3a4f54,0x485a62,0x313f48],r)
     rect(x-4,y-4,s+8,t+7,0x4c4641)
     rect(x-2,y-2,s+4,t+4,frame)
     rect(x+2,y+2,s-4,t-4,tint,0)
     // Vary interior blinds, curtains and partly shaded rooms by pane.
     for(let i=0;i<n;i++){
       const u=x+round(i*s/n)+2,v=x+round((i+1)*s/n)-2
       const height=round((t-5)*r()*.76)
       if(r()<.43){
         rect(u,y+3,v-u,height,pick([0xb3aea1,0x8b9391,0x838b8f,0x767573],r))
         for(let k=6;k<height;k+=5)shade(u,y+k,v-u,2,.84)
       }else if(r()<.63){
         const edge=floor((v-u)*(.1+.36*r()))
         rect(u,y+3,edge,t-6,pick([0x8a8480,0x9a8a85,0x878985,0xb5b5a9],r))
         for(let k=0;k<edge;k+=5)shade(u+k,y+4,2,t-7,.73+.22*r())
       }
       for(let j=3;j<t-2;j++){
         const f=1.41-.61*j/t-.44*max(0,1-j/21)
         shade(u,y+j,v-u,1,f*(1+.08*sin(j*PI/t)))
       }
       rect(u,y+3,1,t-5,0x2c3134)
       if(i){
         rect(u-5,y,6,t,0x30383b)
         rect(u-4,y,4,t,frame)
         rect(u-4,y,1,t,wood?0xa26b52:0xd4d6d7)
       }
     }
     const transom=y+round(t*.21)
     rect(x,transom,s,5,0x2a3032)
     rect(x,transom,s,3,frame)
     rect(x,transom,s,1,wood?0xb67356:0xc6c6bf)
     rect(x-1,y+t-1,s+2,3,frame)
     shade(x+1,y+1,s-2,6,.65)
   }
   if(col<=3){
     rect(0,0,256,256,0xf5f5f5,255)
     const wood=col===2,x=[42,61,53,19][col],y=wood?33:48,t=[136,130,157,133][col]
     // Panel reveals, ledge recess and runoff streaks beneath the sill.
     if(col===3)for(const j of [0,31,212]){
       shade(0,j,256,2,.78);shade(0,j+2,256,1,1.05)
     }
     for(let j=0;j<28;j++)shade(floor(x-9+r()*(275-2*x)),y+t,1+floor(r()*4),6+floor(r()*73),.95)
     shade(x-7,y-5,269-2*x,t+17,.82)
     shade(x-9,y+t+7,278-2*x,10,.76)
     window(x,y,256-2*x,t,col===1?2:wood?3:4,wood)
     rect(x-10,y+t+4,276-2*x,5,0xfbfafa,255)
     if(row===1&&col<2){
       for(let j=y+t-54;j<y+t;j+=13)rect(x-3,j,262-2*x,2,0x424844)
       for(let i=x;i<256-x;i+=10)rect(i,y+t-54,2,54,0x494e4b)
     }
   }else if(col===4||col===5){
     rect(0,0,256,256,0xf7f6f2,255)
     const open=col===5&&row!==2
     if(open){
       rect(0,18,256,228,0x605e57)
       window(20,30,213,165,4)
       shade(0,20,256,174,.66)
       for(let i=10;i<248;i+=48){
         if(r()<.5)continue
         rect(i,180,34,18,0x855040)
         for(let j=0;j<40;j++)rect(i+floor(r()*35),154+floor(r()*25),4,12,pick([0x404623,0x355132,0x64793a],r))
       }
       for(let i=2;i<256;i+=8)rect(i,155,2,61,0x343b3d)
       rect(0,154,256,4,0x1c292d)
       rect(0,153,256,1,0xcdd1ce)
       rect(0,212,256,44,0xd0d1ca,255)
     }else{
       window(2,21,252,208,col===4?5:4)
       rect(0,158,256,6,0x59646b)
       rect(0,158,256,2,0xbfc5c7)
       for(let i=3;i<256;i+=7)shade(i,165,2,63,.65)
     }
     for(let j=3;j<40;j++)shade(0,j,256,1,.57+.43*(j/40))
     shade(0,250,256,6,.82)
   }else if(col===6){
     // Displays under the dark store transom. The main door is separate.
     rect(0,0,256,256,0x293738,0)
     for(let j=15;j<90;j+=37)rect(9+floor(r()*65),j,72,3,0xd6c69e)
     if(row===1){
       // Flower buckets, leaves and bouquets against a dark rear wall.
       for(let k=0;k<8;k++){
         const x=12+k*29
         for(let i=0;i<65;i++)rect(x-7+floor(r()*35),110+floor(r()*84),4,12,pick([0x435f41,0x345442,0x749059],r))
         for(let i=0;i<17;i++)rect(x-6+floor(r()*35),97+floor(r()*51),6,6,pick([0xd4b399,0xb8575f,0xb4785c,0xbd9b9a],r))
         rect(x,184,23,31,0x8c6450)
       }
     }else if(row===3){
       rect(16,97,223,61,0x47453d)
       for(let k=0;k<5;k++){
         const x=25+k*45
         rect(x,28,2,61,0x494740);rect(x-7,84,16,9,0xd6b078)
         rect(x-7,93,16,2,0xffddad)
         rect(x-5,114,11,20,0x333a3c)
       }
       rect(0,145,256,71,0x76583f)
       for(let i=0;i<256;i+=6)shade(i,144,1,72,.61)
       rect(0,138,256,8,0xa99677)
     }else for(let k=0;k<4;k++){
       const y=86+k*36
       for(let x=12;x<240;){
         const a=5+floor(r()*10),t=7+floor(r()*21)
         rect(x,y-t,a,t,pick(row===0?[0xa7b7af,0x77999a,0xa19a8c,0xc0c4bd]:[0x896c42,0x655746,0x805044,0x92988b,0x495648,0x507164,0xb2a896],r))
         x+=a+1+floor(r()*4)
       }
       rect(10,y,236,3,0x777468)
       rect(10,y+3,236,2,0x313232)
     }
     rect(5,221,246,32,0x41494a)
     for(let i=1;i<256;i+=64){
       rect(i,0,4,256,0x212729);rect(i,0,1,256,0x818786)
       shade(i+4,0,60,256,.72+r()*.3)
     }
     rect(0,51,256,4,0x191e20)
   }else{
     // Compressor front. Keep a lip all round so low mips don't bleed.
     rect(0,0,256,256,0xcfcac0)
     rect(185,32,49,13,row%2?0x576c78:0x915f52)
     rect(170,52,2,168,0x8a8b80)
     for(let y=77;y<214;y+=6)rect(182,y,53,2,0x7e8681)
     for(let y=13;y<243;y++)for(let x=13;x<165;x++){
       const u=(x-88)*1.51,v=y-127,rad=hypot(u,v)
       if(rad>=107)continue
       const slat=y%5===0||x%27===0||(rad<19||rad>101)
       rect(x,y,1,1,slat?0x98988e:sin(3*Math.atan2(v,u)+rad*.014)>0?0x43433e:0x2d302f)
     }
   }
 }
 for(let i=0;i<data.length;i+=4){
   const grain=(r()-.5)*10
   data[i]+=grain;data[i+1]+=grain;data[i+2]+=grain
 }
 const map=new T.DataTexture(new Uint8Array(data.buffer),w,h)
 map.colorSpace=T.SRGBColorSpace
 map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.anisotropy=4
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
 return map
}

export function flatMaterial(){
 const mat=new T.MeshStandardMaterial({map:streetAtlas(),vertexColors:true,roughness:.82})
 mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
     vec4 elevation=texture2D(map,vMapUv);
     diffuseColor.rgb=elevation.rgb*mix(vec3(1.),diffuseColor.rgb,smoothstep(.625,.97,elevation.a));
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=mix(.29,roughnessFactor,smoothstep(.03,.53,elevation.a));
   `)
 }
 return mat
}

export function streetHouse({tile,sign,terrain,f:centre,w,d,road,near,setback=6}){
 const p=centre(0,0),{shell:b,detail:m,glass,flats,ground}=tile(p)
 // A per-site seed keeps parcel locations stable when a detail changes.
 const r=rng(Math.imul(round(p[0]*100),2654435761)^round(p[1]*100))
 const f=(x,z)=>centre(x,z+d/2),v=(x,y,z)=>{const [u,t]=f(x,z);return [u,y,t]}
 const old=(road==='平江路'&&p[0]<180)||(road==='岳阳路'&&r()<.39)
 const curved=!old&&r()<(/小木桥路|斜土路/.test(road)?.62:near?.27:.124)
 const high=!old&&(curved?r()<.4:r()<.16)
 const office=high&&!curved&&r()<.38
 const shop=!old&&(near||curved||r()<(/清真路|斜土路|枫林路/.test(road)?.86:.59))
 const n=old?2:high?10+floor(r()*11):curved?6+floor(r()*3):3+floor(r()*4)
 const fh=old?3.56:office?3.57:high?3.1:2.96,base=old?3.76:shop?4.34:3.35,top=base+n*fh
 const paint=old?0xe5ddd5:curved?pick([0xdfc59f,0xe5ccac,0xd2c2ae],r):pick(plaster,r)
 const accent=old?0xcabfb4:pick(trim,r),stone=0xe3dbcd,half=w*.5,phase=floor(r()*4)
 const corners=[f(-half,0),f(half,0),f(half,-d),f(-half,-d)]
 function stripe(batch,x0,x1,y0,y1,z,col){
   batch.wall(f(x0,z),f(x1,z),y0,y1,col)
 }
 function surface(a,c,lo,hi,col,style,rows,i,t0=0,t1=1){
   const y=((phase+i)%4)/4
   // Short spans avoid precision loss when a tall facade crosses the near plane.
   const u=(style+.013+.974*t0)/8,v=(style+.013+.974*t1)/8
   for(let j=0;j<rows;j+=2){
     const k=min(j+2,rows)
     flats.wall(a,c,lo+(hi-lo)*j/rows,lo+(hi-lo)*k/rows,col,[u,y+j/4,v,y+k/4])
   }
 }
 // Slightly inset upper floors leave a continuous shaded shopping arcade.
 for(let i=0;i<4;i++){
   const a=corners[i],c=corners[(i+1)%4]
   terrain.stamp(a,c,top)
   b.wall(a,c,.32,base,shop?0xa19483:accent)
   b.wall(a,c,-.1,.32,0x625f5a) // plinth
   if(i===0)continue
   const count=round((i%2?d:w)/(old?3.54:3.21))
   const at=k=>[a[0]+(c[0]-a[0])*k/count,a[1]+(c[1]-a[1])*k/count]
   const stair=i%2&&count>3?floor(count/2):-1
   for(let k=0;k<count;k++){
     if(k===stair)b.wall(at(k),at(k+1),base,top,accent)
     else surface(at(k),at(k+1),base,top,paint,old?2:office?3:k%2,n,k+i)
   }
 }
 // A face and two returns are enough for an engaged pilaster or downpipe.
 function upright(x,z,width,lo,hi,col,batch=b){
   const a=x-width/2,c=x+width/2
   stripe(batch,a,c,lo,hi,z,col)
   batch.wall(f(a,0),f(a,z),lo,hi,col)
   batch.wall(f(c,z),f(c,0),lo,hi,col)
 }
 function condenser(x,y){
   const s=.423,z=.449,t=.285
   surface(f(x-s,z),f(x+s,z),y-t,y+t,stone,7,1,0)
   m.wall(f(x-s,.052),f(x-s,z),y-t,y+t,0x9d9e96)
   m.wall(f(x+s,z),f(x+s,.052),y-t,y+t,0xb2afa7)
   m.flat(f,x,.243,s*2,.414,y+t,0xe2ded1)
   m.face(v(x-s,y-t,.048),v(x+s,y-t,.048),v(x+s,y-t,z),v(x-s,y-t,z),0x726e66)
   stripe(m,x-.52,x+.5,y-.37,y+.21,.023,0x807768)
   if(near||old)m.box(f,x,y-.32,.25,.952,.072,.518,0x565d5c)
 }
 const bays=max(4,round(w/(curved?4.15:old?3.58:3.23))),pitch=w/bays
 const band=curved?0xf5ebdc:old?0xe3d9cc:stone
 const cap=high?0x827867:accent
 for(let i=0;i<bays;i++){
   const a=-half+i*pitch,c=a+pitch,x=(a+c)/2
   const bay=curved?(i===1||i===bays-2):
      !old&&!office&&(i===1||i===bays-2||bays>8&&i===floor(bays/2))
   if(bay){
     // Continuous faceted enclosure following a shallow circular arc.
     // The soffit projects out over the shops and the stone floor lines
     // follow the curve, rather than clipping through it.
     const reach=curved?1.43:.97,cnt=curved?4:1
     const at=j=>f(a+pitch*j/cnt,reach-(curved?.44*(2*j/cnt-1)**2:0))
     b.wall(f(a,0),at(0),base,top,accent)
     b.wall(at(cnt),f(c,0),base,top,accent)
     for(let j=0;j<cnt;j++){
       const A=at(j),C=at(j+1)
       surface(A,C,base,top,paint,curved?4:5,n,i,j/cnt,(j+1)/cnt)
       const point=(p,y)=>[p[0],y,p[1]]
       const x0=a+pitch*j/cnt,x1=a+pitch*(j+1)/cnt
       b.face(v(x0,base,0),v(x1,base,0),point(C,base),point(A,base),0x958975)
       b.face(point(A,top),point(C,top),v(x1,top,0),v(x0,top,0),0x999694)
       // Keep each stone lip parallel to its glass facet.
       const turn=f(0,.075),zero=f(0,0),step=p=>[p[0]+turn[0]-zero[0],p[1]+turn[1]-zero[1]]
       const U=step(A),V=step(C)
       for(let k=0;k<=n;k++){
         const y=base+k*fh
         b.wall(U,V,y-.048,y+.178,band)
         b.face(point(A,y-.048),point(C,y-.048),point(V,y-.048),point(U,y-.048),cap)
       }
     }
   }else{
     surface(f(a,0),f(c,0),base,top,paint,old?2:office?3:curved?1:i%2,n,i)
     if(!office){
       for(let k=0;k<min(n,high?10:6);k++){
         if(r()>(old?.54:curved?.58:.38))continue
         condenser(x+(i%2?.335:-.348)*pitch,base+fh*(k+.243))
       }
       if(!curved&&!high&&!old){
         for(let k=0;k<n;k++){
           const y=base+fh*(k+.849)
           if(r()>.33)continue
           // Green fabric hood, projecting steel drying rack.
           const L=x-pitch*.376,R=x+pitch*.376
           m.face(v(L,y-.257,.684),v(R,y-.257,.684),v(R,y,.025),v(L,y,.025),0x317269)
           stripe(m,L,R,y-.42,y-.25,.69,0x265d53)
           stripe(m,L-.12,R+.12,y-.487,y-.455,1.24,0x6f6962)
           for(const X of [L,R])m.wall(f(X,.02),f(X,1.3),y-.482,y-.438,0x96918a)
         }
       }
     }
   }
 }
 for(const k of [-1,1])upright(k*(half-.26),old?.142:.183,high?.43:.119,.23,top,old?stone:accent)
 b.box(f,0,base-.074,.198,w+.19,.19,.421,band)
 if(old||high)for(let k=1;k<n;k+=old?1:4)b.box(f,0,base+k*fh,.119,w+.11,.132,.271,band)
 roof()
 groundFloor()

 function roof(){
   if(old||(!curved&&!high&&r()<.41)){
     const ridge=top+min(2.55,d*.18),end=half+.304
     const tile=pick([0x75554b,0x7b5c54,0x64656a,0x635551],r)
     const A=v(-end,top,.41),B=v(end,top,.41),C=v(end,top,-d-.41),D=v(-end,top,-d-.41)
     const L=v(-end,ridge,-d/2),R=v(end,ridge,-d/2)
     b.face(A,B,R,L,tile);b.face(L,R,C,D,tile)
     b.face(A,L,D,A,paint);b.face(B,C,R,B,paint)
     b.box(f,0,ridge,-d/2,w+.71,.148,.22,0x57443c)
     b.box(f,0,top-.11,.087,w+.57,.234,.685,cap)
     // The older lane houses have projecting dormers and rendered gables.
     if(old)for(let i=1;i<bays;i+=3){
       const x=-half+(i+.5)*pitch,y=top+1.53
       surface(f(x-1.19,-.86),f(x+1.19,-.86),top+.03,y,paint,2,1,i)
       b.wall(f(x-1.19,-d/2),f(x-1.19,-.86),top,y,paint)
       b.wall(f(x+1.19,-.86),f(x+1.19,-d/2),top,y,paint)
       b.box(f,x,y,-d*.176,2.62,.23,d*.304,tile)
     }
   }else{
     b.box(f,0,top,-d/2,w+.32,.37,d+.35,band)
     b.flat(f,0,-d/2,w-.51,d-.42,top+.194,0x857e73)
     const side=r()<.5?-1:1,x=side*w*.17,z=-d*.6
     b.box(f,x,top+1.58,z,w*.281,2.913,d*.38,paint)
     b.box(f,x,top+3.1,z,w*.298,.21,d*.403,cap)
     for(let i=0;i<3;i++)stripe(m,x-w*.11,x-w*.037,top+1.13+i*.27,top+1.31+i*.27,z+d*.19+.011,0x4e514d)
     if(high){
       b.box(f,-x,top+1.33,-d*.26,w*.192,2.53,d*.315,accent)
       b.box(f,-x,top+3.81,-d*.26,.071,5,.071,0x756e66)
     }
   }
 }
 function groundFloor(){
   const pavement=max(.84,setback-2.23)
   ground.flat(f,0,pavement*.5,w+.37,pavement,.093,0xa6a49c)
   ground.flat(f,0,.333,w,.73,.127,0x857e73)
   // Recessed glass vestibule with two unequal sliding panels.
   function door(x,wide){
     const a=x-wide/2,c=x+wide/2
     stripe(glass,a,c,.15,2.87,.069,0x263b3e)
     for(const dx of [a,x+.09,c])stripe(m,dx-.034,dx+.034,.156,2.87,.112,0x918e84)
     stripe(m,a,c,2.375,2.445,.12,0x837f76)
     stripe(m,a,c,.17,.316,.124,0x555657)
     for(const dx of [-.078,.078])stripe(m,x+.08+dx,x+.112+dx,1.011,1.56,.176,0xc0beb4)
   }
   if(!shop){
     const j=floor(bays*r())
     for(let i=0;i<bays;i++){
       const x=-half+(i+.5)*pitch
       if(i===j){
         door(x,min(2.28,pitch*.824))
         b.box(f,x,2.961,.763,pitch+.27,.193,1.68,old?stone:accent)
         for(let k=0;k<3;k++)m.box(f,x,.146+k*.041,.435-k*.14,pitch*.87,.1,.98-.28*k,0x968e82)
         stripe(m,x+.25,x+.91,2.514,2.771,.164,0x174e74)
       }else{
         surface(f(x-pitch/2,.01),f(x+pitch/2,.01),.28,base-.13,paint,old?2:1,1,i)
         if(i%3===0){
           stripe(m,x-.83,x+.83,.91,.958,.13,0x4e504c)
           for(let k=-4;k<=4;k++)stripe(m,x+k*.172-.012,x+k*.172+.012,.89,2.74,.141,0x44494a)
         }
       }
     }
     return
   }
   const count=max(2,round(w/6.02)),span=w/count,neutral=near||r()<.51
   const first=near&&r()<.42?floor(r()*3):floor(r()*shops.length)
   const step=pick([1,2,4,5,7,8],r)
   const fascia=neutral?0x4a4846:0xc8b398
   b.box(f,0,3.559,.46,w+.099,1.185,1.139,fascia)
   b.box(f,0,4.163,.96,w+.17,.112,.255,0x4f4b46)
   stripe(b,-half,half,2.916,3.028,1.051,0x2d2d2c)
   for(let j=0;j<count;j++){
     const a=-half+j*span,c=a+span,x=(a+c)/2
     const id=(first+j*step)%shops.length,[name,bg]=shops[id]
     const display=[0,1,0,2,1,3,3,2,3][id]
     upright(a+.14,.59,.28,.07,2.99,neutral?0x96938e:0xbca991)
     const width=min(2.13,span*.404),left=r()<.58
     const entry=left?a+.349:c-width-.094
     const edge=left?entry+width+.064:a+.349,end=left?c-.093:entry-.064
     door(entry+width*.5,width)
     surface(f(edge,.053),f(end,.053),.17,2.941,stone,6,1,display+4-phase)
     stripe(m,edge,end,.16,.375,.083,0x585853)
     stripe(m,edge,end,2.37,2.439,.089,0x6e6d65)
     stripe(m,edge,end,1.083,1.141,.098,0xad9f7f)
     stripe(m,entry,entry+.38,2.564,2.796,.138,0x1b4a75)
     sign(f,x,3.554,1.053,min(span-.17,neutral?4.14:5.21),.948,name,bg)
     stripe(m,c-.058,c-.031,3.045,4.081,1.064,0x373433)
     if(id===0){
       const u=edge+.395
       stripe(m,u-.261,u+.261,1.823,1.966,.124,0x45ac71)
       stripe(m,u-.072,u+.072,1.638,2.152,.129,0x45ac71)
     }
     if(!neutral&&r()<.35){
       const color=pick([0x8e3124,0x445d54,0x285657,0x988056],r)
       m.face(v(a+.22,2.683,1.681),v(c-.11,2.683,1.681),v(c-.11,2.965,.461),v(a+.22,2.965,.461),color)
       stripe(m,a+.22,c-.11,2.493,2.687,1.68,color)
       stripe(m,a+.22,c-.11,2.511,2.549,1.688,stone)
     }else if(r()<.41){
       // Freestanding menu board with a hinged support.
       const u=end-.55
       m.box(f,u,.722,1.36,.613,1.179,.097,0x82654c)
       stripe(m,u-.262,u+.262,.319,1.227,1.422,0x263734)
       for(let k=0;k<5;k++)stripe(m,u-.15,u+.153,.571+k*.1,.593+k*.1,1.429,0xd1c6a3)
       m.wall(f(u-.233,.975),f(u-.233,1.346),.128,.244,0x553e29)
     }
   }
   upright(half-.104,.594,.205,.071,2.978,neutral?0x908b82:0xc2af95)
 }
}
