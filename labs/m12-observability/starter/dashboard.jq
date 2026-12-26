# dashboard.jq (starter): the body of the CloudWatch dashboard kl-orders, as a jq program, because a jq program can
# hold comments and parameters and JSON cannot. observe.sh runs it like this and sends the result with put-dashboard:
#   jq -n --arg region ap-south-1 --arg account <account ID> --arg api <ApiId> --arg saga <state machine ARN> \
#     --arg fn kl-place-order --arg upi kl-mock-upi-payment --arg logs /aws/lambda/kl-place-order -f dashboard.jq
# Layout (24 columns): a title row; then what store owners feel (the symptoms, which the alarms watch); then where
# the time and the errors go (the causes, for the person on call); then the alarms and the latest orders.
# Alarms do the watching; this dashboard is for people during an investigation.

def graph($title; $x; $y; $metrics; $extra):
  {type: "metric", x: $x, y: $y, width: 8, height: 6,
   properties: ({title: $title, region: $region, view: "timeSeries", period: 60, stacked: false, metrics: $metrics} + $extra)};
def threshold($label; $value): {annotations: {horizontal: [{label: $label, value: $value}]}};
def alarm_arn($name): "arn:aws:cloudwatch:\($region):\($account):alarm:\($name)";

{widgets: [
  {type: "text", x: 0, y: 0, width: 24, height: 2, properties: {markdown:
    "## KiranaLoop orders (\($region))\nTop row: what store owners feel; the three alarms watch these. Middle row: where the time and the errors go. The API answers 201 before kl-order-saga runs, so a slow payment shows in the saga's p99, not in the API's."}},

  # What store owners feel
  graph("Orders per minute, all cities (OrdersPlaced, EMF)"; 0; 2;
    [[{id: "orders", label: "OrdersPlaced", expression:
      "SUM(SEARCH('{KiranaLoop/Orders,City,Service} MetricName=\"OrdersPlaced\"', 'Sum', 60))"}]];
    {yAxis: {left: {min: 0}}}),
  # EXERCISE 4: the graph the person on call needs first in this incident: how long kl-order-saga takes to confirm
  #   an order. Add graph("Order confirmation: kl-order-saga ExecutionTime"; 8; 2; METRICS; EXTRA) here, followed by
  #   a comma. METRICS is a list of two metric rows:
  #     ["AWS/States", "ExecutionTime", "StateMachineArn", $saga, {stat: "p99", label: "p99"}] and the same with p50.
  #   EXTRA draws the alarm's line: threshold("kl-order-confirm-p99 (2,000 ms)"; 2000) + {yAxis: {left: {min: 0}}}.
  #   The graphs around it show the pattern. observe.sh refuses to send a dashboard without this graph.
  graph("API answer time: kl-orders-api"; 16; 2;
    [["AWS/ApiGateway", "Latency", "ApiId", $api, {stat: "p99", label: "Latency p99"}],
     ["AWS/ApiGateway", "IntegrationLatency", "ApiId", $api, {stat: "p99", label: "IntegrationLatency p99"}],
     ["AWS/ApiGateway", "Latency", "ApiId", $api, {stat: "p50", label: "Latency p50"}]];
    threshold("kl-orders-api-p99 (500 ms)"; 500) + {yAxis: {left: {min: 0, label: "ms"}}}),

  # Where the time and the errors go
  graph("API answers: 4xx, 5xx and requests"; 0; 8;
    [["AWS/ApiGateway", "5xx", "ApiId", $api, {stat: "Sum", label: "5xx"}],
     ["AWS/ApiGateway", "4xx", "ApiId", $api, {stat: "Sum", label: "4xx"}],
     ["AWS/ApiGateway", "Count", "ApiId", $api, {stat: "Sum", label: "requests", yAxis: "right"}]];
    threshold("kl-orders-api-5xx (5 a minute)"; 5)),
  graph("Lambda duration p99: the payment and the handler"; 8; 8;
    [["AWS/Lambda", "Duration", "FunctionName", $upi, {stat: "p99", label: "\($upi) p99"}],
     ["AWS/Lambda", "Duration", "FunctionName", $fn, {stat: "p99", label: "\($fn) p99"}]];
    {yAxis: {left: {min: 0, label: "ms"}}}),
  graph("Saga outcomes and handler errors"; 16; 8;
    [["AWS/States", "ExecutionsSucceeded", "StateMachineArn", $saga, {stat: "Sum", label: "saga succeeded"}],
     ["AWS/States", "ExecutionsFailed", "StateMachineArn", $saga, {stat: "Sum", label: "saga failed"}],
     ["KiranaLoop/Orders", "PlaceOrderErrors", {stat: "Sum", label: "PlaceOrderErrors (metric filter)"}]];
    {yAxis: {left: {min: 0}}}),

  # The alarms, and the latest orders with their trace IDs
  {type: "alarm", x: 0, y: 14, width: 8, height: 6, properties: {title: "Alarms",
    alarms: [alarm_arn("kl-order-confirm-p99"), alarm_arn("kl-orders-api-p99"), alarm_arn("kl-orders-api-5xx")]}},
  {type: "log", x: 8, y: 14, width: 16, height: 6, properties: {title: "Latest orders: paste a traceId into X-Ray",
    region: $region, view: "table",
    query: "SOURCE '\($logs)' | fields @timestamp, orderId, status, latencyMs, traceId | filter ispresent(orderId) | sort @timestamp desc | limit 20"}}
]}
