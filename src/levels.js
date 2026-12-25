// The first point is the vehicle's starting position. World north is -Z.
// Props are [kind, x, z, yaw, variant], facing south at zero yaw.
const left = -Math.PI / 2, right = Math.PI / 2
export const levels = [
  {
    name:'森林小药箱', tag:'送药到站', desc:'拿上小药箱，送到森林医院。',
    type:'med', theme:'forest', weather:'sun', mode:'deliver', seed:132,
    points:[[-3,22],[-3,10],[0,-3],[4,-17]],
    props:[
      ['cottage',-12,12,1.22,0], ['fence',-9,16,0,0], ['flowers',-8,15,0,0],
      ['tree',4,14,-.6,0], ['bush',3,15,0,0], ['flowers',2,14,0,1],
      ['lamp',2.5,9,0,0], ['pine',-7,2,0,0], ['pine',8,-4,0,0],
      ['clinic',5,-24,-.17,0], ['lamp',-.9,-17,0,0], ['flowers',-1.5,-16,0,1],
      ['tree',12,-18,0,3], ['bear',9,-16,-.98,0]
    ],
    patches:[]
  },
  {
    name:'灯塔巡逻队', tag:'穿过光圈', desc:'沿着海岸开，穿过每个光圈。',
    type:'police', theme:'coast', weather:'sun', mode:'gates', seed:268,
    points:[[12,22],[16,12],[22,1],[23,-11],[17,-21]],
    props:[
      ['police',6,13,.97,0], ['lamp',10,11,0,0], ['cone',10,14,0,0],
      ['boat',35,13,-.6,0], ['boat',35,-4,2.86,1],
      ['fence',27,5,right,0], ['fence',27,2.6,right,0], ['rock',27,7,0,2],
      ['lighthouse',29.5,-10,-1.16,0], ['rock',30,-7,0,0],
      ['shop',13,-8,1.97,0], ['lamp',16,-13,0,0],
      ['cottage',13,-27,.62,2], ['bear',21,-24,-.81,0]
    ],
    patches:[['puddle',20,4.5,2,1.3]]
  },
  {
    name:'风车花田', tag:'浇浇小花', desc:'开消防车，给每片小花田浇水。',
    type:'fire', theme:'farm', weather:'sun', mode:'water', seed:375,
    points:[[-12,21],[-12,8],[-7,-3],[4,-10],[17,-11]],
    props:[
      ['barn',-20,9,1.3,0], ['fence',-17,14,right,0], ['fence',-17,16.4,right,0],
      ['hydrant',-7,16,0,0], ['tree',-4,10,0,0],
      ['windmill',-12,-11,.67,0], ['fence',-8,-10,0,0], ['flowers',-8,-11,0,2],
      ['cottage',4,-18,-.26,1], ['fence',1,-15,0,0], ['flowers',3,-15,0,1],
      ['tree',11,-4,0,0], ['barn',24,-11,left,0], ['bear',17,-6,-2.25,0]
    ],
    patches:[['mud',-10,1,1.6,2.2]]
  },
  {
    name:'石头搬家', tag:'推石填坑', desc:'向前推，把三块石头送进坑里。',
    type:'dozer', theme:'quarry', weather:'sun', mode:'push', seed:442,
    points:[[0,13],[0,6],[0,-1]],
    props:[
      ['workshop',-9,5,1.12,0], ['barrier',-5.5,9,right,0], ['cone',-5,7,0,0],
      ['rock',7,10,.17,1], ['rock',6,9,0,2], ['rock',8,9,.4,0],
      ['barrier',5,3,right,0], ['cone',5,1,0,0],
      ['barrier',-1.1,-7,0,0], ['barrier',1.1,-7,0,0], ['cone',-3,-7,0,0],
      ['rock',8,-5,0,2], ['rock',8.5,-6,0,0], ['bear',-5,-2,.81,0]
    ],
    patches:[['gravel',0,6,3.4,3.7]]
  },
  {
    name:'樱花沙场', tag:'挖沙装车', desc:'挖两铲沙子，装进右边的小车。',
    type:'digger', theme:'blossom', weather:'sun', mode:'dig', seed:516,
    points:[[-2,9],[-2,5.5]],
    props:[
      ['workshop',-11,4,.92,0], ['cone',-7,6,0,0], ['cone',-7,9,0,0],
      ['tree',-9,11,0,2], ['flowers',-8,10,0,1], ['fence',-8,12,0,0],
      ['barrier',-3,0,0,0], ['barrier',-.9,0,0,0], ['bear',2,2,-.48,0],
      ['tree',6,4,0,2], ['bush',5,5,0,0], ['flowers',5,6,0,1],
      ['fence',6,8,right,0], ['fence',6,10.4,right,0], ['tree',1,-4,0,2]
    ],
    patches:[['gravel',-2,5.5,2.9,2.3]]
  },
  {
    name:'雨中快递', tag:'收集包裹', desc:'收齐三个包裹，再送到医院。',
    type:'med', theme:'town', weather:'rain', mode:'multi', seed:627,
    points:[[11,23],[8,12],[-1,4],[-10,-4],[-14,-18]],
    props:[
      ['shop',17,12,-1.34,0], ['lamp',15.8,16.5,0,0], ['hydrant',13,11,0,0],
      ['cottage',-.5,18,1.95,3], ['lamp',3,15,0,0],
      ['firehouse',-7,11,2.47,0], ['hydrant',-6,7,0,0],
      ['police',6,-5,-.67,0], ['lamp',2,-.8,0,0],
      ['cottage',-19,2,2.28,2], ['lamp',-15,-1,0,0],
      ['shop',-5,-14,-.99,0], ['clinic',-15,-25,.15,0],
      ['lamp',-19,-17,0,0], ['bear',-9,-18,-1.08,0]
    ],
    patches:[['puddle',9.8,17.5,2.2,1.4],['puddle',4,8,1.8,2.4],['puddle',-12,-10,1.7,2.8]]
  },
  {
    name:'小鸭回家', tag:'小鸭排队', desc:'找到小鸭子，带它们回池塘。',
    type:'police', theme:'autumn', weather:'wind', mode:'ducks', seed:778,
    points:[[-19,17],[-7,15],[2,8],[6,-4],[7,-16]],
    props:[
      ['cottage',-10,24,2.89,0], ['fence',-10,21,0,0], ['tree',-14,10,0,1],
      ['tree',-6,7,0,1], ['flowers',-7,8,0,2], ['bush',-5,7,0,0],
      ['barn',11,14,-2.27,0], ['fence',8,10,.95,0],
      ['tree',-2,-5,0,1], ['tree',14,-7,0,1], ['rock',12,-8,0,2],
      ['cottage',-2,-18,1.17,2], ['flowers',2,-15,0,1], ['bear',12,-16,-1.22,0]
    ],
    patches:[['mud',.2,10,2.1,1.5],['puddle',6.5,-10,2.25,1.65]]
  },
  {
    name:'雪松小路', tag:'铲开积雪', desc:'推开路上的雪堆，开到小木屋。',
    type:'dozer', theme:'snow', weather:'snow', mode:'plow', seed:854,
    points:[[-5,22],[-5,10],[-3,-2],[4,-12],[16,-18]],
    props:[
      ['pine',-12,14,0,1], ['pine',-14,12,0,1], ['lamp',0,15,0,0],
      ['workshop',4,8,-1.39,0], ['barrier',.4,7,right,0],
      ['fence',-10,2,right,0], ['fence',-10,4.4,right,0],
      ['pine',-7,-9,0,1], ['pine',5,-3,0,1], ['lamp',6,-7,0,0],
      ['pine',6,-21,0,1], ['pine',9,-22,0,1],
      ['cottage',23,-21,-1.22,3], ['lamp',18,-13,0,0], ['bear',14,-23,.1,0]
    ],
    patches:[['ice',-5,15,2.15,2.8],['ice',-.1,-7.5,2.34,2.25],['ice',11,-16,3,1.5]]
  },
  {
    name:'晚霞营地', tag:'扑灭篝火', desc:'开到三处营地，浇灭小篝火。',
    type:'fire', theme:'dusk', weather:'sun', mode:'fire', seed:923,
    points:[[14,20],[10,6],[0,-5],[-14,-11]],
    props:[
      ['firehouse',20,10,-1.25,0], ['hydrant',17,12,0,0], ['lamp',16,7,0,0],
      ['pine',2,10,0,0], ['rock',3,9,0,2], ['fence',3,7,.5,0],
      ['pine',10,-6,0,0], ['pine',8,-8,0,0], ['lamp',5,-9,0,0],
      ['cottage',-2,-15,.15,0], ['lamp',-8,-15,0,0],
      ['pine',-11,-3,0,0], ['rock',-13,-5,0,1], ['bear',-17,-6,2.17,0]
    ],
    patches:[['gravel',6,.5,1.7,2.4],['gravel',-7,-9,2.5,1.6]]
  },
  {
    name:'星光礼物', tag:'点亮星星', desc:'点亮五颗星，把礼物送到小屋。',
    type:'med', theme:'night', weather:'fog', mode:'stars', seed:1063,
    points:[[-13,23],[-12,14],[-7,6],[1,0],[9,-6],[13,-14],[12,-21]],
    props:[
      ['lamp',-18,18,0,0], ['lamp',-8,19,0,0], ['pine',-20,12,0,0],
      ['lamp',-16,9,0,0], ['lamp',-4,11,0,0], ['cottage',-12,-1,.6,1],
      ['lamp',-4,-3,0,0], ['lamp',4,4,0,0], ['pine',11,1,0,0],
      ['lamp',5,-10,0,0], ['lamp',18,-8,0,0],
      ['lamp',18,-16,0,0], ['lamp',7,-18,0,0],
      ['cottage',12,-27.5,0,0], ['bear',17,-21,-1.09,0]
    ],
    patches:[['gravel',1,0,2,1.35]]
  },
  {
    name:'林地装车场', tag:'三面取沙', desc:'从三个方向挖沙，把右手边的拖车装满。',
    type:'digger', theme:'forest',weather:'sun',mode:'dig',seed:1146,
    points:[[0,4],[0,.48],[0,-9],[1,-19]],
    deposits:[[0,.48],[-3.45,4.45],[-2.5,1.48]],
    props:[['barrier',-4.55,-2],['barrier',-2.36,-2],['cone',2,-2],['cone',3,7],['fence',5,3,1.57],['fence',5,5.28,1.57],['bear',-5,.5,.65]],
    patches:[['gravel',0,3,5.1,4.1]]
  },
  {
    name:'山谷邮路',tag:'满载爬坡',desc:'装上三件包裹，穿过雨林和泥坑，翻过坡顶到邮局。',
    type:'post',theme:'forest',weather:'rain',mode:'parcel',seed:1249,
    points:[[-15,23],[-14,12],[-2,6],[8,-3],[8,-15],[2,-24]],
    props:[['cottage',2,-29,-.1,0],['lamp',6,-23,0,0],['bear',-1,-24,.64],['lamp',13,-8,0,0],['lamp',-19,15,0,0],['fence',-17,5,-.34],['fence',-19,5,-.34],['cottage',-5,18,1.1,0]],
    patches:[['puddle',-15,17,2.45,1.94],['mud',-8,9,3,2.4],['puddle',3,3,1.9,2.13],['mud',8,-10,2,3.2]]
  }
]
