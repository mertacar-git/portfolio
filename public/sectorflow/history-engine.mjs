export const airports = ['EWR','JFK','LGA'];
export const bucketMinutes = 15;
export const regionalLimit = 26;
const airportLimits = { EWR:11, JFK:12, LGA:10 };
const fixedLimits = { EWR:9, JFK:9, LGA:8 };
const freshness = 90;

export function scheduledMinute(hhmm) {
  const hour = Math.floor(hhmm / 100), minute = hhmm % 100;
  if (!Number.isInteger(hhmm) || hour < 0 || hour > 24 || minute > 59 || (hour === 24 && minute !== 0)) {
    throw RangeError('Invalid departure time: ' + hhmm);
  }
  return hour * 60 + minute;
}

export function latestReport(reports, now) {
  const report = reports.findLast(item => item.minute <= now);
  return report && now - report.minute <= freshness ? report : null;
}

export function weatherClass(report) {
  if (!report) return 'unknown';
  if (report.codes.includes('TS') || (report.visibility !== null && report.visibility <= 2)) return 'restricted';
  if (report.visibility !== null && report.visibility <= 5) return 'reduced';
  if (report.visibility === null) return 'unknown';
  return 'normal';
}

export function runwayProxy(report, airport) {
  const state = weatherClass(report);
  const multiplier = state === 'restricted' ? .5 : state === 'reduced' ? .75 : 1;
  return Math.floor(airportLimits[airport] * multiplier);
}

const order = (a,b) => a.scheduled-b.scheduled || a.id-b.id;
const bucketsFor = () => Object.fromEntries(airports.map(id => [id,[]]));

export function observedReplay(flights) {
  const counts = bucketsFor();
  const known = flights.filter(flight => flight.observed !== null);
  for (const flight of flights) {
    const planned = Math.floor(flight.scheduled / bucketMinutes);
    const window = index => counts[flight.origin][index] ??= { scheduled:0,observed:0 };
    window(planned).scheduled++;
    if (flight.observed !== null) window(Math.floor(flight.observed / bucketMinutes)).observed++;
  }
  return { counts, known, missing:flights.length-known.length };
}

export function simulateSlots(flights, weather, flexible) {
  const departure = new Map();
  const buckets = bucketsFor();
  const pool = flights.slice().sort(order);
  const queues = bucketsFor();
  let next = 0;
  const end = Math.max(1440,...pool.map(flight => flight.scheduled)) + 1440;
  for (let time = 0; time <= end; time += bucketMinutes) {
    const limits = Object.fromEntries(airports.map(id => {
      const proxy = runwayProxy(latestReport(weather[id],time),id);
      return [id,flexible ? proxy : Math.min(proxy,fixedLimits[id])];
    }));
    const stats = Object.fromEntries(airports.map(id => [id,{ limit:limits[id], released:0,queued:0 }]));
    let used = 0;
    for (let minute = time; minute < time + bucketMinutes; minute++) {
      while (next < pool.length && pool[next].scheduled <= minute) {
        const flight = pool[next++];
        queues[flight.origin].push(flight);
      }
      const ready = airports.filter(id => queues[id].length && stats[id].released < limits[id]);
      ready.sort((a,b) => order(queues[a][0],queues[b][0]));
      for (const id of ready.slice(0,regionalLimit-used)) {
        const flight = queues[id].shift();
        departure.set(flight.id,minute);
        stats[id].released++;
        used++;
      }
    }
    for (const id of airports) {
      stats[id].queued = queues[id].length;
      buckets[id].push(stats[id]);
    }
    if (departure.size === pool.length && time >= 1440) break;
  }
  if (departure.size !== pool.length) throw Error('Slot model did not release every flight.');
  return { departure,buckets };
}

export function delaySummary(delays) {
  const positive = delays.map(delay => Math.max(0,delay)).sort((a,b) => a-b);
  return {
    total:positive.reduce((sum,delay) => sum+delay,0),
    p95:positive[Math.ceil(positive.length*.95)-1] ?? 0,
    delayed:positive.filter(delay => delay >= 15).length,
  };
}
