const cam = $('#cam'), video = $('video'), toggle = $('#gesture');
const viewer = $('#viewer'), card = $('#card'), help = $('#help'), full = $('#fullscreen');
let timer;
function notify(text, delay=3700){
  clearTimeout(timer);
  $('#toast').textContent=text;
  $('#toast').classList.add('on');
  $('#hint').hidden=true;
  timer=setTimeout(()=>{$('#toast').classList.remove('on');$('#hint').hidden=!cam.hidden},delay);
}
$('#guide').onclick=()=>help.showModal();
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelectorAll('.dismiss').forEach(b=>b.onclick=()=>dialog.close());
  dialog.onclick=e=>{
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
  };
}
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{notify('当前浏览器未允许全屏。')}
};
document.onfullscreenchange=()=>{
  full.title=document.fullscreenElement?'退出全屏':'全屏';
  full.setAttribute('aria-label',full.title);
  $('#fullscreen use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');
};

const inside=$('#inside'), apple=$('#apple');
let session=0, stream, stopHands, loading, pinching=false, palmX, held, delayUntil=0;
function off(){
  session++;
  loading?.abort();loading=null;
  clearTimeout(timer);
  $('#toast').classList.remove('on');
  stopHands?.();stopHands=null;
  stream?.getTracks().forEach(t=>t.stop());
  stream=null;video.srcObject=null;
  cam.hidden=true;$('#hint').hidden=false;
  toggle.setAttribute('aria-pressed','false');
  $('#gesture span').textContent='开启手势';
  pinching=false;palmX=held=null;release();
  apple.classList.remove('caught');
}
function trackHand(hand){
  const now=performance.now();
  if(!hand){
    $('#cam span').textContent='请举起一只手';
    apple.classList.remove('caught');
    palmX=held=null;
    if(state)release();
    return;
  }
  const {pose,x,y}=hand;
  const pinch=pose==='pinch'&&!pinching;
  if(pose==='pinch')pinching=true;
  if(pose==='open'||pose==='fist')pinching=false;
  if(card.open||inside.open||viewer.open){
    const modal=card.open?card:viewer.open?viewer:inside;
    if(pose==='fist'){
      held??=now;
      if(now-held>680){modal.close();held=now}
    }else held=null;
    if(card.open && pinch)openLetter();
    if(pose!=='open'||now<delayUntil||viewer.open){palmX=null;return}
    palmX??=x;
    if(Math.abs(palmX-x)>.17){
      const dir=Math.sign(palmX-x);
      if(card.open)turnWish(dir);
      else rotateBranch(dir);
      palmX=null;delayUntil=now+650;
    }
    return;
  }
  palmX=held=null;
  if(help.open)return;
  const u=.7237+(.5-clamp(1.25-1.5*x))*.45, v=.094+clamp(y*1.4-.2)*.78;
  const near=Math.hypot((u-.5735)*1.77,v-.645)<.185;
  aim(left+u*sw,topY+v*sh,pose);
  apple.classList.toggle('caught',near);
  $('#cam span').textContent=near?'捏合摘苹果':pose==='fist'?'握拳收光':pose==='open'?'掌心点灯':'捏合进树内';
  if(pinch){
    if(near)pickApple();
    else if(v<.174)lightStar();
    else enterTree(u,v);
  }
}
$('#cam button').onclick=off;
document.addEventListener('visibilitychange',()=>{if(document.hidden)off()});
window.addEventListener('pagehide',off);
toggle.onclick=async()=>{
  if(toggle.getAttribute('aria-pressed')==='true')return off();
  if(!navigator.mediaDevices?.getUserMedia){
    notify('请用系统浏览器打开 HTTPS 网址或电脑离线版，也可以直接触摸圣诞树。',6000);return;
  }
  const id=++session;
  toggle.setAttribute('aria-pressed','true');
  $('#gesture span').textContent='取消开启';
  notify('仅使用摄像头识别手势，画面留在本机。');
  try{
    const next=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480}}});
    if(session!==id){next.getTracks().forEach(t=>t.stop());return}
    stream=next;
    stream.getVideoTracks()[0].onended=()=>{if(session===id)off()};
    cam.hidden=false;
    $('#hint').hidden=true;
    $('#cam span').textContent='加载手势模型…';
    $('#gesture span').textContent='关闭手势';
    video.srcObject=stream;
    await video.play();
    if(session!==id)return;
    loading=new AbortController();
    const stop=await window.startHands(video,hand=>{if(session===id)trackHand(hand)},()=>{
      if(session===id){off();notify('手势识别已中断，可以重新开启或触摸圣诞树。')}
    },loading.signal,n=>{
      if(session===id)$('#cam span').textContent=n===12?'正在点亮…':'加载手势 '+n+'/12';
    });
    if(session!==id)stop();
    else{stopHands=stop;notify('张掌点灯，移动光点到苹果或树枝，拇指和食指捏合。',5200)}
  }catch(e){
    if(session!==id)return;
    off();
    const reason=({NotAllowedError:'未获得摄像头权限',NotFoundError:'没有找到摄像头',NotReadableError:'摄像头可能正被占用'})[e.name];
    notify((reason||'暂时无法启动识别，请试试新版 Edge 或 Chrome')+'。仍可触摸或点击圣诞树。',5500);
  }
};

const slots=[[.727,.29],[.804,.431],[.853,.595],[.819,.756],[.723,.707],[.629,.765],[.646,.512],[.726,.499]];
const photos=[];
let selected, busy=false, chosen=0;
function hang(img){
  const index=slots.map((_,n)=>(n+chosen)%slots.length).find(i=>!photos.some(p=>p.index===i));
  const [x,y]=slots[index], b=document.createElement('button');
  b.className='photo';b.style.left=x*100+'%';b.style.top=y*100+'%';
  img.alt='圣诞照片 '+(index+1);
  b.appendChild(img);
  const item={img,b,index};
  b.onclick=()=>{
    selected=item;
    $('#viewer img').src=img.src;
    viewer.showModal();
  };
  $('#frames').appendChild(b);
  photos.push(item);
  showOrnament(index,img);
  burst(left+sw*x,topY+sh*y,50);
}
$('#files').onchange=async e=>{
  const files=Array.from(e.target.files);
  e.target.value='';
  if(!files.length||busy)return;
  busy=true;
  $('#instruction').textContent='正在装点树枝…';
  let added=0;
  try{
    for(const file of files){
      if(photos.length===slots.length)break;
      if(!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type)||file.size>25*1024*1024)continue;
      const url=URL.createObjectURL(file);
      try{
        const original=new Image();original.src=url;
        await original.decode();
        const c=document.createElement('canvas'),g=c.getContext('2d');
        const scale=Math.min(1,1800/Math.max(original.width,original.height));
        c.width=Math.max(1,Math.round(original.width*scale));c.height=Math.max(1,Math.round(original.height*scale));
        g.fillStyle='#071830';g.fillRect(0,0,c.width,c.height);g.drawImage(original,0,0,c.width,c.height);
        const img=new Image();
        img.src=c.toDataURL('image/jpeg',.92);
        await img.decode();
        hang(img);added++;
      }catch{}finally{URL.revokeObjectURL(url)}
    }
  }finally{busy=false}
  const msg=added===files.length?'点照片制作贺卡，刷新后照片清空。':'挂好 '+added+' 张。最多 8 张，每张不超过 25 MB，建议使用 JPG 或 PNG。';
  if(inside.open)$('#instruction').textContent=msg;
  else notify(msg);
};
$('#remove').onclick=()=>{
  selected.b.remove();
  showOrnament(selected.index,null);
  $('#instruction').textContent='照片已取下，点空吊坠选择新照片';
  photos.splice(photos.indexOf(selected),1);
  selected=null;viewer.close();
};
viewer.onclose=()=>$('#viewer img').removeAttribute('src');
$('#make').onclick=()=>{viewer.close();openCard(selected)};
let picking=false;
async function pickApple(){
  if(picking||$('dialog[open]'))return;
  picking=true;
  const box=apple.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
  burst(x,y,70);
  if(!reduced.matches){
    const fly=$('#fruit').animate([
      {transform:'translate(0,0) scale(1)'},
      {transform:'translate('+(w*.5-x)+'px,'+(h*.41-y)+'px) scale(1.8) rotate(15deg)',offset:.74},
      {transform:'translate('+(w*.5-x)+'px,'+(h*.5-y)+'px) scale(.35)',opacity:0}
    ],{duration:580,easing:'ease-in-out',fill:'forwards'});
    await fly.finished;
    fly.cancel();
  }
  if(!$('dialog[open]'))await openCard();
  picking=false;
}
apple.onclick=pickApple;
