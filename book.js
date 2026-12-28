'use strict';
const $=s=>document.querySelector(s);
const stage=$('#stage'),book=$('#book'),sheets=$('#sheets'),reader=$('#reader'),large=$('#large'),photo=$('#photo');
const names=['الغلاف','قائمة المطعم','قائمة السينما','باقات السهرة','باقات الطلاب','الفهرس'];
const src=['','Main','Cinema','Evening','Student',''];
const ids=['cover','main','cinema','evening','student','index'];
let wide,position=1,pick=1,turn=null,drag=null,frame=0,pw,ph;
const cache=new Map(), pointers=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function preload(n){
 if(!src[n]||cache.has(n))return;
 const a=new Image();a.decoding='async';a.src=src[n]+'.webp';cache.set(n,a);
}
function leaf(n,right){
 const p=document.createElement('section');
 p.className='page'+(right?' right':'');p.dataset.id=n;
 p.setAttribute('aria-label',names[n]);
 if(n===0||n===5){
  p.append($('#cover').content.cloneNode(true));
  if(n===5){
   const f=p.firstElementChild;f.classList.add('index');
   f.querySelector('.emblem').remove();f.querySelector('.caption').remove();
   const logo=new Image();logo.src='logo.webp';logo.alt='Frame & Dine';logo.draggable=false;f.append(logo);
   for(let i=1;i<5;i++){const b=document.createElement('button');b.dataset.go=i;b.innerHTML=names[i]+'<span>'+String(i).padStart(2,'0')+'</span>';f.append(b)}
  }
 }else{
  preload(n);const a=cache.get(n).cloneNode();a.className='original';a.alt=names[n];a.draggable=false;p.append(a);
 }
 const shade=document.createElement('div');shade.className='shade';p.append(shade);
 return p;
}
const base=n=>wide?Math.floor(n/2)*2:n;
const step=()=>wide?2:1;
const last=()=>wide?4:5;
function visible(n){return base(n)===position}
function draw(){
 sheets.replaceChildren(leaf(position,wide));if(wide)sheets.append(leaf(position+1,false));
 $('#prev').disabled=position===0;$('#next').disabled=position===last();
 $('#zoom').disabled=!src[pick];
 for(const b of document.querySelectorAll('nav button,#dots button')){
  if(visible(Number(b.dataset.go)))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
 }
 $('#where').textContent=wide?['قائمة المطعم','السينما والسهرة','باقات الطلاب'][position/2]:names[position];
 const dots=$('#dots');dots.replaceChildren();
 for(let i=0;i<=last();i+=step()){
  const b=document.createElement('button');b.dataset.go=wide&&i===0?1:i;
  b.setAttribute('aria-label',wide?[names[i],names[i+1]].join(' و '):names[i]);if(i===position)b.setAttribute('aria-current','page');dots.append(b)
 }
 const pos=position,delta=step();
 setTimeout(()=>{if(pos===position){preload(pos-1);preload(pos+delta)}},140);
}
function normal(n){return wide?(n===0?1:Math.min(n,4)):n}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight;
 if(!w||!h)return;
 cancelAnimationFrame(frame);turn=drag=null;pointers.clear();
 wide=w>=720&&w/h>1.08;
 position=base(pick);pick=normal(pick);
 pw=Math.floor(Math.min((w-(wide?75:32))/step(),(h-(wide?46:30))*.66));ph=Math.floor(pw/.66);
 book.classList.toggle('single',!wide);
 book.style.width=pw*step()+'px';book.style.height=ph+'px';
 book.style.perspective=pw*4.7+'px';draw();
 if(reader.open)resetZoom();
}
new ResizeObserver(resize).observe(stage);
function setPage(n){pick=normal(n);position=base(n);draw();history.replaceState(null,'','#'+ids[pick]);}
function start(n){
 if(turn||n<0||n>5||visible(n))return false;
 const dest=base(n),forward=dest>position,side=forward?1:0;
 let front,back,below;
 if(wide){
  front=sheets.children[side];
  below=leaf(dest+side,!side);
  back=leaf(dest+1-side,!!side);
  sheets.prepend(below);sheets.append(back);
 }else{
  front=sheets.firstChild;back=leaf(dest,false);sheets.prepend(back);
  front.style.transformOrigin=forward?'100% 50%':'0% 50%';
  back.style.transformOrigin=forward?'0% 50%':'100% 50%';
 }
 turn={n,front,back,below,sign:forward?-1:1,value:0};
 paint(0);return true
}
function paint(t){
 const {front,back,below,sign}=turn;turn.value=t;
 const a=t*180,curve=Math.sin(t*Math.PI);
 front.style.transform='rotateY('+a*sign+'deg) skewY('+(-sign*curve*1.6)+'deg)';
 back.style.transform='rotateY('+((a-180)*sign)+'deg) skewY('+(sign*curve*1.6)+'deg)';
 if(!wide){
  if(sign<0){
   front.style.transform='rotateY('+(-100*t)+'deg)';
   back.style.transform='translateZ(-1px)';
   back.style.visibility='visible';
  }else{
   sheets.append(back);
   front.style.transform='translateZ(-1px)';
   back.style.transformOrigin='100% 50%';
   back.style.transform='rotateY('+(-100*(1-t))+'deg)';
  }
 }
 front.lastElementChild.style.opacity=curve*.76;
 back.lastElementChild.style.opacity=curve*.72;
 if(below)below.lastElementChild.style.opacity=(1-t)*.65;
}
function finish(commit=true){
 if(!turn)return;
 const from=turn.value,to=commit?1:0,then=performance.now(),duration=reduced.matches?0:Math.max(150,610*Math.abs(to-from));
 function tick(now){
  const t=duration?Math.min(1,(now-then)/duration):1;
  paint(from+(to-from)*(.5-.5*Math.cos(t*Math.PI)));
  if(t<1)frame=requestAnimationFrame(tick);
  else {const n=turn.n;turn=null;if(commit)setPage(n);else draw()}
 }
 frame=requestAnimationFrame(tick);
}
function go(n,read=false){
 if(turn||n<0||n>5)return;
 if(visible(n)){if(read&&src[n])openZoom(n);else setPage(n);return}
 if(start(n))finish()
}
function advance(sign){go(position+sign*step())}
$('#prev').onclick=()=>advance(-1);$('#next').onclick=()=>advance(1);
document.addEventListener('click',e=>{
 const link=e.target.closest('[data-go]');if(!link)return;
 const n=Number(link.dataset.go);
 if(n===0&&wide&&position===0)return;
 go(n,!!link.closest('nav'));
});
function pt(e){return {x:e.clientX,y:e.clientY}}
function pair(){
 const [a,b]=Array.from(pointers.values());
 return {d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2}
}
function down(e){
 if(e.button!==0||e.target.closest('button')||(turn&&!drag))return;
 e.currentTarget.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pt(e));
 if(reader.open){zoomAnchor();return}
 if(pointers.size>=2){
  const n=drag?.n;drag=null;
  if(turn){turn=null;draw()}
  if(src[n]){openZoom(n,true);zoomAnchor()}
  return;
 }
 const el=e.target.closest('.page');if(!el)return;
 drag={...pt(e),n:+el.dataset.id,time:performance.now(),dir:0}
}
function move(e){
 if(!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,pt(e));
 if(reader.open){moveZoom();return}
 if(!drag||pointers.size!==1)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.dir&&Math.abs(dx)>7&&Math.abs(dx)>Math.abs(dy)){
  drag.dir=Math.sign(dx);start(position+drag.dir*step());
 }
 if(turn)paint(Math.max(0,Math.min(.999,dx*drag.dir/(pw*(wide?1.3:1)))))
}
function up(e){
 if(!pointers.delete(e.pointerId))return;
 if(reader.open){zoomAnchor();return}
 if(!drag)return;
 const {x,y,n,time,dir}=drag;drag=null;
 const dx=e.clientX-x,dy=e.clientY-y;
 if(turn){finish(e.type!=='pointercancel'&&dir*dx>Math.min(pw*.26,Math.max(32,(performance.now()-time)*.28)));return}
 if(e.type!=='pointercancel'&&Math.hypot(dx,dy)<8){
  if(n===0)advance(1);else if(src[n])openZoom(n)
 }
}
for(const el of [book,large]){
 el.onpointerdown=down;el.onpointermove=move;el.onpointerup=el.onpointercancel=up;
 el.ondragstart=e=>e.preventDefault();
}
let scale=1,xx=0,yy=0,bw,bh,anchor=null;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function applyZoom(){
 const W=large.clientWidth,H=large.clientHeight,w=bw*scale,h=bh*scale;
 xx=w<W?(W-w)/2:clamp(xx,W-w,0);yy=h<H?(H-h)/2:clamp(yy,H-h,0);
 photo.style.transform='translate3d('+xx+'px,'+yy+'px,0) scale('+scale+')';
 $('#ratio').textContent=Math.round(scale*100)+'%';
 $('#in').disabled=scale>=6;$('#out').disabled=scale<=1;
}
function resetZoom(fit=false){
 const aspect=pick===2?530/2048:pick===1?960/2048:1290/2048;
 const W=large.clientWidth,H=large.clientHeight;
 bw=Math.min(W,H*aspect);bh=bw/aspect;photo.style.width=bw+'px';photo.style.height=bh+'px';
 scale=fit?1:clamp(Math.min(W,Math.max(690,H*.88))/bw,1,5);
 if(!fit&&scale<1.1)scale=1.65;
 xx=(W-bw*scale)/2;yy=0;applyZoom()
}
function openZoom(n,pinch=false){
 if(!src[n]||turn)return;pick=n;preload(n);
 photo.src=cache.get(n).src;photo.alt=names[n];$('#which').textContent=names[n];
 reader.showModal();resetZoom(pinch);
}
function zoomAnchor(){
 if(!pointers.size){anchor=null;return}
 const a=pointers.size>=2?pair():[...pointers.values()][0];
 anchor={...a,scale,xx,yy}
}
function moveZoom(){
 if(!anchor)return;
 if(pointers.size===1){
 const p=[...pointers.values()][0];xx=anchor.xx+p.x-anchor.x;yy=anchor.yy+p.y-anchor.y
 }else{
 const a=pair();scale=clamp(anchor.scale*a.d/anchor.d,1,6);
 const z=scale/anchor.scale,top=large.getBoundingClientRect().top;
 xx=a.x-(anchor.x-anchor.xx)*z;yy=a.y-top-(anchor.y-top-anchor.yy)*z;
 }
 applyZoom()
}
function zoomBy(f,x=large.clientWidth/2,y=large.clientHeight/2){
 const old=scale;scale=clamp(scale*f,1,6);xx=x-(x-xx)*scale/old;yy=y-(y-yy)*scale/old;applyZoom()
}
$('#zoom').onclick=()=>openZoom(pick);
$('#hide').onclick=()=>reader.close();
reader.onclose=()=>{pointers.clear();anchor=drag=null;draw()};
$('#ratio').onclick=()=>resetZoom(scale>1);
$('#in').onclick=()=>zoomBy(1.35);$('#out').onclick=()=>zoomBy(1/1.35);
large.ondblclick=e=>scale>1?resetZoom(true):zoomBy(2,e.clientX,e.clientY-large.getBoundingClientRect().top);
large.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey)zoomBy(Math.exp(-e.deltaY*.01),e.clientX,e.clientY-large.getBoundingClientRect().top);else{yy-=e.deltaY;xx-=e.deltaX;applyZoom()}},{passive:false});
let fallback=false;
const fs=$('#fullscreen');
function fsLabel(){
 const f=!!document.fullscreenElement||fallback;
 fs.querySelector('use').setAttribute('href',f?'#exit':'#full');
 fs.title=f?'الخروج من ملء الشاشة':'ملء الشاشة';fs.setAttribute('aria-label',fs.title)
}
document.addEventListener('fullscreenchange',fsLabel);
fs.onclick=async()=>{
 if(document.fullscreenElement)return document.exitFullscreen();
 if(document.fullscreenEnabled&&!fallback)try{await document.documentElement.requestFullscreen();return}catch{}
 fallback=!fallback;document.body.classList.toggle('immersive',fallback);fsLabel();
}
document.addEventListener('keydown',e=>{
 if(reader.open){
 if(e.key==='+'||e.key==='=')zoomBy(1.3);
 if(e.key==='-')zoomBy(1/1.3);
 if(e.key.startsWith('Arrow')){e.preventDefault();yy+=e.key==='ArrowUp'?110:e.key==='ArrowDown'?-110:0;xx+=e.key==='ArrowLeft'?110:e.key==='ArrowRight'?-110:0;applyZoom()}
 return
 }
 if(e.key==='Escape'&&fallback)fs.click();
 if(e.key==='ArrowLeft'||e.key==='PageDown')advance(1);
 if(e.key==='ArrowRight'||e.key==='PageUp')advance(-1);
 if(e.key==='Home')go(0);if(e.key==='End')go(4)
});
function initial(){let n=ids.indexOf(location.hash.slice(1));pick=n<0?1:n;resize()}
window.onhashchange=initial;initial();
