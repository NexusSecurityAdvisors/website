// "A typical first 90 days": the line fills to a point 65% down the screen and lights each step as it gets there.
// It follows the scroll both ways. Without this script, or with reduced motion, the list shows as finished.
(function(){
 var ol=document.querySelector('#nsa .tl90');
 if(!ol||!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 var bar=document.createElement('li'),steps=[].slice.call(ol.children),queued=false;
 bar.className='fill';bar.setAttribute('aria-hidden','true');
 ol.appendChild(bar);ol.classList.add('live');
 function paint(){queued=false;
  var r=ol.getBoundingClientRect(),y=Math.max(0,Math.min(r.height,innerHeight*.65-r.top)),tops=steps.map(function(s){return s.offsetTop+20;});
  bar.style.transform='scaleY('+(r.height?y/r.height:1)+')';
  steps.forEach(function(s,i){s.classList.toggle('on',y>=tops[i]);});}
 function ask(){if(!queued){queued=true;requestAnimationFrame(paint);}}
 new IntersectionObserver(function(es){var v=es[es.length-1].isIntersecting;
  window[v?'addEventListener':'removeEventListener']('scroll',ask,{passive:true});ask();}).observe(ol);
 window.addEventListener('resize',ask);
})();
