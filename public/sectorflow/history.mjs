import { airports, bucketMinutes, delaySummary, latestReport, observedReplay, simulateSlots, weatherClass } from './history-engine.mjs';

const $ = id => document.getElementById(id);
const labels = {
  en:{lab:'Historical decision lab',back:'← Busy day lab',title:'New York departure replay',intro:'Replay the July 10, 2013 departure records and airport weather at Newark, JFK and LaGuardia.',
    network:'Airport network','map-sub':'Airport locations and the selected 15-minute window',recorded:'Recorded departures',restriction:'Restricted weather proxy',
    weather:'Airport weather observations','weather-sub':'Latest archived METAR at or before the replay time',throughput:'Scheduled vs. recorded','throughput-sub':'Departure records per 15 minutes at the selected airport',
    scheduled:'Scheduled',plans:'Modeled slot policies','plans-sub':'Same 883 flights and weather observations for both plans',
    note:'Plan A uses fixed airport allocations. Plan B shares unused slots across the three airports within the same regional limit. Counts are illustrative, and the observed day is shown separately.',
    limits:'The model uses observed weather as a capacity proxy. The archive contains departure times and airport reports, with no actual slot rates, aircraft tracks, or historical forecasts.',
    sources:'Data sources',data:'Download case data',filed:'Scheduled records',missing:'Without recorded departure',noReport:'No recent archived observation',normal:'Normal proxy',reduced:'Reduced proxy',restricted:'Restricted proxy',unknown:'Weather unavailable',
    total:'Positive departure delay · min',p95:'95th percentile · min',delayed:'Departures ≥15 min late',record:'Archive', flight:'Flight', destination:'Destination',timeA:'Plan A',timeB:'Plan B',noFlights:'No recorded departures in this window.',
    release:'Modeled releases',queued:'Queue at window close',visibility:'Visibility',wind:'Wind',play:'Play',pause:'Pause',failure:'The historical case could not be loaded.'},
  tr:{lab:'Tarihsel karar laboratuvarı',back:'← Yoğun gün laboratuvarı',title:'New York kalkış tekrarı',intro:'Newark, JFK ve LaGuardia için 10 Temmuz 2013 kalkış kayıtlarını ve meydan hava gözlemlerini oynat.',
    network:'Havalimanı ağı','map-sub':'Havalimanlarının konumu ve seçili 15 dakikalık dilim',recorded:'Kaydedilen kalkış',restriction:'Kısıtlı hava varsayımı',
    weather:'Meydan hava gözlemleri','weather-sub':'Oynatma anında veya öncesinde arşivlenen son METAR',throughput:'Tarife ve gerçekleşen kalkışlar','throughput-sub':'Seçili havalimanında 15 dakikalık kalkış sayıları',
    scheduled:'Tarife',plans:'Modellenen slot politikaları','plans-sub':'İki plan da aynı 883 uçuşu ve hava gözlemlerini kullanır',
    note:'A planı havalimanı başına sabit slot ayırır. B planı kullanılmayan slotları aynı bölgesel sınır içinde üç havalimanı arasında paylaşır. Slot sayıları örnektir; arşivdeki gün ayrı gösterilir.',
    limits:'Model kapasite için hava gözlemlerinden bir varsayım üretir. Arşivde kalkış saatleri ve meydan raporları var. Gerçek slot oranları, uçuş izleri ve tarihsel tahminler yok.',
    sources:'Veri kaynakları',data:'Vaka verisini indir',filed:'Tarifeli kayıt',missing:'Kalkış saati eksik',noReport:'Yakın tarihli arşiv gözlemi yok',normal:'Normal varsayım',reduced:'Düşük kapasite varsayımı',restricted:'Kısıtlı kapasite varsayımı',unknown:'Hava verisi eksik',
    total:'Pozitif kalkış gecikmesi · dk',p95:'95. yüzdelik · dk',delayed:'En az 15 dk geciken',record:'Arşiv',flight:'Uçuş',destination:'Varış',timeA:'A planı',timeB:'B planı',noFlights:'Bu dilimde kayıtlı kalkış yok.',
    release:'Modelde ayrılan slot',queued:'Dilim sonundaki kuyruk',visibility:'Görüş',wind:'Rüzgâr',play:'Oynat',pause:'Duraklat',failure:'Tarihsel vaka yüklenemedi.'},
};
let language = navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
let words = labels[language];
const fmt = value => new Intl.NumberFormat(language).format(value);
let time = 795, airport = 'JFK', playing = false, frame, prior = 0, readout = -1;
let data, observed, a, b, stats, points = [];
const map = $('history-map'), chart = $('history-chart');

function clock(minute) {
  const day = Math.floor(minute/1440);
  const within = (minute%1440 + 1440)%1440;
  return String(Math.floor(within/60)).padStart(2,'0') + ':' + String(within%60).padStart(2,'0') + (day ? ' '+(day>0?'+':'')+day : '');
}
function el(tag,value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}
function table(headers,rows) {
  const item = el('table'), head = el('thead'), body = el('tbody'), header = el('tr');
  header.append(...headers.map(value => el('th',value)));
  head.append(header);
  for (const values of rows) {
    const row = el('tr');
    row.append(...values.map((value,index) => el(index ? 'td' : 'th',value)));
    body.append(row);
  }
  item.append(head,body);
  return item;
}
function canvas(surface) {
  const w = surface.clientWidth, h = surface.clientHeight, dpr = Math.min(2,devicePixelRatio);
  if (surface.width !== Math.round(w*dpr) || surface.height !== Math.round(h*dpr)) {
    surface.width = Math.round(w*dpr);
    surface.height = Math.round(h*dpr);
  }
  const ctx = surface.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  return { ctx,w,h };
}
function line(ctx,x,y,x2,y2,color) {
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x2,y2); ctx.strokeStyle=color; ctx.stroke();
}
function dot(ctx,x,y,r,fill,stroke) {
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
  if (fill) { ctx.fillStyle=fill;ctx.fill(); }
  if (stroke) { ctx.strokeStyle=stroke;ctx.stroke(); }
}
function drawNetwork(slot) {
  const { ctx,w,h } = canvas(map);
  ctx.fillStyle='#0b1724';ctx.fillRect(0,0,w,h);
  for (let x=0;x<w;x+=28) line(ctx,x,0,x,h,'#172a3c');
  for (let y=0;y<h;y+=28) line(ctx,0,y,w,y,'#172a3c');
  const scale = Math.min(w/.79,h/.36);
  points = airports.map(id => {
    const { lat,lon } = data.coordinates[id];
    return { id,x:w*.49+(lon+73.965)*scale*.76,y:h*.53-(lat-40.70)*scale };
  });
  ctx.setLineDash([3,5]);
  for (let i=0;i<points.length;i++) {
    const p = points[i], q = points[(i+1)%points.length];
    line(ctx,p.x,p.y,q.x,q.y,'#415970');
  }
  ctx.setLineDash([]);
  for (const { id,x,y } of points) {
    const count = observed.counts[id][slot]?.observed ?? 0;
    const weather = latestReport(data.weather[id],Math.floor(time));
    const restricted = ['restricted','reduced'].includes(weatherClass(weather));
    const accent = restricted ? '#ffd18b' : '#6ae3ed';
    const radius = 17 + Math.min(count,16)*1.3;
    dot(ctx,x,y,radius,restricted?'#523f32':'#163c50',id===airport?'#ffffff':accent);
    dot(ctx,x,y,5,accent);
    for (let i=0;i<Math.min(count,32);i++) {
      const spin = playing && !matchMedia('(prefers-reduced-motion: reduce)').matches ? time*.025 : 0;
      const angle = i/Math.max(6,Math.min(count,32))*Math.PI*2+spin;
      dot(ctx,x+Math.cos(angle)*(radius-6),y+Math.sin(angle)*(radius-6),1.8,accent);
    }
    ctx.font='700 15px ui-monospace,monospace';
    ctx.textAlign='center';ctx.fillStyle=accent;ctx.fillText(id,x,y-radius-6);
    ctx.font='12px ui-monospace,monospace';
    ctx.fillText(String(count),x,y+radius+15);
  }
  ctx.textAlign='left';ctx.fillStyle='#9aacbf';ctx.font='11px ui-monospace,monospace';
  ctx.fillText('NYC · 40.7°N',12,20);
}
function drawChart() {
  const { ctx,w,h } = canvas(chart);
  const counts = observed.counts[airport];
  const maxTime = Number($('history-time').max);
  const slots = Math.ceil(maxTime / bucketMinutes);
  const high = Math.max(10,...Array.from(counts,row => Math.max(row?.scheduled ?? 0,row?.observed ?? 0)));
  const pad = 32, bottom = h-23, step = (w-pad-9)/slots;
  const at = value => bottom-(bottom-12)*value/high;
  ctx.font='10px ui-monospace,monospace';
  for (const y of [0,Math.round(high/2),high]) {
    line(ctx,pad,at(y),w-9,at(y),'#294052');
    ctx.fillStyle='#99adbf';ctx.fillText(y,6,at(y)+3);
  }
  for (let i=0;i<slots;i++) {
    const x = pad+i*step;
    const row = counts[i];
    if (!row) continue;
    ctx.fillStyle='#687e99';ctx.fillRect(x,at(row.scheduled),step*.48,bottom-at(row.scheduled));
    ctx.fillStyle='#6ae3ed';ctx.fillRect(x+step*.5,at(row.observed),step*.48,bottom-at(row.observed));
  }
  for (let minute=0;minute<maxTime;minute+=w<540?360:240) {
    ctx.fillStyle='#99adbf';ctx.fillText(clock(minute),pad+minute/bucketMinutes*step-12,h-5);
  }
  const cursor = pad+time/bucketMinutes*step;
  line(ctx,cursor,8,cursor,bottom,'#ffffff');
}
function reports() {
  $('weather').replaceChildren(...airports.map(id => {
    const report = latestReport(data.weather[id],Math.floor(time));
    const card = el('article');
    card.className='weather-card';
    card.dataset.state=weatherClass(report);
    card.append(el('strong',id));
    if (!report) card.append(el('p',words.noReport));
    else {
      card.append(el('time',clock(report.minute)+' EDT'),
        el('p',words.visibility+' '+(report.visibility ?? '—')+' mi · '+words.wind+' '+(report.wind ?? '—')+' kt · '+words[weatherClass(report)]),
        el('code',report.metar));
    }
    return card;
  }));
}
function draw(force=false) {
  if (!data) return;
  const minute=Math.floor(time), slot=Math.floor(minute/bucketMinutes);
  drawNetwork(slot);
  if (!force && readout===minute) return;
  readout=minute;
  $('clock').textContent=clock(minute);
  $('history-time').value=minute;
  reports();
  drawChart();
  const aa=a.buckets[airport][slot], bb=b.buckets[airport][slot];
  $('window-detail').textContent=airport+' · '+clock(slot*15)+'–'+clock(slot*15+15)+' · '+words.release+' A '+(aa?.released ?? 0)+' / B '+(bb?.released ?? 0)
    +' · '+words.queued+' A '+(aa?.queued ?? 0)+' / B '+(bb?.queued ?? 0);
  const flights=observed.known.filter(x=>x.origin===airport && Math.floor(x.observed/bucketMinutes)===slot).sort((x,y)=>x.observed-y.observed);
  $('window-flights').replaceChildren(flights.length ? table([words.flight,words.destination,words.scheduled,words.record,words.timeA,words.timeB],flights.map(x=>
    [x.flight,x.dest,clock(x.scheduled),clock(x.observed),clock(a.departure.get(x.id)),clock(b.departure.get(x.id))])) : el('p',words.noFlights));
}
function syncPlay() {
  $('play').textContent=playing?'❚❚':'▶';
  $('play').setAttribute('aria-label',playing?words.pause:words.play);
}
function translate() {
  words=labels[language];
  document.documentElement.lang=language;
  $('language').textContent=language==='en'?'TR':'EN';
  document.querySelectorAll('[data-copy]').forEach(node=>{ node.textContent=words[node.dataset.copy]; });
  syncPlay();
  if (!data) return;
  $('coverage').replaceChildren(...[[data.flights.length,words.filed],[observed.known.length,words.recorded],[observed.missing,words.missing]].map(([value,label])=>{
    const card=el('div');card.append(el('strong',fmt(value)),el('span',label));return card;
  }));
  $('plan-table').replaceChildren(table(['',words.record,words.timeA,words.timeB],['total','p95','delayed'].map(key=>
    [words[key],...stats.map(item=>fmt(item[key]))])));
  draw(true);
}
function stop() {
  playing=false;prior=0;cancelAnimationFrame(frame);syncPlay();
}
function tick(now) {
  const elapsed=prior?Math.min(.1,(now-prior)/1000):0;
  prior=now;
  time=Math.min(Number($('history-time').max),time+elapsed*24);
  draw();
  if (time<Number($('history-time').max)) frame=requestAnimationFrame(tick);
  else stop();
}
function choose(id) {
  airport=id;$('airport').value=id;draw(true);
}
for(const id of airports) $('airport').add(new Option(id));
$('airport').value=airport;
$('airport').addEventListener('change',()=>choose($('airport').value));
map.addEventListener('click',event=>{
  const bounds=map.getBoundingClientRect();
  const node=points.find(p=>Math.hypot(p.x-event.clientX+bounds.left,p.y-event.clientY+bounds.top)<42);
  if(node) choose(node.id);
});
$('history-time').addEventListener('input',()=>{ stop();time=Number($('history-time').value);draw(true); });
$('play').addEventListener('click',()=>{
  if(!data || playing) return stop();
  if(time>=Number($('history-time').max)) time=0;
  playing=true;syncPlay();frame=requestAnimationFrame(tick);
});
$('language').addEventListener('click',()=>{ language=language==='en'?'tr':'en';translate(); });
new ResizeObserver(()=>draw(true)).observe(map);
new ResizeObserver(()=>draw(true)).observe(chart);
translate();

try {
  const response=await fetch(new URL('./history-2013-07-10.json',import.meta.url));
  if(!response.ok) throw Error('HTTP '+response.status);
  data=await response.json();
  observed=observedReplay(data.flights);
  a=simulateSlots(observed.known,data.weather,false);
  b=simulateSlots(observed.known,data.weather,true);
  stats=[x=>x.observed,x=>a.departure.get(x.id),x=>b.departure.get(x.id)].map(read=>
    delaySummary(observed.known.map(x=>read(x)-x.scheduled)));
  $('history-time').max=Math.ceil(Math.max(1440,...observed.known.map(x=>x.observed))/15)*15+14;
  translate();
} catch(error) {
  data=null;
  $('coverage').textContent=words.failure;
  console.error(error);
}
