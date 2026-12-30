import {contact,pose,resolve} from './contacts'
import {Vector3 as V} from 'three'
import {ramps,cuts,N,track,dt,length,side,createPhysics} from './drive'
const axes=track.map((_,i)=>side(i))
const unit=length/N
export const finish=2*length+26
export const colors=[0x008dff,0xe9ff12,0xee0236,0xb360ff,0xf3f6ff,0xff9123,0x19ffbc,0x101b30,0x0f1623,...Array.from({length:24},(_,i)=>[0x8a959f,0x1c3147,0xc8c5bb,0x625557,0x923732,0x182029][i%6])]
const start=[8,12,13,20,22,30,32,0,0],lanes=[0,-4,4,-1.8,2,-4,4,-3,3]
export const names=['NOX','JUNO','KITE','HEX','IRIS','ROOK','ZEPH','POLICE 01','POLICE 02']
type Physics=ReturnType<typeof createPhysics>
export function race(physics:Physics){
 const {body,state}=physics
 const field=colors.map((color,id)=>({
  color,id,traffic:id>=9,police:id>=7&&id<9,active:id<7||id>=9,d:start[id]??210+(id-9)*(length-280)/24,lane:lanes[id]??[-6,3,6,-3][id%4],v:0,p:new V(lanes[id],.57,-start[id]),yaw:0,
  vy:0,height:.57,pitch:0,boost:0,cool:1.4+.46*id,kos:0,
  wreck:0,hit:0,dir:1,offset:0,done:false
 }))
 const rivals=field.slice(0,7),patrol=field.slice(7,9),traffic=field.slice(9)
 for(const c of traffic)pose(c)
 const stats={earned:0,driveBonus:0,driftPoints:0,chain:0,driftTime:0,driftNotice:"",noticeTime:0,multi:1,bump:0,impacts:0,distance:0,ms:0,kos:0,level:1,reserve:0,units:0,policeHits:0,busted:0,dispatch:0,policeNear:false,damage:0,stun:0,boost:false,shake:0,flash:0,place:8,down:0,shield:0,feed:"",feedTime:0,threat:false,aiHits:0,losses:0,done:false,impact:new V(),wrong:false}
 const competitors=field.slice(0,9)
 let grace=0,farthest=0
 function earnBoost(){
  stats.level=Math.min(5,stats.level+1)
  stats.reserve=8
 }
 function endDrift(failed=false){
  if(stats.chain>0){
   const points=Math.round(stats.chain)
   const reward=points>=100&&!failed
   if(!failed)stats.driftPoints+=points
   if(reward)earnBoost()
   stats.driftNotice=failed?'DRIFT LOST':'+'+points+' DRIFT'+(reward?'  /  + BOOST':'')
   stats.noticeTime=1.35
  }
  stats.chain=stats.driftTime=grace=0;stats.multi=1
 }
 let prev=0,burst=0
 function tick(gas:number,turn:number,slide:boolean,nitro:boolean,tap=false){
  if(stats.done)return
  stats.ms+=dt
  stats.bump=Math.max(0,stats.bump-dt)
  stats.flash=Math.max(0,stats.flash-dt)
  stats.shake=Math.max(0,stats.shake-dt)
  stats.feedTime=Math.max(0,stats.feedTime-dt)
  stats.shield=Math.max(0,stats.shield-dt)
  stats.threat=false
  stats.damage=Math.max(0,stats.damage-dt)
  stats.stun=Math.max(0,stats.stun-dt)
  if(stats.down>0){
   stats.down=Math.max(0,stats.down-dt)
   if(!stats.down){
    physics.reset(state.index)
    const normal=axes[state.index]
    body.setLinvel({x:normal.z*23,y:0,z:-normal.x*23},true)
    stats.shield=5.2
    stats.damage=0
   }
  }
  stats.dispatch=Math.max(0,stats.dispatch-dt)
  stats.policeNear=false
  if(tap)burst=.95
  if(slide||gas<0||state.speed< -1||stats.down)burst=0
  stats.boost=!stats.down&&(burst>0||nitro)&&gas>=0&&!slide&&state.speed>=-1
  burst=Math.max(0,burst-dt)
  // First stage is unlimited. Each additional stage lasts eight seconds of active use.
  if(stats.boost){
   gas=1
   if(stats.level>1){
    stats.reserve-=dt
    if(stats.reserve<=0){stats.level--;stats.reserve=stats.level>1?8:0}
   }
  }else if(slide&&state.speed>10&&Math.abs(state.slip)>.15&&!state.off&&stats.level>1){
   stats.reserve=Math.min(8,stats.reserve+dt*1.4)
  }
  // Preview the bend. Blend brake pressure instead of switching gas on and off.
  const n=state.index
  const bend=Math.max(axes[n].angleTo(axes[(n+12)%N]),axes[(n+6)%N].angleTo(axes[(n+18)%N]))
  const limit=Math.max(29,Math.min(88,Math.sqrt(1560/Math.max(.12,bend))))+(stats.boost?Math.min(3+stats.level*2,2+.042/Math.max(.002,bend)):0)
  const assist=gas>0?Math.max(0,Math.min(1,(state.speed-limit)/6)):0
  // Blend a small preview correction into keyboard steering. Full lock remains available.
  if(!slide&&state.speed>7){
   const q=body.rotation(),pos=body.translation()
   const cut=cuts[state.cut]
   const goal=cut?cut.origin.clone().addScaledVector(cut.dir,cut.project(pos).t*cut.span+30):track[(n+Math.round(3+state.speed*.065))%N]
   const heading=Math.atan2(pos.x-goal.x,pos.z-goal.z)-2*Math.atan2(q.y,q.w)
   if(Math.cos(heading)>.64){
    const correction=Math.max(-.73,Math.min(.73,Math.sin(heading)*3.2))
    turn=Math.max(-1,Math.min(1,turn*(1-.17*Math.abs(correction))+correction*(turn?.27:1)))
   }
  }
  const rejoins=state.rejoins
  if(!stats.down)physics.step(gas,turn,slide,stats.boost,assist,stats.level)
  if(state.falling){endDrift(true);stats.boost=false;burst=0}
  if(state.rejoins!==rejoins){
   stats.shield=3;stats.damage=stats.stun=0
   stats.feed='BACK ON TRACK';stats.feedTime=1.4
  }
  const p=body.translation(),i=state.index,velocity=body.linvel()
  const axis=axes[i],forward=new V(axis.z,0,-axis.x)
  const unwrapped=state.progress
  let delta=unwrapped-prev
  if(delta>N/2)delta-=N
  if(delta<-N/2)delta+=N
  prev=unwrapped
  stats.distance+=delta*unit
  stats.wrong=delta<-.01
  stats.driveBonus=Math.max(0,stats.driveBonus-dt)
  if(stats.distance>farthest){
   if(state.speed>0&&!stats.down)stats.earned+=Math.min(stats.distance-farthest,state.speed*dt*1.35)
   farthest=stats.distance
   if(stats.earned>=200){
    stats.earned-=200;earnBoost();stats.driveBonus=1.2
   }
  }
  const playerLane=(p.x-track[i].x)*axis.x+(p.z-track[i].z)*axis.z
  const q=body.rotation()
  const player={p:new V().copy(p),yaw:2*Math.atan2(q.y,q.w),d:stats.distance,lane:playerLane,v:state.speed,traffic:false,active:true,done:false,wreck:0}
  function knock(r:typeof rivals[number],dir:number,attacker?:typeof r){
   r.wreck=2.8;r.hit=3;r.offset=Math.max(16,Math.min(94,r.v+10));r.dir=dir;r.boost=0
   if(attacker){
    attacker.kos++;attacker.hit=1.35;attacker.cool=2.2
    if(attacker.police)stats.policeHits++;else stats.aiHits++;stats.feed=names[attacker.id]+'   ›   '+names[r.id];stats.feedTime=1.7
   }
  }
  for(const r of field){
   if(r.done)continue
   if(r.traffic){r.hit=Math.max(0,r.hit-dt);r.v+=((16+r.id%6*2)-r.v)*dt;r.d+=r.v*dt;pose(r);continue}
   if(!r.active){
    if(stats.kos<(r.id===7?1:3))continue
    r.active=true
    r.d=stats.distance+(r.id===7?-32:62)
    r.v=Math.max(30,state.speed+(r.id===7?8:-10))
    r.cool=0;r.hit=.75;stats.units++;stats.dispatch=2.3
   }
   const t=((r.d/unit)%N+N)%N,j=Math.floor(t)
   r.hit=Math.max(0,r.hit-dt)
   if(r.wreck>0){
    r.wreck=Math.max(0,r.wreck-dt)
    if(!r.wreck){r.hit=2.35;r.lane=lanes[r.id];r.v=Math.max(44,state.speed*.83);pose(r)}
    continue
   }
   const curve=axes[j].angleTo(axes[(j+11)%N])
   const behind=stats.distance-r.d
   // Close the gap with engine power, including after a wreck. Never advance a racer by teleporting.
   const catchup=Math.max(0,Math.min(1,behind/60))
   const pace=66+r.id*.75-Math.min(31,curve*42)
   let target=pace+catchup*15+Math.max(-14,Math.min(0,behind*.18))
   let desired=lanes[r.id]+1.7*Math.sin(r.d*.018+r.id)
   let range=48
   for(const o of rivals){
    const gap=o.d-r.d
    if(o===r||o.done||o.wreck||o.hit||gap<=0||gap>=range||Math.abs(o.lane-r.lane)>8)continue
    desired=o.lane;range=gap
   }
   const hunt=(r.police||Math.sin(r.id*7.7+stats.ms*1.65)>-.18)&&!stats.down&&!stats.shield&&behind>0&&behind<58&&
    (r.id!==8||range>=48)&&(!r.police||r.id===7||behind<range)
   if(hunt){desired=playerLane;range=behind}
   r.cool-=dt;r.boost=Math.max(0,r.boost-dt)
   if(r.cool<=0&&(behind>5||range<48||curve<.14)){
    r.boost=behind>25?2.1:1.35
    r.cool=behind>25?2.35:2.8+(r.id%3)*.24
   }
   if(r.boost)target+=10
   if(behind>4){
    const gain=Math.min(36,behind*.42+5)
    target=Math.max(target,state.speed+gain)
    if(behind>40)target=Math.max(target,85+catchup*14)
   }
   if(r.police&&behind< -18)target=Math.min(target,Math.max(22,state.speed+behind*.37))
   if(!r.police&&behind< -32)target=Math.min(target,Math.max(36,state.speed+12+behind*.25))
   if(!r.boost&&range<11)desired+=r.lane>desired?3.4:-3.4
   if(hunt&&range<22){stats.threat=true;if(r.police)stats.policeNear=true}
   target=Math.min(target,r.police?128:124)
   r.v+=Math.max(-36*dt,Math.min(((r.boost?33:17)+r.id*.3)*dt,target-r.v))
   const rate=(r.boost?8.8:4.6)*dt
   const move=Math.max(-rate,Math.min(rate,desired-r.lane))
   r.lane=Math.max(-8,Math.min(8,r.lane+move))
   r.d+=r.v*dt
   const normal=pose(r)
   r.p.copy(track[j]).lerp(track[j+1],t-j).addScaledVector(normal,r.lane).setY(.57)
   r.yaw=Math.atan2(-normal.z,normal.x)-Math.atan2(move/dt,Math.max(18,r.v))
   if(!r.police&&r.d>=finish){r.done=true;continue}
  }
  // Kinematic racers and commuters follow the deck, then a ballistic arc.
  for(const r of field){
   if(!r.active||r.wreck||r.done)continue
   let deck=0
   for(const ramp of ramps){
    const dx=r.p.x-ramp.base.x,dz=r.p.z-ramp.base.z
    const distance=dx*ramp.dir.x+dz*ramp.dir.z
    if(distance>=0&&distance<=18&&Math.abs(dx*ramp.normal.x+dz*ramp.normal.z)<4.6){
     deck=distance*1.65/18;break
    }
   }
   if(deck&&r.height<=.66+deck){
    r.height=.57+deck;r.vy=deck>1.49?Math.min(7.3,2.6+r.v*.059):0
   }else{
    r.vy-=9.81*dt;r.height+=r.vy*dt
    if(r.height<.57){r.height=.57;r.vy=0}
   }
   r.pitch+=((deck?.092:Math.atan2(r.vy,Math.max(20,r.v)))-r.pitch)*.14
   r.p.y=r.height
  }
  // Cooldowns gate scoring and armor only. Every solid vehicle still resolves contact.
  for(const r of field){
   if(!r.active||r.wreck||r.done)continue
   if(state.falling)continue
   const impact=contact(player,r)
   if(!impact)continue
   const normal=new V(Math.cos(r.yaw),0,-Math.sin(r.yaw))
   const x=p.x-r.p.x,z=p.z-r.p.z
   const sideGap=x*normal.x+z*normal.z,front=x*normal.z-z*normal.x

   const closing=velocity.x*normal.z-velocity.z*normal.x-r.v
   const lateral=velocity.x*normal.x+velocity.z*normal.z
   const dir=sideGap>0?-1:1
   const incoming=(velocity.x-normal.z*r.v)*impact.x+(velocity.z+normal.x*r.v)*impact.z
   if(incoming>.15){
    const kick=Math.min(14,incoming*(r.traffic?.47:.29))
    body.applyImpulse({x:-impact.x*1150*kick,y:0,z:-impact.z*1150*kick},true)
    r.v=Math.max(0,r.v+Math.min(24,incoming*.58)*(impact.x*normal.z-impact.z*normal.x))
    if(stats.bump<=0&&incoming>1.1){
     stats.bump=.23;stats.impacts++
     if(stats.flash<.7)stats.impact.copy(r.p)
    }
   }
   if(r.traffic||r.hit||stats.down||stats.shield)continue
   const attack=r.v>16&&front>-.5&&(closing< -6||r.boost>0&&closing<2)
   if(attack&&(!stats.boost||closing< -(2+stats.level*.51)||r.police&&r.boost&&closing< -1)){
    if(!stats.damage){
     stats.damage=8;stats.shield=1.4;stats.stun=.83;stats.shake=.095
     r.hit=1.25;r.lane+=dir*.35
     body.applyImpulse({x:-dir*normal.x*3200-3700*normal.z,y:0,z:-dir*normal.z*3200+3700*normal.x},true)
     continue
    }
    if(r.police)stats.busted++
    stats.down=1.65;stats.losses++;stats.boost=false;burst=0;stats.shake=.18
    stats.flash=1.45;stats.impact.copy(p);r.hit=.55;r.kos++
    stats.feed=names[r.id]+'   ›   YOU';stats.feedTime=2
    state.speed=0;body.setLinvel(new V(),true)
   }else if(state.speed>10&&((stats.boost&&front<.1&&closing>0)||closing>5&&front<0||Math.abs(lateral)>4&&Math.abs(front)<2.8)){
    knock(r,dir);r.offset=front>0?Math.min(r.v,state.speed*.65):Math.max(r.offset,state.speed+6);stats.impact.copy(r.p);stats.kos++;earnBoost()
    stats.shake=.22;stats.flash=1.45
   }else{
    r.lane+=dir*.22;r.hit=.18
    body.applyImpulse({x:-dir*normal.x*900,y:0,z:-dir*normal.z*900},true)
   }
  }
  for(const a of competitors)for(const b of competitors){
   if(a.traffic||b.traffic||!a.active||!b.active||a.police&&b.police)continue
   if(a===b||a.hit||b.hit||a.done||b.done||a.wreck||b.wreck)continue
   const gap=b.d-a.d
   if(gap<=0||gap>5.7||!contact(a,b))continue
   const dir=a.lane>b.lane?-1:1
   if(a.v>16&&(a.police&&a.v>b.v-1||a.v-b.v>12||a.boost>0&&a.v>b.v+4))knock(b,dir,a)
   else {a.hit=.18;a.v=Math.min(a.v,b.v)}
  }
  resolve(player,field)
  stats.place=1+rivals.filter(r=>r.d>stats.distance||r.done).length
  stats.done=stats.distance>=finish
  stats.noticeTime=Math.max(0,stats.noticeTime-dt)
  const degrees=Math.abs(state.slip)*180/Math.PI
  if(stats.down||stats.stun>0||state.off)endDrift(true)
  else if(slide&&state.drift>.28&&degrees>8&&degrees<62&&state.speed>8&&!state.air&&delta>0){
   stats.driftTime+=dt
   stats.multi=Math.min(5,1+Math.floor(stats.driftTime/1.1))
   stats.chain+=dt*state.speed*degrees*.76*stats.multi
   grace=.42
  }else if(stats.chain>0){
   grace-=dt
   if(grace<=0||!slide)endDrift()
  }
  if(stats.done)endDrift()
 }
 return {rivals,patrol,field,stats,tick,endDrift}
}
