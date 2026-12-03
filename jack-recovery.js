window.createJackRecovery = function (scene, fleet, hitsBox, startX) {
  'use strict';
  const T=THREE;
  let goal=3;
  const bay=new T.Group();
  // The clear cross aisle runs between the picking racks and the outer yard.
  const sites=[startX-9,startX+9,-18,18,-30,30];
  const bx=sites.find(x=>[-2,0,2].every(k=>!hitsBox(x+k,-82.5,1.25)));
  bay.position.set(bx===undefined?startX-9:bx,0,-82.5);
  scene.add(bay);
  const paint=new T.MeshBasicMaterial({color:0xe0b952});
  function stripe(x,z,w,d) {
    const m=new T.Mesh(new T.PlaneGeometry(w,d),paint);
    m.rotation.x=-Math.PI/2;m.position.set(x,.025,z);bay.add(m);
  }
  stripe(0,-1.6,4.9,.09);
  for(const x of [-2.4,-.8,.8,2.4])stripe(x,0,.085,3.25);
  const cv=document.createElement('canvas');cv.width=384;cv.height=96;
  const g=cv.getContext('2d');g.fillStyle='#242c2d';g.fillRect(0,0,384,96);
  g.strokeStyle='#e0b952';g.lineWidth=6;g.strokeRect(4,4,376,88);
  g.fillStyle='#ffe7a1';g.font='bold 46px sans-serif';g.textAlign='center';g.fillText('자키 반납',192,64);
  const board=new T.Mesh(new T.PlaneGeometry(1.85,.46),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),side:T.DoubleSide}));
  board.position.set(0,1.55,-1.65);bay.add(board);
  const pole=new T.Mesh(new T.BoxGeometry(.065,1.37,.065),new T.MeshLambertMaterial({color:0x66665d}));
  pole.position.set(0,.69,-1.65);bay.add(pole);
  let active=false,count=0,assignedDay=0;
  function assign(day,override) {
    if(day!==assignedDay){
      active=override==='recovery' || (override!=='picking' && override!=='das' && !(active && assignedDay===day-1) && Math.random()<.20);
      assignedDay=day;
    }
    return active;
  }
  function begin(day,override) {
    assign(day,override);
    // 3대로 시작해 이틀마다 한 대씩, 6대까지 늘어납니다.
    goal=Math.min(6,3+Math.floor((day-1)/2));
    count=0;bay.visible=active;
    return active;
  }
  function canReturn(j) {
    if(!active||!j||j.returned||j.heldFor>0||count>=goal)return false;
    const p=j.root.position;
    return Math.abs(p.x-bay.position.x)<=2.55 && Math.abs(p.z-bay.position.z)<=1.8;
  }
  function receive(j,player) {
    if(j!==fleet.active||!canReturn(j))return false;
    fleet.release();
    j.returned=true;
    j.root.position.set(bay.position.x+(count-(goal-1)/2)*.8,0,bay.position.z+(count%2?-.9:.5));
    j.root.rotation.y=Math.PI;count++;
    if (hitsBox(player.x,player.z,.36)){
      const entry=bay.position.z+2.15;
      for(const offset of [0,-1,1,-2,2]){
        const x=j.root.position.x+offset;
        if(!hitsBox(x,entry,.36)){player.x=x;player.z=entry;break;}
      }
    }
    return true;
  }
  function destination(player) {
    if(fleet.active)return bay;
    let best=null,dist=Infinity;
    for(const j of fleet.jacks) {
      if(j.returned||j.heldFor>0)continue;
      const p=j.root.position,d=Math.hypot(p.x-player.x,p.z-player.z);
      if(d<dist){dist=d;best=j.root;}
    }
    return best;
  }
  function guide(player,bearing,label) {
    const target=destination(player);
    if(!target){
      bearing.style.visibility='hidden';label.textContent='보관 해제 대기';return;
    }
    bearing.style.visibility='';
    const p=target.position,dx=p.x-player.x,dz=p.z-player.z;
    bearing.style.transform='rotate('+(Math.atan2(dx,-dz)+player.yaw)+'rad)';
    const name=fleet.active?'반납 구역':'빈 자키';
    const text=name+' '+Math.round(Math.hypot(dx,dz))+'m';
    if(label.textContent!==text)label.textContent=text;
  }
  function pda($,day) {
    $('pdaNo').textContent='장비 회수';
    $('pdaList').innerHTML='';
    for(let i=0;i<goal;i++) {
      const row=document.createElement('div');
      row.className='it '+(i<count?'done':'now');
      row.textContent='반납선 '+(i+1)+'　'+(i<count?'입고 완료':'빈자리');
      $('pdaList').appendChild(row);
    }
    $('pdaHint').textContent=day+'일차 · 외곽의 빈 자키를 출고 옆 노란 선에 반납';
  }
  // 파지로 대신한 만큼 회수 대수를 덜어 줍니다.
  function relieve(n){goal=Math.max(count,goal-Math.max(0,n));}
  return {assign,begin,canReturn,receive,guide,pda,relieve,get active(){return active;},get count(){return count;},get goal(){return goal;},bay};
};
