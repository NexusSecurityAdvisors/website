(function(){'use strict';
var score=0,answered=0,TOTAL=5;
document.addEventListener('click',function(e){
 var c=e.target.closest('.ia-choice');if(!c||c.disabled)return;
 var q=c.closest('.ia-q'),good=c.getAttribute('data-good')==='1';
 [].forEach.call(q.querySelectorAll('.ia-choice'),function(b){b.disabled=true;if(b.getAttribute('data-good')==='1')b.classList.add('good')});
 if(!good)c.classList.add('bad');else score++;
 q.querySelector('.ia-fb').classList.remove('ia-hide');
 answered++;
 if(answered===TOTAL){
  var v=document.getElementById('dr-verdict'),s=document.getElementById('dr-score');
  s.textContent=score+' of '+TOTAL;
  v.querySelector('p.vtext').textContent= score>=4?'Strong instincts. The gap between instinct and muscle memory is rehearsal - that’s what a facilitated tabletop builds.':
   score>=2?'Mixed - which is exactly where most leadership teams land before their first exercise. Every miss above costs real hours in a real incident.':
   'These five decisions arrive in the first hour, before coffee. A two-hour tabletop means your team never makes them for the first time during the real thing.';
  v.classList.remove('ia-hide');v.scrollIntoView({behavior:'smooth',block:'center'});
  (window.__nsaq=window.__nsaq||[]).push(['drill_completed',{score:score}]);
 }
});})();
