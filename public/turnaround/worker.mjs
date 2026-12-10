import { simulate } from './engine.mjs';
import { bestPlan } from './planner.mjs';

self.onmessage = ({data}) => {
  try {
    const result = data.optimize ? bestPlan(data.scenario,data.overrides,simulate) : simulate(data.scenario,data.overrides);
    self.postMessage({id:data.id,result});
  } catch(error) { self.postMessage({id:data.id,error:error.message}); }
};
