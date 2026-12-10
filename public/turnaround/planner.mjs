import { compatible } from './engine.mjs';

const objectives=['unfinished','totalDelay','worstDelay','gateChanges'];
function improves(candidate,current) {
  for (const key of objectives) {
    if (candidate.metrics[key] !== current.metrics[key]) return candidate.metrics[key]<current.metrics[key];
  }
  return false;
}

export function bestPlan(input,overrides,simulate) {
  let best={overrides,report:simulate(input,overrides),evaluated:1};
  let evaluated=1;
  for(let round=0;round<2;round++) {
    const start=best;
    const delayed=best.report.flights.filter(f=>f.arrival>=input.incidentAt && f.delay>0)
      .sort((a,b)=>b.delay-a.delay || a.id.localeCompare(b.id)).slice(0,6);
    for(const flight of delayed) {
      const current=start.overrides[flight.id] ?? {};
      const options=input.gates.filter(gate=>gate!==flight.gate && compatible(flight,gate))
        .map(gate=>({...current,gate}));
      if(!current.priority) options.push({...current,priority:1});
      for(const choice of options) {
        const candidate={...start.overrides,[flight.id]:choice};
        const report=simulate(input,candidate);
        evaluated++;
        if(improves(report,best.report)) best={overrides:candidate,report};
      }
    }
    if(best===start) break;
  }
  return {...best,evaluated};
}
