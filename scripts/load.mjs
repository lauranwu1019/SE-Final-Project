// Closed-loop clients each issue the next request after reading the full response.
import http from "node:http";
import os from "node:os";
import { performance } from "node:perf_hooks";
const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const concurrency = 500,
  requestsPerClient = 6;
const queries = [
  {
    dataset: "demo",
    city: "臺北市",
    topics: "兒童與青少年",
    subsidy: "尚有名額",
  },
  { dataset: "official", city: "臺北市" },
  { dataset: "official", city: "新北市" },
  { dataset: "official", city: "高雄市" },
];
const urls = queries.map(
  (q) => base + "/api/v1/resources/search?" + new URLSearchParams(q),
);
const agent = new http.Agent({ keepAlive: true, maxSockets: concurrency });
function fetchComplete(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { agent, timeout: 20000 }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode === 200));
      res.on("error", () => resolve(false));
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => req.destroy());
  });
}
const warmup = await Promise.all(urls.map(fetchComplete));
if (warmup.some((ok) => !ok)) throw Error("API warmup failed");
let failures = 0;
const durations = [],
  started = performance.now();
await Promise.all(
  Array.from({ length: concurrency }, async (_, i) => {
    for (let j = 0; j < requestsPerClient; j++) {
      const t = performance.now();
      if (!(await fetchComplete(urls[(i + j) % urls.length]))) failures++;
      durations.push(performance.now() - t);
    }
  }),
);
agent.destroy();
durations.sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      time: new Date().toISOString(),
      workload:
        "4 warmed searches, 500 closed-loop users, full HTTP response on loopback",
      cpu: os.cpus()[0].model,
      logicalCpus: os.availableParallelism(),
      concurrency,
      requests: durations.length,
      failures,
      p95Ms: Math.round(durations[Math.ceil(durations.length * 0.95) - 1]),
      elapsedSeconds: +((performance.now() - started) / 1000).toFixed(2),
    },
    null,
    2,
  ),
);
