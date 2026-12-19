import { actual, baselinePolicy, forecastAt, forecasts, makeDay, releaseMinute, runDay, sectorLimit, weatherLoss } from './day-engine.mjs';
import { airspace } from './map.mjs';

const $ = id => document.getElementById(id);
const locales = {
  en:{lab:'Airspace decision lab',fictional:'Synthetic traffic',back:'← Weather sandbox',title:'Busy day replay',
    sub:'A storm crosses the network. Compare the original plan with a decision made after the forecast changes.',
    map:'Airspace plan difference',increase:'Queue increased',decrease:'Queue decreased',observed:'Observed restriction',
    forecast:'Published forecast',tilt:'Tilt',decision:'Decision desk','decision-sub':'Choose the forecast available at plan release.',
    objective:'Extra flight time penalty',optimize:'Optimize Plan B',results:'Full-day results','results-sub':'216 flights · 54 aircraft · 10 sectors',
    rotation:'Aircraft rotation','rotation-sub':'Each aircraft flies four linked legs.',footer:'Fictional network · UTC · Capacity model uses five-minute entry windows',
    bulletin:['North corridor risk','Storm shifts south','Southern restriction extends'], calculate:'Testing candidate policies against the available forecast…',
    score:'Forecast score', policies:'policies',variants:'weather variants',failure:'Optimization could not complete. Try again.',
    sector:'Sector',capacity:'Entry limit',queued:'Queued',release:'Plan B release',delay:'Total arrival delay',inherited:'Inherited delay',ground:'Weather ground hold',airport:'Airport queue',queue:'Airspace queue',extra:'Extra route time',p95:'95th percentile arrival delay',flight:'Flight',planned:'Scheduled',arrive:'Arrival',change:'Change',play:'Play',pause:'Pause', minutes:'min', unoptimized:'Run the optimizer to update Plan B.'},
  tr:{lab:'Hava sahası karar laboratuvarı',fictional:'Sentetik trafik',back:'← Hava senaryosu',title:'Yoğun gün tekrarı',
    sub:'Fırtına ağ boyunca ilerliyor. İlk planı, tahmin güncellendiğinde alınan yeni kararla karşılaştır.',
    map:'Hava sahası plan farkı',increase:'Kuyruk arttı',decrease:'Kuyruk azaldı',observed:'Gerçekleşen kısıtlama',
    forecast:'Yayımlanan tahmin',tilt:'Eğim',decision:'Karar masası','decision-sub':'Plan hazırlanırken mevcut olan tahmini seç.',
    objective:'Ek uçuş süresi cezası',optimize:'B planını optimize et',results:'Gün sonu sonuçları','results-sub':'216 sefer · 54 uçak · 10 sektör',
    rotation:'Uçağın sefer zinciri','rotation-sub':'Her uçak birbirine bağlı dört sefer yapar.',footer:'Kurgusal ağ · UTC · Kapasite beş dakikalık giriş pencereleriyle hesaplanır',
    bulletin:['Kuzey koridorunda risk','Fırtına güneye kayıyor','Güneyde kısıtlama uzuyor'],calculate:'Aday politikalar yayımlanan tahmine göre sınanıyor…',
    score:'Tahmin puanı',policies:'politika',variants:'hava varyantı',failure:'Optimizasyon tamamlanamadı. Tekrar dene.',
    sector:'Sektör',capacity:'Giriş sınırı',queued:'Bekleyen',release:'B planının başlangıcı',delay:'Toplam varış gecikmesi',
    inherited:'Devralınan gecikme',ground:'Hava nedeniyle yerde bekleme',airport:'Havalimanı kuyruğu',queue:'Hava sahası kuyruğu',extra:'Ek rota süresi',p95:'95. yüzdelik varış gecikmesi',flight:'Sefer',planned:'Planlanan',arrive:'Varış',change:'Fark',play:'Oynat',pause:'Duraklat',minutes:'dk',unoptimized:'B planını güncellemek için optimizasyonu çalıştır.'},
};
let language = navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
let words = locales[language];
let time = 85, sector = 'N3', mode = 'difference', playing = false, previous = 0, frame;
let branch = releaseMinute, selected, result, activeRelease = releaseMinute, request = 0, pending = false;
let renderedMinute;
const traffic = makeDay();
const first = runDay(traffic);
let second = first;
const view = airspace($('day-map'),'#bd9cfe',id => { sector = id; draw(true); });
const worker = new Worker(new URL('./day-worker.mjs',import.meta.url),{ type:'module' });
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

const clock = minute => String(14 + Math.floor(minute / 60)).padStart(2,'0') + ':' + String(Math.floor(minute) % 60).padStart(2,'0');
const fmt = value => new Intl.NumberFormat(language).format(value);
const signed = value => (value > 0 ? '+' : '') + fmt(value);
function el(tag,text,cls) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (cls) element.className = cls;
  return element;
}

function draw(force = false) {
  const minute = Math.floor(time);
  const shown = mode === 'baseline' ? first : second;
  const outlook = forecastAt(minute);
  view.draw(shown,time,{ severity:0,duration:0 },sector,true,Number($('tilt').value),{
    reference:mode === 'difference' ? first : shown,
    flight:mode === 'difference' ? selected : undefined,
    loss:id => weatherLoss(actual,id,minute),
    forecast:id => weatherLoss(outlook.bands,id,minute),
  });
  if (!force && minute === renderedMinute) return;
  renderedMinute = minute;
  const slot = Math.floor(minute / 5);
  const a = first.series[sector][slot]?.queue ?? 0;
  const b = second.series[sector][slot]?.queue ?? 0;
  $('clock').textContent = clock(minute);
  $('time').value = minute;
  $('map-summary').textContent = words.forecast + ' ' + clock(outlook.published) +
    (result ? ' · ' + words.release + ' ' + clock(activeRelease) : '');
  $('sector-detail').replaceChildren(el('strong',words.sector + ' ' + sector),
    el('p',words.capacity + ' ' + sectorLimit(actual,sector,slot * 5) + ' / 5 ' + words.minutes +
      ' · ' + words.queued + ' A ' + a + ' / B ' + b));
}

function table(headers,rows) {
  const item = el('table');
  const head = el('thead');
  const labels = el('tr');
  labels.append(...headers.map(label => el('th',label)));
  head.append(labels);
  const body = el('tbody');
  body.append(...rows);
  item.append(head,body);
  return item;
}
function metricRow(name,a,b) {
  const row = el('tr');
  const diff = b-a;
  row.append(el('th',name),el('td',fmt(a)),el('td',fmt(b)),el('td',signed(diff),diff < 0 ? 'delta-low' : diff > 0 ? 'delta-high' : ''));
  return row;
}
function inspection() {
  if (!selected) return;
  const a = first.flights.find(flight => flight.id === selected);
  const b = second.flights.find(flight => flight.id === selected);
  $('flight-paths').replaceChildren(...[a,b].map((flight,i) => el('p',
    (i ? 'B ' : 'A ') + flight.id + ' · ' + flight.route.join(' → ') + ' · ' + words.forecast + ' ' + clock(flight.forecast))));
  const rotation = first.flights.filter(flight => flight.tail === a.tail);
  const rows = rotation.map(flight => {
    const compare = second.flights.find(item => item.id === flight.id);
    const row = el('tr');
    row.setAttribute('aria-current',flight.id === selected);
    const id = el('td');
    const select = el('button',flight.id);
    select.addEventListener('click',() => selectFlight(flight.id));
    id.append(select);
    row.append(id,el('td',clock(flight.depart)),el('td',clock(flight.at)),el('td',clock(compare.at)),
      el('td',fmt(flight.rotation) + ' / ' + fmt(compare.rotation)),el('td',signed(compare.at-flight.at)));
    return row;
  });
  $('rotation').replaceChildren(table([a.tail,words.planned,'A · '+words.arrive,'B · '+words.arrive,words.inherited+' A/B','Δ '+words.minutes],rows));
}
function selectFlight(id) {
  selected = id;
  $('flight').value = id;
  inspection();
  draw(true);
}
function refreshReport() {
  const metrics = [['delay','delay'],['p95',null],['inherited','rotation'],['ground','ground'],
    ['airport','airport'],['queue','queue'],['extra','extra']];
  $('day-metrics').replaceChildren(table([words.minutes,'A','B','Δ'],metrics.map(([label,key]) =>
    metricRow(words[label],key ? first.totals[key] : first.p95,key ? second.totals[key] : second.p95))));
  inspection();
}

function syncButtons() {
  for (const [index,item] of forecasts.entries()) {
    const button = $('bulletins').children[index];
    button.firstChild.textContent = clock(item.published);
    button.lastChild.textContent = words.bulletin[index];
    button.setAttribute('aria-pressed',item.published === branch);
  }
  $('play').textContent = playing ? '❚❚' : '▶';
  $('play').setAttribute('aria-label',playing ? words.pause : words.play);
}
function status() {
  $('decision-status').textContent = pending ? words.calculate : result
    ? words.score + ' ' + fmt(result.baselineScore) + ' → ' + fmt(result.score) +
      ' · ' + result.tested + ' ' + words.policies + ' × ' + result.variants + ' ' + words.variants
    : words.unoptimized;
}
function translate() {
  words = locales[language];
  document.documentElement.lang = language;
  $('language').textContent = language === 'en' ? 'TR' : 'EN';
  document.querySelector('.intro .day-link').textContent = language === 'en' ? 'NYC historical replay ↗' : 'NYC arşiv tekrarı ↗';
  document.querySelectorAll('[data-label]').forEach(element => { element.textContent = words[element.dataset.label]; });
  syncButtons();
  status();
  refreshReport();
  draw(true);
}

function optimize() {
  pending = true;
  status();
  worker.postMessage({ id:++request,branch,weight:Number($('weight').value) });
}
worker.onmessage = ({ data }) => {
  if (data.id !== request) return;
  pending = false;
  result = data.result;
  activeRelease = data.branch;
  second = runDay(traffic,actual,{ branch:activeRelease,policy:result.policy });
  $('time').max = Math.ceil(Math.max(first.end,second.end)/5)*5;
  const changed = second.flights.map((flight,i) => ({ flight,prev:first.flights[i] }))
    .sort((a,b) => Math.abs(b.flight.delay-b.prev.delay)-Math.abs(a.flight.delay-a.prev.delay));
  $('flight').replaceChildren(...changed.map(({ flight,prev }) =>
    new Option(flight.id + ' · ' + flight.tail + ' · Δ ' + signed(flight.delay-prev.delay),flight.id)));
  const routed = changed.find(({ flight,prev }) => flight.route.join() !== prev.route.join());
  if (!selected || !first.flights.some(flight => flight.id === selected)) selected = routed?.flight.id ?? changed[0].flight.id;
  $('flight').value = selected;
  status();
  refreshReport();
  draw(true);
};
worker.onerror = () => {
  pending = false;
  $('decision-status').textContent = words.failure;
};

function stop() {
  playing = false;
  previous = 0;
  cancelAnimationFrame(frame);
  syncButtons();
}
function tick(now) {
  const elapsed = previous ? Math.min(.1,(now-previous)/1000) : 0;
  previous = now;
  time = Math.min(Number($('time').max),time + elapsed * 8);
  if (!reduce.matches || Math.floor(time) !== renderedMinute) draw();
  if (time < Number($('time').max)) frame = requestAnimationFrame(tick);
  else stop();
}

forecasts.forEach(item => {
  const button = el('button');
  button.append(el('strong'),el('span'));
  button.addEventListener('click',() => {
    stop();
    branch = item.published;
    time = branch;
    syncButtons();
    optimize();
    draw(true);
  });
  $('bulletins').append(button);
});
$('flight').addEventListener('change',() => selectFlight($('flight').value));
$('language').addEventListener('click',() => { language = language === 'en' ? 'tr' : 'en'; translate(); });
$('optimize').addEventListener('click',optimize);
for (const viewMode of ['baseline','optimized','difference']) $(viewMode).addEventListener('click',() => {
  mode = viewMode;
  for (const key of ['baseline','optimized','difference']) $(key).setAttribute('aria-pressed',key === mode);
  draw(true);
});
$('play').addEventListener('click',() => {
  if (playing) return stop();
  if (time >= Number($('time').max)) time = 0;
  playing = true;
  syncButtons();
  frame = requestAnimationFrame(tick);
});
$('time').addEventListener('input',() => { stop(); time = Number($('time').value); draw(true); });
$('tilt').addEventListener('input',() => draw(true));
translate();
optimize();
