const winterWishes = [
  ['May every window on your way home', 'glow a little warmer tonight.'],
  ['May the first snow of Christmas', 'find you beside someone you love.'],
  ['Here’s to the lights we leave on', 'for the people we miss.'],
  ['If I could wrap up a moment,', 'I’d give you this one.'],
  ['May this Christmas bring you', 'slow mornings and long hugs.'],
  ['A little peace for Christmas Eve,', 'a little wonder for tomorrow.']
];
const kittenWishes = [
  ['I saved you the warmest spot', 'by the Christmas tree.'],
  ['All I want for Christmas', 'is one more cuddle with you.'],
  ['I left a tiny trail of paw prints', 'so Christmas could find you.']
];
const sheet = $('#card img'), letterTip = $('#cardTip');
sheet.insertAdjacentHTML('beforebegin',`
  <div id="stationery">
    <div id="note"><button id="pet" aria-label="摸摸小猫，收一份特别祝福"></button></div>
    <button id="seal" autofocus aria-label="点开火漆，拆开圣诞信">
      <span class="folds"></span>
      <span class="flap"><span lang="en">For You</span></span>
      <span class="wax"><svg aria-hidden="true"><use href="#snowflake"/></svg></span>
    </button>
  </div>`);
$('#note').prepend(sheet);
sheet.draggable=false;
letterTip.setAttribute('role','status');
let letterPhoto, wishIndex=0, kittenIndex=0, startTouch, swiped=false;

function paintCard(lines){
  const c=document.createElement('canvas');
  c.width=1080;c.height=1440;
  const g=c.getContext('2d');
  g.drawImage($('#paper'),0,0,c.width,c.height);
  g.textAlign='center';
  g.fillStyle='#956020';g.font='29px Georgia,serif';
  g.fillText('✧  \u2002 D E C E M B E R   2 5 \u2002  ✧',540,161);
  g.fillStyle='#8e1425';g.font='152px Letter,serif';
  g.fillText('Merry Christmas',556,319,907);
  const kitten=$('#kitten');
  let kx=540,ky=553,size=321;
  if(letterPhoto){
    const scale=Math.min(630/letterPhoto.naturalWidth,298/letterPhoto.naturalHeight);
    const width=letterPhoto.naturalWidth*scale,height=letterPhoto.naturalHeight*scale;
    g.save();g.translate(528,546);g.rotate(-.038);
    g.shadowColor='#59291450';g.shadowBlur=20;g.shadowOffsetY=8;
    g.fillStyle='#fffdf4';g.fillRect(-width/2-13,-height/2-13,width+26,height+26);
    g.shadowColor='transparent';g.drawImage(letterPhoto,-width/2,-height/2,width,height);g.restore();
    kx=564+width/2;ky=599;size=240;
  }
  const ratio=size/Math.max(kitten.naturalWidth,kitten.naturalHeight);
  const kw=kitten.naturalWidth*ratio,kh=kitten.naturalHeight*ratio;
  g.drawImage(kitten,kx-kw/2,ky-kh/2,kw,kh);
  Object.assign($('#pet').style,{left:kx/10.8+'%',top:ky/14.4+'%',width:size/10.8+'%'});
  g.fillStyle='#1e4336';g.font='italic 50px Georgia,serif';
  lines.forEach((line,i)=>g.fillText(line,540,794+i*65,872));
  g.font='32px Georgia,serif';g.fillStyle='#bd8f3d';g.fillText('✦',540,927);
  const jpeg=c.toDataURL('image/jpeg',.95);
  sheet.alt='Merry Christmas. '+lines.join(' ');
  sheet.src=jpeg;
  $('#download').href=jpeg;
}

async function openCard(item=photos.at(-1)){
  if(card.open)return;
  try{
    await Promise.all([document.fonts.ready,$('#paper').decode(),$('#kitten').decode()]);
    if(card.open)return;
    letterPhoto=item?.img;
    paintCard(winterWishes[wishIndex]);
  }catch{
    notify('贺卡插画加载失败，请稍后再试。');return;
  }
  letterTip.hidden=false;
  letterTip.textContent=cam.hidden?'轻点封蜡，拆开圣诞信':'张掌挥手或轻点封蜡拆信';
  card.showModal();
}
function openLetter(){
  if(!card.open||card.classList.contains('unsealed'))return;
  card.classList.add('unsealed');
  letterTip.textContent=cam.hidden?'摸摸小猫，或左右滑动换祝福':'摸摸小猫 · 挥手换祝福 · 握拳返回';
  $('#pet').focus({preventScroll:true,focusVisible:false});
}
function turnWish(dir=1){
  if(!card.open)return;
  if(!card.classList.contains('unsealed'))return openLetter();
  wishIndex=(wishIndex+Math.sign(dir)+winterWishes.length)%winterWishes.length;
  paintCard(winterWishes[wishIndex]);
  if(!reduced.matches)sheet.animate([
    {transform:'translateX('+dir*12+'%) rotate('+dir*5+'deg)',opacity:.52},
    {transform:'none',opacity:1}
  ],{duration:390,easing:'ease-out'});
}
$('#seal').onclick=openLetter;
$('#next').onclick=()=>turnWish();
$('#pet').onclick=e=>{
  if(swiped&&e?.detail)return;
  paintCard(kittenWishes[kittenIndex]);
  kittenIndex=(kittenIndex+1)%kittenWishes.length;
  if(reduced.matches)return;
  for(let i=0;i<5;i++){
    const heart=document.createElement('i');heart.textContent='♥';
    $('#pet').appendChild(heart);
    heart.animate([
      {transform:'translateY(-60%) scale(.3)',opacity:0},
      {opacity:1,offset:.3},
      {transform:'translate('+(i-2)*95+'%,-450%) rotate('+(i-2)*20+'deg)',opacity:0}
    ],{duration:920,delay:80*i,easing:'ease-out',fill:'both'}).onfinish=()=>heart.remove();
  }
};
$('#note').onpointerdown=e=>{swiped=false;startTouch={x:e.clientX,time:performance.now()}};
$('#note').onpointercancel=()=>{startTouch=null};
$('#note').onpointerup=e=>{
  if(!startTouch)return;
  const dx=startTouch.x-e.clientX;
  swiped=Math.abs(dx)>38;
  if(swiped)turnWish(Math.sign(dx));
  else if(e.target===sheet&&performance.now()-startTouch.time<450)turnWish();
  startTouch=null;
};
card.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')turnWish(e.key==='ArrowLeft'?-1:1);
};
card.onclose=()=>{
  if(card.open)return;
  card.classList.remove('unsealed');
  wishIndex=(wishIndex+1)%winterWishes.length;
  sheet.removeAttribute('src');$('#download').removeAttribute('href');
  letterPhoto=null;startTouch=null;
};
