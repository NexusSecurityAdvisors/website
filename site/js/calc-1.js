(function(){'use strict';
function $(id){return document.getElementById(id)}
function num(id,d){var v=parseFloat(($(id)||{}).value);return isFinite(v)&&v>=0?v:d}
function fmt(n){return '$'+Math.round(n).toLocaleString('en-US')}
function run(){
 var rev=num('c-rev',8000),staff=num('c-staff',40),cost=num('c-cost',350),days=num('c-days',3),rec=num('c-rec',15000);
 $('c-days-out').textContent=days+(days===1?' day':' days');
 var revenue=rev*days,payroll=staff*cost*days*0.6,total=revenue+payroll+rec;
 $('r-rev').textContent=fmt(revenue);$('r-pay').textContent=fmt(payroll);$('r-rec').textContent=fmt(rec);
 $('r-total').textContent=fmt(total);$('r-day').textContent=fmt(days?total/days:0)+' per day';
 (window.__nsaq=window.__nsaq||[]).push(['calculator_used',{days:days}]);
}
['c-rev','c-staff','c-cost','c-days','c-rec'].forEach(function(id){var el=$(id);if(el){el.addEventListener('input',run)}});
run();})();
