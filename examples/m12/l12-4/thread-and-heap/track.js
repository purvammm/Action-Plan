import http from 'k6/http';
// Customers refreshing the tracking page of their orders.
export const options = { scenarios: { polls: { executor: 'shared-iterations', vus: 20, iterations: Number(__ENV.N) } } };
export default function () {
  http.get(`http://localhost:${__ENV.PORT}/orders/RR-PNQ-2027-${String(__ITER % 500).padStart(6, '0')}/track`);
}
export function handleSummary() { return {}; }
