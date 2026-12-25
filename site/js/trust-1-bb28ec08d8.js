(function(){
 var root=document.getElementById('nsa');if(!root)return;root.classList.add('js');
 var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 var prog=root.querySelector('.prog'),top=root.querySelector('.totop');
 function onScroll(){var d=document.documentElement,max=d.scrollHeight-d.clientHeight,y=window.pageYOffset||d.scrollTop;if(prog)prog.style.width=(max>0?y/max*100:0)+'%';if(top)top.classList.toggle('on',y>700);}
 function later(f){requestAnimationFrame(function(){setTimeout(f,0);});} // after first paint, so reading sizes forces no layout
 window.addEventListener('scroll',onScroll,{passive:true});later(onScroll);
 root.addEventListener('pointermove',function(e){var t=e.target.closest&&e.target.closest('.spot');if(!t)return;var r=t.getBoundingClientRect();t.style.setProperty('--mx',(e.clientX-r.left)+'px');t.style.setProperty('--my',(e.clientY-r.top)+'px');});

 var c=document.getElementById('net');if(c&&c.getContext){
 var x=c.getContext('2d'),W,H,pts=[],dpr=Math.min(window.devicePixelRatio||1,2),run=true;
 function size(){var r=c.getBoundingClientRect();W=r.width;H=r.height;c.width=W*dpr;c.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);var n=Math.round(Math.min(90,Math.max(30,W*H/9000)));pts=[];for(var i=0;i<n;i++)pts.push({x:W*(.3+Math.random()*.7),y:Math.random()*H,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,r:Math.random()*1.5+.6});}
 // Motion stops 5 s after load (WCAG 2.2.2), which also frees the main thread.
 function moving(){return !reduce&&performance.now()<5000;}
 // Lines are grouped into 8 opacity bands, one stroke per band: hundreds of strokes a frame kept phones busy.
 var last=-99; // about 30 frames a second is enough for a slow drift
 function draw(now){if(now&&now-last<30){if(run)requestAnimationFrame(draw);return;}last=now||last;
  x.clearRect(0,0,W,H);var i,j,k,p,q2,d,m=moving(),bands=[[],[],[],[],[],[],[],[]];
  if(m)for(i=0;i<pts.length;i++){p=pts[i];p.x+=2*p.vx;p.y+=2*p.vy;if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;}
  for(i=0;i<pts.length;i++)for(j=i+1;j<pts.length;j++){p=pts[i];q2=pts[j];d=Math.hypot(p.x-q2.x,p.y-q2.y);if(d<140)bands[Math.min(7,Math.floor(8*(1-d/140)))].push(p,q2);}
  x.lineWidth=.7;for(k=0;k<8;k++){x.strokeStyle='rgba(43,155,244,'+(0.6*(k+.5)/8).toFixed(3)+')';x.beginPath();for(i=0;i<bands[k].length;i+=2){x.moveTo(bands[k][i].x,bands[k][i].y);x.lineTo(bands[k][i+1].x,bands[k][i+1].y);}x.stroke();}
  x.fillStyle='rgba(220,236,255,.9)';x.beginPath();for(i=0;i<pts.length;i++){p=pts[i];x.moveTo(p.x+p.r,p.y);x.arc(p.x,p.y,p.r,0,6.283);}x.fill();
  if(run&&m)requestAnimationFrame(draw);}
 c.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:.7';later(function(){size();draw();});window.addEventListener('resize',function(){size();if(!run||!moving())draw();});
 if('IntersectionObserver' in window){new IntersectionObserver(function(es){var v=es[0].isIntersecting;if(v&&!run){run=true;if(moving())requestAnimationFrame(draw);}run=v;}).observe(c.parentNode);}}
})();
