(()=>{
 const fmt=new Intl.NumberFormat('en-IN');const tz='Asia/Kolkata';
 function el(tag,text,cls){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;}
 const footer=document.querySelector('footer');
 if(footer){
   const strip=el('div',null,'site-live-footer');
   const clock=el('div'),counter=el('div');const time=el('strong','—'),date=el('small','—'),visits=el('strong','—');
   clock.append(el('span','Bihar, India • IST','live-label'),time,date);
   counter.append(el('span','Total site visits','live-label'),visits,el('small','Approx. one browser per day since update','visit-note'));
   strip.append(clock,counter);footer.append(strip);
   const clockFmt=new Intl.DateTimeFormat('en-IN',{timeZone:tz,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true});
   const dayFmt=new Intl.DateTimeFormat('en-IN',{timeZone:tz,weekday:'long',day:'numeric',month:'short',year:'numeric'});
   function tick(){const now=new Date();time.textContent=clockFmt.format(now);date.textContent=dayFmt.format(now);}tick();setInterval(tick,1000);
   function visitorId(){try{let id=localStorage.getItem('explore_ara_visitor_v1');if(!/^[a-f0-9]{32}$/.test(id||'')){id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('explore_ara_visitor_v1',id);}return id;}catch{return null;}}
   async function refreshVisits(){try{const id=document.visibilityState==='hidden'?null:visitorId();const response=await (id?fetch('/api/site/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({visitorId:id}),cache:'no-store'}):fetch('/api/site/visits',{cache:'no-store'}));if(!response.ok)throw Error();const data=await response.json();visits.textContent=fmt.format(data.total);}catch{visits.textContent='Unavailable';}}
   refreshVisits();setInterval(refreshVisits,60000);
 }
 const weather=document.getElementById('ara-weather');if(!weather)return;
 async function refreshWeather(){
   if(!weather.hasChildNodes())weather.append(el('div','Loading Ara weather…','weather-label'));
   try{const response=await fetch('/api/site/weather',{cache:'no-store'});if(!response.ok)throw Error();const w=await response.json();
     const icon=w.code===0?(w.condition==='Sunny'?'☀':'☾'):w.code>=95?'⛈':[45,48].includes(w.code)?'🌫':w.code>=51?'🌧':'☁';
     const first=el('div');first.append(el('div','Ara, Bihar · Current weather','weather-label'),el('div',`${icon} ${Math.round(w.temperature)}°C`,'weather-main'),el('div',w.condition));
     const detail=el('div',null,'weather-details');for(const [label,value] of [['Feels like',`${Math.round(w.feelsLike)}°C`],['Humidity',`${w.humidity}%`],['Wind',`${w.wind} km/h`]]){const item=el('div',label);item.append(el('strong',value));detail.append(item);}
     const source=el('div',null,'weather-source');source.append(el('div',`${w.stale?'Last available data':'Model time'}: ${w.time.replace('T',' ')} IST`));const link=el('a','Weather by Open-Meteo');link.href='https://open-meteo.com/';link.target='_blank';link.rel='noopener noreferrer';source.append(link);weather.replaceChildren(first,detail,source);
   }catch{const info=el('div');info.append(el('div','Ara, Bihar · Weather','weather-label'),el('div','Weather temporarily unavailable. Retrying automatically.'));weather.replaceChildren(info);}
 }
 refreshWeather();setInterval(refreshWeather,600000);
})();
