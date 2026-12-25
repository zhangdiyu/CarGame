// All sound is produced locally. No audio downloads or samples.
const types={med:[640,830],police:[520,920],fire:[415,690]}
export class ToySounds{
 constructor(){this.enabled=true;this.active=false;this.seconds=0;this.pending=false}
 unlock(){
   if(!this.enabled)return
   try{
    if(!this.ctx)this.setup()
    if(this.ctx.state==='suspended'&&!this.pending){
      this.pending=true;this.ctx.resume().catch(()=>{}).finally(()=>this.pending=false)
    }
   }catch{}
 }
 setup(){
  let a=this.ctx=new(window.AudioContext||window.webkitAudioContext)()
  const master=this.out=a.createGain(),limit=a.createDynamicsCompressor()
  master.gain.value=.51;limit.threshold.value=-15;limit.ratio.value=5;limit.attack.value=.005;limit.release.value=.18
  master.connect(limit).connect(a.destination)
  let buf=this.noiseBuf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  this.channels={}
  for(let [id,type,f] of [['motor','triangle',61],['whirr','sine',127],['tread','noise',670],['wind','noise',260],['water','noise',3100],['sand','noise',980],['gear','triangle',280],['siren','sine',690],['rain','noise',4800]]){
    let n,src,volume=a.createGain();volume.gain.value=0;volume.connect(master)
    if(type==='noise'){
      src=a.createBufferSource();src.buffer=buf;src.loop=true;n=a.createBiquadFilter()
      n.type='bandpass';n.Q.value=.82;src.connect(n)
    }else{n=src=a.createOscillator();src.type=type}
    n.frequency.value=f;n.connect(volume);src.start();this.channels[id]=[n.frequency,volume.gain]
  }
 }
 set(enabled){
   this.enabled=enabled;if(enabled)this.unlock()
   if(this.ctx)this.out.gain.setTargetAtTime(enabled?.51:0,this.ctx.currentTime,.025)
 }
 tone(f,to,ms,vol=.12,delay=0,wave='sine'){
   const a=this.ctx;if(!a||!this.enabled)return
   let t=a.currentTime+delay,src=a.createOscillator(),g=a.createGain(),end=t+ms/1000
   src.type=wave;src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(to,end)
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,end)
   src.connect(g).connect(this.out);src.onended=()=>{src.disconnect();g.disconnect()};src.start(t);src.stop(end+.01)
 }
 spray(freq,ms,vol){
   const a=this.ctx;if(!a||!this.enabled)return
   let t=a.currentTime,src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
   src.buffer=this.noiseBuf;f.type='bandpass';f.frequency.value=freq;f.Q.value=.64
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.024);g.gain.exponentialRampToValueAtTime(.0001,t+ms/1000)
   src.connect(f).connect(g).connect(this.out);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()};src.start(t);src.stop(t+ms/1000+.01)
 }
 play(id){
  switch(id){
   case 'click':this.tone(550,350,72,.08);this.tone(1010,1330,80,.04,.02);break
   case 'start':this.tone(118,43,380,.18,0,'triangle');this.spray(480,250,.09);break
   case 'horn':for(let d of [0,.18])for(let f of [379,475])this.tone(f,f*.95,240,.18,d,'triangle');break
   case 'pickup':this.tone(630,1080,165,.135);this.tone(1390,1440,360,.086,.09);break
   case 'win':for(let k=0;k<6;k++)this.tone(600+k*188,760+k*193,390,.111,k*.07);this.spray(5800,890,.065);break
   case 'duck':for(let d of [0,.22])this.tone(678,309,223,.119,d,'triangle');break
   case 'snow':this.spray(1800,490,.16);this.tone(267,90,168,.081);this.spray(6200,324,.069);break
   case 'unload':this.spray(1340,550,.266);this.tone(135,56,294,.126);this.tone(429,340,211,.067,.07);break
   case 'sand':this.spray(830,535,.24);this.tone(110,43,220,.115);break
   case 'bump':this.tone(122,45,230,.135);this.spray(330,164,.09);break
   case 'splash':this.spray(2410,445,.13);this.tone(313,984,165,.065,.08);break
  }
 }
 stop(){
  if(!this.ctx)return
  for(let [,gain] of Object.values(this.channels))gain.setTargetAtTime(0,this.ctx.currentTime,.03)
 }
 drive(s,dt){
   if(!this.ctx||!this.enabled||this.ctx.state!=='running')return
   let t=this.ctx.currentTime
   if(this.last&&t-this.last<.025)return
   this.last=t
   const ctl=(id,f,v,d=.05)=>{let [freq,gain]=this.channels[id];freq.setTargetAtTime(f,t,d);gain.setTargetAtTime(v,t,d)}
   let v=Math.min(1,Math.abs(s.speed)/(s.race?29:s.patrol?16:8)),heavy=s.machine, hz=(heavy?39:54)+(heavy?73:107)*v+Math.abs(s.gas)*9
   ctl('motor',hz+2*Math.sin(24*t),(.029+.066*v)*(1+.16*Math.sin(51*t)))
   ctl('whirr',hz*2.01,.017+.018*v)
   ctl('tread',s.drifting?1950:heavy?565:s.surface==='street'?460:1250,v*(s.drifting?.146:heavy?.132:.044)*(.72+.28*Math.sin(120*t)))
   ctl('sand',930+1400*(s.falling||0),.14*(s.falling||0)+.095*(s.resistance||0),.08)
   ctl('gear',251+20*Math.cos(t*20),s.hydraulic?.048:0)
   ctl('wind',s.weather==='wind'?460:860,(s.weather==='wind'?.09:s.race&&s.boost>0?.13:.016)+v*(s.race?.074:.039))
   ctl('rain',3350,s.weather==='rain'?.043:0)
   ctl('water',2600+133*Math.sin(t*28),s.type==='fire'&&s.action?.126:0)
   let [a,b]=types[s.type]||[420,510]
   ctl('siren',s.type==='police'?a+(b-a)*(.5+.5*Math.sin(t*6.7)):Math.floor(t*2.7)%2?a:b,s.siren&&s.lights?.066:0,.036)
 }
}
