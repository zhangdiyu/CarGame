// Percent changes relative to the common game chassis. These are balance
// settings, not manufacturers' specifications. Keep every build a trade-off.
const setups={
 us1:[ 3,-3,-5, 5],us2:[-1, 2,-3, 2],us3:[ 4, 3,-1,-6],
 us4:[ 2,-6,-3, 7],us5:[-3, 4,-2, 1],us6:[ 7,-4,-5, 2],
 cn1:[ 1, 3, 2,-6],cn2:[ 4,-2,-4, 2],cn3:[ 0,-1, 1, 0],
 cn4:[-5, 2, 6,-3],cn5:[ 5, 0,-3,-2],cn6:[-3, 1,-1, 3],
 angel:[ 0, 1,-2, 1],mint:[ 1, 2, 0,-3],summit:[-4, 4, 2,-2],
 pea:[-7, 5, 7,-5],clinic:[ 0,-5,-1, 6],sundae:[ 2,-5, 4,-1],
 polar:[-4,-2, 3, 3],lime:[-2, 7,-1,-4],doc:[ 6, 1,-2,-5],
 signal:[-1,-4, 0, 5],beach:[ 2, 4,-4,-2],puff:[-6, 3, 5,-2]
}
export function tuning(id){
 const [speed,accel,grip,boost]=setups[id]||[0,0,0,0]
 return {speed:1+speed/100,accel:1+accel/100,grip:1+grip/100,boost:1+boost/100}
}
export function ratings(id){
 return ['极速','加速','转向','氮气'].map((key,i)=>{
   const v=setups[id][i]
   return '<span>'+key+'<b>'+(100+v)+'</b><i style="--score:'+((v+9)*6)+'%"></i></span>'
 }).join('')
}
