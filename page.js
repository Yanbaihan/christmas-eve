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

let session=0, stream, stopHands, pinching=false;
function off(){
  session++;
  stopHands?.();stopHands=null;
  stream?.getTracks().forEach(t=>t.stop());
  stream=null;video.srcObject=null;
  cam.hidden=true;$('#hint').hidden=false;
  toggle.setAttribute('aria-pressed','false');
  $('#gesture span').textContent='开启手势';
  pinching=false;release();
}
function trackHand(hand){
  if(!hand){
    $('#cam span').textContent='请举起一只手';
    if(state)release();
    return;
  }
  const {pose,x,y}=hand;
  if($('dialog[open]'))return;
  aim(starX+(.5-clamp(1.25-1.5*x))*sw*.45,starY+clamp(y*1.4-.2)*sh*.78,pose);
  $('#cam span').textContent=({open:'掌心点灯',fist:'握拳收光',pinch:'摘平安果',move:'星光跟随'})[pose];
  if(pose==='pinch'&&!pinching)openCard();
  if(pose==='open'||pose==='fist')pinching=false;
  if(pose==='pinch')pinching=true;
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
    const stop=await window.startHands(video,hand=>{if(session===id)trackHand(hand)},()=>{
      if(session===id){off();notify('手势识别已中断，可以重新开启或触摸圣诞树。')}
    });
    if(session!==id)stop();
    else{stopHands=stop;notify('张掌点灯，握拳收光，拇指和食指捏合摘平安果。',5200)}
  }catch(e){
    if(session!==id)return;
    off();
    const reason=({NotAllowedError:'未获得摄像头权限',NotFoundError:'没有找到摄像头',NotReadableError:'摄像头可能正被占用'})[e.name];
    notify((reason||'暂时无法启动识别，请试试新版 Edge 或 Chrome')+'。仍可触摸或点击圣诞树。',5500);
  }
};

const slots=[[.725,.516],[.678,.336],[.801,.454],[.65,.741],[.766,.725],[.867,.77]];
const photos=[];
let selected, busy=false;
function hang(img){
  const index=slots.findIndex((_,i)=>photos.every(p=>p.index!==i));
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
  burst(left+sw*x,topY+sh*y,50);
}
$('#add').onclick=()=>{
  if(busy)return;
  if(photos.length===slots.length)return notify('树上已有 6 张照片，点开任意一张即可取下。');
  $('#files').click();
};
$('#files').onchange=async e=>{
  const files=Array.from(e.target.files);
  e.target.value='';
  if(!files.length||busy)return;
  busy=true;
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
  if(added===files.length)notify('已挂上照片，点照片可制作贺卡。刷新后照片会清空。',4600);
  else notify('本次挂上 '+added+' 张。最多 6 张，每张不超过 25 MB，建议用 JPG 或 PNG。',5200);
};
$('#remove').onclick=()=>{
  selected.b.remove();
  photos.splice(photos.indexOf(selected),1);
  selected=null;viewer.close();
};
viewer.onclose=()=>$('#viewer img').removeAttribute('src');
$('#make').onclick=()=>{viewer.close();openCard(selected)};
$('#apple').onclick=()=>openCard();

const wishes=[
  ['May the light in your window','always lead someone you love home.'],
  ['A little peace for Christmas Eve,','a little wonder for tomorrow.'],
  ['May the quiet magic of tonight','stay with you all year.'],
  ['Here’s to warm hands, bright stars,','and a seat beside the ones you love.'],
  ['If I could wrap up a moment,','I’d give you this one.'],
  ['May every road you take this year','bring you a little closer to joy.']
];
let wish=0, cardPhoto;
async function openCard(item=photos.at(-1)){
  if($('dialog[open]'))return;
  burst(left+sw*.5735,topY+sh*.645,90);
  cardPhoto=item?.img;
  await Promise.all([document.fonts.ready,$('#night').decode(),$('#fruit').decode()]);
  if($('dialog[open]'))return;
  paintCard();card.showModal();
}
function paintCard(){
  const c=document.createElement('canvas');c.width=1080;c.height=1440;
  const g=c.getContext('2d');
  g.drawImage($('#night'),0,0,706,941,0,0,1080,1440);
  g.fillStyle='#04142f33';g.fillRect(0,0,1080,1440);
  g.strokeStyle='#e7c288';g.lineWidth=2;g.strokeRect(30,30,1020,1380);
  g.strokeStyle='#dab98299';g.lineWidth=1;g.strokeRect(42,42,996,1356);
  g.textAlign='center';g.fillStyle='#ffe1ad';
  g.font='28px Georgia,serif';g.fillText('C H R I S T M A S    E V E     ✦     D E C    2 4  –  2 5',540,127);
  g.font='150px Letter,serif';g.fillText('Merry Christmas',540,324,930);
  if(cardPhoto){
    const scale=Math.min(805/cardPhoto.naturalWidth,450/cardPhoto.naturalHeight);
    const w=cardPhoto.naturalWidth*scale,h=cardPhoto.naturalHeight*scale;
    g.save();g.translate(540,638);g.rotate(-.035);
    g.shadowColor='#000c';g.shadowBlur=40;g.fillStyle='#ffefd4';g.fillRect(-w/2-15,-h/2-15,w+30,h+30);
    g.shadowBlur=0;g.drawImage(cardPhoto,-w/2,-h/2,w,h);g.restore();
    g.drawImage($('#fruit'),498+w/2,541+h/2,132,132);
  }else{
    g.shadowBlur=70;g.shadowColor='#ffbf5c60';g.drawImage($('#fruit'),308,388,464,464);g.shadowBlur=0;
  }
  g.fillStyle='#ffefd3';g.font='italic 49px Georgia,serif';
  wishes[wish].forEach((line,i)=>g.fillText(line,540,989+66*i,945));
  g.font='38px Georgia';g.fillStyle='#efca88';g.fillText('✦',540,1150);
  const jpeg=c.toDataURL('image/jpeg',.95);
  $('#card img').src=jpeg;
  $('#card img').alt='Merry Christmas. '+wishes[wish].join(' ');
  $('#download').href=jpeg;
}
$('#next').onclick=()=>{wish=(wish+1)%wishes.length;paintCard()};
card.onclose=()=>{
  wish=(wish+1)%wishes.length;
  $('#download').removeAttribute('href');$('#card img').removeAttribute('src');cardPhoto=null;
};
