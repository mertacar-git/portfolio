import { sectors } from './engine.mjs';

const limits = new Map(sectors.map(s => [s.id, Math.max(3, s.cap - 3)]));
const minutes = [6, 8, 9, 8, 6];
const flightTime = id => minutes[Number(id[1]) - 1];
const windowSize = 5;
export const releaseMinute = 55;
export const forecasts = [
  { published:0, bands:[{ from:40, until:95, ids:['N3','N4'], loss:65 }] },
  { published:55, bands:[{ from:45, until:125, ids:['N3','N4'], loss:75 }, { from:95, until:160, ids:['S3','S4'], loss:55 }] },
  { published:105, bands:[{ from:45, until:112, ids:['N3','N4'], loss:75 }, { from:92, until:175, ids:['S3','S4'], loss:70 }] },
];
export const actual = [
  { from:45, until:115, ids:['N3','N4'], loss:80 },
  { from:90, until:175, ids:['S3','S4'], loss:75 },
];
export const baselinePolicy = { hold:20, divert:Infinity };

export function forecastAt(time, bulletins = forecasts) {
  return bulletins.findLast(item => item.published <= time);
}

export function weatherLoss(bands, sector, minute) {
  return bands.reduce((loss, cell) =>
    cell.ids.includes(sector) && minute >= cell.from && minute < cell.until ? Math.max(loss, cell.loss) : loss, 0);
}

export function sectorLimit(bands, sector, minute) {
  return Math.round(limits.get(sector) * (1 - weatherLoss(bands, sector, minute) / 100));
}

export function makeDay() {
  return Array.from({ length:54 }, (_, index) => {
    const north = index % 4 !== 3;
    const row = north ? 'N' : 'S';
    const other = north ? 'S' : 'N';
    const forward = [1,2,3,4,5].map(col => row + col);
    const alternate = [row+'1',row+'2',other+'2',other+'3',other+'4',other+'5',row+'5'];
    const turn = 22 + index % 5;
    const first = 12 + (index * 37) % 61;
    return Array.from({ length:4 }, (_, leg) => {
      const reverse = Boolean((index + leg) % 2);
      return {
        id:'SF' + (100 + index * 4 + leg), tail:'SF-' + String(index+1).padStart(2,'0'),
        next:leg < 3 ? 'SF' + (101 + index * 4 + leg) : null,
        previous:leg ? 'SF' + (99 + index * 4 + leg) : null,
        depart:first + leg * (65 + index % 6), turn,
        origin:(reverse ? 'E' : 'W') + row,
        destination:(reverse ? 'W' : 'E') + row,
        base:reverse ? forward.toReversed() : forward,
        alternate:reverse ? alternate.toReversed() : alternate,
      };
    });
  }).flat();
}

function exposure(route, time, bands) {
  let score = 0;
  for (const sector of route) {
    score += weatherLoss(bands,sector,time) / 100 * flightTime(sector);
    time += flightTime(sector);
  }
  return score;
}

function decide(flight, now, outlook, policy) {
  const bands = outlook?.bands ?? [];
  const initial = exposure(flight.base,now,bands);
  const held = Math.min(policy.hold,Math.round(initial * 2));
  const normal = { route:flight.base, hold:held };
  const alternate = exposure(flight.alternate,now,bands);
  if (initial - alternate >= policy.divert) return { route:flight.alternate, hold:0 };
  return normal;
}

export function runDay(day, bands = actual, options = {}) {
  const { policy = baselinePolicy, branch = Infinity, bulletins = forecasts } = options;
  const series = Object.fromEntries(sectors.map(s => [s.id, []]));
  const airportSlots = new Map();
  const flights = day.map(f => ({ ...f, legs:[], rotation:0, ground:0, airport:0, queue:0 }));
  const byId = new Map(flights.map(f => [f.id,f]));
  const events = flights.filter(f => !f.previous).map(f => ({ flight:f, time:f.depart, stage:'plan' }));
  const order = (a,b) => a.time - b.time || a.flight.id.localeCompare(b.flight.id);
  while (events.length) {
    events.sort(order);
    const { flight, time, stage } = events.shift();
    if (stage === 'plan') {
      const outlook = forecastAt(time,bulletins);
      const decision = decide(flight,time,outlook,time < branch ? baselinePolicy : policy);
      flight.decisionAt = time;
      flight.forecast = outlook?.published;
      flight.rotation = time - flight.depart;
      flight.route = decision.route;
      flight.ground = decision.hold;
      events.push({ flight,time:time + flight.ground,stage:'takeoff' });
      continue;
    }
    if (stage === 'takeoff') {
      let slot = Math.floor(time / windowSize);
      const key = i => flight.origin + '/' + i;
      while ((airportSlots.get(key(slot)) ?? 0) >= 3) slot++;
      airportSlots.set(key(slot),(airportSlots.get(key(slot)) ?? 0) + 1);
      flight.takeoff = Math.max(time,slot * windowSize);
      flight.airport = flight.takeoff - time;
      events.push({ flight,time:flight.takeoff,stage:'sector' });
      continue;
    }
    if (stage === 'finish') {
      flight.at = time;
      flight.extra = flight.route.reduce((sum,id) => sum + flightTime(id),0)
        - flight.base.reduce((sum,id) => sum + flightTime(id),0);
      flight.delay = flight.rotation + flight.ground + flight.airport + flight.queue + flight.extra;
      const next = byId.get(flight.next);
      if (next) events.push({ flight:next,time:Math.max(next.depart,time + next.turn),stage:'plan' });
      continue;
    }
    const sector = flight.route[flight.legs.length];
    let slot = Math.floor(time / windowSize);
    const window = i => series[sector][i] ??= { demand:0,admitted:0,queue:0,ids:[] };
    window(slot).demand++;
    while (window(slot).admitted >= sectorLimit(bands,sector,slot * windowSize)) {
      window(slot).queue++;
      window(slot).ids.push(flight.id);
      slot++;
    }
    window(slot).admitted++;
    const enter = Math.max(time,slot * windowSize);
    const exit = enter + flightTime(sector);
    flight.queue += enter - time;
    flight.legs.push({ sector,requested:time,enter,exit });
    events.push({ flight,time:exit,stage:flight.legs.length === flight.route.length ? 'finish' : 'sector' });
  }
  const totals = {};
  for (const key of ['rotation','ground','airport','queue','extra','delay']) {
    totals[key] = flights.reduce((sum,flight) => sum + flight[key],0);
  }
  const delays = flights.map(flight => flight.delay).sort((a,b) => a-b);
  return {
    flights, series, totals,
    p95:delays[Math.ceil(delays.length * .95) - 1] ?? 0,
    end:Math.max(0,...flights.map(flight => flight.at)),
  };
}

export function optimizeDay(day, branch = releaseMinute, weight = 1) {
  const bulletin = forecastAt(branch);
  const published = forecasts.filter(item => item.published <= branch);
  const observed = actual.map(cell => ({ ...cell, until:Math.min(branch,cell.until) })).filter(cell => cell.until > cell.from);
  const variants = [-14,0,19].map(shift => [
    ...observed,
    ...bulletin.bands.map(cell => ({
      ...cell, from:Math.max(branch,cell.from), until:Math.max(branch,cell.until + shift),
      loss:Math.min(100,Math.max(0,cell.loss + Math.round(shift / 2))),
    })),
  ]);
  const policies = [baselinePolicy];
  for (const hold of [0,8,16,24]) {
    for (const divert of [2,5,9,Infinity]) policies.push({ hold,divert });
  }
  const results = policies.map(policy => {
    let score = 0;
    for (const weather of variants) {
      const run = runDay(day,weather,{ policy,branch,bulletins:published });
      score += run.totals.delay + weight * run.totals.extra + 12 * run.p95;
    }
    return { policy,score:Math.round(score / variants.length) };
  }).sort((a,b) => a.score - b.score);
  return { ...results[0], baselineScore:results.find(item => item.policy === baselinePolicy).score,
    tested:results.length, variants:variants.length };
}
