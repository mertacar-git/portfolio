export const sectors = Array.from({ length: 10 }, (_, i) => ({
  id: (i < 5 ? 'N' : 'S') + (i % 5 + 1),
  col: i % 5, row: Math.floor(i / 5),
  cap: [11, 10, 9, 10, 11, 9, 8, 7, 8, 9][i],
}));
const byId = new Map(sectors.map(sector => [sector.id, sector]));
export const affected = new Set(['N3', 'N4']);
export const stormStart = 40;
export const strategies = ['hold', 'reroute', 'hybrid'];
const step = 8;
const interval = 5;

function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeTraffic(seed = 631, count = 300) {
  const next = random(seed);
  return Array.from({ length: count }, (_, i) => {
    const north = next() < .65;
    const reverse = next() < .21;
    const route = sectors.filter(s => s.row === Number(!north)).map(s => s.id);
    const alternate = north ? ['N1', 'N2', 'S2', 'S3', 'S4', 'S5', 'N5'] : route;
    if (reverse) route.reverse();
    const alt = reverse && north ? alternate.toReversed() : alternate;
    const depart = i < 195 ? 15 + Math.floor(next() * 62) : Math.floor(next() * 135);
    return { id: 'SF' + (100 + i), depart, route, alternate: alt, north, choice: next() };
  }).sort((a, b) => a.depart - b.depart || a.id.localeCompare(b.id));
}

export function capacity(id, bucket, options) {
  const normal = byId.get(id).cap;
  return affected.has(id) && bucket < stormStart + options.duration && bucket + interval > stormStart
    ? Math.round(normal * (1 - options.severity / 100)) : normal;
}

function plan(flight, strategy, options) {
  const at = flight.depart + step * flight.route.findIndex(id => affected.has(id));
  const storm = flight.north && options.severity > 0 && at >= stormStart && at < stormStart + options.duration;
  if (!storm) return { route: flight.route, ground: 0 };
  const divert = strategy === 'reroute' || (strategy === 'hybrid' && flight.choice < .44);
  if (divert) return { route: flight.alternate, ground: 0 };
  const limit = strategy === 'hold' ? 24 : 14;
  const ground = Math.min(limit, Math.ceil((stormStart + options.duration - at) * options.severity / 100));
  return { route: flight.route, ground };
}

export function simulate(traffic, options, strategy, fork) {
  const series = Object.fromEntries(sectors.map(sector => [sector.id, []]));
  const flights = traffic.map(flight => {
    const policy = fork && flight.depart < fork.time ? fork.base : strategy;
    const { route, ground } = plan(flight, policy, options);
    return { ...flight, route, ground, at: flight.depart + ground, legs: [], delay: 0, flightMinutes: 0 };
  });
  const events = flights.slice();
  const compare = (a, b) => b.at - a.at || b.id.localeCompare(a.id);
  events.sort(compare);
  while (events.length) {
    const flight = events.pop();
    const sector = flight.route[flight.legs.length];
    const requested = flight.at;
    const windows = series[sector];
    const windowAt = i => windows[i] ??= { demand: 0, admitted: 0, queue: 0, ids: [] };
    let slot = Math.floor(requested / interval);
    windowAt(slot).demand++;
    while (windowAt(slot).admitted >= capacity(sector, slot * interval, options)) {
      windowAt(slot).queue++;
      windowAt(slot).ids.push(flight.id);
      slot++;
    }
    windowAt(slot).admitted++;
    const enter = Math.max(requested, slot * interval);
    const exit = enter + step;
    flight.legs.push({ sector, requested, enter, exit });
    flight.at = exit;
    if (flight.legs.length === flight.route.length) {
      flight.flightMinutes = (flight.route.length - 5) * step;
      flight.delay = exit - flight.depart - 5 * step;
    } else {
      let lo = 0, hi = events.length;
      while (lo < hi) {
        const middle = (lo + hi) >>> 1;
        if (compare(events[middle], flight) < 0) lo = middle + 1;
        else hi = middle;
      }
      events.splice(lo, 0, flight);
    }
  }
  const total = flights.reduce((sum, flight) => sum + flight.delay, 0);
  const ground = flights.reduce((sum, flight) => sum + flight.ground, 0);
  const extra = flights.reduce((sum, flight) => sum + flight.flightMinutes, 0);
  return {
    flights, series, total, ground, extra, queue: total - ground - extra,
    worst: Math.max(0, ...flights.map(flight => flight.delay)),
    end: Math.max(170, ...flights.map(flight => flight.at)), strategy,
  };
}

export function stress(traffic, options, a, b, fork, count = 30) {
  const next = random(2026);
  const probes = [[0, 0], [-35, 0], [35, 0], [0, -25], [0, 25]];
  return Array.from({ length: count }, (_, i) => {
    const [severityChange, durationChange] = probes[i] ?? [(next() - .5) * 70, (next() - .5) * 50];
    const variant = {
      duration: Math.max(10, Math.min(95, Math.round(options.duration + durationChange))),
      severity: Math.max(0, Math.min(100, Math.round(options.severity + severityChange))),
    };
    const first = simulate(traffic, variant, a);
    const second = simulate(traffic, variant, b, fork);
    return { ...variant, a: first.total, b: second.total, delta: first.total - second.total };
  });
}
