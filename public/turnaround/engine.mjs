export const gates = Array.from({length:12}, (_,i) => 'A' + String(i+1).padStart(2,'0')).concat('R01','R02');
export const incidentAt = 70;
export const shiftEnd = 240;

export const scenario = {
  gates, incidentAt, closure: { gate:'A04', end:145 }, tugDelay: 24,
  flights: Array.from({length:30}, (_,i) => {
    const arrival = 12 + Math.floor(i/12)*62 + (i%12)*3;
    return {id:'TA'+(410+i), gate:gates[i%12], arrival, target:arrival+42,
      wide:[0,4,7,11].includes(i%12), weather:i===15?22:0, sector:['Oslo','Madrid','Dublin','Bergen','Rome','Vienna'][i%6]};
  }),
};

export const compatible = (flight, gate) => !flight.wide || ['A01','A05','A08','A12','R01','R02'].includes(gate);
const tasks = [
  ['deplane',5,null,[]],['cabin',9,'cabin',['deplane']],['bags',12,'ramp',['deplane']],
  ['fuel',9,'fuel',['deplane']],['board',11,null,['cabin','fuel']],
  ['push',5,'tug',['board','bags']],
];
const resourceCounts = {cabin:2,ramp:3,fuel:2,tug:2};
const position = gate => gates.indexOf(gate);
const travel = (a,b) => a ? Math.floor(Math.abs(position(a)-position(b))/4) : 0;

export function simulate(input, overrides={}) {
  const resources = Object.entries(resourceCounts).flatMap(([kind,count]) =>
    Array.from({length:count},(_,i)=>({id:kind+'-'+(i+1),kind,until:0,gate:null})));
  const flights = input.flights.map(flight => {
    const choice = overrides[flight.id];
    const editable = flight.arrival >= input.incidentAt;
    const gate = editable ? choice?.gate ?? flight.gate : flight.gate;
    if (!input.gates.includes(gate) || !compatible(flight,gate)) throw new Error('Incompatible gate for '+flight.id);
    return {...flight, gate, originalGate:flight.gate, priority:editable ? choice?.priority ?? 0 : 0,
      inbound:flight.arrival+flight.weather, jobs:{}, placed:null, departed:null, holds:{}};
  });
  const occupied = new Map(), events = [];
  const emit = (time,flight,type,detail) => events.push({time,flight,type,detail});
  const hold = (flight,time,type,detail) => {
    if (flight.holds[type] !== detail) emit(time,flight.id,'Hold',detail);
    flight.holds[type] = detail;
  };
  for(let time=0;time<=shiftEnd;time++) {
    if(time===input.incidentAt) {
      emit(time,null,'Incident',input.closure.gate+' closes to arrivals until '+clock(input.closure.end));
      const tug=resources.find(resource=>resource.id==='tug-1');
      tug.until=Math.max(time,tug.until)+input.tugDelay;
      emit(time,null,'Incident','Tug 1 unavailable for '+input.tugDelay+' minutes after its current job.');
    }
    for(const flight of flights) {
      if(flight.departed===null && flight.jobs.push?.end===time) {
        flight.departed=time; occupied.delete(flight.gate);
        emit(time,flight.id,'Departure','Pushback complete at '+flight.gate);
      }
      if(flight.weather && time===flight.arrival) emit(time,flight.id,'Inbound delay','Inbound estimate slips '+flight.weather+' minutes.');
    }
    for(const flight of flights) {
      if(flight.inbound>time || flight.placed!==null) continue;
      if(flight.gate===input.closure.gate && time>=input.incidentAt && time<input.closure.end) {
        hold(flight,time,'gate','Gate '+flight.gate+' is closed.'); continue;
      }
      if(occupied.has(flight.gate)) {
        hold(flight,time,'gate','Gate '+flight.gate+' occupied by '+occupied.get(flight.gate)+'.'); continue;
      }
      occupied.set(flight.gate,flight.id); flight.placed=time;
      emit(time,flight.id,'On stand','Aircraft on stand '+flight.gate);
    }
    const ready = flights.filter(f=>f.placed!==null && f.departed===null)
      .sort((a,b)=>b.priority-a.priority || a.target-b.target || a.id.localeCompare(b.id));
    for(const flight of ready) {
      for(const [name,duration,kind,deps] of tasks) {
        if(flight.jobs[name] || !deps.every(dep=>flight.jobs[dep]?.end<=time)) continue;
        const pool = resources.filter(resource=>resource.kind===kind);
        const resource = pool.find(entry=>entry.until+travel(entry.gate,flight.gate)<=time);
        if(kind && !resource) {hold(flight,time,name,'Waiting for '+kind+' capacity ('+name+').'); continue;}
        const end=time+duration;
        flight.jobs[name]={start:time,end,resource:resource?.id ?? null};
        if(resource) {resource.until=end;resource.gate=flight.gate;}
        emit(time,flight.id,'Task start',name+' · '+(resource?.id??'stand')+' · ends '+clock(end));
      }
    }
  }
  let unfinished=0,totalDelay=0,worstDelay=0,gateChanges=0;
  for(const flight of flights) {
    if(flight.departed===null) unfinished++;
    flight.delay=Math.max(0,(flight.departed ?? shiftEnd)-flight.target);
    totalDelay+=flight.delay;
    worstDelay=Math.max(worstDelay,flight.delay);
    if(flight.gate!==flight.originalGate) gateChanges++;
  }
  return {flights,events,metrics:{unfinished,totalDelay,worstDelay,gateChanges}};
}

export function clock(minute) {
  const whole=Math.max(0,Math.floor(minute))+360;
  return String(Math.floor(whole/60)).padStart(2,'0')+':'+String(whole%60).padStart(2,'0');
}
