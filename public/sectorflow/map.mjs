import { affected, sectors, stormStart } from './engine.mjs';

const lookup = new Map(sectors.map(s => [s.id, s]));
const locationOf = s => [s.col + .5, s.row + .5];

export function airspace(canvas, color, onPick) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let width, height, ratio, hits = [];
  let previous;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    if (previous) draw(...previous);
  }
  function draw(report, time, weather, selected, depth, elevation, comparison) {
    previous = [report, time, weather, selected, depth, elevation, comparison];
    const scale = Math.min((width - 30) / (depth ? 5.7 : 5.35), (height - 44) / (depth ? 2.94 : 2.5));
    if (scale <= 0) return;
    const tilt = elevation * Math.PI / 180;
    const project = (x, y, z = 0) => depth
      ? [width / 2 + ((x - 2.5) * .93 + (y - 1) * .47) * scale,
        height * .56 + ((x - 2.5) * .22 * Math.sin(tilt) + (y - 1) * .96 * Math.sin(tilt) - z * 1.14 * Math.cos(tilt)) * scale]
      : [width / 2 + (x - 2.5) * scale, height / 2 + (y - 1) * scale];
    function polygon(points, fill, stroke, weight = 1) {
      ctx.beginPath();
      points.forEach(([x, y, z], i) => {
        const [px, py] = project(x, y, z);
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
    }
    function line(from, to, stroke) {
      ctx.beginPath();
      ctx.moveTo(...project(...from));
      ctx.lineTo(...project(...to));
      ctx.lineWidth = 1;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#0a1622';
    ctx.fillRect(0, 0, width, height);
    hits = [];
    for (let x = -.5; x <= 5.5; x += .25) line([x, -.5], [x, 2.5], '#162a3a');
    for (let y = -.5; y <= 2.5; y += .25) line([-.5, y], [5.5, y], '#162a3a');
    const bucket = Math.floor(time / 5);
    const restricted = weather.severity > 0 && bucket * 5 < stormStart + weather.duration && bucket * 5 + 5 > stormStart;
    for (const s of sectors) {
      const { col: x, row: y, id } = s;
      const queue = report.series[id][bucket]?.queue ?? 0;
      const difference = comparison ? queue - (comparison.reference.series[id][bucket]?.queue ?? 0) : 0;
      const loss = comparison?.loss ? comparison.loss(id) : restricted && affected.has(id) ? weather.severity : 0;
      const storm = loss > 0;
      const forecast = comparison?.forecast?.(id) > 0;
      const z = depth ? (storm ? .45 + loss / 230 : .06 + Math.min(queue, 20) * .027) : 0;
      const outline = id === selected ? '#f0f6fc' : queue ? '#d79558' : storm ? '#bc76aa' : '#345468';
      const fill = difference < 0 ? '#1b5256' : difference > 0 || queue ? '#68503b' : storm ? '#502e55' : '#152e40';
      const xl = x + .044, xr = x + .956, yt = y + .052, yb = y + .948;
      if (depth) {
        polygon([[xl, yb, 0], [xr, yb, 0], [xr, yb, z], [xl, yb, z]], storm ? '#341e41' : queue ? '#3b302a' : '#102333', '#334b60');
        polygon([[xr, yt, 0], [xr, yb, 0], [xr, yb, z], [xr, yt, z]], storm ? '#2b1b37' : '#0e202d', '#2b4357');
      }
      const corners = [[xl, yt, z], [xr, yt, z], [xr, yb, z], [xl, yb, z]];
      polygon(corners, fill, outline, id === selected ? 1.6 : 1);
      if (forecast) {
        ctx.setLineDash([4,3]);
        polygon([[xl+.06,yt+.06,z],[xr-.06,yt+.06,z],[xr-.06,yb-.06,z],[xl+.06,yb-.06,z]],null,'#f1bdff',1.6);
        ctx.setLineDash([]);
      }
      if (storm) {
        for (let i = 1; i < 5; i++) {
          const d = i * .15;
          line([xl + d, yt, z], [xr, yb - d, z], '#925989');
          line([xl, yt + d, z], [xr - d, yb, z], '#925989');
        }
      }
      const [px, py] = project(x + .5, y + .31, z);
      ctx.textAlign = 'center';
      ctx.fillStyle = queue ? '#ffe0ad' : '#c2d6e5';
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText(difference ? id + ' · ' + (difference > 0 ? '+' : '') + difference : queue ? id + ' · ' + queue : id, px, py);
      hits.push({ id, shape: corners.map(point => project(...point)) });
    }
    const aircraft = [];
    for (const flight of report.flights) {
      const index = flight.legs.findIndex(leg => leg.enter <= time && time < leg.exit);
      if (index < 0) continue;
      const leg = flight.legs[index];
      const start = locationOf(lookup.get(leg.sector));
      const next = flight.legs[index + 1];
      const end = next ? locationOf(lookup.get(next.sector)) : [start[0] + (start[0] > 2.5 ? .65 : -.65), start[1]];
      const p = (time - leg.enter) / (leg.exit - leg.enter);
      const offset = ((Number(flight.id.slice(2)) % 9) - 4) * .064;
      const level = .94 + (Number(flight.id.slice(2)) % 3) * .11;
      aircraft.push({
        p: project(start[0] + (end[0] - start[0]) * p, start[1] + (end[1] - start[1]) * p + offset, level),
        q: project(...end, level),
      });
    }
    ctx.fillStyle = color;
    for (const { p: [x, y], q: [qx, qy] } of aircraft) {
      const angle = Math.atan2(qy - y, qx - x);
      const c = Math.cos(angle), s = Math.sin(angle);
      ctx.beginPath();
      ctx.moveTo(x + 4 * c, y + 4 * s);
      ctx.lineTo(x - 4 * c + 2.7 * s, y - 4 * s - 2.7 * c);
      ctx.lineTo(x - 2 * c, y - 2 * s);
      ctx.lineTo(x - 4 * c - 2.7 * s, y - 4 * s + 2.7 * c);
      ctx.fill();
    }
    if (comparison?.flight) {
      const flight = report.flights.find(item => item.id === comparison.flight);
      const reference = comparison.reference.flights.find(item => item.id === comparison.flight);
      for (const [item, stroke, dashed] of [[reference,'#6ae3ed',true],[flight,'#bd9cfe',false]]) {
        ctx.setLineDash(dashed ? [5,4] : []);
        for (let i = 1; i < item.route.length; i++) {
          line([...locationOf(lookup.get(item.route[i-1])),1.32],[...locationOf(lookup.get(item.route[i])),1.32],stroke);
        }
      }
      ctx.setLineDash([]);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#849fb4';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(depth ? '3D · FL240–FL380' : '2D · FL240–FL380', 12, 20);
  }
  function contains(shape, x, y) {
    return shape.every(([ax, ay], i) => {
      const [bx, by] = shape[(i + 1) % shape.length];
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
    });
  }
  canvas.addEventListener('click', event => {
    const bounds = canvas.getBoundingClientRect();
    const hit = hits.findLast(item => contains(item.shape, event.clientX - bounds.left, event.clientY - bounds.top));
    if (hit) onPick(hit.id);
  });
  new ResizeObserver(resize).observe(canvas);
  resize();
  return { draw };
}
