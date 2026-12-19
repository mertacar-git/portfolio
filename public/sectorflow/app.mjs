import { affected, capacity, makeTraffic, sectors, simulate, stormStart, strategies } from './engine.mjs';
import { airspace } from './map.mjs';

const $ = id => document.getElementById(id);
const text = {
  en: { lab:'Airspace decision lab', synthetic:'Synthetic traffic', title:'Weather disruption', subtitle:'Compare how two traffic plans absorb the same storm.', stress:'Run 30 weather scenarios', 'severity-label':'Capacity loss', 'duration-label':'Storm duration', 'legend-traffic':'Aircraft', 'legend-queue':'Queued entries', 'legend-storm':'Weather restriction', 'detail-title':'Sector pressure', 'detail-subtitle':'Five-minute demand and capacity', 'results-title':'Weather sensitivity', 'results-subtitle':'Same traffic, paired weather scenarios', footer:'Fictional sectors and flights · Simulation time starts at 14:00 UTC', hold:'Ground hold', reroute:'Reroute', hybrid:'Hybrid', total:'Total delay', worst:'Worst flight delay', extra:'Extra flight time', idle:'Run the paired scenarios to see when the better plan changes.', pending:'Running paired scenarios…', faster:'scenarios with lower delay', equal:'Ties', reversal:'Ranking reversal', extreme:'Largest difference', inspect:'Load scenario', branch:'Branch here', branched:'Branch from', capacity:'capacity', demand:'demand', queue:'queued', affected:'Storm sector', clear:'Normal sector', traces:'Delayed entries', play:'Play', pause:'Pause' },
  tr: { lab:'Hava sahası karar laboratuvarı', synthetic:'Sentetik trafik', title:'Hava kaynaklı aksama', subtitle:'İki trafik planını aynı fırtına altında karşılaştır.', stress:'30 hava senaryosunu çalıştır', 'severity-label':'Kapasite kaybı', 'duration-label':'Fırtına süresi', 'legend-traffic':'Uçak', 'legend-queue':'Bekleyen giriş', 'legend-storm':'Hava kısıtlaması', 'detail-title':'Sektör yükü', 'detail-subtitle':'Beş dakikalık talep ve kapasite', 'results-title':'Hava koşullarına duyarlılık', 'results-subtitle':'Aynı trafik, eşleştirilmiş hava senaryoları', footer:'Kurgusal sektörler ve uçuşlar · Simülasyon 14.00 UTC’de başlar', hold:'Yerde bekletme', reroute:'Rota değiştir', hybrid:'Karma plan', total:'Toplam gecikme', worst:'En uzun gecikme', extra:'Ek uçuş süresi', idle:'Plan sıralamasının hangi koşullarda değiştiğini görmek için senaryoları çalıştır.', pending:'Eşleştirilmiş senaryolar çalışıyor…', faster:'senaryoda daha düşük gecikme', equal:'Berabere', reversal:'Sıralamanın tersine döndüğü senaryo', extreme:'En büyük fark', inspect:'Senaryoyu yükle', branch:'Buradan dallandır', branched:'Dallanma', capacity:'kapasite', demand:'talep', queue:'kuyruk', affected:'Fırtına sektörü', clear:'Normal sektör', traces:'Geciken girişler', play:'Oynat', pause:'Duraklat' },
};
let language = navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
let words = text[language];
const traffic = makeTraffic();
const state = { time:54, depth:true, selected:'N3', playing:false, fork:null, results:null };
const plans = ['a', 'b'];
const colors = ['#6ae3ed', '#bd9cfe'];
const fmt = value => new Intl.NumberFormat(language).format(value);
const clock = time => String(14 + Math.floor(time / 60)).padStart(2,'0') + ':' + String(Math.floor(time) % 60).padStart(2,'0');
const weather = () => ({ severity:Number($('severity').value), duration:Number($('duration').value) });
const strategiesNow = () => plans.map(key => $('strategy-' + key).value);
const map = plans.map((key, i) => airspace($('map-' + key), colors[i], selectSector));
const chart = $('chart');
const ctx = chart.getContext('2d');
let reports = [];
let dirty = true;
let lastReadout = -1;
let lastTrace = '';
let frame = 0, previous = 0;
let stressId = 0;
const worker = new Worker(new URL('./stress-worker.mjs',import.meta.url), { type:'module' });

function node(tag, value, cls) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (cls) element.className = cls;
  return element;
}

function selectSector(id) {
  state.selected = id;
  $('sector').value = id;
  $('flight-detail').hidden = true;
  draw(true);
}

function translate() {
  words = text[language];
  document.documentElement.lang = language;
  for (const [id, value] of Object.entries(words)) if ($(id)) $(id).textContent = value;
  $('language').textContent = language === 'en' ? 'TR' : 'EN';
  document.querySelector('.day-link').textContent = language === 'en' ? 'Busy day lab ↗' : 'Yoğun gün laboratuvarı ↗';
  document.querySelector('.history-link').textContent = language === 'en' ? 'NYC replay ↗' : 'NYC arşiv tekrarı ↗';
  $('elevation-label').textContent = language === 'en' ? 'Map tilt' : 'Harita eğimi';
  for (const select of plans.map(key => $('strategy-' + key))) {
    for (const option of select.options) option.textContent = words[option.value];
  }
  syncPlayback();
  updateMetrics();
  showStress();
  draw(true);
}

for (const id of plans) {
  const select = $('strategy-' + id);
  for (const strategy of strategies) select.add(new Option(strategy, strategy));
  select.value = id === 'a' ? 'hold' : 'hybrid';
  select.addEventListener('change', () => invalidate());
}
for (const sector of sectors) $('sector').add(new Option(sector.id));
$('sector').value = state.selected;

function updateMetrics() {
  reports.forEach((report, index) => {
    const id = plans[index];
    $('name-' + id).textContent = words[report.strategy];
    $('metrics-' + id).replaceChildren(...['total','worst','extra'].map(key => {
      const metric = node('div', undefined, 'metric');
      metric.append(node('strong',fmt(report[key])), node('span',words[key] + ' · min'));
      return metric;
    }));
  });
  const options = weather();
  $('severity-value').textContent = options.severity + '%';
  $('duration-value').textContent = options.duration + ' min';
  $('fork').textContent = state.fork ? words.branched + ' ' + clock(state.fork.time) + ' ×' : words.branch;
  $('fork').setAttribute('aria-pressed', Boolean(state.fork));
}

function recompute() {
  $('flight-detail').hidden = true;
  const options = weather();
  reports = strategiesNow().map((strategy, i) =>
    simulate(traffic, options, strategy, i && state.fork ? { time:state.fork.time, base:$('strategy-a').value } : null));
  $('time').max = Math.ceil(Math.max(...reports.map(report => report.end)) / 5) * 5;
  state.time = Math.min(state.time, Number($('time').max));
  updateMetrics();
  draw(true);
}

function invalidate() {
  stressId++;
  $('stress').disabled = false;
  state.results = null;
  showStress();
  if (!dirty) {
    dirty = true;
    requestAnimationFrame(() => { dirty = false; recompute(); });
  }
}

function plot() {
  if (!reports.length) return;
  const width = chart.clientWidth, height = chart.clientHeight;
  const scale = Math.min(2, devicePixelRatio || 1);
  if (chart.width !== Math.round(width * scale) || chart.height !== Math.round(height * scale)) {
    chart.width = Math.round(width * scale);
    chart.height = Math.round(height * scale);
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,width,height);
  const left = 32, right = width - 12, top = 12, base = height - 26;
  const maxTime = Number($('time').max);
  const options = weather();
  const demand = reports.map(report => report.series[state.selected]);
  const max = Math.max(12, ...demand.flatMap(series => Array.from(series, row => row?.demand ?? 0)));
  const x = minute => left + (right - left) * minute / maxTime;
  const y = value => base - (base - top) * value / max;
  ctx.font = '10px ui-monospace, monospace';
  if (affected.has(state.selected) && options.severity > 0) {
    ctx.fillStyle = '#ba70ab24';
    ctx.fillRect(x(stormStart), top, x(stormStart + options.duration) - x(stormStart), base - top);
  }
  function line(points, color, width = 1) {
    ctx.beginPath();
    for (const [i, point] of points.entries()) i ? ctx.lineTo(...point) : ctx.moveTo(...point);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  for (const value of [0, Math.round(max / 2), max]) {
    line([[left,y(value)],[right,y(value)]],'#294051');
    ctx.fillStyle = '#a0b5c6';
    ctx.fillText(value, 8, y(value) + 3);
  }
  for (let minute = 0; minute <= maxTime; minute += 30) {
    ctx.fillStyle = '#a0b5c6';
    ctx.fillText(clock(minute), Math.min(right - 28, x(minute) - 12), base + 15);
  }
  const buckets = Array.from({ length:Math.floor(maxTime / 5) + 1 }, (_, i) => i);
  ctx.setLineDash([4,3]);
  line(buckets.flatMap(i => [[x(i*5),y(capacity(state.selected,i*5,options))],[x(Math.min(maxTime,(i+1)*5)),y(capacity(state.selected,i*5,options))]]),'#ffd18b');
  ctx.setLineDash([]);
  demand.forEach((rows,i) => line(buckets.map(j => [x(j*5),y(rows[j]?.demand ?? 0)]),colors[i],1.7));
  line([[x(state.time),top],[x(state.time),base]],'#e4edf6');
}

function draw(force = false) {
  if (!reports.length) return;
  const options = weather();
  const time = Math.floor(state.time);
  map.forEach((view,i) => view.draw(reports[i],state.time,options,state.selected,state.depth,Number($('elevation').value)));
  if (!force && lastReadout === time) return;
  lastReadout = time;
  $('clock').textContent = clock(time);
  $('time').value = time;
  const slot = Math.floor(time / 5);
  const rows = reports.map(report => report.series[state.selected][slot]);
  const cap = capacity(state.selected,slot*5,options);
  $('trace').textContent = state.selected + ' · ' + words.capacity + ' ' + cap + ' · ' +
    rows.map((row,i) => (i ? 'B ' : 'A ') + (row?.demand ?? 0) + ' ' + words.demand + ', ' + (row?.queue ?? 0) + ' ' + words.queue).join(' / ');
  const trace = state.selected + '/' + slot + '/' + rows.map(row => row?.ids.join(',') ?? '').join('/');
  if (trace !== lastTrace) {
    lastTrace = trace;
    $('trace-flights').replaceChildren(...rows.flatMap((row,i) => (row?.ids ?? []).slice(0,6).map(id => {
    const chip = node('button',(i ? 'B ' : 'A ') + id,'trace-chip');
    chip.addEventListener('click', () => {
      const flight = reports[i].flights.find(item => item.id === id);
      const leg = flight.legs.find(item => item.sector === state.selected);
      $('flight-detail').hidden = false;
      $('flight-detail').textContent = chip.textContent + ' · ' + flight.route.join(' → ') + ' · ' +
        leg.sector + ' ' + clock(leg.requested) + ' → ' + clock(leg.enter) + ' (+' + (leg.enter - leg.requested) + ' min)';
    });
    return chip;
    })));
  }
  plot();
}

function showStress() {
  const output = $('stress-results');
  if (!state.results) {
    output.replaceChildren(node('p',words.idle));
    return;
  }
  const rows = state.results;
  const count = [rows.filter(row => row.delta < 0).length,rows.filter(row => row.delta > 0).length];
  const cards = node('div',undefined,'result-row');
  count.forEach((wins,i) => {
    const card = node('div');
    card.append(node('strong',(i ? 'B' : 'A') + ' · ' + wins + '/' + rows.length), node('span',words.faster));
    cards.append(card);
  });
  output.replaceChildren(cards,node('p',words.equal + ' · ' + (rows.length - count[0] - count[1])));
  const byDifference = rows.slice().sort((a,b) => Math.abs(b.delta) - Math.abs(a.delta));
  const flip = byDifference.find(row => rows[0].delta * row.delta < 0);
  const cases = [[words.extreme, byDifference[0]]];
  if (flip && flip !== byDifference[0]) cases.push([words.reversal, flip]);
  else if (flip) cases[0][0] = words.reversal;
  for (const [label,row] of cases) {
    const item = node('div',undefined,'scenario');
    const load = node('button',words.inspect);
    load.addEventListener('click',() => {
      $('severity').value = row.severity;
      $('duration').value = row.duration;
      recompute();
    });
    const detail = node('div');
    detail.append(node('strong',label),node('p',row.severity + '% · ' + row.duration + ' min · A ' + fmt(row.a) + ' / B ' + fmt(row.b) + ' min'));
    item.append(detail,load);
    output.append(item);
  }
}

worker.onmessage = ({ data }) => {
  if (data.id !== stressId) return;
  state.results = data.rows;
  showStress();
  $('stress').disabled = false;
};
worker.onerror = () => {
  $('stress-results').textContent = language === 'en' ? 'Scenario worker could not start.' : 'Senaryo işlemi başlatılamadı.';
  $('stress').disabled = false;
};
$('stress').addEventListener('click', () => {
  $('stress').disabled = true;
  $('stress-results').textContent = words.pending;
  worker.postMessage({
    id:++stressId, weather:weather(), strategies:strategiesNow(),
    fork:state.fork && { time:state.fork.time,base:$('strategy-a').value },
  });
});

function syncPlayback() {
  $('play').textContent = state.playing ? '❚❚' : '▶';
  $('play').setAttribute('aria-label', state.playing ? words.pause : words.play);
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function tick(now) {
  const elapsed = previous ? Math.min(.10,(now - previous) / 1000) : 0;
  previous = now;
  const before = Math.floor(state.time);
  state.time = Math.min(Number($('time').max),state.time + elapsed * Number($('speed').value));
  if (!reduce.matches || before !== Math.floor(state.time)) draw();
  if (state.time < Number($('time').max)) frame = requestAnimationFrame(tick);
  else stop();
}
function stop() {
  cancelAnimationFrame(frame);
  previous = 0;
  state.playing = false;
  syncPlayback();
}
$('play').addEventListener('click',() => {
  if (state.playing) return stop();
  if (state.time >= Number($('time').max)) state.time = 0;
  state.playing = true;
  syncPlayback();
  frame = requestAnimationFrame(tick);
});
$('time').addEventListener('input',() => { stop(); state.time = Number($('time').value); draw(true); });
$('sector').addEventListener('change',() => selectSector($('sector').value));
$('language').addEventListener('click',() => { language = language === 'en' ? 'tr' : 'en'; translate(); });
$('fork').addEventListener('click',() => {
  state.fork = state.fork ? null : { time:Math.floor(state.time) };
  updateMetrics();
  invalidate();
});
for (const id of ['severity','duration']) $(id).addEventListener('input',invalidate);
$('elevation').addEventListener('input',() => {
  $('elevation-value').textContent = $('elevation').value + '°';
  draw(true);
});
for (const depth of [false,true]) {
  $('view' + (depth ? '3d' : '2d')).addEventListener('click',() => {
    state.depth = depth;
    $('elevation-control').hidden = !depth;
    $('view3d').setAttribute('aria-pressed',depth);
    $('view2d').setAttribute('aria-pressed',!depth);
    draw(true);
  });
}
new ResizeObserver(plot).observe(chart);
dirty = false;
recompute();
translate();
