// +Z points towards the pump. Dimensions and tiller profile follow Jockey Rider's player jack.
window.createFloorJacks = function (env, seeds) {
  'use strict';
  const T = THREE, { scene, player, camera, boxPart, wheelPart, tubePart, mergeParts, hitsBox } = env;
  const paint = 0xf26b1d, dark = 0xa64013, metal = 0xa9aeb5, rubber = 0x302c29;
  const body = [], bar = [];
  function section(list, points, color) {
    const faces = [[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]];
    const centre = new T.Vector3();
    const vertices = points.map(p => new T.Vector3(...p));
    vertices.forEach(p => centre.add(p)); centre.multiplyScalar(1/8);
    const out = [];
    faces.forEach(([i,j,k,l]) => {
      const a=vertices[i], b=vertices[j], c=vertices[k], d=vertices[l];
      const n=b.clone().sub(a).cross(c.clone().sub(a));
      const winding = n.dot(a.clone().sub(centre)) >= 0 ? [a,b,c,a,c,d] : [a,c,b,a,d,c];
      winding.forEach(p => out.push(p.x,p.y,p.z));
    });
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(out,3)); shape.computeVertexNormals();
    list.push([shape,new T.Matrix4(),color]);
  }
  for (const side of [-1,1]) {
    const x=.22*side;
    boxPart(body,.16,.035,1.15,x,.17,-.28,paint);
    for (const edge of [-1,1]) boxPart(body,.02,.08,1.15,x+.07*edge,.13,-.28,paint);
    section(body,[[x-.08,.095,-.95],[x+.08,.095,-.95],[x+.08,.095,-.855],[x-.08,.095,-.855],
      [x-.08,.125,-.95],[x+.08,.125,-.95],[x+.08,.1875,-.855],[x-.08,.1875,-.855]],paint);
    boxPart(body,.07,.004,.13,x,.189,-.7,dark);
    boxPart(body,.04,.03,1.02,x,.105,-.26,metal);
    wheelPart(body,x,.07,-.68,.07,.1,rubber,metal);
    wheelPart(body,x,.04,-.905,.035,.07,rubber,metal);
    wheelPart(body,side*.15,.18,.62,.18,.1,0xa3272a,metal);
    boxPart(body,.03,.18,.20,side*.215,.26,.60,dark);
    boxPart(body,.04,.16,.03,side*.1,.29,.57,metal,0,0,side*.35);
  }
  boxPart(body,.62,.06,.4,0,.16,.2,paint);
  section(body,[[-.28,.19,.02],[.28,.19,.02],[.28,.19,.47],[-.28,.19,.47],
    [-.15,.67,.37],[.15,.67,.37],[.15,.67,.47],[-.15,.67,.47]],paint);
  boxPart(body,.16,.30,.16,0,.43,.555,paint);
  for(const y of [.28,.59])boxPart(body,.20,.04,.20,0,y,.555,dark);
  boxPart(body,.22,.08,.24,0,.65,.53,paint);
  for(let i=0;i<5;i++)boxPart(body,.07,.016,.07,.125,.4+i*.032,.63,metal);
  boxPart(body,.14,.03,.1,.27,.30,.66,dark);
  tubePart(bar,[0,0,0],[0,.65,.04],.027,dark);
  for(const side of [-1,1]){
    const path=[[0,.38],[side*.19,.48],[side*.225,.60],[side*.17,.65],[0,.65]];
    for(let i=1;i<path.length;i++)tubePart(bar,[...path[i-1],.04],[...path[i],.04],.025,dark);
  }
  boxPart(bar,.018,.13,.03,-.07,.52,.08,metal,0,0,-.55);
  const vertexMat=new T.MeshLambertMaterial({vertexColors:true});
  function bake(list){
    const geo=mergeParts(list);
    for(const part of list)part[0].dispose();
    return geo;
  }
  const chassis=bake(body), tiller=bake(bar), jacks=[];
  let active=null, mode='', speed=0, steering=0, phase=0, mounting=0;
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function freeSpot(x,z,r) {
    return !hitsBox(x,z,r) && !jacks.some(j=>Math.hypot(j.root.position.x-x,j.root.position.z-z)<2.3);
  }
  for(const seed of seeds){
    let x=seed.x,z=seed.z;
    // The old decoration could spawn inside a stack. Find room after all racks have been built.
    for(let n=0; !freeSpot(x,z,1.35) && n<150; n++){
      const a=n*2.4, radius=1+Math.sqrt(n)*1.2;
      x=seed.x+Math.sin(a)*radius; z=seed.z+Math.cos(a)*radius;
    }
    if(!freeSpot(x,z,1.35))continue;
    const root=new T.Group(), handle=new T.Group();
    root.add(new T.Mesh(chassis,vertexMat));
    handle.position.set(0,.66,.52); handle.add(new T.Mesh(tiller,vertexMat)); root.add(handle);
    root.position.set(x,0,z);root.rotation.y=seed.ry;scene.add(root);
    jacks.push({root,handle,home:root.position.clone(),yaw:seed.ry,returned:false,heldFor:0,rideBanned:false});
  }

  // A single articulated worker is shared by all vehicles. Hands are solved from the moving grip.
  const rider=new T.Group(), pullArm=new T.Group();
  const unit=new T.BoxGeometry(1,1,1), round=new T.SphereGeometry(1,12,9), rod=new T.CylinderGeometry(1,1,1,10);
  const colors=new Map();
  function part(parent,geo,color,x,y,z,w,h,d){
    if(!colors.has(color))colors.set(color,new T.MeshLambertMaterial({color}));
    const m=new T.Mesh(geo,colors.get(color));m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
  }
  const shirt=0x475968, pants=0x343c45, shoe=0x332d27, skin=0xce9f7b, glove=0xd2c8ac;
  const upper=new T.Group(); rider.add(upper);
  part(upper,round,shirt,0,1.45,-.12,.224,.13,.138);
  part(upper,rod,shirt,0,1.26,-.125,.221,.46,.143);
  for(const side of [-1,1]){
    part(upper,round,skin,side*.128,1.68,-.095,.027,.047,.026);
    part(upper,unit,0x4e3d36,side*.055,1.702,.013,.034,.011,.012);
  }
  part(upper,round,skin,0,1.68,-.10,.135,.17,.122);
  part(upper,round,0x344451,0,1.79,-.11,.15,.095,.14);
  part(upper,unit,0x344451,0,1.766,.020,.244,.026,.13);
  part(upper,unit,pants,0,.94,-.16,.355,.208,.238);
  function limb(parent,color,width){
    return part(parent,rod,color,0,0,0,width,1,width);
  }
  const up=v(0,1,0), axis=v();
  function link(mesh,a,b){
    axis.copy(b).sub(a);mesh.position.copy(a).addScaledVector(axis,.5);
    mesh.scale.y=Math.max(.001,axis.length());mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  const hands=[],legs=[];
  function arm(parent){
    return {sleeve:limb(parent,shirt,.075),lower:limb(parent,shirt,.058),hand:part(parent,round,glove,0,0,0,.061,.047,.064)};
  }
  for(const s of [-1,1]){
    hands.push(arm(rider));
    legs.push({thigh:limb(rider,pants,.098),shin:limb(rider,pants,.074),
      boot:part(rider,unit,shoe,0,0,0,.15,.105,.27)});
  }
  const walkerArm=arm(pullArm);
  rider.visible=pullArm.visible=false;scene.add(pullArm);
  const shoulder=v(), elbow=v(), grip=v(), hip=v(), knee=v(), ankle=v();
  function poseArm(a,s,e,g){link(a.sleeve,s,e);link(a.lower,e,g);a.hand.position.copy(g);}
  function closeTo(x,z,max=2.15) {
    let best=null;
    for(const j of jacks){
      if(j.returned || j.heldFor>0)continue;
      const p=j.root.position,d=Math.hypot(x-p.x,z-p.z);
      if(d<max){best=j;max=d;}
    }
    return best;
  }
  function blocks(x,z,r){
    for(const j of jacks){
      if(j===active)continue;
      const p=j.root.position, dx=x-p.x,dz=z-p.z;
      if(Math.abs(dx)>r+1||Math.abs(dz)>r+1)continue;
      const c=Math.cos(j.root.rotation.y),s=Math.sin(j.root.rotation.y);
      if(Math.abs(c*dx-s*dz)<.31+r && Math.abs(s*dx+c*dz+.08)<.83+r)return true;
    }
    return false;
  }
  function clearBody(x,z,yaw){
    for(const d of [-.67,.05,.57]){
      const a=x+Math.sin(yaw)*d,b=z+Math.cos(yaw)*d;
      if(env.blocked(a,b,.34))return false;
    }
    return true;
  }
  function enter(j,how){
    if(!j||j.returned||j.heldFor>0||(how==='ride'&&j.rideBanned))return false;
    const p=j.root.position;
    if(how==='pull'){
      const dx=player.x-p.x,dz=player.z-p.z;
      const dist=Math.hypot(dx,dz);
      const heading=dist>.35?Math.atan2(dx,dz):j.root.rotation.y;
      active=j;
      const x=p.x+Math.sin(heading)*1.42,z=p.z+Math.cos(heading)*1.42;
      if(!clearBody(p.x,p.z,heading)||env.blocked(x,z,.36)){active=null;return false;}
      player.x=x;player.z=z;j.root.rotation.y=heading;
    }else{
      active=j;player.x=p.x;player.z=p.z;player.yaw=j.root.rotation.y-Math.PI;player.pitch=0;
    }
    mode=how;speed=steering=phase=0;mounting=0;
    j.root.add(rider);rider.visible=how==='ride';pullArm.visible=how==='pull';
    j.handle.rotation.set(how==='pull'?1.03:0,0,0,'YXZ');
    return true;
  }
  function release(){
    if(!active)return;
    const j=active, p=j.root.position, yaw=j.root.rotation.y, wasRiding=mode==='ride';
    env.rollSound(0);
    // Treat the vehicle as an obstacle again only after finding a free step-off point.
    if(wasRiding){
      for(const a of [Math.PI/2,-Math.PI/2,0,Math.PI,Math.PI/4,-Math.PI/4]){
        const x=p.x+1.35*Math.sin(yaw+a),z=p.z+1.35*Math.cos(yaw+a);
        if(!env.blocked(x,z,.36)){player.x=x;player.z=z;break;}
      }
    }
    j.handle.rotation.set(0,0,0);j.root.remove(rider);
    rider.visible=pullArm.visible=false;active=null;mode='';speed=0;player.speed=player.noise=0;
  }
  // The concrete texture has a joint every five metres. Each axle crosses separately.
  function crossesJoint(x,z,yaw,p,newYaw,axle){
    return Math.floor((x+axle*Math.sin(yaw))/5)!==Math.floor((p.x+axle*Math.sin(newYaw))/5) ||
           Math.floor((z+axle*Math.cos(yaw))/5)!==Math.floor((p.z+axle*Math.cos(newYaw))/5);
  }
  function swing(dt,mx,mz){
    const j=active, root=j.root, p=root.position;
    const startX=p.x,startZ=p.z,startYaw=root.rotation.y;
    const mag=Math.min(1,Math.hypot(mx,mz)), forward=Math.max(0,-mz);
    mounting=Math.min(1,mounting+dt*3.8);
    if(mode==='pull'){
      const s=Math.sin(player.yaw),c=Math.cos(player.yaw);
      let dx=(mx*c+mz*s),dz=(mz*c-mx*s);
      const k=mag>0?dt*2.25*mag/Math.hypot(dx,dz):0;
      const px=player.x,pz=player.z;env.walk(dx*k,dz*k);
      dx=player.x-p.x;dz=player.z-p.z;
      let yaw=root.rotation.y+deltaAngle(root.rotation.y,Math.atan2(dx,dz))*(1-Math.exp(-10*dt));
      const x=player.x-Math.sin(yaw)*1.42,z=player.z-Math.cos(yaw)*1.42;
      if(clearBody(x,z,yaw)){p.set(x,0,z);root.rotation.y=yaw;}
      else{player.x=px;player.z=pz;}
      speed=dt?Math.hypot(player.x-px,player.z-pz)/dt:0;
      camera.position.set(player.x,1.62,player.z);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
      j.handle.updateWorldMatrix(true,false);
      grip.set(.13,.64,.04).applyMatrix4(j.handle.matrixWorld);
      const sn=Math.sin(root.rotation.y),cs=Math.cos(root.rotation.y);
      shoulder.set(player.x+cs*.20,1.34,player.z-sn*.20);
      elbow.copy(shoulder).lerp(grip,.49);elbow.y-=.105;elbow.x+=cs*.07;elbow.z-=sn*.07;
      poseArm(walkerArm,shoulder,elbow,grip);
    }else{
      // Forward kicks, back brakes, and left/right steer. Looking does not alter the fork heading.
      const effort=forward>.08 && dt>0, old=phase;
      if(effort)phase+=dt*(4.8+forward*2.0);
      const kick=effort?Math.max(0,Math.sin(phase)):0;
      speed=Math.max(0,Math.min(5.4,speed+dt*(kick*7.7*forward-.65-speed*.16-Math.max(0,mz)*8)));
      steering+=(mx*.57-steering)*(1-Math.exp(-9*dt));
      let yaw=root.rotation.y-steering*dt*(.45+speed*.47);
      if(!clearBody(p.x,p.z,yaw))yaw=root.rotation.y;
      const x=p.x+Math.sin(yaw)*speed*dt,z=p.z+Math.cos(yaw)*speed*dt;
      if(clearBody(x,z,yaw)){player.yaw+=deltaAngle(root.rotation.y,yaw);p.set(x,0,z);root.rotation.y=yaw;}else speed=0;
      j.handle.rotation.y=-steering*.8;
      player.x=p.x;player.z=p.z;
      const step=effort?Math.sin(phase):0, kickPhase=(1-Math.cos(phase))*.5;
      const crouch=(1-mounting)*.16+kick*.07;
      upper.position.y=-crouch;
      for(let i=0;i<2;i++){
        const side=i?1:-1, kicking=i===1&&effort, leg=legs[i];
        const lift=kicking?Math.max(0,-step)*.16:0;
        const footY=kicking?.06+.14*(1-kickPhase)+lift:.242;
        ankle.set(side*((kicking?.23+.19*kickPhase:.22)+(1-mounting)*.24),
          .056+(footY-.056)*mounting,-.39+(kicking?step*.28:0));
        hip.set(side*.135,1.03-crouch,-.14);
        knee.copy(hip).lerp(ankle,.48);knee.z+=.20;
        link(leg.thigh,hip,knee);link(leg.shin,knee,ankle);
        leg.boot.position.copy(ankle);leg.boot.position.z+=.045;
        shoulder.set(side*.20,1.40-crouch,-.10);
        grip.set(side*.14,.64,.04).applyEuler(j.handle.rotation).add(j.handle.position);
        elbow.copy(shoulder).lerp(grip,.47);elbow.y-=.14;elbow.x+=side*.08;
        poseArm(hands[i],shoulder,elbow,grip);
      }
      if(effort&&Math.floor(old/(2*Math.PI))!==Math.floor(phase/(2*Math.PI)))env.kickSound();
      const camYaw=player.yaw+Math.PI;
      const ax=-Math.sin(camYaw)*3.1+Math.cos(camYaw)*.56, az=-Math.cos(camYaw)*3.1-Math.sin(camYaw)*.56;
      let arm=1;
      for(let i=1;i<=8;i++){const f=i/8;if(hitsBox(p.x+ax*f,p.z+az*f,.14)){arm=Math.max(.12,(i-1)/8);break;}}
      const blend=1-Math.exp(-10*dt);
      camera.position.lerp(shoulder.set(p.x+ax*arm,1.92+.36*arm+player.pitch*.5,p.z+az*arm),blend);
      camera.lookAt(p.x+Math.sin(camYaw)*.46,1.05+player.pitch*1.35,p.z+Math.cos(camYaw)*.46);
    }
    player.speed=speed;player.noise=speed>.5?.72:.1;player.safe=false;
    env.rollSound(speed);
    if(speed>.35 && (crossesJoint(startX,startZ,startYaw,p,root.rotation.y,.62) ||
                     crossesJoint(startX,startZ,startYaw,p,root.rotation.y,-.68)))env.jointSound(speed);
  }
  let custodyLabel;
  function confiscate(j){
    if(active===j)release();
    j.heldFor=30;j.rideBanned=true;
    if(!j.tag){
      if(!custodyLabel){
        function drawCustodyLabel() {
          const cv=document.createElement('canvas');cv.width=256;cv.height=96;
          const ctx=cv.getContext('2d');ctx.fillStyle='#f4c55b';ctx.fillRect(0,0,256,96);
          ctx.fillStyle='#332513';ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.fillText(Floor3Locale.translate('탑승 금지'),128,66);
          return cv;
        }
        custodyLabel=new T.MeshBasicMaterial({map:Floor3Locale.artwork(new T.CanvasTexture(drawCustodyLabel()), drawCustodyLabel),side:T.DoubleSide});
      }
      j.tag=new T.Mesh(new T.PlaneGeometry(.28,.105),custodyLabel);
      j.tag.position.set(0,.48,.078);j.handle.add(j.tag);
    }
    j.tag.visible=true;
  }
  function tickCustody(dt){
    for(const j of jacks)if(j.heldFor>0)j.heldFor=Math.max(0,j.heldFor-dt);
  }
  function reset(){
    release();jacks.forEach(j=>{j.root.position.copy(j.home);j.root.rotation.y=j.yaw;j.returned=false;j.heldFor=0;j.rideBanned=false;if(j.tag)j.tag.visible=false;});
  }
  return {jacks,closeTo,blocks,enter,release,confiscate,tickCustody,update:swing,reset,get active(){return active;},get mode(){return mode;}};
};
