/// <reference lib="webworker" />
import { MonthlyInput, runMonthly } from './monthly';

self.onmessage = (e: MessageEvent<MonthlyInput>) => {
  const result = runMonthly(e.data, (done, total) => self.postMessage({ type: 'progress', done, total }));
  self.postMessage({ type: 'done', result });
};
