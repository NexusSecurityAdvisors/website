(function(){'use strict';
var score=0,answered=0,TOTAL=5;
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Results are words as well as colors, and focus moves to the explanation so a screen reader reads it.
function mark(b,txt){b.insertBefore(document.createTextNode(txt),b.firstChild);}
document.addEventListener('click',function(e){
 var c=e.target.closest('.ia-choice');if(!c||c.getAttribute('aria-disabled')==='true')return;
 var q=c.closest('.ia-q'),good=c.getAttribute('data-good')==='1';
 [].forEach.call(q.querySelectorAll('.ia-choice'),function(b){b.setAttribute('aria-disabled','true');if(b.getAttribute('data-good')==='1'){b.classList.add('good');mark(b,'✓ Best choice: ');}});
 if(!good){c.classList.add('bad');mark(c,'✗ Your pick: ');}else score++;
 var fb=q.querySelector('.ia-fb');fb.insertBefore(document.createTextNode(good?'Correct. ':'Not the best choice. '),fb.firstChild);
 fb.classList.remove('ia-hide');fb.tabIndex=-1;
 answered++;
 if(answered===TOTAL){
  var v=document.getElementById('dr-verdict'),s=document.getElementById('dr-score');
  s.textContent=score+' of '+TOTAL;
  v.querySelector('p.vtext').textContent= score>=4?'Strong instincts. The gap between instinct and muscle memory is rehearsal, and that’s what a facilitated tabletop builds.':
   score>=2?'Mixed, which is exactly where most leadership teams land before their first exercise. Every miss above costs real hours in a real incident.':
   'These five decisions arrive in the first hour, before coffee. A two-hour tabletop means your team never makes them for the first time during the real thing.';
  v.classList.remove('ia-hide');fb.appendChild(document.createTextNode(' That was the last decision. Your score: '+score+' of '+TOTAL+', explained below.'));
  v.scrollIntoView({behavior:reduce?'auto':'smooth',block:'nearest'});
  (window.__nsaq=window.__nsaq||[]).push(['drill_completed',{score:score}]);
 }
 fb.focus({preventScroll:true});
});})();
