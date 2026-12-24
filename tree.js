const $ = selector => document.querySelector(selector);
const stage = $('#stage'), canvas = $('#magic'), ctx = canvas.getContext('2d');
const portrait = matchMedia('(max-aspect-ratio:5/4)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover:hover) and (pointer:fine)');
const clamp = n => Math.max(0,Math.min(1,n));
const rand = Math.random, tau = 2*Math.PI;
const snow = Array.from({length:148},()=>({x:rand(),y:rand(),d:rand(),a:rand()*tau}));
const lights = [], sparks = [];
let w,h,sw,sh,left,topY,starX,starY,px,py,tx,ty;
let lastTouch = -10000, lastStar = -10000, state = '', strength = 0;
function layout(){
  w=canvas.clientWidth; h=canvas.clientHeight;
  const ratio = Math.min(2,devicePixelRatio||1);
  canvas.width = Math.round(w*ratio); canvas.height = Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const vertical = portrait.matches;
  if(vertical){
    sh = Math.min(h*.66,w*1.22);
    sw = sh*1672/941;
    topY = h*.562-sh*.5;
    left = Math.max(w*.5-sw*.7237,w-sw);
  } else {
    sw=Math.max(w,Math.min(1.777*h,w*1.26));
    sh=Math.min(h,sw*.63);
    left=(w-sw)*.92;
    topY=(h-sh)*.5;
  }
  Object.assign(stage.style,{left:left+'px',top:topY+'px',width:sw+'px',height:sh+'px'});
  starX=left+sw*.7237; starY=topY+sh*.094;
  px=tx=starX; py=ty=starY;
  $('#hint span').textContent=vertical?'点树枝挂照片 · 点苹果收祝福':'点夜空看流星，点树枝挂照片';
  if(!vertical && sh<h) $('#night').style.maskImage='linear-gradient(transparent,#000 5%,#000 93%,transparent)';
  else $('#night').style.removeProperty('mask-image');
}
layout();
new ResizeObserver(layout).observe(canvas);

// Match light sprites to the bright, warm bulbs in the actual branches.
function findBulbs(){
  const sampler = document.createElement('canvas');
  sampler.width=836; sampler.height=470;
  const g=sampler.getContext('2d');
  g.drawImage($('#night'),0,0,836,470);
  const data=g.getImageData(0,0,836,470).data;
  for(let y=75;y<410;y+=2)for(let x=425;x<803;x+=2){
    const k=(y*836+x)*4;
    if(data[k]>249 && data[k+1]>193 && data[k+2]<185 && Math.abs(x-605)<y*.47 &&
       lights.every(p=>Math.hypot(p.x*836-x,p.y*470-y)>15)){
      lights.push({x:x/836,y:y/470,a:rand()*tau,d:.5+rand()});
    }
  }
}
$('#night').decode().then(findBulbs).catch(()=>{});
function sprite(rgb){
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d'), grad=g.createRadialGradient(48,48,0,48,48,48);
  for(const [r,a] of [[0,1],[.07,.82],[.22,.42],[.56,.11],[1,0]])grad.addColorStop(r,'rgba('+rgb+','+a+')');
  g.fillStyle=grad;g.fillRect(0,0,96,96);return c;
}
const gold=sprite('255,158,48'), white=sprite('221,239,255');
function glow(img,x,y,r,alpha){
  ctx.globalAlpha=clamp(alpha);ctx.drawImage(img,x-r,y-r,r*2,r*2);
}
function flash(x,y,r,a){
  ctx.fillStyle='#ffefb9';ctx.globalAlpha=clamp(a);
  ctx.beginPath();ctx.moveTo(x-r*.72,y);
  ctx.quadraticCurveTo(x,y-.5,x,y-r);ctx.quadraticCurveTo(x,y,x+r*.72,y);
  ctx.quadraticCurveTo(x,y,x,y+r);ctx.quadraticCurveTo(x,y,x-r*.72,y);ctx.fill();
}
function burst(x,y,n=30){
  if(reduced.matches)return;
  for(let i=0;i<n;i++){
    const a=rand()*tau, v=sh*(.07+rand()*.34);
    sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.48+rand()*.65,r:1+rand()*3});
  }
  if(sparks.length>320)sparks.splice(0,sparks.length-320);
}
function lightStar(){
  lastStar=performance.now();
  burst(starX,starY,105);
}
function aim(x,y,pose='move'){
  tx=x;ty=y;lastTouch=performance.now();
  if(pose==='open'&&state!=='open')lightStar();
  if(pose==='fist'&&state!=='fist')burst(x,y,16);
  state=pose;
  stage.style.filter=pose==='fist'?'brightness(.42) saturate(.65)':'';
}
function release(){
  state='';stage.style.filter='';lastTouch=-10000;
}
stage.style.transition='filter .55s ease';
$('#star').onclick=lightStar;
$('main').onpointermove=e=>{
  if($('#cam').hidden)aim(e.clientX,e.clientY);
};
$('main').onclick=e=>{
  if(e.target.closest('button,#cam'))return;
  const x=e.clientX,y=e.clientY,u=(x-left)/sw,v=(y-topY)/sh;
  if(v>=.84&&v<.92&&u>.575&&u<.89){burst(x,y,64);openCard();return}
  startEffect(v>=.88?'snow':u<.48&&v>.68?'town':v>.68?'snow':'sky',x,y);
};
let then=0;
function animate(now){
  requestAnimationFrame(animate);
  if(document.hidden || $('#inside').open || now-then<(reduced.matches?80:16))return;
  const dt=Math.min(.05,(now-then)/1000);then=now;
  const t=reduced.matches?0:now/1000, active=clamp(2.6-(now-lastTouch)/1000);
  const open=state==='open'&&active>0, fist=state==='fist'&&active>0;
  const wave=(now-lastStar)/1000, shine=clamp(1-wave/3.6);
  strength+=((open?1:0)-strength)*dt*4;
  px+=(tx-px)*dt*10;py+=(ty-py)*dt*10;
  ctx.clearRect(0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  const unit=Math.min(sh/900,1.55);
  if(!fist){
    glow(gold,starX,starY,sh*(.13+.12*shine),.23+.12*Math.sin(t*1.9)+shine*.44);
    flash(starX,starY,sh*(.04+.07*shine),.45+.25*Math.sin(t*1.9));
    for(const p of lights){
      const x=left+p.x*sw,y=topY+p.y*sh;
      const spot=active*clamp(1-Math.hypot(px-x,py-y)/(sh*.23));
      const f=Math.pow(.5+.5*Math.sin(t*2*p.d+p.a),5);
      const sweep=shine*clamp(1-Math.abs((wave*.49)-p.y+.09)*6);
      const lit=.12+.45*f+spot+strength*.55+sweep*.96;
      glow(gold,x,y,unit*(14+lit*27)*p.d,lit*.85);
      if(f>.56||spot>.5||sweep>.1) flash(x,y,unit*(3+lit*10),lit);
    }
  }
  if(!reduced.matches && !fist && (shine>0 || open)){
    const a0=t*1.35+strength*(px-starX)*.006;
    const head=open?clamp((py-starY)/sh)*.27+.68:Math.min(.94,wave*.56);
    for(let i=0;i<460;i++){
      const v=head-i*.00175;
      if(v<0)break;
      const a=a0-23*v, depth=Math.cos(a);
      if(depth<-.1 && Math.abs(Math.sin(a))<.86)continue;
      const x=starX+Math.sin(a)*(.034+.254*v)*sw;
      const y=starY+sh*(.80*v+.037*depth);
      const alpha=Math.max(shine,strength)*(1-i/490);
      glow(gold,x,y,(13+depth*6)*unit,alpha*.89);
      ctx.fillStyle='#ffdd8b';ctx.globalAlpha=alpha;
      ctx.fillRect(x,y,3*unit,2*unit);
      if(i%3===0)flash(x+Math.cos(7*i+t)*i*.07*unit,y+Math.sin(23*i+t)*i*.085*unit,(6-i/100)*unit,alpha);
    }
  }
  if(active){
    glow(gold,px,py,(fist?35:78)*unit,active*.53);
    flash(px,py,13*unit,active);
    if(!reduced.matches&&!fist&&Math.hypot(tx-px,ty-py)>3){
      sparks.push({x:px,y:py,vx:rand()*45-22,vy:rand()*32-16,life:rand()*.55+.16,r:rand()*3+1});
    }
  }
  for(let i=sparks.length-1;i>=0;i--){
    const p=sparks[i];p.life-=dt;
    if(p.life<=0){sparks.splice(i,1);continue}
    if(fist){p.x+=(px-p.x)*dt*6;p.y+=(py-p.y)*dt*6}
    else{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*125}
    glow(gold,p.x,p.y,p.r*3,p.life);flash(p.x,p.y,p.r*1.8,p.life*2);
  }
  ctx.fillStyle='#eaf5ff';
  if(snowing)for(const s of snow){
    if(s.d>.62&&w<600&&s.d<.86)continue;
    const r=.55+s.d**4*3.2;
    if(!reduced.matches){
      s.y=(s.y+dt*(.022+s.d*.063))%1;
      s.x=(1+s.x+dt*(.006*Math.sin(t*.8+s.a)+strength*(px-starX)/w*.11))%1;
    }
    const x=s.x*(w+70)-35+Math.sin(t*.52+s.a)*18,y=s.y*(h+30)-15;
    if(s.d>.87)glow(white,x,y,r*4,.18+.1*Math.sin(s.a+t));
    else{ctx.globalAlpha=.31+.24*Math.sin(s.a+t*.9);ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
  }
  drawEffects(now);
  ctx.globalAlpha=1;
}
let snowing=true;
$('#flakes').onclick=()=>{
  snowing=!snowing;
  $('#flakes').setAttribute('aria-pressed',snowing);
  $('#flakes').title=snowing?'暂停飘雪':'开启飘雪';
};
requestAnimationFrame(animate);
