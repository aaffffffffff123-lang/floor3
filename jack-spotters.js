// One witness handles a riding incident. Other signalers keep directing traffic.
window.createJackSpotterWatch = function (env) {
  'use strict';
  let witness=null, jack=null, stage='', grace=0, blind=0, lastX=0, lastZ=0;
  let warningNumber=0;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function face(s,x,z,dt){
    const yaw=Math.atan2(x-s.x,z-s.z);
    s.g.rotation.y+=wrap(yaw-s.g.rotation.y)*(1-Math.exp(-8*dt));
  }
  function clearSight(s,x,z){return !env.obstructed(s.x,s.z,x,z);}
  function notice(text){
    env.banner.hidden=!text;
    if(Floor3Locale.source(env.banner)!==text)Floor3Locale.text(env.banner, text);
  }
  function cancel(){
    if(!witness)return;
    witness.returning=true;witness=null;
    stage='';jack=null;notice('');
  }
  function releaseDuringWarning(unit) {
    if(unit!==jack || stage!=='warning')return false;
    cancel();env.hint('신호수가 유도봉을 내립니다',1400);return true;
  }
  function walk(s,x,z,speed,dt){
    const dx=x-s.x,dz=z-s.z,dist=Math.hypot(dx,dz);
    const step=Math.min(speed*dt,dist);
    let moved=0;
    if(step>.001){
      const nx=s.x+dx/dist*step,nz=s.z+dz/dist*step;
      let px=s.x,pz=s.z;
      if(env.walkable(nx,nz)){px=nx;pz=nz;}
      else if(Math.abs(dx)>.02 && env.walkable(nx,pz))px=nx;
      else if(Math.abs(dz)>.02 && env.walkable(px,nz))pz=nz;
      moved=Math.hypot(px-s.x,pz-s.z);
      face(s,x,z,dt);s.x=px;s.z=pz;s.g.position.set(px,0,pz);
    }
    env.stride(s,moved,dt);
    return moved;
  }
  function returnToPost(s,dt){
    const path=s.trail, p=path[path.length-1];
    if(!p){s.returning=false;env.stride(s,0,dt);return;}
    const finalStep=path.length===1;
    if(Math.hypot(s.x-p.x,s.z-p.z)<(finalStep ? .001 : .14)){path.pop();return;}
    const moved=walk(s,p.x,p.z,1.85,dt);
    s.stuck=moved>.002?0:(s.stuck||0)+dt;
    // A newly parked vehicle can occupy the exact spot where the signaler stood.
    if(s.stuck>1){
      // Skip a blocked breadcrumb, but keep the assigned post until it is reached.
      if(!finalStep && !env.walkable(p.x,p.z))path.pop();
      else if(env.walkable(p.x,p.z)) {
        const via=bypass(s,p);
        if(via)path.push(via);
        else if(!finalStep)path.pop();
      }
      s.stuck=0;
    }
  }
  function clearWalk(x,z,tx,tz){
    const steps=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.24));
    for(let i=1;i<=steps;i++){
      if(!env.walkable(x+(tx-x)*i/steps,z+(tz-z)*i/steps))return false;
    }
    return true;
  }
  function bypass(s,p){
    const dir=Math.atan2(p.x-s.x,p.z-s.z);
    for(const radius of [1,2,3]){
      for(const turn of [1,-1,1.65,-1.65]){
        const x=s.x+Math.sin(dir+turn)*radius,z=s.z+Math.cos(dir+turn)*radius;
        if(clearWalk(s.x,s.z,x,z) && clearWalk(x,z,p.x,p.z))return {x,z};
      }
    }
    return null;
  }
  function findWitness(guards,player){
    let winner=null,range=13;
    for(const s of guards){
      const dx=player.x-s.x,dz=player.z-s.z,d=Math.hypot(dx,dz);
      if(d>=range)continue;
      // In the same open aisle a close pass draws attention from either side or behind.
      const forward=dx*Math.sin(s.g.rotation.y)+dz*Math.cos(s.g.rotation.y);
      if(d>3 && forward<.42*d)continue;
      if(!clearSight(s,player.x,player.z))continue;
      winner=s;range=d;
    }
    return winner;
  }
  function update(dt,guards,player,fleet){
    for(const s of guards)if(s.returning && s!==witness)returnToPost(s,dt);
    if(!witness){
      if(fleet.mode!=='ride')return;
      const s=findWitness(guards,player);if(!s)return;
      if(!s.returning)s.trail=[s.post];
      s.returning=false;s.stuck=0;witness=s;jack=fleet.active;stage='warning';
      lastX=player.x;lastZ=player.z;grace=2.5;blind=0;
      const number=++warningNumber;
      notice('삐익!　자키에서 내리세요');
      env.whistle(()=>number===warningNumber && stage==='warning' && fleet.mode==='ride' && fleet.active===jack);
      return;
    }
    const p=jack.root.position,s=witness;
    if(jack.returned){cancel();return;}
    if(stage==='warning'&&(fleet.active!==jack||fleet.mode!=='ride')){
      releaseDuringWarning(jack);return;
    }
    const d=Math.hypot(s.x-p.x,s.z-p.z);
    const seen=d<24 && clearSight(s,p.x,p.z);
    if(seen){lastX=p.x;lastZ=p.z;blind=0;}else blind+=dt;
    if(blind>2.4 || d>29){cancel();return;}
    if(stage==='warning'){
      face(s,lastX,lastZ,dt);env.stride(s,0,dt);
      grace-=dt;
      if(grace<=0 && seen){
        stage='chase';notice('신호수가 자키를 세우러 옵니다');
      }
      return;
    }
    if(seen && d<=1.65){
      fleet.confiscate(jack);
      cancel();env.hint('자키 압수 · 30초 뒤부터 끌기만 가능',3200);return;
    }
    walk(s,lastX,lastZ,4.8,dt);
    const previous=s.trail[s.trail.length-1];
    if(!previous || Math.hypot(s.x-previous.x,s.z-previous.z)>.75)s.trail.push({x:s.x,z:s.z});
  }
  return {update,cancel,releaseDuringWarning,
    directing:s=>s===witness, pursuing:j=>stage==='chase'&&j===jack};
};
