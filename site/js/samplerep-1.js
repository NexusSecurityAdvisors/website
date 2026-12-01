(function(){'use strict';
var steps=[].slice.call(document.querySelectorAll('.ia-step')),dots=[].slice.call(document.querySelectorAll('.ia-dots i')),i=0;
function show(n){i=Math.max(0,Math.min(steps.length-1,n));steps.forEach(function(s,k){s.classList.toggle('on',k===i)});dots.forEach(function(d,k){d.classList.toggle('on',k<=i)});var t=document.getElementById('ia-top');if(t)t.scrollIntoView({behavior:'smooth',block:'start'});}
document.addEventListener('click',function(e){var b=e.target.closest('[data-step]');if(!b)return;e.preventDefault();show(b.getAttribute('data-step')==='next'?i+1:i-1);(window.__nsaq=window.__nsaq||[]).push(['samplereport_step',{step:i}]);});
show(0);})();
