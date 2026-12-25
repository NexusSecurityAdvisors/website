(function(){'use strict';
function $(id){return document.getElementById(id)}
function num(id){var v=parseFloat(($(id)||{}).value);return isFinite(v)&&v>0?v:0} // blank or negative counts as zero
function fmt(n){return '$'+Math.round(n).toLocaleString('en-US')}
var used=false;
function changed(){run();if(!used){used=true;(window.__nsaq=window.__nsaq||[]).push(['calculator_used']);}}
function run(){
 var rev=num('c-rev'),staff=num('c-staff'),cost=num('c-cost'),days=num('c-days'),rec=num('c-rec');
 $('c-days-out').textContent=days+(days===1?' day':' days');
 var revenue=rev*days,payroll=staff*cost*days*0.6,total=revenue+payroll+rec;
 $('r-rev').textContent=fmt(revenue);$('r-pay').textContent=fmt(payroll);$('r-rec').textContent=fmt(rec);
 $('r-total').textContent=fmt(total);$('r-day').textContent=fmt(days?total/days:0)+' per day';
}
['c-rev','c-staff','c-cost','c-days','c-rec'].forEach(function(id){var el=$(id);if(el){el.addEventListener('input',changed)}});
run();})();
