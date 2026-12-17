const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=25.55139&longitude=84.66028&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&timezone=Asia%2FKolkata';
function condition(code, isDay){
  if(code===0)return isDay?'Sunny':'Clear night';
  if(code===1||code===2)return 'Partly cloudy';
  if(code===3)return 'Overcast';
  if(code===45||code===48)return 'Fog';
  if([51,53,55,56,57].includes(code))return 'Drizzle';
  if([61,63,65,66,67,80,81,82].includes(code))return 'Rain';
  if([71,73,75,77,85,86].includes(code))return 'Snow';
  if([95,96,99].includes(code))return 'Thunderstorm';
  return 'Conditions unavailable';
}
function createWeather(fetcher=globalThis.fetch, now=Date.now){
  let cached=null, pending=null, failedAt=null;
  return async function(){
    if(cached && now()-cached.fetchedAt<600000)return {...cached,stale:false};
    if(failedAt!==null && now()-failedAt<60000){if(cached && now()-cached.fetchedAt<3600000)return {...cached,stale:true};throw new Error('Weather temporarily unavailable');}
    if(!pending)pending=(async()=>{
      try {
        const response=await fetcher(WEATHER_URL,{signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw new Error('Weather provider error');
        const data=await response.json();const c=data.current;
        if(!c || ![c.temperature_2m,c.relative_humidity_2m,c.apparent_temperature,c.weather_code,c.wind_speed_10m,c.is_day].every(Number.isFinite)||typeof c.time!=='string')throw new Error('Invalid weather response');
        cached={temperature:c.temperature_2m,humidity:c.relative_humidity_2m,feelsLike:c.apparent_temperature,wind:c.wind_speed_10m,code:c.weather_code,condition:condition(c.weather_code,c.is_day===1),time:c.time,fetchedAt:now()};
        failedAt=null;return {...cached,stale:false};
      }catch(e){failedAt=now();if(cached && now()-cached.fetchedAt<3600000)return {...cached,stale:true};throw e;}
      finally{pending=null;}
    })();
    return pending;
  };
}
module.exports={createWeather,condition,WEATHER_URL};
