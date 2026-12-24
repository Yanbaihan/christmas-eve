// A camera at the centre of a 16-sided cylinder. Two facets span each pendant.
const forest=$('#forest'), pendants=$('#ornaments'), panels=[], baubles=[], dots=[];
let angle=0, destination=0, lens=0, drag, moving, frame, lastDraw=0;
const wrap=n=>(n%slots.length+slots.length)%slots.length;
for(let i=0;i<16;i++)panels.push(forest.appendChild(document.createElement('i')));
slots.forEach((_,index)=>{
  const b=document.createElement('button');
  b.className='bauble';
  b.innerHTML='<i></i><span>+</span>';
  function choose(){
    if(moving||busy)return;
    const found=photos.find(p=>p.index===index);
    if(found)found.b.click();
    else{
      chosen=index;
      rotateBranch(Math.round(wrap(index-Math.round(destination)+4)-4));
      $('#files').click();
    }
  }
  let tapTime=-1000;
  b.onpointerup=e=>{
    if(e.pointerType!=='touch'||!e.isPrimary||moving)return;
    tapTime=performance.now();
    choose();
  };
  b.onclick=e=>{
    if(!e.detail||performance.now()-tapTime>500)choose();
  };
  pendants.appendChild(b);
  baubles.push(b);
  const dot=document.createElement('button');
  dot.setAttribute('aria-label','转到第 '+(index+1)+' 枝');
  dot.onclick=()=>rotateBranch(wrap(index-Math.round(destination)+4)-4);
  $('#places').appendChild(dot);
  dots.push(dot);
  showOrnament(index,null);
});
function showOrnament(i,img){
  const b=baubles[i];
  b.setAttribute('aria-label',(img?'查看照片，':'选择照片，')+'第 '+(i+1)+' 枝');
  b.querySelector('img')?.remove();
  b.querySelector('span').hidden=!!img;
  if(img){
    const copy=img.cloneNode();copy.draggable=false;
    b.appendChild(copy);
  }
  dots[i].classList.toggle('filled',!!img);
}
function fitInside(){
  if(!inside.open)return;
  const width=inside.clientWidth,height=inside.clientHeight;
  lens=width*(width>height ? .37 : .335);
  $('#panorama').style.perspective=lens+'px';
  const panel=2*lens*Math.tan(Math.PI/16);
  const group=width>height*2?4:8;
  const texW=Math.max(height*1.78,panel*group);
  panels.forEach((p,i)=>{
    const flip=Math.floor(i/group)%2;
    const col=flip?group-1-i%group:i%group;
    Object.assign(p.style,{
      width:(panel+1.5)+'px',height:(height+4)+'px',
      backgroundSize:texW+'px auto',backgroundPosition:(-col*panel-(texW-panel*group)/2)+'px center',
      transform:'translate(-50%,-50%) rotateY('+(-i*22.5-11.25)+'deg) translateZ('+(-lens)+'px) scaleX('+(flip?-1:1)+')'
    });
  });
  renderRing();
}
function renderRing(){
  forest.style.transform='translateZ('+lens+'px) rotateY('+(angle*45)+'deg)';
  baubles.forEach((b,i)=>{
    const a=(i-angle)*Math.PI/4,cos=Math.cos(a);
    b.hidden=cos<.48;
    if(b.hidden)return;
    const x=lens*Math.tan(a);
    const y=inside.clientHeight*(.045+(slots[i][1]-.51)*.33/cos);
    const front=Math.abs(x)<lens*.42;
    b.tabIndex=front?0:-1;
    b.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+(cos*.42+.58)+')';
    b.classList.toggle('front',front);
  });
  dots.forEach((d,i)=>d.setAttribute('aria-pressed',i===wrap(Math.round(angle))));
}
function turnFrame(now){
  frame=null;
  const dt=Math.min((now-lastDraw)/1000,.05);lastDraw=now;
  angle+=(destination-angle)*(1-Math.exp(-12*dt));
  if(Math.abs(destination-angle)>.002)frame=requestAnimationFrame(turnFrame);
  else angle=destination;
  renderRing();
}
function rotateBranch(delta){
  destination=Math.round(destination)+delta;
  if(reduced.matches){angle=destination;renderRing();return}
  if(!frame){lastDraw=performance.now();frame=requestAnimationFrame(turnFrame)}
}
function enterTree(u,v){
  if($('dialog[open]')||picking)return;
  const distance=slots.map(([x,y])=>Math.hypot((x-u)*sw,(y-v)*sh));
  angle=destination=distance.indexOf(Math.min(...distance));
  $('#instruction').textContent=cam.hidden?'左右拖动旋转，点空吊坠选照片':'挥手旋转，点吊坠选照片，握拳返回';
  moving=false;
  release();
  inside.showModal();
  fitInside();
}
$('#branches').onclick=e=>e.detail?enterTree((e.clientX-left)/sw,(e.clientY-topY)/sh):enterTree(.7237,.3);
new ResizeObserver(fitInside).observe(inside);
$('#prevSlot').onclick=()=>rotateBranch(-1);
$('#nextSlot').onclick=()=>rotateBranch(1);
inside.addEventListener('close',()=>{
  cancelAnimationFrame(frame);frame=drag=null;
  lightStar();
});
inside.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotateBranch(e.key==='ArrowLeft'?-1:1);
};
const scene=$('#panorama');
scene.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  moving=false;
  drag={id:e.pointerId,x:e.clientX,angle};
};
scene.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x;
  if(!moving&&Math.abs(dx)<6)return;
  if(!moving){
    moving=true;
    scene.setPointerCapture(e.pointerId);
    scene.classList.add('grabbing');
    cancelAnimationFrame(frame);frame=null;
  }
  destination=angle=drag.angle-dx/(lens*.82);
  renderRing();
};
scene.onpointerup=scene.onpointercancel=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  drag=null;
  if(moving){
    scene.classList.remove('grabbing');
    rotateBranch(0);
    setTimeout(()=>{moving=false},0);
  }
};
