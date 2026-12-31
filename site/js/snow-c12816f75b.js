/* Falling snow that settles, can be swept aside and takes snowball hits. Plain Canvas 2D, no dependencies.
   The page passes every site-specific setting to NexusSnow(host, options); see home-motion for the home page's.
   Settled snow is a height map per ledge (one height every STEP pixels), so the cost does not grow as it piles up. */
window.NexusSnow=function(host,o){
'use strict';
var STEP=4,FRAME=30,phone=window.matchMedia('(max-width:'+o.phoneWidth+'px)'),still=window.matchMedia('(prefers-reduced-motion: reduce)');
var cv=document.createElement('canvas'),g=cv.getContext&&cv.getContext('2d');
if(!g||still.matches) return null;
var W=0,H=0,ledges=[],flakes=[],bits=[],balls=[],marks=[],words=[],seen=true,paused=false,raf=0,last=0,gone=false,down=null,old=null;
function rnd(a,b){return a+Math.random()*(b-a);}

/* Controls */
var bar=document.createElement('div'),pauseB=button('Pause snow',function(){paused=!paused;pauseB.textContent=paused?'Play snow':'Pause snow';wake();});
cv.className='snow';cv.setAttribute('aria-hidden','true');
bar.className='snowbar';bar.setAttribute('role','group');bar.setAttribute('aria-label','Snow');
bar.appendChild(pauseB);
bar.appendChild(button('Clear snow',function(){ledges.forEach(function(l){l.h.fill(0);});bits=[];marks=[];draw();}));
bar.appendChild(button('Turn off',function(){
  try{sessionStorage.setItem(o.offKey,'1');}catch(e){}
  host.tabIndex=-1;host.focus({preventScroll:true});stop();}));
function button(text,fn){var b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',fn);return b;}

/* Layout: find the ledges, and how deep snow may get on each before it reaches what is above it. */
function measure(){
  var box=host.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2),cap=phone.matches?o.depth.phone:o.depth.desktop,prev=ledges;
  if(!box.width) return;
  if(box.width!==W||box.height!==H){W=box.width;H=box.height;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  g.setTransform(cv.width/W,0,0,cv.height/H,0,0);
  function rects(sel){return [].map.call(document.querySelectorAll(sel),function(e){return e.getBoundingClientRect();}).filter(function(r){return r.width;});}
  var above=rects(o.keepClear),spots=rects(o.ledges).map(function(r){return {x:r.left-box.left,y:r.top-box.top,w:r.width};});
  spots.push({x:0,y:H,w:W});
  ledges=spots.filter(function(s){return s.y>0&&s.y<=H;}).map(function(s,k){
    var n=Math.max(2,Math.ceil(s.w/STEP)+1),room=cap,h=new Float32Array(n),p=prev[k],i;
    above.forEach(function(r){var b=r.bottom-box.top,l=r.left-box.left;
      if(b<=s.y+1&&l<s.x+s.w&&l+r.width>s.x) room=Math.min(room,s.y-b-4);});
    if(p&&prev.length===spots.length) for(i=0;i<n;i++) h[i]=Math.min(room,p.h[Math.round(i*(p.h.length-1)/(n-1))]);
    return {x:s.x,y:s.y,w:s.w,h:h,cap:Math.max(0,room),floor:s.y===H};});
  words=above.map(function(r){return [r.left-box.left-4,r.top-box.top-4,r.right-box.left+4,r.bottom-box.top+4];});
  var want=phone.matches?o.flakes.phone:o.flakes.desktop;
  while(flakes.length<want) flakes.push(flake({},true));
  flakes.length=want;
  if(!raf) draw();
}
function flake(f,first){f.r=Math.random()<.2?rnd(2.2,3.2):rnd(.9,2);f.x=rnd(-20,W+20);f.y=first?rnd(-H,0):rnd(-30,-4);
  f.v=22+f.r*rnd(12,20);f.d=rnd(-8,8);f.a=rnd(0,6.28);return f;}

/* Height maps */
function limit(l,i){if(l.floor)return l.cap;var e=Math.min(i,l.h.length-1-i)*STEP;return e>=28?l.cap:l.cap*Math.sqrt(Math.max(0,e)/28);}
function depth(l,x){return l.h[Math.max(0,Math.min(l.h.length-1,Math.round((x-l.x)/STEP)))];}
function add(l,x,area){var i=Math.round((x-l.x)/STEP),k,j,share=[.1,.2,.4,.2,.1];
  for(k=0;k<5;k++){j=i+k-2;if(j>=0&&j<l.h.length)l.h[j]=Math.min(limit(l,j),l.h[j]+area*share[k]/STEP);}}
function slump(l){for(var h=l.h,i=0,d,m;i<h.length-1;i++){d=h[i]-h[i+1];if(Math.abs(d)>2.4){m=(Math.abs(d)-2.4)*.25*(d>0?1:-1);h[i]-=m;h[i+1]+=m;}}}
function hit(x,y0,y1){for(var i=0,l;i<ledges.length;i++){l=ledges[i];if(x>=l.x&&x<=l.x+l.w){var top=l.y-depth(l,x);if(y0<=top+1&&y1>=top)return l;}}return null;}
function puff(x,y,n,s){while(n--&&bits.length<90)bits.push({x:x+rnd(-4,4),y:y+rnd(-4,2),vx:rnd(-s,s),vy:rnd(-s,-s*.1),r:rnd(1,2.8)});}

/* Sweeping: the pointer pushes snow ahead of it; what reaches the end of a ledge falls off. */
function sweep(x,y){
  if(old&&!paused){var dx=x-old.x,dir=dx<0?-1:1,far=Math.min(Math.abs(dx),160);
    if(far>.5) ledges.forEach(function(l){
      var a=Math.max(l.x,Math.min(old.x,x)-12),b=Math.min(l.x+l.w,Math.max(old.x,x)+12),i,took=0;
      if(b<=a||y<l.y-l.cap-14||y>l.y+14) return;
      for(i=Math.ceil((a-l.x)/STEP);i<=Math.floor((b-l.x)/STEP);i++){var keep=Math.max(0,l.y-y-8),h=l.h[i];
        if(h>keep){took+=(h-keep)*STEP;l.h[i]=keep;}}
      if(took<1) return;
      var to=x+dir*18;
      if(to<l.x||to>l.x+l.w) puff(dir<0?l.x-3:l.x+l.w+3,l.y-4,Math.min(8,1+took/30|0),50);
      else {for(i=0;i<4;i++)add(l,to+dir*i*7,took*.22);if(took>40)puff(to,l.y-depth(l,to),2,40);}
    });}
  old={x:x,y:y};
}
function at(e){var b=host.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};}
function move(e){var p=at(e.touches?e.touches[0]:e);sweep(p.x,p.y);}
function press(e){down={x:e.clientX,y:e.clientY};}
function leave(){old=null;}

/* Snowballs: a click or tap on the hero that is not on a control, a drag or a text selection. */
function toss(e){
  var s=window.getSelection&&String(window.getSelection());
  if(paused||e.defaultPrevented||e.button||s||balls.length>5||e.target.closest('a,button,input,select,textarea,label,summary,[role="button"],[contenteditable]')) return;
  if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8) return;
  var p=at(e),x0=Math.max(20,Math.min(W-20,p.x+(p.x<W/2?1:-1)*rnd(120,220))),t=.55;
  balls.push({x:x0,y:H+10,vx:(p.x-x0)/t,vy:(p.y-H-10)/t-450*t,t:t});
}
function burst(b){puff(b.x,b.y,14,130);marks.push({x:b.x,y:b.y,life:1});if(marks.length>6)marks.shift();
  ledges.forEach(function(l){if(b.x<l.x-20||b.x>l.x+l.w+20||b.y<l.y-l.cap-26||b.y>l.y+12)return;
    var lost=0;for(var i=0;i<l.h.length;i++){var d=Math.abs(l.x+i*STEP-b.x);if(d<26){var c=l.h[i]*.85*Math.sqrt(1-d*d/676);l.h[i]-=c;lost+=c*STEP;}}
    add(l,b.x-32,lost*.3);add(l,b.x+32,lost*.3);puff(b.x,l.y-6,Math.min(14,lost/20|0),110);});}

function step(dt){
  var i,f,l,y;
  for(i=0;i<flakes.length;i++){f=flakes[i];y=f.y;f.a+=dt*1.3;f.x+=(f.d+Math.sin(f.a)*14)*dt;f.y+=f.v*dt;
    if((l=hit(f.x,y,f.y))){add(l,f.x,f.r*f.r*9);flake(f);}else if(f.y>H+6||f.x<-30||f.x>W+30)flake(f);}
  bits=bits.filter(function(b){var y=b.y;b.vy+=520*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;var l=b.vy>0&&hit(b.x,y,b.y);if(l)add(l,b.x,b.r*b.r*5);return !l&&b.y<H+8;});
  balls=balls.filter(function(b){b.t-=dt;b.vy+=900*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.t<=0){burst(b);return false;}return true;});
  marks=marks.filter(function(m){return (m.life-=dt/2.2)>0;});
  ledges.forEach(slump);
}
function quiet(f){return words.some(function(r){return f.x>r[0]&&f.x<r[2]&&f.y>r[1]&&f.y<r[3];});}
function dots(list){g.beginPath();list.forEach(function(p){g.moveTo(p.x+p.r,p.y);g.arc(p.x,p.y,p.r,0,6.283);});g.fill();}
function draw(){
  g.clearRect(0,0,W,H);
  // Flakes behind words are kept faint so the text stays easy to read.
  var faint=[],clear=[];flakes.forEach(function(f){(quiet(f)?faint:clear).push(f);});
  g.fillStyle='rgba(226,236,248,.72)';dots(clear);g.fillStyle='rgba(226,236,248,.16)';dots(faint);
  ledges.forEach(function(l){var n=l.h.length,i,x,top=0;for(i=0;i<n;i++)top=Math.max(top,l.h[i]);if(top<.4)return;
    var c=g.createLinearGradient(0,l.y-top,0,l.y);c.addColorStop(0,'#F7FAFE');c.addColorStop(1,'#B9C9DC');g.fillStyle=c;
    g.beginPath();g.moveTo(l.x+8,l.y+1);g.quadraticCurveTo(l.x+1,l.y+1,l.x,l.y+5);g.lineTo(l.x,l.y-l.h[0]);
    for(i=1;i<n-1;i++){x=l.x+i*STEP;g.quadraticCurveTo(x,l.y-l.h[i],x+STEP/2,l.y-(l.h[i]+l.h[i+1])/2);}
    g.lineTo(l.x+l.w,l.y-l.h[n-1]);g.lineTo(l.x+l.w,l.y+5);g.quadraticCurveTo(l.x+l.w-1,l.y+1,l.x+l.w-8,l.y+1);g.closePath();g.fill();});
  marks.forEach(function(m){g.fillStyle='rgba(235,242,250,'+(.4*m.life).toFixed(3)+')';dots([{x:m.x,y:m.y,r:9},{x:m.x-9,y:m.y+4,r:4},{x:m.x+8,y:m.y-5,r:5},{x:m.x+3,y:m.y+10,r:3}]);});
  g.fillStyle='#EEF4FB';dots(bits);
  g.fillStyle='#FFFFFF';dots(balls.map(function(b){return {x:b.x,y:b.y,r:7};}));
}
function tick(now){raf=0;if(!running())return;raf=requestAnimationFrame(tick);if(now-last<FRAME)return;
  var dt=Math.min(.06,(now-last)/1000);last=now;step(dt);draw();}
function running(){return !gone&&seen&&!paused&&!document.hidden;}
function wake(){if(!raf&&running()){last=performance.now();raf=requestAnimationFrame(tick);}}

/* Start and stop */
var io=window.IntersectionObserver&&new IntersectionObserver(function(es){seen=es[es.length-1].isIntersecting;wake();}),ro=window.ResizeObserver&&new ResizeObserver(measure);
var events=[['pointerdown',press],['pointermove',move],['touchmove',move],['pointerleave',leave],['touchend',leave],['click',toss]];
function calm(){if(still.matches)stop();}
function stop(){gone=true;cancelAnimationFrame(raf);if(io)io.disconnect();if(ro)ro.disconnect();
  events.forEach(function(e){host.removeEventListener(e[0],e[1]);});document.removeEventListener('visibilitychange',wake);
  if(still.removeEventListener)still.removeEventListener('change',calm);cv.remove();bar.remove();}
host.appendChild(cv);host.appendChild(bar);
events.forEach(function(e){host.addEventListener(e[0],e[1],{passive:true});});
document.addEventListener('visibilitychange',wake);if(still.addEventListener)still.addEventListener('change',calm);
if(io)io.observe(host);if(ro)ro.observe(host);measure();wake();
return {stop:stop,state:function(){return {running:!!raf,flakes:flakes.length,balls:balls.length,depth:ledges.map(function(l){return {max:Math.max.apply(null,l.h),cap:l.cap,x:l.x,y:l.y,w:l.w};})};}};
};
