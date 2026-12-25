import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Dimensions are in street units. Keep the geometry shared and immutable for batching.
const geometries = new Map(), materials = new Map()
const PI = Math.PI, H = PI / 2, sides = [-1, 1]
const white = 0xfffaf0, cream = 0xffedc5, red = 0xef4540, brick = 0xb62c32,
  amber = 0xffb128, sun = 0xffda5b, navy = 0x243b58, slate = 0x466181,
  blue = 0x2678da, glass = 0x418ab1, sky = 0x92e4ed, teal = 0x148e90,
  wood = 0x905539, honey = 0xdf9053, leaf = 0x66bb41, pine = 0x208758, ink = 0x292439
function geo(key, factory) {
  if (!geometries.has(key)) geometries.set(key, factory())
  return geometries.get(key)
}
function add(parent, o, x, y, z) {
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
function group(parent, x, y, z, angle = 0) {
  const g = add(parent, new THREE.Group(), x, y, z)
  g.rotation.y = angle
  return g
}
function part(g, geometry, c, x, y, z) {
  if (!materials.has(c)) materials.set(c, new THREE.MeshStandardMaterial({
    color: c, roughness: c === glass || c === sky ? .28 : .68
  }))
  const mesh = new THREE.Mesh(geometry, materials.get(c))
  mesh.castShadow = mesh.receiveShadow = true
  return add(g, mesh, x, y, z)
}
function box(g, c, w, h, d, x, y, z, r = 0) {
  const shape = r ? geo([w,h,d,r].join(), () => new RoundedBoxGeometry(w,h,d,1,r))
                  : geo('box', () => new THREE.BoxGeometry())
  const m = part(g,shape,c,x,y,z)
  if (!r) m.scale.set(w,h,d)
  return m
}
function ball(g,c,w,h,d,x,y,z,n=8) {
  const m = part(g,geo('o'+n, () => new THREE.SphereGeometry(1,n,n/2+1)),c,x,y,z)
  m.scale.set(w/2,h/2,d/2)
  return m
}
function drum(g,c,top,bottom,h,x,y,z,n=12) {
  return part(g,geo('c'+[top,bottom,h,n].join(), () =>
    new THREE.CylinderGeometry(top,bottom,h,n)),c,x,y,z)
}
function disc(g,c,r,h,x,y,z,n=16) {
  const m = drum(g,c,r,r,h,x,y,z,n)
  m.rotation.x = H
  return m
}
function cutout(g,c,points,depth,x,y,z) {
  const shape = geo('p'+[depth,...points].join(), () => {
    const path = new THREE.Shape(points.map(([a,b]) => new THREE.Vector2(a,b)))
    return new THREE.ExtrudeGeometry(path,{depth,bevelEnabled:false})
  })
  return part(g,shape,c,x,y,z)
}
function star(g,c,r,x,y,z) {
  const pts = Array.from({length:10},(_,i) => {
    const a = i*PI/5, s = i%2 ? r*.49 : r
    return [Math.sin(a)*s,Math.cos(a)*s]
  })
  cutout(g,c,pts,.045,x,y,z)
}
function windowPane(g,x,y,z,w=1,h=1,frame=white) {
  box(g,frame,w+.15,h+.15,.14,x,y,z,.055)
  box(g,navy,w,h,.055,x,y,z+.075)
  box(g,glass,w-.08,h-.09,.05,x,y-.012,z+.09)
  box(g,sky,w-.08,h*.29,.03,x,y+h*.255,z+.104)
  box(g,frame,.06,h,.06,x,y,z+.12)
  box(g,frame,w,.055,.06,x,y+h*.1,z+.12)
  box(g,frame,w+.23,.105,.24,x,y-h/2-.06,z+.015,.03)
}
function door(g,x,z,c) {
  box(g,white,1.22,2.14,.17,x,1.07,z,.08)
  box(g,c,1.02,2,.14,x,1,z+.06,.055)
  windowPane(g,x,1.45,z+.12,.61,.58)
  box(g,navy,.74,.07,.06,x,.83,z+.146)
  ball(g,amber,.16,.16,.16,x+.32,.64,z+.17)
  box(g,cream,1.36,.14,.46,x,.07,z+.16,.05)
}
function garage(g,x,z,w,c) {
  box(g,white,w+.22,2.32,.21,x,1.16,z,.09)
  box(g,navy,w,2.17,.12,x,1.085,z+.077,.05)
  for(let i=0;i<5;i++) {
    box(g,c,w-.07,.4,.12,x,.24+i*.42,z+.11,.034)
  }
  for(const s of sides) {
    box(g,navy,w*.39,.31,.08,x+s*w*.218,1.5,z+.16,.035)
    box(g,sky,w*.34,.2,.06,x+s*w*.218,1.5,z+.19,.025)
  }
  box(g,navy,.44,.08,.09,x,.43,z+.19,.03)
}
function emblem(g,kind,y,z) {
  const e = group(g,0,y,z)
  disc(e,navy,.79,.19,0,0,0,24)
  disc(e,white,.72,.105,0,0,.104,24)
  if (kind==='clinic') {
    box(e,red,1.04,.36,.13,0,0,.204,.05)
    box(e,red,.36,1.04,.13,0,0,.205,.05)
  } else if (kind==='police') {
    cutout(e,blue,[[-.49,.34],[0,.55],[.49,.34],[.43,-.16],[.27,-.39],[0,-.56],[-.27,-.39],[-.43,-.16]],.07,0,0,.15)
    star(e,sun,.37,0,.035,.216)
  } else if (kind==='firehouse') {
    cutout(e,red,[[-.42,.16],[-.21,.06],[-.16,.32],[-.22,.59],[.1,.41],[.24,.14],[.34,.26],[.45,-.11],[.38,-.32],[.16,-.5],[-.15,-.51],[-.39,-.35],[-.46,-.13]],.075,0,0,.15)
    cutout(e,amber,[[-.2,-.22],[-.03,.13],[.21,-.22],[.16,-.39],[0,-.49],[-.16,-.41]],.055,0,0,.22)
  } else if(kind==='shop') {
    const loaf = group(e,0,0,.19)
    loaf.rotation.z=.48
    ball(loaf,honey,1.18,.58,.34,0,0,0,12)
    for(let i=-1;i<=1;i++) ball(loaf,cream,.09,.29,.06,i*.23,.025,.155).rotation.z=.34
  } else {
    disc(e,amber,.6,.06,0,0,.17)
    const wrench = group(e,0,0,.22)
    wrench.rotation.z=-.7
    box(wrench,navy,.16,.72,.07,0,0,0)
    disc(wrench,navy,.15,.07,0,-.35,0)
    disc(wrench,amber,.066,.03,0,-.35,.036)
    cutout(wrench,navy,[[-.23,.46],[-.1,.52],[-.1,.31],[.1,.31],[.1,.52],[.23,.46],[.23,.23],[.12,.13],[-.12,.13],[-.23,.23]],.07,0,0,-.035)
  }
}
function station(g,kind) {
  const clinic=kind==='clinic', fire=kind==='firehouse', police=kind==='police'
  const color = clinic?0xfc6057:fire?red:police?blue:amber
  const trim = clinic?0xdf4044:fire?brick:police?0x244991:slate
  const wall = clinic?white:fire?0xf36247:police?0xd5ecff:0xffdd87
  box(g,wall,5.14,3.48,3.36,0,1.74,-.25,.15)
  box(g,trim,5.24,.31,3.46,0,.155,-.25,.075)
  box(g,trim,5.46,.23,3.74,0,3.46,-.25,.09)
  box(g,color,5.52,.17,3.8,0,3.62,-.25,.07)
  box(g,clinic?0xbadadc:slate,5.08,.11,3.36,0,3.7,-.25,.05)
  for(const s of sides) {
    const flank=group(g,s*2.57,0,-.25,s*H)
    for(const x of [-.91, .91]) windowPane(flank,x,1.54,0,1.04,1.2)
    box(flank,color,3.38,.16,.08,0,2.46,0)
    for(let i=-1;i<=1;i++) windowPane(flank,i*.98,2.97,0,.69,.45)
    windowPane(g,s*1.68,2.94,1.43,1.18,.48)
    box(g,white,.18,2.44,.17,s*2.43,1.22,1.405,.045)
    const back=group(g,s*1.19,0,-1.93,PI)
    windowPane(back,0,1.68,0,1.56,1.26)
  }
  if(clinic) {
    for(const s of sides) {
      windowPane(g,s*1.65,1.39,1.43,.94,1.18)
      box(g,navy,.8,2.15,.1,s*.39,1.075,1.48)
      box(g,glass,.67,1.9,.09,s*.39,1.08,1.51)
      box(g,sky,.67,.58,.04,s*.39,1.66,1.55)
      box(g,white,.07,.51,.11,s*.115,.95,1.61,.025)
      drum(g,color,.075,.075,2.22,s*.91,1.11,1.94)
    }
    box(g,color,2.35,.21,.94,0,2.27,1.562,.09)
    box(g,white,2.06,.12,.56,0,.06,1.68,.05)
    drum(g,white,1.42,1.48,.14,0,3.82,-.34,32)
    drum(g,teal,1.31,1.31,.045,0,3.91,-.34,32)
    for(const s of sides) box(g,white,.26,.045,1.55,s*.47,3.947,-.34)
    box(g,white,.9,.046,.26,0,3.947,-.34)
  } else {
    if (fire) for (const s of sides) garage(g,s*1.18,1.43,1.94,brick)
    else {
      garage(g,-.85,1.43,2.52,police?blue:slate)
      door(g,1.49,1.43,trim)
    }
    box(g,color,5.36,.16,.48,0,2.46,1.49,.07)
    if(fire) {
      box(g,brick,1.42,1.26,1.5,-1.57,4.22,-.94,.1)
      for(let j=0;j<4;j++) {
        const side=group(g,-1.57,4.34,-.94,j*H)
        for(let k=-1;k<=1;k++) box(side,navy,.21,.53,.14,k*.32,0,.71,.05)
      }
      box(g,cream,1.69,.17,1.76,-1.57,4.86,-.94,.05)
      box(g,red,1.57,.2,1.64,-1.57,5.03,-.94,.08)
      for(const x of [1.15,1.79]) box(g,white,.08,.1,2.72,x,3.88,-.24)
      for(let j=0;j<9;j++) box(g,white,.64,.07,.07,1.47,3.88,j*.3-1.44)
      for(const z of [-1.28,.81]) box(g,navy,.94,.15,.17,1.47,3.795,z)
    } else if(police) {
      box(g,navy,3.34,.24,1.08,0,3.87,-.39,.09)
      box(g,white,1.01,.39,.91,0,4.13,-.39,.1)
      for(const s of sides) box(g,s===1?0x188fff:red,1.05,.48,.97,s*1.035,4.17,-.39,.14)
    } else {
      for(const x of [-1.53,-.5,.53]) {
        box(g,navy,.86,.41,1.69,x,3.92,-.46,.08)
        for(let i=-2;i<=2;i++) box(g,sky,.67,.06,.18,x,4.13,-.46+i*.29,.02)
      }
      drum(g,navy,.25,.3,1,1.73,4.2,-.82)
      drum(g,amber,.32,.32,.21,1.73,4.49,-.82)
      drum(g,slate,.38,.38,.15,1.73,4.77,-.82)
    }
  }
  box(g,trim,.88,.74,.32,0,3.26,1.51,.06)
  emblem(g,kind,3.37,1.69)
}
const cottageColors = [
  [0xffdf88,0xef6443,teal], [0x9be2d5,0x267e9e,0xec6648],
  [0xffbea4,0x945994,0x873e62], [0xbddbf9,0x4472c0,0xfa9342]
]
function house(g,kind,variant) {
  const shop = kind==='shop', barn=kind==='barn'
  const [wall,roof,accent] = barn?[red,navy,brick]:shop?[cream,teal,0xe34e4b]:cottageColors[variant%4]
  const z=shop?-.34:0, d=shop?2.92:3.36, face=z+d/2, w=barn?4.93:4.56
  const y=barn?2.97:2.66, rise=barn?1.49:1.37, peak=y+rise
  box(g,wall,w,y,d,0,y/2,z,.09)
  box(g,barn?cream:accent,w+.1,.25,d+.1,0,.125,z,.05)
  cutout(g,wall,[[-w/2,0],[w/2,0],[0,rise]],d,0,y-.06,z-d/2)
  for(const s of sides) {
    const plane=group(g,0,peak-.046,z)
    plane.rotation.z=-s*Math.atan2(rise,w/2)
    const length=Math.hypot(rise,w/2)+.27
    box(plane,white,length,.16,d+.5,s*length/2,-.061,0,.05)
    box(plane,roof,length,.21,d+.55,s*length/2,.109,0,.07)
    for(let i=-3;i<=3;i++) box(plane,roof,length-.12,.07,.1,s*length/2,.217,i*d/6,.03)
    const flank=group(g,s*w/2,0,z,s*H)
    for(const k of sides) {
      windowPane(flank,k*d*.235,1.45,0,.8,1.03)
      box(g,white,.16,y,.15,s*(w/2-.07),y/2,z+k*d/2,.03)
    }
    windowPane(group(g,s*1.08,0,z-d/2,PI),0,1.45,0,1.01,1.15)
  }
  box(g,roof,.31,.28,d+.64,0,peak+.07,z,.115)
  if(!barn) {
    box(g,accent,.58,1.21,.63,1.34,peak-.22,z-.76,.04)
    box(g,cream,.71,.2,.75,1.34,peak+.42,z-.76,.045)
    box(g,navy,.45,.046,.48,1.34,peak+.53,z-.76)
  }
  if(barn) {
    box(g,cream,w,.14,.16,0,2.73,face)
    for(const s of sides) {
      box(g,accent,1.38,2.52,.12,s*.7,1.26,face+.07,.04)
      for(let j=0;j<5;j++) box(g,brick,.04,2.3,.03,s*(.16+j*.27),1.25,face+.135)
      for(const k of sides) box(g,white,.11,2.62,.08,s*.7,1.26,face+.165).rotation.z=k*.488
      box(g,cream,.12,2.57,.14,s*1.39,1.285,face+.17)
      box(g,cream,2.93,.13,.14,0,1.27+s*1.19,face+.17)
      windowPane(g,s*1.94,1.55,face,.5,.8)
    }
    box(g,white,.13,2.51,.12,0,1.27,face+.18)
    windowPane(g,0,3.36,face,.84,.67)
  } else if(shop) {
    door(g,1.37,face,teal)
    windowPane(g,-.69,1.36,face,2.32,1.46)
    for(let i=-2;i<=2;i++) {
      ball(g,honey,.36,.27,.3,-.69+i*.425,.84,face+.17)
      ball(g,cream,.34,.14,.29,-.69+i*.425,.94,face+.17)
      ball(g,accent,.125,.125,.125,-.69+i*.425,1.05,face+.18)
    }
    box(g,teal,2.67,.13,.49,-.69,.69,face+.11,.045)
    for(let i=-4;i<=4;i++) {
      const c=i%2?white:accent
      box(g,c,.5,.16,1.03,i*.5,2.39,face+.415,.045).rotation.x=.33
      ball(g,c,.51,.53,.195,i*.5,2.17,face+.854)
    }
    emblem(g,'shop',3.17,face+.15)
  } else {
    door(g,0,face,accent)
    for(const s of sides) {
      windowPane(g,1.42*s,1.39,face,.91,.96)
      box(g,accent,1.1,.26,.38,s*1.42,.76,face+.115,.05)
      for(let i=-1;i<=1;i++) {
        ball(g,leaf,.39,.28,.26,s*1.42+i*.31,.947,face+.2)
        ball(g,i===0?sun:0xff6390,.204,.182,.184,s*1.42+i*.31,1.034,face+.27)
      }
    }
    disc(g,white,.49,.12,0,3.05,face)
    disc(g,glass,.39,.11,0,3.05,face+.06)
    for(let i=0;i<2;i++) box(g,white,.074,.8,.074,0,3.05,face+.127).rotation.z=i*H
    box(g,roof,1.64,.17,.54,0,2.26,face+.18,.06).rotation.x=.17
  }
}
function lighthouse(g) {
  drum(g,slate,1.34,1.48,.44,0,.22,0,20)
  for(let i=0;i<5;i++) drum(g,i%2?red:white,1.13-.092*(i+1),1.13-.092*i,1.05,0,.965+1.05*i,0,20)
  box(g,navy,.8,1.47,.28,0,1.08,1,.07)
  box(g,teal,.65,1.36,.18,0,1.08,1.083,.055)
  ball(g,amber,.12,.12,.12,.21,1.07,1.2)
  for(let i=0;i<3;i++) {
    const side=group(g,0,2.56+i*1.14,0,(i-1)*1.26)
    disc(side,navy,.305,.125,0,0,.939-i*.1)
    disc(side,sky,.217,.087,0,0,.997-i*.1)
  }
  drum(g,navy,1.28,.84,.33,0,5.78,0,16)
  drum(g,red,1.28,1.28,.14,0,5.99,0,16)
  drum(g,sun,.75,.75,1.07,0,6.58,0,16)
  for(let i=0;i<12;i++) {
    const section=group(g,0,6.33,0,i*PI/6)
    drum(section,white,.04,.04,.58,0,0,1.185,6)
    box(section,white,.65,.073,.078,0,.29,1.145)
    if(i%2===0) box(section,navy,.087,1.12,.1,0,.24,.739)
  }
  drum(g,navy,.99,.99,.17,0,7.12,0,16)
  drum(g,red,.18,1.06,.67,0,7.53,0,16)
  ball(g,amber,.36,.36,.36,0,7.91,0)
}
function windmill(g) {
  drum(g,honey,1.4,1.51,.34,0,.17,0,16)
  drum(g,cream,.94,1.4,4.73,0,2.675,0,16)
  drum(g,teal,1.26,1.27,.14,0,3.04,0,16)
  drum(g,brick,1.35,1.35,.22,0,5.1,0,16)
  drum(g,red,.2,1.35,1.07,0,5.735,0,16)
  ball(g,sun,.42,.42,.42,0,6.29,0)
  box(g,wood,.91,1.91,.32,0,.975,1.227,.08)
  box(g,teal,.73,1.76,.21,0,.89,1.313,.05)
  disc(g,amber,.09,.11,.217,.86,1.416)
  for(const s of sides) {
    const side=group(g,0,0,0,s*H)
    windowPane(side,0,1.76,1.19,.62,.89)
    disc(side,navy,.39,.17,0,4.12,.995)
    disc(side,sky,.29,.12,0,4.12,1.08)
  }
  disc(g,wood,.23,.72,0,4.69,1.236)
  for(let i=0;i<4;i++) {
    const vane=group(g,0,4.69,1.55)
    vane.rotation.z=i*H+.9
    vane.scale.set(.87,.87,1)
    box(vane,wood,.14,2.39,.13,0,1.2,0,.036)
    box(vane,white,.53,1.66,.086,.28,1.58,0,.03)
    box(vane,honey,.072,1.7,.102,.53,1.59,.013)
    for(let j=0;j<5;j++) box(vane,honey,.58,.058,.12,.27,.77+.405*j,.015)
  }
  disc(g,navy,.32,.27,0,4.69,1.598)
  disc(g,sun,.215,.13,0,4.69,1.755)
}
function tree(g,kind,v) {
  drum(g,wood,.134,.23,1.57,0,.785,0,8)
  if(kind==='pine') {
    for(let i=0;i<3;i++) {
      const y=1.47+i*.78, radius=1.06-i*.2
      drum(g,[0x11775c,0x159664,0x42b863][i],.064,radius,1.39,0,y,0,10)
      drum(g,[0x11684f,0x11775c,0x159664][i],radius,radius*.85,.15,0,y-.77,0,10)
      if(v%2===1) drum(g,white,.048,radius*.73,1.06,0,y+.22,0,10)
    }
  } else {
    const [dark,mid,light]=[
      [0x3d9f45,0x74c63e,0x9cda49],
      [0xda6927,0xf7a322,0xffce32],
      [0xdb5386,0xf782a8,0xffabc2],
      [0x128968,0x21b782,0x55ce85]
    ][v%4]
    for(const s of sides) drum(g,wood,.074,.13,.97,.28*s,1.34,0,7).rotation.z=-s*.67
    ball(g,dark,1.52,1.61,1.55,-.31,2.05,-.12)
    ball(g,mid,1.37,1.51,1.43,.43,2.18,.11)
    ball(g,light,1.68,1.88,1.62,-.11,2.8,-.02)
    ball(g,mid,1.05,1.05,.94,-.37,2.29,.48)
    if(v%4===0) {
      for(const [x,y,z] of [[-.58,2.39,.9],[.53,2.58,.7],[.17,3.05,.7]]) ball(g,red,.24,.26,.24,x,y,z,6)
    }
  }
}
function tug(g,v) {
  const color=[red,teal,amber][v%3]
  const outline=[[-.78,-1.6],[-.9,-1.35],[-.96,.86],[-.744,1.48],[-.39,1.83],[0,2],[.39,1.83],[.744,1.48],[.96,.86],[.9,-1.35],[.78,-1.6]]
  for(const [c,y,h,scale] of [[navy,0,.41,.92],[color,.4,.37,1],[navy,.76,.14,1.045],[honey,.89,.05,.965]]) {
    const layer=cutout(g,c,outline,h,0,y,-.2)
    layer.rotation.x=H
    // Local Y points toward the bow, local depth toward the water.
    layer.position.y=y+h
    layer.scale.set(scale,scale,1)
  }
  box(g,white,1.46,.99,1.43,0,1.41,.03,.16)
  windowPane(g,0,1.535,.74,.96,.461,navy)
  for(const s of sides) {
    windowPane(group(g,.72*s,1.53,.04,s*H),0,0,0,.71,.44,navy)
    for(const z of [-.96,.78]) {
      const tire=group(g,s*.947,.664,z,s*H)
      disc(tire,ink,.296,.18,0,0,0,12)
      disc(tire,slate,.145,.05,0,0,.086,12)
      box(tire,cream,.056,.32,.078,0,.25,.096)
    }
  }
  box(g,color,1.69,.19,1.68,0,1.99,.03,.09)
  drum(g,navy,.265,.33,1.64,0,1.76,-.985)
  drum(g,amber,.292,.3,.25,0,2.28,-.985)
  drum(g,navy,.338,.338,.147,0,2.58,-.985)
  drum(g,white,.04,.049,.84,0,2.48,.2,8)
  cutout(g,color,[[0,0],[.68,.16],[0,.37]],.055,0,2.52,.2)
  ball(g,sun,.17,.17,.17,0,2.93,.2)
  for(const s of sides) drum(g,white,.04,.04,.41,s*.33,1.12,1.33,8)
  box(g,white,.79,.075,.074,0,1.33,1.33,.03)
}
function teddy(g) {
  const fur=0xac6232, tan=0xffcf92
  for (const s of sides) {
    ball(g,fur,.32,.32,.22,s*.301,1.196,0)
    ball(g,tan,.192,.192,.11,s*.314,1.204,.081)
    ball(g,fur,.341,.29,.46,s*.186,.15,.057)
    ball(g,tan,.212,.18,.122,s*.188,.14,.249)
    ball(g,fur,.233,.5,.24,s*.34,s>0?.805:.53,0).rotation.z=s>0?-.64:-.72
  }
  ball(g,fur,.66,.74,.59,0,.509,0,12)
  ball(g,tan,.445,.537,.21,0,.476,.212)
  drum(g,red,.301,.338,.14,0,.763,0)
  box(g,red,.144,.31,.079,.159,.657,.319,.04).rotation.z=.36
  ball(g,fur,.873,.765,.714,0,.999,0,12)
  ball(g,tan,.456,.289,.206,0,.931,.308,10)
  ball(g,ink,.142,.098,.083,0,.981,.409)
  for(const s of sides) {
    ball(g,ink,.088,.118,.082,s*.18,1.073,.317)
    ball(g,white,.03,.032,.023,s*.18-.014,1.103,.354)
    ball(g,0xf08d75,.121,.059,.074,s*.282,.959,.248)
    box(g,ink,.076,.017,.022,s*.03,.892,.407).rotation.z=s*.43
  }
}
function street(g,kind,v) {
  switch(kind) {
    case 'rock': {
      const m=part(g,geo('rock',()=>new THREE.DodecahedronGeometry(.5)),[0x93a3ac,0xb0b0ae,0xbeac95][v%3],0,.342,0)
      m.scale.set(1.18,.731,.91)
      m.rotation.y=v*1.7
      break
    }
    case 'bush':
      ball(g,pine,.878,.727,.83,-.259,.364,-.039)
      ball(g,leaf,.764,.652,.755,.288,.327,.058)
      ball(g,0x88cc41,.841,.84,.866,.013,.524,-.067)
      break
    case 'flowers':
      for(let i=-1;i<=1;i++) {
        const x=i*.334,y=i===0?.526:.34,z=i===0?-.134:.111
        drum(g,pine,.026,.026,y,x,y/2,z,5)
        ball(g,leaf,.202,.352,.18,x+.072,.151,z,6).rotation.z=-.67
        const bloom=group(g,x,y,z)
        bloom.rotation.x=-.776
        const color=[white,0xff5e7a,0xffbc30,0x995ee9][(v+i+1)%4]
        for(let j=0;j<5;j++) {
          const a=j*PI*.4
          ball(bloom,color,.15,.172,.112,.1*Math.sin(a),.1*Math.cos(a),0,4)
        }
        disc(bloom,sun,.079,.077,0,0,.047,8)
      }
      break
    case 'fence':
      for(const x of [-.981,.981]) {
        box(g,cream,.224,1,.224,x,.5,0)
        drum(g,white,.03,.167,.172,x,1.086,0,4).rotation.y=PI/4
      }
      for(const y of [.344,.758]) box(g,white,2.4,.171,.106,0,y,.058)
      break
    case 'lamp':
      drum(g,navy,.184,.27,.374,0,.187,0,8)
      drum(g,slate,.076,.111,2.245,0,1.472,0,8)
      drum(g,navy,.244,.144,.183,0,2.628,0,8)
      drum(g,0xffee96,.295,.212,.491,0,2.939,0,8)
      drum(g,navy,.121,.385,.225,0,3.269,0,8)
      ball(g,amber,.175,.175,.175,0,3.416,0,6)
      break
    case 'cone':
      box(g,0xff6721,.57,.102,.57,0,.051,0,.049)
      drum(g,0xff6721,.055,.232,.66,0,.413,0,8)
      drum(g,white,.091,.137,.163,0,.552,0,8)
      break
    case 'hydrant':
      drum(g,red,.194,.233,.839,0,.421,0)
      drum(g,brick,.283,.283,.112,0,.071,0)
      drum(g,red,.264,.264,.122,0,.744,0)
      ball(g,red,.466,.413,.466,0,.776,0)
      drum(g,amber,.087,.087,.098,0,.995,0,6)
      for(const s of sides) {
        drum(g,brick,.124,.124,.24,s*.217,.492,0,8).rotation.z=H
        drum(g,red,.166,.166,.092,s*.339,.492,0,8).rotation.z=H
      }
      disc(g,amber,.148,.108,0,.529,.225,8)
      break
    case 'barrier':
      for(const s of sides) {
        box(g,navy,.308,.14,.781,s*.714,.07,0,.047)
        box(g,slate,.164,.989,.147,s*.714,.531,0)
        ball(g,amber,.224,.224,.224,s*.714,1.041,0)
      }
      box(g,white,2.02,.392,.183,0,.717,0,.045)
      for(let i=-2;i<=2;i++) box(g,0xff582a,.177,.391,.19,i*.368,.717,0).rotation.z=-.388
      break
    default: throw new Error('Unknown scenery prop '+kind)
  }
}

export function prop(kind,variant=0) {
  const g=new THREE.Group()
  g.name=kind
  const v=Math.abs(Math.floor(variant))
  switch(kind) {
    case 'clinic': case 'police': case 'firehouse': case 'workshop': station(g,kind); break
    case 'barn': case 'cottage': case 'shop': house(g,kind,v); break
    case 'lighthouse': lighthouse(g); break
    case 'windmill': windmill(g); break
    case 'tree': case 'pine': tree(g,kind,v); break
    case 'boat': tug(g,v); break
    case 'bear': teddy(g); break
    default: street(g,kind,v)
  }
  return g
}
