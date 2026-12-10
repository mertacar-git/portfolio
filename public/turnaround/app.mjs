import { apron } from './apron.mjs';
import { clock, compatible, gates, incidentAt, scenario, shiftEnd, simulate } from './engine.mjs';

const $=id=>document.getElementById(id);
const baseline=simulate(scenario);
const worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const map=apron($('map'),scenario,selectFlight);
const labels={baseline:'Baseline',draft:'Draft',suggested:'Suggested',active:'Applied'};
const metricKeys={totalDelay:'Total flight-minutes',worstDelay:'Worst delay',unfinished:'Unfinished turns',gateChanges:'Gate changes'};
let active={overrides:{},report:baseline}, draft, suggested, revision=0, request=0, pending;
let time=62, selected='TA425', playing=false, raf=0, previous=0, lastMinute=-1;
let reports={baseline};
let timing;

try {
  const saved=JSON.parse(localStorage.getItem('turnaround-shift-v1')??'null');
  if(saved && Number.isInteger(saved.revision) && saved.revision>0) {
    active={overrides:saved.overrides,report:simulate(scenario,saved.overrides)};
    revision=saved.revision;
  }
} catch {}
reports.active=active.report;

function element(tag,text,css) {
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(css)node.className=css;
  return node;
}
function current() {return reports[$('view').value]??baseline;}
function message(value) {$('status').textContent=value;}
function candidate() {return $('view').value==='draft'?draft:$('view').value==='suggested'?suggested:null;}
function syncOptions() {
  for(const option of $('view').options)option.disabled=!reports[option.value];
  $('apply').disabled=Boolean(pending)||!(candidate()?.base===revision);
  $('rev').textContent='REV '+revision;
}
function selectFlight(id) {
  selected=id;
  $('flight').value=id;
  const flight=scenario.flights.find(row=>row.id===id);
  const editable=flight.arrival>=incidentAt;
  $('gate').replaceChildren(...gates.filter(gate=>compatible(flight,gate)).map(gate=>new Option(gate)));
  $('gate').value=active.overrides[id]?.gate ?? flight.gate;
  $('priority').checked=(active.overrides[id]?.priority??0)>0;
  $('priority').disabled=!editable;
  $('gate').disabled=!editable;
  $('preview').disabled=!editable;
  refresh();
}
function renderMetrics() {
  $('metrics').replaceChildren(...Object.entries(metricKeys).map(([key,label])=>{
    const card=element('div',undefined,'metric');
    card.append(element('span',label));
    const max=Math.max(1,...Object.values(reports).map(report=>report.metrics[key]));
    for(const [id,report] of Object.entries(reports)) {
      const row=element('div',undefined,'metric-row');
      row.append(element('span',labels[id]),element('strong',String(report.metrics[key])));
      const bar=element('meter');bar.max=max;bar.value=report.metrics[key];
      bar.setAttribute('aria-label',labels[id]+' '+label);
      row.append(bar);card.append(row);
    }
    return card;
  }));
  const report=current();
  const changes=report.flights.map((flight,index)=>({flight,delta:flight.delay-baseline.flights[index].delay}))
    .filter(item=>item.delta!==0).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const box=$('flight-deltas');
  box.replaceChildren();
  if(changes.length) {
    box.append(element('span','Change from baseline'));
    for(const {flight,delta} of changes) {
      const button=element('button',flight.id+' '+(delta>0?'+':'')+delta+' min',delta>0?'worse':'better');
      button.addEventListener('click',()=>{selectFlight(flight.id);seek(flight.placed??flight.inbound);});
      box.append(button);
    }
  }
}
function renderTimeline(report) {
  $('gantt').replaceChildren(...gates.map(gate=>{
    const lane=element('div',undefined,'lane'), track=element('div');
    track.append(element('i',undefined,'head'));
    for(const f of report.flights.filter(row=>row.gate===gate && row.placed!==null)) {
      const button=element('button',f.id);
      button.style.left=(f.placed/shiftEnd*100)+'%';
      button.style.width=(((f.departed??shiftEnd)-f.placed)/shiftEnd*100)+'%';
      button.title=f.id+' · '+clock(f.placed)+'–'+clock(f.departed??shiftEnd);
      button.setAttribute('aria-pressed',String(f.id===selected));
      button.addEventListener('click',()=>{selectFlight(f.id);seek(f.placed);});
      track.append(button);
    }
    lane.append(element('span',gate),track);return lane;
  }));
}
function renderFlight(report) {
  const f=report.flights.find(row=>row.id===selected);
  const status=element('p',f.sector+' · '+f.originalGate+(f.gate===f.originalGate?'':' → '+f.gate)+' · '+f.delay+' min extra');
  const times=element('p','Inbound '+clock(f.inbound)+' · Target '+clock(f.target)+' · '+(f.departed===null?'Unfinished':'Off stand '+clock(f.departed)));
  const taskList=element('div',undefined,'task-list');
  for(const [key,job] of Object.entries(f.jobs)) {
    const item=element('span',key+' '+clock(job.start));
    item.title=job.resource??'Stand';taskList.append(item);
  }
  $('flight-detail').replaceChildren(element('strong',f.id),status,times,taskList);
  $('log').replaceChildren(...report.events.filter(event=>event.flight===selected||event.type==='Incident').map(event=>{
    const row=element('li'),button=element('button',clock(event.time)+' · '+event.type);
    button.addEventListener('click',()=>seek(event.time));
    row.append(button,element('p',event.detail));return row;
  }));
}
function draw() {
  const minute=Math.floor(time);
  map.draw(current(),reduceMotion.matches?minute:time,selected);
  if(minute===lastMinute)return;
  lastMinute=minute;
  $('clock').textContent=clock(minute);
  $('time').value=minute;
  $('gantt').style.setProperty('--playhead',(minute/shiftEnd*100)+'%');
}
function refresh() {
  syncOptions();renderMetrics();renderTimeline(current());renderFlight(current());lastMinute=-1;draw();
}
function stop() {
  if(timing) {
    timing=null;
    $('performance').textContent='Measurement interrupted.';
  }
  playing=false;cancelAnimationFrame(raf);$('play').textContent='▶';$('play').setAttribute('aria-label','Play shift');
}
function seek(minute) {stop();time=minute;draw();}
function tick(now) {
  const interval=now-previous;
  const elapsed=Math.min(interval,100);previous=now;
  const drawStart=performance.now();
  time=Math.min(shiftEnd,time+elapsed*.02);draw();
  if(timing) {
    if(now-timing.start>500&&interval>0) {
      timing.frames.push(interval);timing.draw.push(performance.now()-drawStart);
    }
    if(now-timing.start>=12500) {
      const percentile=values=>values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
      const {frames,draw:work}=timing;
      const fps=frames.length*1000/frames.reduce((sum,value)=>sum+value,0);
      $('performance').textContent=frames.length+' frames · '+fps.toFixed(1)+' FPS · frame P95 '+percentile(frames).toFixed(2)+' ms · draw P95 '+percentile(work).toFixed(2)+' ms';
      timing=null;stop();return;
    }
    if(time===shiftEnd)time=0;
  }
  if(time===shiftEnd)stop();else if(playing)raf=requestAnimationFrame(tick);
}
$('benchmark').addEventListener('click',()=>{
  stop();time=0;previous=performance.now();
  timing={start:previous,frames:[],draw:[]};
  $('performance').textContent='Measuring visible playback…';
  playing=true;$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','Pause shift');
  raf=requestAnimationFrame(tick);
});
function send(optimize) {
  if(pending)return;
  const base=revision;
  const overrides=optimize?active.overrides:{...active.overrides,[selected]:{gate:$('gate').value,priority:Number($('priority').checked)}};
  pending={id:++request,base,optimize,overrides};
  $('preview').disabled=true;$('suggest').disabled=true;$('apply').disabled=true;
  message(optimize?'Searching candidate assignments…':'Simulating draft…');
  worker.postMessage({id:request,scenario,overrides,optimize});
}
function finish({id,result,error}) {
  if(!pending||pending.id!==id)return;
  const task=pending;pending=null;
  $('preview').disabled=$('gate').disabled;$('suggest').disabled=false;
  if(error) {message(error);syncOptions();return;}
  if(task.base!==revision) {message('The shift changed. Preview again.');syncOptions();return;}
  if(task.optimize) {
    suggested={...result,base:task.base};
    reports.suggested=suggested.report;
    $('view').value='suggested';
    message('Tested '+result.evaluated+' plans. Suggested '+result.report.metrics.totalDelay+' extra flight-minutes.');
  } else {
    draft={report:result,overrides:task.overrides,base:task.base};
    reports.draft=result;
    $('view').value='draft';
    message('Draft ready. '+result.metrics.totalDelay+' extra flight-minutes across the shift.');
  }
  refresh();
}
worker.onmessage=({data})=>finish(data);
worker.onerror=()=>{if(pending)finish({id:pending.id,error:'The simulation worker is unavailable.'});};
for(const f of scenario.flights)$('flight').add(new Option(f.id+' · '+f.sector,f.id));
$('flight').addEventListener('change',()=>selectFlight($('flight').value));
$('view').addEventListener('change',refresh);
$('time').addEventListener('input',()=>seek(Number($('time').value)));
$('incident').addEventListener('click',()=>{selectFlight('TA425');seek(incidentAt);message('A04 closed. Preview another gate or calculate a recovery plan.');});
$('play').addEventListener('click',()=>{
  if(playing){stop();return;}
  if(time>=shiftEnd)time=0;
  playing=true;previous=performance.now();$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','Pause shift');
  raf=requestAnimationFrame(tick);
});
$('preview').addEventListener('click',()=>send(false));
$('suggest').addEventListener('click',()=>send(true));
$('apply').addEventListener('click',()=>{
  const plan=candidate();
  if(!plan||plan.base!==revision)return;
  active=plan;revision++;
  try {localStorage.setItem('turnaround-shift-v1',JSON.stringify({revision,overrides:active.overrides}));} catch {}
  reports={baseline,active:active.report};draft=undefined;suggested=undefined;
  $('view').value='active';selectFlight(selected);seek(incidentAt);
  message('Revision '+revision+' applied from the disruption checkpoint.');
});
function download(contents,type,filename) {
  const blob=new Blob([contents],{type});
  const href=URL.createObjectURL(blob);
  Object.assign(document.createElement('a'),{href,download:filename}).click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
}
$('export').addEventListener('click',()=>{
  download(JSON.stringify({schema:1,scenario,revision,selected,time,overrides:active.overrides,reports},null,2),
    'application/json','turnaround-replay.json');
});
$('csv').addEventListener('click',()=>{
  const rows=['plan,flight,gate,target,off_stand,delay_minutes',...Object.entries(reports).flatMap(([plan,report])=>
    report.flights.map(flight=>[plan,flight.id,flight.gate,clock(flight.target),
      flight.departed===null?'':clock(flight.departed),flight.delay].join(',')))];
  download(rows.join('\n')+'\n','text/csv','turnaround-plans.csv');
});
$('reset').addEventListener('click',()=>{
  revision++;
  active={overrides:{},report:baseline};
  try {localStorage.removeItem('turnaround-shift-v1');} catch {}
  reports={baseline,active:baseline};draft=undefined;suggested=undefined;
  $('view').value='baseline';selectFlight('TA425');seek(62);
  message('Shift reset to the baseline.');
});
$('import').addEventListener('click',()=>$('file').click());
$('file').addEventListener('change',async()=>{
  try {
    const file=$('file').files[0];
    if(!file)return;
    if(file.size>2_000_000)throw new Error('Replay exceeds 2 MB.');
    const data=JSON.parse(await file.text());
    if(data.schema!==1||JSON.stringify(data.scenario)!==JSON.stringify(scenario)||
      !data.overrides||typeof data.overrides!=='object'||Array.isArray(data.overrides))throw new Error('Incompatible replay.');
    const overrides={};
    for(const [id,edit] of Object.entries(data.overrides)) {
      const flight=scenario.flights.find(entry=>entry.id===id);
      if(!flight||flight.arrival<incidentAt||!edit||typeof edit!=='object'||
        (edit.gate!==undefined&&(!gates.includes(edit.gate)||!compatible(flight,edit.gate)))||
        (edit.priority!==undefined&&![0,1].includes(edit.priority)))throw new Error('Invalid replay assignment.');
      overrides[id]={gate:edit.gate,priority:edit.priority};
    }
    const report=simulate(scenario,overrides);
    active={overrides,report};revision++;
    try {localStorage.setItem('turnaround-shift-v1',JSON.stringify({revision,overrides}));} catch {}
    reports={baseline,active:report};draft=undefined;suggested=undefined;
    $('view').value='active';selectFlight(scenario.flights.some(f=>f.id===data.selected)?data.selected:selected);
    seek(Number.isFinite(data.time)?Math.min(shiftEnd,Math.max(0,data.time)):incidentAt);
    message('Replay imported and recomputed.');
  } catch(error) {message(error.message);}
  finally {$('file').value='';}
});
selectFlight(selected);
