// Test double for the pipeline tests: the MODELS.md §2 formulas in a few lines, attached as SDEstimator
// like src/shared/estimator.js. The real estimator has more outputs (formulas, driver, egress).
(function (root) {
  'use strict';
  function compute(input) {
    const i = Object.assign({ writesPerUser: 0, readsPerUser: 0, peakFactor: 3, writeSize: 1000, indexOverhead: 0.3,
      replication: 3, retentionYears: 5, growthPerYear: 0, cacheFraction: 0.2, cacheOverhead: 1.5, perServerQps: 1000,
      targetUtilisation: 0.6, minServers: 2 }, input || {});
    const readSize = i.readSize == null ? i.writeSize : i.readSize;
    const writesPerDay = i.writesPerDay != null ? i.writesPerDay : i.dau * i.writesPerUser;
    const readsPerDay = i.readsPerDay != null ? i.readsPerDay : i.dau * i.readsPerUser;
    const writeQps = writesPerDay / 86400, readQps = readsPerDay / 86400;
    const storageByYear = [];
    let total = 0;
    for (let y = 1; y <= i.retentionYears; y++) {
      total += writesPerDay * 365 * Math.pow(1 + i.growthPerYear, y - 1) * i.writeSize * (1 + i.indexOverhead) * i.replication;
      storageByYear.push(total);
    }
    const peakQps = (writeQps + readQps) * i.peakFactor;
    const servers = Math.max(i.minServers, Math.ceil(peakQps / (i.perServerQps * i.targetUtilisation)));
    return {
      writeQps: writeQps, readQps: readQps, totalQps: writeQps + readQps,
      peakWriteQps: writeQps * i.peakFactor, peakReadQps: readQps * i.peakFactor, peakQps: peakQps,
      readWriteRatio: writesPerDay ? readsPerDay / writesPerDay : null,
      storageYear1: storageByYear[0] || 0, storageByYear: storageByYear, storageTotal: total,
      cacheBytes: readsPerDay * readSize * i.cacheFraction * i.cacheOverhead,
      servers: servers, costBreakdown: { servers: servers * 6000 }, costMonthlyInr: servers * 6000,
    };
  }
  root.SDEstimator = { compute: compute };
})(typeof globalThis !== 'undefined' ? globalThis : window);
