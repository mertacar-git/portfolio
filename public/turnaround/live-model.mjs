export const roles = {
  ramp: { label: 'Ramp operator', assign: true },
  gates: { label: 'Gate desk', assign: false },
  supervisor: { label: 'Shift supervisor', assign: true },
};

export const tugs = ['TUG 01', 'TUG 02'];

export function updateShift(state, action, flights) {
  const { role, actor, desk } = action;
  if (!Object.hasOwn(roles, role) || !roles[role].assign) {
    return { ok: false, reason: 'This role can view the shift but cannot dispatch tugs.', state };
  }
  if (action.type === 'release') {
    const reservation = state.reservations.find(row => row.id === action.id);
    if (!reservation || (role !== 'supervisor' && reservation.actor !== actor)) {
      return { ok: false, reason: 'This assignment can only be released by its dispatcher or the shift supervisor.', state };
    }
    return commit(state, state.reservations.filter(row => row.id !== action.id), {
      ...reservation, type: 'Released', desk, actor,
    });
  }

  const { tug, flight, start, end, id } = action;
  if (action.type !== 'assign' || !tugs.includes(tug) || !flights.includes(flight) ||
      !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > 240 || end <= start) {
    return { ok: false, reason: 'Choose a valid flight, tug and time window within the shift.', state };
  }
  const conflict = state.reservations.find(row =>
    (row.tug === tug || row.flight === flight) && row.start < end && start < row.end
  );
  if (conflict) return { ok: false, conflict, state };
  const reservation = { id, actor, desk, role, tug, flight, start, end };
  return commit(state, [...state.reservations, reservation], { ...reservation, type: 'Assigned' });
}

function commit(state, reservations, event) {
  const revision = state.revision + 1;
  return { ok: true, state: {
    revision, reservations, audit: [{ ...event, revision }, ...state.audit].slice(0, 100),
  }};
}

export const emptyShift = () => ({ revision: 0, reservations: [], audit: [] });
