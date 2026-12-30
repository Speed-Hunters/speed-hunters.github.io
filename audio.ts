// Non-musical vehicle effects generated in real time. Start on a user gesture.
export function motor(){
 const ctx=new AudioContext()
 const out=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 out.gain.value=0;out.connect(limiter);limiter.connect(ctx.destination)
 function source(type:OscillatorType,amp:number){
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type=type;o.frequency.value=60;g.gain.value=amp
  o.connect(g);o.start()
  return {o,g}
 }
 const exhaust=ctx.createBiquadFilter()
 exhaust.type='lowpass';exhaust.frequency.value=560;exhaust.Q.value=.9
 const engine=ctx.createGain();exhaust.connect(engine);engine.connect(out)
 const cylinders=[.5,1,1.013,1.5,2.01,3.04].map((ratio,i)=>{
  const voice=source(i%2?'sawtooth':'triangle',[.29,.45,.22,.14,.12,.053][i])
  voice.g.connect(exhaust)
  return {...voice,ratio}
 })
 const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
 const data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 function hiss(hz:number,quality:number){
  const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain()
  n.buffer=noise;n.loop=true;n.start();filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=quality
  g.gain.value=0;n.connect(filter);filter.connect(g);g.connect(out)
  return g.gain
 }
 const wind=hiss(670,.55),skid=hiss(1850,5),jet=hiss(2300,.66)
 const siren=source('triangle',0),harmonic=source('sine',0)
 const pan=ctx.createStereoPanner()
 siren.g.connect(pan);harmonic.g.connect(pan);pan.connect(out)
 const pitch=ctx.createOscillator(),swing=ctx.createGain()
 pitch.frequency.value=.68;swing.gain.value=278;pitch.connect(swing);swing.connect(siren.o.frequency);pitch.start()
 siren.o.frequency.value=867;harmonic.o.frequency.value=1734
 const overtone=ctx.createGain();overtone.gain.value=556;pitch.connect(overtone);overtone.connect(harmonic.o.frequency)
 const set=(p:AudioParam,v:number,lag=.065)=>p.setTargetAtTime(v,ctx.currentTime,lag)
 let last=0
 return {
  resume:()=>void ctx.resume(),
  quiet:()=>set(out.gain,0,.025),
  update(speed:number,gas:boolean,boost:boolean,slide:boolean,dist:number,direction:number,hits:number,model:number){
   set(out.gain,.6)
   const km=Math.abs(speed)*3.6,gear=Math.min(7,Math.floor(km/44))
   const rpm=(gear?3750:990)+(km-44*gear)*(gear?74:127)+(gas?410:0)+(boost?650:0)
   const pulse=Math.min(8650,rpm)/60*[4,3,2,2.5,3.5,2,4.5,3.25,2.25,5][model]
   for(const c of cylinders)set(c.o.frequency,c.ratio*pulse,.047)
   set(exhaust.frequency,340+pulse*2+(gas?630:0))
   set(engine.gain,gas?.34:.175);set(wind,Math.min(.27,km*.00078))
   set(skid,slide&&km>35?.43:0);set(jet,boost?.095:0)
   const volume=.14*Math.max(0,1-dist/135)**2
   set(siren.g.gain,volume);set(harmonic.g.gain,volume*.115)
   set(pan.pan,Math.max(-.8,Math.min(.8,direction)))
   if(hits>last){
    const crash=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter()
    crash.buffer=noise;f.type='lowpass';f.frequency.value=2250
    f.frequency.exponentialRampToValueAtTime(150,ctx.currentTime+.23)
    g.gain.value=.68;g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.32)
    crash.connect(f);f.connect(g);g.connect(out);crash.start();crash.stop(ctx.currentTime+.33)
   }
   last=hits
  }
 }
}
