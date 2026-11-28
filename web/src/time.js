const smooth = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
export function roomTime(date = new Date()) {
  const hour=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;
  const daylight=smooth(5.5,8,hour)*(1-smooth(17,20.5,hour));
  const warmth=Math.max(Math.exp(-(((hour-7)/1.7)**2)),Math.exp(-(((hour-18)/1.8)**2)));
  return {hour, daylight, warmth, lamps:1-smooth(.15,.8,daylight),
    clock:[date.getHours(),date.getMinutes(),date.getSeconds()].map(v=>String(v).padStart(2,'0')).join(':'),
    label:hour<5.5||hour>=20.5?'Nacht':hour<10?'Morgen':hour<17?'Tag':'Abend'};
}
