// Only production sends analytics. Cloudflare preview builds (*.pages.dev) and local previews
// skip PostHog and HubSpot so they don't pollute reports. Page scripts only push to window.__nsaq, which is
// then a no-op; nothing is sent. Lead-source attribution below still runs.
var NSA_PROD=/^(www\.)?nexussecurityadvisors\.com$/.test(location.hostname);
// Privacy (infra#37). Visitors in Europe (EU/EEA, UK, Switzerland) get cookieless analytics: PostHog
// runs in cookieless mode (nothing stored on the device; PostHog counts visitors with a daily-salted
// server-side hash) and HubSpot's tracking code, which sets cookies, is not loaded. No consent banner is
// needed for that. Region comes from the browser time zone (including EU
// time zones outside Europe/*: Cyprus, Ceuta, Svalbard and the French overseas regions), so nothing is sent to work it out.
// Anyone can turn analytics off: Global Privacy Control, Do Not Track, or the button on
// /trust#privacy-choices, which saves that one choice in this browser. All three stop PostHog and HubSpot.
var NSA_EU=(function(){try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
 return /^Europe\//.test(z)||/^Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe|Faeroe|Jan_Mayen)$/.test(z)||/^(Asia\/(Nicosia|Famagusta)|Africa\/Ceuta|Arctic\/Longyearbyen|Indian\/(Reunion|Mayotte)|America\/(Martinique|Guadeloupe|Cayenne|Marigot))$/.test(z)}catch(e){return false}})();
var NSA_DNT=(function(){try{return [navigator.doNotTrack,navigator.msDoNotTrack,window.doNotTrack].some(function(v){return v==='1'||v==='yes'})}catch(e){return false}})();
var NSA_OFF=(function(){try{return navigator.globalPrivacyControl===true||NSA_DNT||localStorage.getItem('nsa_analytics')==='off'}catch(e){return false}})();
// Europe or analytics off: remove HubSpot and PostHog cookies and storage left from an earlier visit.
if(NSA_EU||NSA_OFF)(function(){try{
 document.cookie.split(';').forEach(function(c){var n=c.split('=')[0].trim();
  if(/^(hubspotutk|__hstc|__hssc|__hssrc|__hs_\w+|ph_\w+_posthog)$/.test(n))['',';domain=.nexussecurityadvisors.com',';domain=nexussecurityadvisors.com'].forEach(function(d){
   document.cookie=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'+d;});});
 [localStorage,sessionStorage].forEach(function(st){for(var i=st.length-1;i>=0;i--){var k=st.key(i);if(/^ph_\w+_posthog|^__ph_opt_in_out_/.test(k))st.removeItem(k);}});
}catch(e){}})();
if(!NSA_PROD||NSA_OFF){window.__nsaq={push:function(){}};}
else{
// Start PostHog and HubSpot after the page has loaded and the main thread is idle (3 s cap), so their
// scripts never compete with first paint or the first tap (PageSpeed: unused/duplicated/legacy JS,
// forced reflow, long tasks). Page events queued in window.__nsaq meanwhile are sent when it starts.
// PostHog is our own bundle with only the features in use (tools/posthog, #203), served from this site.
// Page addresses and referrers go to PostHog without their query string or fragment, and ad click IDs are
// dropped, so nothing a visitor or a link puts after the "?" reaches it. Campaign tags (utm_*) are kept.
var NSA_CLICK_ID=/^\$?(initial_|session_entry_)?(gclid|gclsrc|gbraid|wbraid|dclid|gad_source|fbclid|msclkid|twclid|li_fat_id|igshid|ttclid|rdt_cid|epik|qclid|sccid|irclid|_kx|mc_cid|oppref|bfcid)$/;
function nsaClean(o,depth){
 if(!o||typeof o!=='object'||depth>6)return o;
 Object.keys(o).forEach(function(k){
  var v=o[k],bare=/^https?:\/\//i.test(k)?k.split(/[?#]/)[0]:k;
  if(bare!==k){delete o[k];o[bare]=Array.isArray(v)&&Array.isArray(o[bare])?o[bare].concat(v):v;return} // heatmap data is keyed by page address
  if(NSA_CLICK_ID.test(k))delete o[k];
  else if(k==='$elements_chain'&&typeof v==='string')o[k]=v.replace(/(href="[^"?#]*)[?#][^"]*/g,'$1');
  else if(typeof v==='string'){if(/^https?:\/\//i.test(v))o[k]=v.split(/[?#]/)[0]}
  else nsaClean(v,depth+1);
 });
 return o;
}
var NSA_START=function(){
var ph=document.createElement('script');ph.async=true;ph.src='/js/posthog-2329413b91.js';
ph.onload=function(){
var posthog=window.posthog=window.nsaPosthog.posthog;
posthog.init('phc_DuzGMcGgYX9NfaIQr0gtNWEDi2dmQr5kZr4CwxgUJA2', {
api_host: '/r7', // first-party relay (functions/r7), so ad blockers don't drop events
ui_host: 'https://us.posthog.com',
defaults: '2026-05-30',
person_profiles: 'identified_only', // or 'always' to create profiles for anonymous users as well
before_send: function(ev){if(ev){nsaClean(ev.properties,0);nsaClean(ev.$set,0);nsaClean(ev.$set_once,0)}return ev},
respect_dnt: true, // honour Do Not Track
disable_surveys: true, // no PostHog surveys on this site; not in the bundle
advanced_disable_feature_flags: true, // no flags or experiments in this project; skips the /flags call and flag code (#133)
capture_dead_clicks: false, // ~1 event a week; not in the bundle, so heatmaps cannot load it either (#133, #200)
capture_heatmaps: false, // off until the privacy notice covers heatmaps; the PostHog project setting is ignored
capture_exceptions: false, // same for automatic error reports. Both are still in the bundle, so deleting these two lines turns them back on
capture_performance: { web_vitals: false }, // real-user web vitals off; not in the bundle (#133)
cookieless_mode: NSA_EU ? 'always' : 'never', // Europe: no cookies or local/session storage; needs "Cookieless server hash mode" on in the PostHog project
extensionClasses: window.nsaPosthog.extensions, // the bundle has no default features; these are the ones we ship
disable_session_recording: true, // no session recording for anyone, whatever the PostHog project setting says
})
// Internal traffic: open any page once with ?internal=1 in each of your own browsers to tag them
// (PostHog's default filter then excludes them); ?internal=0 removes the tag.
;(function(){try{var v=new URLSearchParams(location.search).get('internal');
 if(v==='1')posthog.register({internal:true});else if(v==='0')posthog.unregister('internal');}catch(e){}})();
// Page scripts load before this deferred file, so they queue events in window.__nsaq.
// Send anything queued, then route later pushes straight to PostHog.
;(function(){var q=window.__nsaq||[];window.__nsaq={push:function(e){try{posthog.capture(e[0],e[1])}catch(x){}}};
 for(var i=0;i<q.length;i++)window.__nsaq.push(q[i]);})();
};
document.head.appendChild(ph);
// HubSpot tracking sets cookies, so it loads outside Europe only.
if(!NSA_EU)(function(){var s=document.createElement('script');s.id='hs-script-loader';s.async=true;s.defer=true;s.src='https://js-na2.hs-scripts.com/247780434.js';document.head.appendChild(s);})();
};
(function(){var go=function(){if('requestIdleCallback' in window)requestIdleCallback(NSA_START,{timeout:3000});else setTimeout(NSA_START,1);};
 if(document.readyState==='complete')go();else window.addEventListener('load',go,{once:true});})();
}
// Lead-source attribution (first-party, no identifiers). Remembers how a visitor first
// arrived (UTM tags, ad click IDs, or the referring site, including AI assistants) and the
// latest non-direct visit, for 90 days in this browser only. The intake form on
// /get-started sends these with the request so each Zoho CRM lead shows where it came from.
;(function(){try{
 var K='nsa_attr';
 // Europe or analytics off: store nothing on the device, and clear anything kept from an earlier visit.
 if(NSA_EU||NSA_OFF){try{localStorage.removeItem(K)}catch(e){}return;}
 var TTL=90*864e5,now=Date.now(),ls=window.localStorage;
 var q=new URLSearchParams(location.search),ref=document.referrer||'',host='';
 try{host=ref?new URL(ref).hostname.replace(/^www\./,'').toLowerCase():''}catch(e){}
 if(/(^|\.)nexussecurityadvisors\.com$/.test(host))host='';
 var AI=/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|claude\.ai|you\.com|phind\.com|meta\.ai|grok\.com|deepseek\.com|mistral\.ai|kagi\.com)$/;
 var SE=/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|search\.brave\.com|startpage\.com|yandex\.[a-z.]+|baidu\.com)$/;
 var SOC=/(^|\.)(linkedin\.com|lnkd\.in|facebook\.com|fb\.com|t\.co|x\.com|twitter\.com|reddit\.com|youtube\.com|instagram\.com|github\.com|medium\.com|substack\.com)$/;
 function c(v){return String(v||'').replace(/[^\w.\-+ /:@]/g,'').slice(0,100)}
 var t={src:c(q.get('utm_source')),med:c(q.get('utm_medium')),cmp:c(q.get('utm_campaign')),term:c(q.get('utm_term'))};
 if(q.get('gclid')||q.get('gbraid')||q.get('wbraid')){t.src=t.src||'google';t.med=t.med||'cpc';}
 else if(q.get('msclkid')){t.src=t.src||'bing';t.med=t.med||'cpc';}
 else if(q.get('li_fat_id')){t.src=t.src||'linkedin';t.med=t.med||'paid-social';}
 if(!t.src&&host)t.src=host;
 var h=t.src.toLowerCase();
 if(!t.med&&h)t.med=AI.test(h)?'ai-assistant':SE.test(h)?'organic':SOC.test(h)?'social':'referral';
 if(t.src){t.ref=host;t.land=c(location.pathname);t.ts=new Date(now).toISOString().slice(0,10);}
 var s=null;try{s=JSON.parse(ls.getItem(K)||'null')}catch(e){}
 if(!s||!s.exp||s.exp<now)s={first:t.src?t:{src:'(direct)',med:'(none)',land:c(location.pathname),ts:new Date(now).toISOString().slice(0,10)}};
 if(t.src)s.last=t;
 s.exp=now+TTL;ls.setItem(K,JSON.stringify(s));
}catch(e){}})();
// Lead-funnel clicks (issue #77). Checklist and lead-magnet downloads, and clicks on any link to the
// intake or the readiness check, are queued like page-script events, so production-only sending, EU consent
// and ?internal=1 filtering all still apply. Only file names, paths and button text are sent, never form data.
;(function(){try{
 function q(n,p){try{(window.__nsaq=window.__nsaq||[]).push([n,p])}catch(e){}}
 document.addEventListener('click',function(ev){try{
  var a=ev.target&&ev.target.closest?ev.target.closest('a[href]'):null;if(!a)return;
  var u=new URL(a.getAttribute('href'),location.href);if(u.origin!==location.origin)return;
  var path=u.pathname,page=location.pathname,m=/^\/(nexus-[\w-]+)\.(pdf|docx|xlsx)$/i.exec(path);
  if(m){q('lead_magnet_downloaded',{file:m[1],format:m[2].toLowerCase(),page:page});return;}
  var t=/^\/(get-started|readiness-check)\/?$/.exec(path);
  if(t&&!(t[0].replace(/\/$/,'')===page.replace(/\/$/,''))){q('cta_clicked',{target:'/'+t[1],page:page,label:String(a.textContent||'').replace(/\s+/g,' ').trim().slice(0,60)});}
 }catch(e){}},true);
}catch(e){}})();
window.nsaAttribution=function(){try{var s=JSON.parse(localStorage.getItem('nsa_attr')||'null');return s&&s.exp>Date.now()?s:null}catch(e){return null}};

// Privacy choices on /trust#privacy-choices: a button that turns analytics off (or back on) in this
// browser. The choice is the only thing saved, and only when the visitor asks for it.
;(function(){try{
 function label(){var b=document.querySelector('[data-analytics-toggle]'),st=document.querySelector('[data-analytics-status]');if(!b)return;
  var gpc=navigator.globalPrivacyControl===true,sig=gpc||NSA_DNT,off=sig||localStorage.getItem('nsa_analytics')==='off';
  b.textContent=off?'Turn analytics back on':'Turn off analytics in this browser';b.disabled=sig;b.hidden=false;
  if(st)st.textContent=gpc?'Your browser sends Global Privacy Control, so analytics is off.':NSA_DNT?'Your browser sends Do Not Track, so analytics is off.':off?'Analytics is off in this browser.':NSA_EU?'Cookieless analytics is on.':'Analytics is on.';}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',label);else label();
 document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('[data-analytics-toggle]');if(!b)return;
  try{if(localStorage.getItem('nsa_analytics')==='off'){localStorage.removeItem('nsa_analytics');}
   else{localStorage.setItem('nsa_analytics','off');localStorage.removeItem('nsa_attr');try{if(window.posthog&&posthog.__loaded)posthog.opt_out_capturing()}catch(x){}}}catch(x){}
  location.reload();});
}catch(e){}})();
