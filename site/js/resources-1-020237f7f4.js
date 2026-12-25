(function(){
 var root=document.getElementById('nsa');if(!root)return;root.classList.add('js');
 var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 var prog=root.querySelector('.prog'),top=root.querySelector('.totop');
 function onScroll(){var d=document.documentElement,max=d.scrollHeight-d.clientHeight,y=window.pageYOffset||d.scrollTop;if(prog)prog.style.width=(max>0?y/max*100:0)+'%';if(top)top.classList.toggle('on',y>700);}
 function later(f){requestAnimationFrame(function(){setTimeout(f,0);});} // after first paint, so reading sizes forces no layout
 window.addEventListener('scroll',onScroll,{passive:true});later(onScroll);
 root.addEventListener('pointermove',function(e){var t=e.target.closest&&e.target.closest('.spot');if(!t)return;var r=t.getBoundingClientRect();t.style.setProperty('--mx',(e.clientX-r.left)+'px');t.style.setProperty('--my',(e.clientY-r.top)+'px');});
 // filter + search (multi-word, keywords, category, role, cost)
 var q=document.getElementById('q'),fcat=document.getElementById('fcat'),frole=document.getElementById('frole'),fcost=document.getElementById('fcost'),secs=[].slice.call(root.querySelectorAll('.rsec')),cnt=document.getElementById('cnt'),empty=document.getElementById('empty');
 var syn={'pentest':'penetration','pen test':'penetration','ai':'ai','ml':'machine learning','llm':'llm','dfir':'forensics','forensic':'forensics','ir':'incident','ctf':'capture the flag','2fa':'multi-factor','mfa':'multi-factor','free':'free'};
 secs.forEach(function(s){var h=s.querySelector('h2');s._h=h?h.textContent.toLowerCase():'';[].forEach.call(s.querySelectorAll('.res'),function(a){a._t=(a.textContent+' '+s._h).toLowerCase();});});
 function apply(){if(!fcat)return;var raw=(q.value||'').trim().toLowerCase(),terms=raw?raw.split(/\s+/):[],cat=fcat.value,role=frole.value,cost=fcost.value,total=0;
  secs.forEach(function(s){var show=0,catOk=cat==='all'||s.getAttribute('data-cat')===cat;
   [].forEach.call(s.querySelectorAll('.res'),function(a){var c=a.getAttribute('data-c')||'free',r=' '+(a.getAttribute('data-r')||'')+' ';
    var ok=catOk&&(role==='all'||r.indexOf(' '+role+' ')>-1)&&(cost==='all'||(cost==='free'?c==='free':c!=='paid'));
    if(ok&&terms.length){ok=terms.every(function(w){if(a._t.indexOf(w)>-1)return true;var s2=syn[w];return !!(s2&&a._t.indexOf(s2)>-1);});}
    a.classList.toggle('hide',!ok);if(ok)show++;});
   s.classList.toggle('hide',show===0);total+=show;});
  cnt.textContent=total+(total===1?' resource':' resources');empty.style.display=total?'none':'block';}
 [fcat,frole,fcost].forEach(function(el){if(el)el.addEventListener('change',function(){apply();if(el===fcat&&fcat.value!=='all'){var t=document.getElementById(fcat.value);if(t)t.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});}});});
 if(q)q.addEventListener('input',apply);
 function fromHash(){var h=(location.hash||'').slice(1);if(!fcat)return;var m=h.match(/^role-([a-z]+)$/);
  if(m&&[].some.call(frole.options,function(o){return o.value===m[1]})){frole.value=m[1];apply();var lib=document.getElementById('lib');if(lib)lib.scrollIntoView({block:'start'});return;}
  if(h==='free'){fcost.value='free';apply();return;}
  if(/^[a-z]{2,20}$/.test(h)&&[].some.call(fcat.options,function(o){return o.value===h})){fcat.value=h;frole.value='all';fcost.value='all';apply();var t=document.getElementById(h);if(t)setTimeout(function(){t.scrollIntoView({block:'start'})},50);}}
 fromHash();window.addEventListener('hashchange',fromHash);apply();
 
 // password checker (client-side only)
 (function(){var pw=document.getElementById('pw');if(!pw)return;
  var fill=document.getElementById('pwfill'),v=document.getElementById('pwv'),tips=document.getElementById('pwtips'),show=document.getElementById('pwshow'),gen=document.getElementById('pwgen');
  var common='password,123456,12345678,123456789,qwerty,abc123,111111,letmein,welcome,monkey,dragon,football,baseball,iloveyou,admin,login,master,sunshine,princess,shadow,superman,trustno1,passw0rd,starwars,whatever,freedom,hello,charlie,secret,summer,winter,spring,autumn,michael,jordan,hunter,ranger,soccer,hockey,killer,batman,cheese,computer,internet,security,changeme,default,qwertyuiop,asdfgh,zxcvbn,1q2w3e,qazwsx,company,nexus'.split(',');
  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function fmt(s){if(s<1)return'instantly';var u=[['years',31536000],['days',86400],['hours',3600],['minutes',60],['seconds',1]];if(s>31536000*1e6)return'more than a million years';for(var i=0;i<u.length;i++){if(s>=u[i][1]){var n=Math.round(s/u[i][1]);return n.toLocaleString()+' '+(n===1?u[i][0].slice(0,-1):u[i][0]);}}return'seconds';}
  var ROWS=['01234567890','abcdefghijklmnopqrstuvwxyz','qwertyuiop','asdfghjkl','zxcvbnm'];ROWS=ROWS.concat(ROWS.map(function(r){return r.split('').reverse().join('');}));
  function unswap(s){return s.replace(/[@4]/g,'a').replace(/3/g,'e').replace(/[1!]/g,'i').replace(/0/g,'o').replace(/[5$]/g,'s').replace(/7/g,'t');}
  // Take out common words (longest first), first as typed, then again with letter swaps undone in what is left.
  function strip(low){low=low.replace(/^(.{3,}?)\1+$/,'$1');var hit=[],cut='\n',words=common.filter(function(w){return w.length>=4;}).sort(function(a,b){return b.length-a.length;});
   function pass(s,view){words.forEach(function(w){var k;while((k=view(s).indexOf(w))>-1){if(hit.indexOf(w)<0)hit.push(w);s=s.slice(0,k)+cut+s.slice(k+w.length);}});return s;}
   var s=pass(low,function(x){return x;});s=pass(s,unswap);return{hit:hit,rest:s.split(cut).join('')};}
  // A run (1234, qwer, aaaa) or a repeated chunk is one guess, so it counts as one character or one chunk.
  function squash(s){s=s.replace(/(.{3,}?)\1+/g,'$1').replace(/(.{2})\1{2,}/g,'$1').replace(/(.)\1{2,}/g,'$1');
   var o='',i=0;while(i<s.length){var n=1;ROWS.forEach(function(r){var k=r.indexOf(s[i]),m=1;if(k<0)return;while(i+m<s.length&&k+m<r.length&&s[i+m]===r[k+m])m++;if(m>n)n=m;});o+=s[i];i+=n>=4?n:1;}return o;}
  function score(p){var L=p.length,pool=0,t=[];
   if(/[a-z]/.test(p))pool+=26;if(/[A-Z]/.test(p))pool+=26;if(/[0-9]/.test(p))pool+=10;if(/[^A-Za-z0-9]/.test(p))pool+=33;
   var bits=L*Math.log2(Math.max(pool,1)),low=p.toLowerCase(),pen=0;
   var red=strip(low),hit=red.hit,rest=red.rest,only=hit.length&&!/[a-z]/.test(rest);
   if(hit.length){var restBits=squash(rest).length*Math.log2(Math.max(pool,1));bits=Math.min(bits,hit.length*12+restBits);
     if(only)bits=Math.min(bits,44);
     t.push('Contains common password words ("'+hit.slice(0,3).map(esc).join('", "')+'"), even with letter swaps. Attackers try these first.');}
   else bits=Math.min(bits,squash(low).length*Math.log2(Math.max(pool,1)));
   var dbl=/^(.{3,})\1+$/.exec(p);if(dbl)t.push('Repeating the same chunk adds almost no strength.');
   if(/(.)\1{2,}/.test(p)){pen+=8;t.push('Avoid repeated characters like "aaa".');}
   if(/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/i.test(p)){pen+=10;t.push('Avoid sequences like "1234", "abcd", or keyboard runs.');}
   if(/(19|20)\d{2}/.test(p)){pen+=6;t.push('Years are easy to guess; avoid birth years or the current year.');}
   if(/^[A-Z][a-z]+\d+[!@#$%^&*]?$/.test(p)){pen+=10;t.push('"Word + numbers + symbol" is the first pattern attackers try.');}
   // Mostly words: count each word as one guess and only the odd pieces by character.
   var wp=p.trim().split(/[\s\-_.,]+/).filter(Boolean),wordy=/^\d{0,4}([A-Z]?[a-z]+|[A-Z]+|[a-z][A-Z][a-z]+)\d*[^A-Za-z0-9]*$/,words=wp.filter(function(w){return wordy.test(w);}).length;
   if(wp.length>=3&&words*2>wp.length){var sum=0;wp.forEach(function(w){sum+=wordy.test(w)?12+Math.min(12,w.replace(/[A-Za-z]/g,'').length*3.4):w.length*(/^\d+$/.test(w)?3.4:Math.log2(pool));});
     bits=Math.min(bits,sum);t.push('Passphrases are estimated by word count (about 12 bits per randomly chosen word), since attackers guess whole words.');}
   bits=Math.min(128,Math.max(0,bits-pen));
   if(L<15)t.unshift('Use at least 15 characters (NIST SP 800-63B-4), or 8 or more only with MFA turned on. Length beats complexity.');
   if(L>=15&&!hit.length)t.push('Good length. A random passphrase of four to six unrelated words is easy to remember and strong.');
   t.push('Use a different password for every account and keep them in a password manager.');
   t.push('Turn on MFA or a passkey wherever you can.');
   return{bits:bits,tips:t};}
  function run(){var p=pw.value;if(!p){fill.style.width='0';v.textContent='Enter a password to see an estimate.';tips.innerHTML='';return;}
   var r=score(p),b=r.bits,g=Math.pow(2,b)/2,off=g/1e10,lvl,col,pct=Math.min(100,b/100*100);
   if(b<28){lvl='Very weak';col='#e5484d';}else if(b<45){lvl='Weak';col='#f08c3a';}else if(b<60){lvl='Fair';col='#e8c547';}else if(b<80){lvl='Strong';col='#3fb950';}else{lvl='Very strong';col='#2B9BF4';}
   fill.style.width=Math.max(6,pct)+'%';fill.style.background=col;
   v.textContent=lvl+' • about '+Math.round(b)+' bits • estimated offline crack time: '+fmt(off);
   tips.innerHTML=r.tips.map(function(x){return'<li>'+x+'</li>';}).join('');}
  pw.addEventListener('input',run);
  show.addEventListener('click',function(){var on=pw.type==='password';pw.type=on?'text':'password';show.textContent=on?'Hide':'Show';show.setAttribute('aria-pressed',on?'true':'false');});
  gen.addEventListener('click',function(){var cs='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*-_=+?',a=new Uint32Array(20),o='';(window.crypto||window.msCrypto).getRandomValues(a);for(var i=0;i<20;i++)o+=cs[a[i]%cs.length];pw.value=o;pw.type='text';show.textContent='Hide';show.setAttribute('aria-pressed','true');run();});
  window.addEventListener('pagehide',function(){pw.value='';});
 })();

 // canvas
 var c=document.getElementById('net');if(!c||!c.getContext)return;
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
 if('IntersectionObserver' in window){new IntersectionObserver(function(es){var v=es[0].isIntersecting;if(v&&!run){run=true;if(moving())requestAnimationFrame(draw);}run=v;}).observe(c.parentNode);}
})();
