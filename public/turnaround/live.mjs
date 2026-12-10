import { clock, scenario } from './engine.mjs';
import { roles, tugs } from './live-model.mjs';
import { openShift } from './live-store.mjs';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const shift = /^[a-z0-9-]{1,48}$/.test(query.get('shift') ?? '') ? query.get('shift') : 'morning';
const desk = query.get('desk') === 'B' ? 'Ramp B' : 'Ramp A';
const actorKey = 'turnaround-desk:' + shift + ':' + desk;
let actor = crypto.randomUUID();
try {
  actor = sessionStorage.getItem(actorKey) ?? actor;
  sessionStorage.setItem(actorKey, actor);
} catch {}
const form = $('dispatch-form');
const role = $('role');
const status = $('live-status');
let state;
let busy = false;
const allowed = () => roles[role.value].assign;
$('desk-name').textContent = desk;
$('shift-code').textContent = shift.toUpperCase();
$('second').href = 'live.html?' + new URLSearchParams({ shift, desk: desk === 'Ramp A' ? 'B' : 'A' });
for (const flight of scenario.flights) form.elements.flight.add(new Option(flight.id + ' · ' + flight.sector, flight.id));
form.elements.flight.value = desk === 'Ramp A' ? 'TA425' : 'TA426';
for (const tug of tugs) form.elements.tug.add(new Option(tug));

function make(tag, text, css) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (css) element.className = css;
  return element;
}
function announce(value, conflict = false) {
  status.textContent = value;
  status.classList.toggle('live-conflict', conflict);
}
function setControls() {
  $('assign').disabled = !state || !allowed() || busy;
  for (const key of ['flight','tug','start','end']) form.elements[key].disabled = !allowed() || busy;
}
function render(next) {
  if (state && next.revision < state.revision) return;
  state = next;
  $('revision').textContent = 'REV ' + next.revision;
  $('reservation-board').replaceChildren(...tugs.map(tug => {
    const card = make('article', '', 'tug-card');
    const rows = next.reservations.filter(item => item.tug === tug).sort((a,b)=>a.start-b.start);
    card.append(make('h3', tug), make('p', rows.length ? rows.length + ' booking' + (rows.length === 1 ? '' : 's') : 'No bookings'));
    for (const row of rows) {
      const booking = make('div','', 'booking');
      booking.append(make('strong',row.flight),make('span',clock(row.start)+'–'+clock(row.end)+' · '+row.desk));
      if (allowed() && (role.value === 'supervisor' || row.actor === actor)) {
        const release = make('button','Release');
        release.type = 'button';
        release.addEventListener('click',()=>submit({type:'release',id:row.id}));
        booking.append(release);
      }
      card.append(booking);
    }
    return card;
  }));
  $('shift-audit').replaceChildren(...next.audit.map(event => make('li',
    'REV '+event.revision+' · '+event.type+' '+event.tug+' / '+event.flight+' · '+clock(event.start)+'–'+clock(event.end)+' · '+event.desk
  )));
  if (!next.audit.length) $('shift-audit').append(make('li','No shift changes.'));
  setControls();
}
const store = openShift(shift, scenario.flights.map(flight => flight.id), (next, error) => {
  if (error) { announce('Shift storage unavailable. ' + error.message, true); return; }
  const first = !state;
  render(next);
  if (first) announce('Desk connected. Assign a tug or open a second operator.');
});
store.refresh();

async function submit(action) {
  if (busy || !state) return;
  busy = true;
  setControls();
  try {
    const result = await store.submit({ ...action, actor, desk, role: role.value });
    render(result.state);
    if (result.conflict) {
      const { tug, flight, end } = result.conflict;
      announce('Conflict: '+tug+' is booked for '+flight+' until '+clock(end)+'. Choose another tug or time.', true);
    } else announce(result.ok ? (action.type==='assign'?'Tug assigned to '+action.flight+'.':'Tug released.') : result.reason, !result.ok);
  } catch (error) { announce(error.message, true); }
  finally { busy = false; setControls(); }
}
function minutes(value) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute - 360;
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  if (!allowed()) return;
  const data = new FormData(form);
  submit({type:'assign', id:crypto.randomUUID(), tug:data.get('tug'), flight:data.get('flight'),
    start:minutes(data.get('start')), end:minutes(data.get('end'))});
});
role.addEventListener('change',()=>{
  if (state) render(state);
  announce(allowed()?'Desk ready.':'Gate desk can monitor tug reservations and shift activity.');
});
