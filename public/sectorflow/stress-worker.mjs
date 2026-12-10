import { makeTraffic, stress } from './engine.mjs';

const traffic = makeTraffic();
self.onmessage = ({ data }) => {
  const { id, weather, strategies, fork } = data;
  self.postMessage({ id, rows:stress(traffic, weather, ...strategies, fork) });
};
