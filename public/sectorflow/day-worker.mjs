import { makeDay, optimizeDay } from './day-engine.mjs';
const day = makeDay();
self.onmessage = ({ data:{ id,branch,weight } }) => {
  self.postMessage({ id,branch,weight,result:optimizeDay(day,branch,weight) });
};
