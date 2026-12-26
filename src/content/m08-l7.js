/* Lesson 8.7: Step Functions and the saga pattern. Standard and Express workflows, Task, Choice, Wait, Parallel, Map,
   Pass, Succeed and Fail states, JSONata and JSONPath, Retry and Catch, optimised and AWS SDK integrations and the
   three integration patterns, and a KiranaLoop order saga with compensation, run end to end in AWS Emulator. Task m08b. */
COURSE.addLessons('m08', [{
  id: 'm08-l7',
  num: '8.7',
  title: 'Step Functions and the saga pattern',
  minutes: 60,
  label: 'Core',
  prereqs: ['m08-l3', 'm08-l4', 'm07-l5', 'm07-l8'],
  exam: ['2.1', '2.2'],
  simple: `AWS Step Functions runs a workflow that you describe as a state machine: named steps that call a service, make a decision, wait, or run branches side by side. It remembers where each order has got to, retries steps that fail for temporary reasons and sends failures down the paths you define. The saga pattern uses this to keep data consistent across services that cannot share one transaction: when a later step fails, the earlier steps are undone by compensating actions, such as releasing reserved stock when a UPI payment fails.`,
  analogy: {
    text: `Think of an event planner arranging a wedding from a checklist: book the hall, pay the caterer, confirm the band. If the caterer's line is busy she tries again a little later; if the caterer cancels, she does not pretend nothing happened, she phones the hall and cancels the booking. Her notebook records every call, so at any moment she knows exactly where the plan stands.`,
    limit: `Cancelling the hall does not make the booking "never have happened": others may have seen the date as taken in the meantime, and the cancellation can itself fail, which is why compensations are designed, retried and monitored like any other step.`
  },
  how: [
    `### State machines and executions
A {{term:Step Functions}} **state machine** is a JSON document in the Amazon States Language: \`StartAt\` names the first state, and \`States\` lists every state with its type and the next state. Each run is an **execution** with its own JSON input, name and history. An execution name is unique per state machine for 90 days in Standard workflows, so naming the execution after the order (\`ORD-2026-000187\`) makes a duplicate start fail with \`ExecutionAlreadyExists\` instead of running the saga twice. The state machine assumes an **execution role** for every call it makes: a missing permission fails the step with \`AccessDenied\`.

The workflow type is fixed when you create the state machine:`,
    { type: 'table', caption: 'Standard and Express workflows', head: ['', 'Standard', 'Express'], rows: [
      ['Maximum duration', '1 year', '5 minutes'],
      ['Execution semantics', 'Exactly once: each state runs once unless you configure Retry', 'Asynchronous: at least once (a run may repeat). Synchronous (`StartSyncExecution`): at most once'],
      ['Price in Mumbai', '{{price:sfn.standard.1k}}; 4,000 a month free; every retry is a transition', '{{price:sfn.express.million}} plus {{price:sfn.express.gbsecond}}, duration rounded up to 100 ms and memory billed in 64 MB chunks'],
      ['Execution history', 'Kept 90 days; console and API', 'Only in CloudWatch Logs, if you turn logging on'],
      ['Integration patterns', 'Request Response, Run a Job (`.sync`), Wait for Callback (`.waitForTaskToken`)', 'Request Response only'],
      ['Distributed Map, activities, redrive', 'Yes (redrive within 14 days)', 'No'],
      ['Use it for', 'Orders, payments, approvals, anything non-idempotent or long', 'High-volume, short, idempotent work: event processing, synchronous API orchestration']
    ] },
    `Both types limit the input and output of each state, and of the execution, to 256 KiB: pass the key of an S3 object or a DynamoDB item, not the document. A Standard execution also stops at 25,000 history events, which matters for long loops.

### The states
- **Task** does work through an integration (its \`Resource\` ARN): invoke a function, write to DynamoDB, start an ECS task, call an HTTPS API.
- **Choice** branches on conditions over the data; it has no \`End\`, only next states and a \`Default\`.
- **Wait** pauses for a number of seconds or until a timestamp, without charge for the waiting itself.
- **Parallel** runs several branches at the same time and continues when all have finished; its output is an array of the branch outputs.
- **Map** runs the same steps for each item of an array: **Inline** mode for up to 40 concurrent iterations inside the execution; **Distributed** mode (Standard only) for up to 10,000 parallel child executions over items read from S3.
- **Pass** shapes data, **Succeed** ends successfully and **Fail** ends with an error name and a cause.

### Data: JSONata or JSONPath
A state machine (or a single state) sets \`QueryLanguage\`. With **JSONata**, recommended for new workflows, expressions sit inside \`{% … %}\`: \`Arguments\` builds a task's input from \`$states.input\`, \`Output\` builds the state's output from \`$states.input\` and \`$states.result\`, a \`Catch\` sees \`$states.errorOutput\`, \`$states.context\` holds execution details such as the retry count, and \`Assign\` stores workflow variables. Without \`QueryLanguage\` the default is **JSONPath**, the older style that you will meet in existing code: \`InputPath\`, \`Parameters\` (keys ending in \`.$\`), \`ResultSelector\`, \`ResultPath\` and \`OutputPath\`, with intrinsic functions such as \`States.Format\`.

### Errors: Retry, then Catch
A failing step raises an error with a name: your function's exception class (\`UpiGatewayTimeout\`), an integration error such as \`DynamoDB.ConditionalCheckFailedException\` or \`Lambda.TooManyRequestsException\`, or a \`States.*\` name (\`States.Timeout\` when \`TimeoutSeconds\` passes, \`States.Permissions\`, and the wildcards \`States.TaskFailed\` and \`States.ALL\`). Step Functions first looks for a matching **retrier**: \`ErrorEquals\`, \`IntervalSeconds\` (default 1), \`MaxAttempts\` (default 3), \`BackoffRate\` (default 2.0), \`MaxDelaySeconds\` and \`JitterStrategy\` (\`FULL\` spreads retries out). When retries run out, the first matching **catcher** sends the error to a fallback state. Retry only transient errors: a declined payment or "out of stock" will not succeed a second time.

### Integrations and patterns
**Optimised integrations** (Lambda, DynamoDB, SQS, SNS, EventBridge, ECS, Glue, Step Functions itself and others) have short ARNs such as \`arn:aws:states:::dynamodb:updateItem\` and add conveniences: the Lambda result arrives as parsed JSON in \`Payload\`, and errors get clear names. **AWS SDK integrations** (\`arn:aws:states:::aws-sdk:dynamodb:transactWriteItems\`) reach over 19,000 API actions of more than 400 services without a function in between. Each Task waits in one of three ways: **Request Response** (the default: continue when the API answers), **Run a Job** (\`.sync\`: wait until an ECS task or Glue job finishes) or **Wait for Callback** (\`.waitForTaskToken\`: pause, possibly for days, until someone returns the token with \`SendTaskSuccess\`).

### The saga pattern
Placing a KiranaLoop order touches three systems: stock in \`kl-orders\`, the UPI gateway, and the order record. No transaction spans them: a DynamoDB transaction covers only DynamoDB items, and the payment gateway takes no part in it. A {{term:saga}} replaces the one big transaction with a sequence of local steps, each paired with a {{term:compensating action}} that semantically undoes it: \`ReserveStock\` with \`ReleaseStock\`, a captured payment with a refund. With **orchestration** one coordinator (Step Functions) runs the steps and the compensations; with **choreography** each service reacts to events (Module 9).

Design rules:
- **Order the steps** so the easiest to undo comes first and the step that cannot be undone, the payment, comes last before the confirmation. After that pivot, prefer retrying forward to compensating.
- **Make every step and every compensation idempotent**, because retries and redrives run them again: a \`ReleaseStock\` that runs twice must not add the stock twice ({{lesson:m08-l3}}).
- **Retry compensations until they succeed**, and alarm when they cannot, because a failed compensation leaves data inconsistent.
- **Accept eventual consistency without isolation:** while an order is in flight, other orders see the reserved stock as gone. Mark in-flight data (\`status = RESERVED\`), a semantic lock, so readers can tell.`,
    { type: 'diagram', id: 'm08-l7-d1', title: 'kl-order-saga: the happy path and the compensation', desc: 'The state machine in three rows. Top row, the happy path from left to right: ReserveStock, a Task that decrements stock in kl-orders with the condition qty >= ordered; RequestUpiPayment, a Task that invokes the mock UPI Lambda and retries gateway timeouts twice with backoff; WaitForPayer, a 2-second Wait; CheckPayment, a Task that asks the gateway for the status; and PaymentDone, a Choice. From PaymentDone, SUCCESS leads down to ConfirmOrder, a Task that writes the order with the condition attribute_not_exists, and then to the end of the execution. PENDING loops back to WaitForPayer, up to five checks. A FAILED or still-pending payment, and any error caught after RequestUpiPayment\'s retries, lead to ReleaseStock in the middle row, the compensating Task that adds the stock back with retries, and then to the Fail state PaymentFailed. Separately, if ReserveStock\'s condition fails, its Catch leads to the Fail state OutOfStock and nothing needs compensating.', w: 5, h: 3,
      groups: [ { label: 'kl-order-saga (Standard workflow)', from: [0, 0], to: [4, 2], kind: 'boundary' } ],
      nodes: [
        { id: 'reserve', label: 'ReserveStock', sub: 'Task: DynamoDB, qty >= n', icon: 'table', at: [0, 0] },
        { id: 'collect', label: 'RequestUpiPayment', sub: 'Task: Lambda, Retry ×2', icon: 'function', at: [1, 0] },
        { id: 'wait', label: 'WaitForPayer', sub: 'Wait 2 s', icon: 'workflow', at: [2, 0] },
        { id: 'check', label: 'CheckPayment', sub: 'Task: Lambda', icon: 'function', at: [3, 0] },
        { id: 'choice', label: 'PaymentDone', sub: 'Choice', icon: 'workflow', at: [4, 0] },
        { id: 'oos', label: 'OutOfStock', sub: 'Fail', icon: 'box', at: [0, 1], tone: 'bad' },
        { id: 'release', label: 'ReleaseStock', sub: 'compensation, Retry ×6', icon: 'table', at: [2, 1], tone: 'accent' },
        { id: 'confirm', label: 'ConfirmOrder', sub: 'Task: DynamoDB, new item only', icon: 'table', at: [4, 1], tone: 'ok' },
        { id: 'failed', label: 'PaymentFailed', sub: 'Fail', icon: 'box', at: [2, 2], tone: 'bad' },
        { id: 'done', label: 'Order confirmed', sub: 'execution succeeds', icon: 'box', at: [4, 2], tone: 'ok' }
      ],
      edges: [
        { from: 'reserve', to: 'collect' }, { from: 'collect', to: 'wait' }, { from: 'wait', to: 'check' }, { from: 'check', to: 'choice' },
        { from: 'choice', to: 'confirm', label: 'SUCCESS' }, { from: 'confirm', to: 'done' },
        { from: 'choice', to: 'wait', label: 'PENDING', style: 'dashed' },
        { from: 'choice', to: 'release', label: 'FAILED', style: 'dashed' },
        { from: 'collect', to: 'release', label: 'Catch', style: 'dashed' },
        { from: 'release', to: 'failed' },
        { from: 'reserve', to: 'oos', label: 'Catch: no stock', style: 'dashed' }
      ] }
  ],
  examples: [
    {
      title: 'kl-order-saga in AWS Emulator: a confirmed order, a declined payment, retried timeouts and no stock',
      intro: `This runs the lesson version of the saga end to end in AWS Emulator, which executes Standard workflows with their waits, retries and catches, calls DynamoDB and Lambda through the integrations, and checks the execution role's permissions. The mock UPI gateway behaves according to the payer's UPI ID: \`@okslow\` approves after two pending checks, \`@okdecline\` declines, and \`@oktimeout\` times out twice before answering. Orders have one product line to keep the definition short; the lab adds the API, the Java function and idempotency keys. Before you run it, predict the stock level after each of the four orders, starting from 10.`,
      tabs: [
        { label: 'upi.py', lang: 'python', file: 'upi.py', code: `"""kl-mock-upi-payment: a mock UPI gateway for the saga. Its behaviour depends on the payer's UPI ID (VPA)."""


class UpiGatewayTimeout(Exception):
    """The UPI switch did not answer in time: transient, worth retrying."""


def handler(event, context):
    vpa, order_id = event["upiVpa"], event["orderId"]
    collect_id = "UPI-" + order_id[-6:]
    if event["action"] == "collect":                 # ask the payer's UPI app to approve a collect request
        if vpa.endswith("@oktimeout") and event["attempt"] < 2:
            raise UpiGatewayTimeout(f"no answer from the UPI switch for {order_id} (attempt {event['attempt']})")
        return {"collectId": collect_id, "status": "PENDING"}
    # action "status": has the payer approved yet?
    if vpa.endswith("@okdecline"):
        return {"collectId": collect_id, "status": "FAILED", "reason": "payer declined"}
    if vpa.endswith("@okslow") and event["check"] < 2:
        return {"collectId": collect_id, "status": "PENDING"}
    return {"collectId": collect_id, "status": "SUCCESS", "utr": "6123" + order_id[-6:]}` },
        { label: 'saga.json', lang: 'json', file: 'saga.json', code: `{
  "Comment": "kl-order-saga, lesson version: reserve stock, collect a mock UPI payment, confirm the order, or release the stock",
  "QueryLanguage": "JSONata",
  "TimeoutSeconds": 900,
  "StartAt": "ReserveStock",
  "States": {
    "ReserveStock": {
      "Type": "Task",
      "Resource": "arn:aws:states:::dynamodb:updateItem",
      "Arguments": {
        "TableName": "kl-orders",
        "Key": { "PK": { "S": "{% 'STORE#' & $states.input.storeId %}" }, "SK": { "S": "{% 'STOCK#' & $states.input.productId %}" } },
        "UpdateExpression": "SET qty = qty - :n",
        "ConditionExpression": "qty >= :n",
        "ExpressionAttributeValues": { ":n": { "N": "{% $string($states.input.qty) %}" } }
      },
      "Output": "{% $merge([$states.input, { 'checks': 0 }]) %}",
      "Catch": [ { "ErrorEquals": ["DynamoDB.ConditionalCheckFailedException"], "Next": "OutOfStock" } ],
      "Next": "RequestUpiPayment"
    },
    "RequestUpiPayment": {
      "Type": "Task",
      "Resource": "arn:aws:states:::lambda:invoke",
      "TimeoutSeconds": 10,
      "Arguments": {
        "FunctionName": "kl-mock-upi-payment",
        "Payload": { "action": "collect", "orderId": "{% $states.input.orderId %}", "upiVpa": "{% $states.input.upiVpa %}",
                     "amountInr": "{% $states.input.totalInr %}", "attempt": "{% $states.context.State.RetryCount %}" }
      },
      "Output": "{% $states.input %}",
      "Retry": [
        { "ErrorEquals": ["UpiGatewayTimeout"], "IntervalSeconds": 1, "BackoffRate": 2, "MaxAttempts": 2 },
        { "ErrorEquals": ["Lambda.ServiceException", "Lambda.TooManyRequestsException"], "IntervalSeconds": 1, "BackoffRate": 2, "MaxAttempts": 3, "JitterStrategy": "FULL" }
      ],
      "Catch": [ { "ErrorEquals": ["States.ALL"], "Output": "{% $merge([$states.input, { 'failure': $states.errorOutput.Error }]) %}", "Next": "ReleaseStock" } ],
      "Next": "WaitForPayer"
    },
    "WaitForPayer": { "Type": "Wait", "Seconds": 2, "Next": "CheckPayment" },
    "CheckPayment": {
      "Type": "Task",
      "Resource": "arn:aws:states:::lambda:invoke",
      "TimeoutSeconds": 10,
      "Arguments": {
        "FunctionName": "kl-mock-upi-payment",
        "Payload": { "action": "status", "orderId": "{% $states.input.orderId %}", "upiVpa": "{% $states.input.upiVpa %}", "check": "{% $states.input.checks %}" }
      },
      "Output": "{% $merge([$states.input, { 'payment': $states.result.Payload, 'checks': $states.input.checks + 1 }]) %}",
      "Catch": [ { "ErrorEquals": ["States.ALL"], "Output": "{% $merge([$states.input, { 'failure': $states.errorOutput.Error }]) %}", "Next": "ReleaseStock" } ],
      "Next": "PaymentDone"
    },
    "PaymentDone": {
      "Type": "Choice",
      "Choices": [
        { "Condition": "{% $states.input.payment.status = 'SUCCESS' %}", "Next": "ConfirmOrder" },
        { "Condition": "{% $states.input.payment.status = 'PENDING' and $states.input.checks < 5 %}", "Next": "WaitForPayer" }
      ],
      "Default": "ReleaseStock",
      "Output": "{% $merge([$states.input, { 'failure': 'UPI ' & $states.input.payment.status }]) %}"
    },
    "ConfirmOrder": {
      "Type": "Task",
      "Resource": "arn:aws:states:::dynamodb:putItem",
      "Arguments": {
        "TableName": "kl-orders",
        "Item": {
          "PK": { "S": "{% 'STORE#' & $states.input.storeId %}" }, "SK": { "S": "{% 'ORDER#' & $states.input.orderId %}" },
          "status": { "S": "CONFIRMED" }, "utr": { "S": "{% $states.input.payment.utr %}" }
        },
        "ConditionExpression": "attribute_not_exists(PK)"
      },
      "Output": { "orderId": "{% $states.input.orderId %}", "status": "CONFIRMED", "utr": "{% $states.input.payment.utr %}" },
      "End": true
    },
    "ReleaseStock": {
      "Type": "Task",
      "Resource": "arn:aws:states:::dynamodb:updateItem",
      "Arguments": {
        "TableName": "kl-orders",
        "Key": { "PK": { "S": "{% 'STORE#' & $states.input.storeId %}" }, "SK": { "S": "{% 'STOCK#' & $states.input.productId %}" } },
        "UpdateExpression": "SET qty = qty + :n",
        "ExpressionAttributeValues": { ":n": { "N": "{% $string($states.input.qty) %}" } }
      },
      "Output": "{% $states.input %}",
      "Retry": [ { "ErrorEquals": ["States.ALL"], "IntervalSeconds": 1, "BackoffRate": 2, "MaxAttempts": 6 } ],
      "Next": "PaymentFailed"
    },
    "PaymentFailed": { "Type": "Fail", "Error": "PaymentFailed", "Cause": "{% $states.input.failure & '; stock released' %}" },
    "OutOfStock": { "Type": "Fail", "Error": "OutOfStock", "Cause": "not enough stock to reserve" }
  }
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# The table with 10 bags of atta for ST-PUN-0042, and the mock UPI function
aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE --tags Key=project,Value=kiranaloop Key=lab,Value=m08 Key=owner,Value=purvam Key=expires,Value=2027-01-31 --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-orders
aws dynamodb put-item --table-name kl-orders --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"},"qty":{"N":"10"}}'
python3 -m zipfile -c upi.zip upi.py
FN_ROLE=$(aws iam create-role --role-name kl-mock-upi-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
aws lambda create-function --function-name kl-mock-upi-payment --runtime python3.15 --handler upi.handler --role "$FN_ROLE" --zip-file fileb://upi.zip --timeout 5 --query FunctionName --output text
aws lambda wait function-active-v2 --function-name kl-mock-upi-payment

# The execution role may touch exactly what the saga needs
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
SFN_ROLE=$(aws iam create-role --role-name kl-order-saga-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"states.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
aws iam put-role-policy --role-name kl-order-saga-role --policy-name kl-order-saga-access --policy-document "{\\"Version\\":\\"2012-10-17\\",\\"Statement\\":[{\\"Effect\\":\\"Allow\\",\\"Action\\":[\\"dynamodb:UpdateItem\\",\\"dynamodb:PutItem\\"],\\"Resource\\":\\"arn:aws:dynamodb:ap-south-1:$ACCOUNT:table/kl-orders\\"},{\\"Effect\\":\\"Allow\\",\\"Action\\":\\"lambda:InvokeFunction\\",\\"Resource\\":\\"arn:aws:lambda:ap-south-1:$ACCOUNT:function:kl-mock-upi-payment\\"}]}"

# Check the definition, then create a Standard workflow
aws stepfunctions validate-state-machine-definition --definition file://saga.json --query '[result, length(diagnostics)]' --output text
SM=$(aws stepfunctions create-state-machine --name kl-order-saga --type STANDARD --definition file://saga.json --role-arn "$SFN_ROLE" --tags key=project,value=kiranaloop key=lab,value=m08 key=owner,value=purvam key=expires,value=2027-01-31 --query stateMachineArn --output text)

# One order = one execution named after the order: status, the states it entered, then the stock left
order() {
  EX=$(aws stepfunctions start-execution --state-machine-arn "$SM" --name "$1" --input "$2" --query executionArn --output text)
  while [ "$(aws stepfunctions describe-execution --execution-arn "$EX" --query status --output text)" = RUNNING ]; do sleep 1; done
  aws stepfunctions describe-execution --execution-arn "$EX" --query '[name, status, error || output, cause]' --output text
  aws stepfunctions get-execution-history --execution-arn "$EX" --query 'events[?ends_with(type, \`StateEntered\`)].stateEnteredEventDetails.name' --output text | tr '\\t' ' '
  echo "stock left: $(aws dynamodb get-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' --query Item.qty.N --output text)"
}
order ORD-2026-000187 '{"orderId":"ORD-2026-000187","storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG","qty":4,"totalInr":1240,"upiVpa":"st-pun-0042@okslow"}'
order ORD-2026-000188 '{"orderId":"ORD-2026-000188","storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG","qty":4,"totalInr":1240,"upiVpa":"st-pun-0042@okdecline"}'
order ORD-2026-000189 '{"orderId":"ORD-2026-000189","storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG","qty":2,"totalInr":620,"upiVpa":"st-pun-0042@oktimeout"}'
order ORD-2026-000190 '{"orderId":"ORD-2026-000190","storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG","qty":40,"totalInr":12400,"upiVpa":"st-pun-0042@okslow"}'

# The retries of ORD-2026-000189: when each attempt was scheduled, and how it ended
aws stepfunctions get-execution-history --execution-arn "\${SM/:stateMachine:/:execution:}:ORD-2026-000189" --query 'events[?taskScheduledEventDetails.resourceType==\`lambda\` || type==\`TaskFailed\`] | [0:5].[timestamp, type, taskFailedEventDetails.error || \`-\`]' --output text

# The same order again: the execution name makes the start idempotent
aws stepfunctions start-execution --state-machine-arn "$SM" --name ORD-2026-000187 --input '{"orderId":"ORD-2026-000187","storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG","qty":4,"totalInr":1240,"upiVpa":"st-pun-0042@okslow"}'
aws dynamodb scan --table-name kl-orders --query 'Items[].[SK.S, qty.N || status.S]' --output text`, run: { id: 'm08-l7-saga', env: 'emulator', transcript: true, timeout: 300 } }
      ],
      after: `What to notice:

- **ORD-2026-000187** reserved 4 bags (10 → 6), polled the gateway three times through the \`WaitForPayer\` loop while the payer's app showed the request, and ended \`SUCCEEDED\` with the UTR (the UPI transaction reference) in the output.
- **ORD-2026-000188** reserved 4 more (6 → 2); the gateway reported \`FAILED\`, the Choice state's default sent the execution to \`ReleaseStock\`, the stock went back to 6, and the execution ended \`FAILED\` with the error \`PaymentFailed\`. That is the compensation: no stock is lost to a failed payment.
- **ORD-2026-000189** timed out twice at the gateway. The retrier tried again after 1 second and then 2 seconds (the backoff rate doubles the interval; the timestamps show it), the third attempt answered and the order was confirmed (6 → 4). In production add \`JitterStrategy: FULL\` here too, so that thousands of orders do not retry in the same second.
- **ORD-2026-000190** asked for 40 bags with 4 left. The condition \`qty >= :n\` failed, the catcher named \`DynamoDB.ConditionalCheckFailedException\` sent it to \`OutOfStock\`, and nothing needed compensating because nothing had changed.
- **The second start of ORD-2026-000187** was refused with \`ExecutionAlreadyExists\`: naming executions after the order makes a retried request from the API safe. Only the two confirmed orders exist in the table.
- **Permissions.** The role allows two DynamoDB actions on one table and one function. AWS Emulator enforced this: without the policy, \`ReserveStock\` fails with an \`AccessDenied\` error naming the missing action.`
    },
    {
      title: 'An Express workflow that prices a cart: Map, Parallel and Choice in one synchronous call',
      intro: `Not every workflow is a long saga. Before an order is placed, the store app asks for the cart's total, delivery fee and credit check, and it needs the answer in milliseconds. This Express workflow prices each line with an Inline Map, runs the delivery-fee decision and the credit check in parallel, and is called with \`StartSyncExecution\`, which returns the result directly. The second half shows two things the service refuses.`,
      tabs: [
        { label: 'cart.json', lang: 'json', file: 'cart.json', code: `{
  "Comment": "kl-cart-pricer: price a store's cart in one synchronous Express execution",
  "QueryLanguage": "JSONata",
  "StartAt": "PriceLines",
  "States": {
    "PriceLines": {
      "Type": "Map",
      "Items": "{% $states.input.lines %}",
      "ItemProcessor": {
        "ProcessorConfig": { "Mode": "INLINE" },
        "StartAt": "PriceLine",
        "States": {
          "PriceLine": {
            "Type": "Pass",
            "Output": { "productId": "{% $states.input.productId %}", "lineInr": "{% $states.input.qty * $states.input.unitInr %}" },
            "End": true
          }
        }
      },
      "Output": "{% $merge([$states.input, { 'lines': $states.result, 'subtotalInr': $sum($states.result.lineInr) }]) %}",
      "Next": "FeeAndCredit"
    },
    "FeeAndCredit": {
      "Type": "Parallel",
      "Branches": [
        { "StartAt": "FreeDelivery?", "States": {
            "FreeDelivery?": { "Type": "Choice", "Default": "StandardFee",
              "Choices": [ { "Condition": "{% $states.input.subtotalInr >= 5000 %}", "Next": "NoFee" } ] },
            "NoFee": { "Type": "Pass", "Output": { "deliveryInr": 0 }, "End": true },
            "StandardFee": { "Type": "Pass", "Output": { "deliveryInr": 40 }, "End": true } } },
        { "StartAt": "CreditCheck", "States": {
            "CreditCheck": { "Type": "Pass", "End": true,
              "Output": { "withinCredit": "{% $states.input.subtotalInr <= $states.input.creditLimitInr %}" } } } }
      ],
      "Output": "{% $merge([$states.input, $states.result[0], $states.result[1], { 'totalInr': $states.input.subtotalInr + $states.result[0].deliveryInr }]) %}",
      "End": true
    }
  }
}` },
        { label: 'AWS CLI', lang: 'bash', code: `ROLE=$(aws iam create-role --role-name kl-cart-pricer-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"states.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
aws stepfunctions validate-state-machine-definition --definition file://cart.json --query result --output text
SM=$(aws stepfunctions create-state-machine --name kl-cart-pricer --type EXPRESS --definition file://cart.json --role-arn "$ROLE" --query stateMachineArn --output text)

# Two carts: one below the free-delivery threshold, one above it
aws stepfunctions start-sync-execution --state-machine-arn "$SM" --input '{"storeId":"ST-PUN-0042","creditLimitInr":20000,"lines":[{"productId":"PR-ATTA-5KG","qty":4,"unitInr":310},{"productId":"PR-TOOR-1KG","qty":6,"unitInr":160}]}' --query '{status:status,output:output,billing:billingDetails}' --output json
aws stepfunctions start-sync-execution --state-machine-arn "$SM" --input '{"storeId":"ST-PUN-0042","creditLimitInr":20000,"lines":[{"productId":"PR-ATTA-5KG","qty":20,"unitInr":310}]}' --query output --output text

# Refused 1: a definition with a dangling Next and no end state
aws stepfunctions validate-state-machine-definition --definition '{"StartAt":"ReserveStock","States":{"ReserveStock":{"Type":"Task","Resource":"arn:aws:states:::dynamodb:updateItem","Next":"MockUpiPayment"}}}' --query 'diagnostics[].[code, message]' --output text
# Refused 2: Express workflows cannot wait for a callback
aws stepfunctions create-state-machine --name kl-express-callback --type EXPRESS --role-arn "$ROLE" --definition '{"QueryLanguage":"JSONata","StartAt":"Pay","States":{"Pay":{"Type":"Task","Resource":"arn:aws:states:::lambda:invoke.waitForTaskToken","Arguments":{"FunctionName":"kl-mock-upi-payment"},"End":true}}}'`, run: { id: 'm08-l7-express', env: 'emulator', transcript: true, expectExit: 'nonzero' } }
      ],
      after: `What to notice:

- **Map** priced each line (4 × ₹310 and 6 × ₹160) and \`$sum\` added them: ₹2,200. **Parallel** ran the delivery-fee Choice and the credit check at the same time and returned an array, which \`Output\` merged: below ₹5,000 the fee is ₹40, above it (the second cart, ₹6,200) it is ₹0.
- **Synchronous Express** returned the result in the call itself, with \`billingDetails\`: 100 ms and 64 MB, the minimum billing units. A million such calls cost {{cost:sfn.express.million + sfn.express.gbsecond * 6250}} (1 million × 0.1 s × 0.0625 GB = 6,250 GB-seconds); as a Standard workflow, with seven states entered per cart, they would cost {{cost:sfn.standard.1k * 7000}}.
- **Validation** caught the dangling \`Next\` and the missing end state before anything was deployed; run it in CI on every definition.
- **Express limits are enforced**: \`.waitForTaskToken\` is rejected for an Express workflow, so a saga that waits for a person or a webhook must be Standard.`
    }
  ],
  tryIt: [
    { type: 'order', prompt: `ORD-2026-000188's payer declines the UPI request. Put the states that the execution enters in order.`, items: [
      'ReserveStock: decrement the stock if at least 4 bags remain',
      'RequestUpiPayment: send the collect request to the gateway',
      'WaitForPayer: wait 2 seconds',
      'CheckPayment: the gateway reports FAILED',
      'PaymentDone: no condition matches, so the Default branch',
      'ReleaseStock: add the 4 bags back (the compensating action)',
      'PaymentFailed: end the execution with an error'
    ], explain: `The compensation runs only for the steps that succeeded: stock was reserved, so it is released; no money moved, so no refund is needed. If the failure had come after a captured payment (ConfirmOrder failing for good), the saga would need a RefundPayment step as well, run before or alongside ReleaseStock.` },
    { type: 'command', prompt: `The order API receives \`POST /orders\` for ORD-2026-000191 and must start \`kl-order-saga\` (ARN in \`$SM\`, input in \`order-191.json\`) so that a retried request can never start a second saga for the same order. Write the AWS CLI command.`, accept: [
      're:^aws stepfunctions start-execution (?=.*--state-machine-arn \\S+)(?=.*--name ord-2026-000191(\\s|$))(?=.*--input file://order-191\\.json(\\s|$)).*$'
    ], model: 'aws stepfunctions start-execution --state-machine-arn "$SM" --name ORD-2026-000191 --input file://order-191.json', explain: `In a Standard workflow an execution name stays unique for 90 days. A second start with the same name returns \`ExecutionAlreadyExists\`, or the original execution's response if the first is still running with identical input, so the order ID as the name turns the start into an idempotent operation. The function that calls it still claims the client's \`Idempotency-Key\` first ({{lesson:m08-l3}}).` },
    { type: 'open', prompt: `In production, the UPI payment for ORD-2026-000192 succeeds, but \`ConfirmOrder\` then fails: DynamoDB in ap-south-1 is throttling the table for several minutes during the Diwali sale. Design what the saga should do, in five to seven sentences. Cover Retry settings, when (if ever) to compensate, which compensations and in what order, idempotency, and how a person finds out.`, checklist: [
      'Retries ConfirmOrder on throttling errors with backoff, jitter and a maximum delay, because the payment is the pivot and moving forward is preferred',
      'Sets a limit: after the retries (for example 15 minutes), compensates rather than leaving money taken and no order',
      'Compensates in reverse order: RefundPayment, then ReleaseStock, each with its own retries',
      'Makes RefundPayment and ReleaseStock idempotent (a refund keyed by the order ID or UTR, a reservation marker for the stock)',
      'Alarms on failed or compensated executions and notifies the store owner; uses redrive after fixing the cause where it fits'
    ], model: `After the payment, the saga has passed its pivot, so it should first try to move forward: a retrier on \`ConfirmOrder\` for \`DynamoDB.ProvisionedThroughputExceededException\` and \`DynamoDB.ThrottlingException\` with \`IntervalSeconds\` 2, \`BackoffRate\` 2, \`MaxDelaySeconds\` 60, \`JitterStrategy\` \`FULL\` and enough attempts to cover about 15 minutes. If the order still cannot be written, a catcher runs the compensations in reverse order: \`RefundPayment\` first (the customer's money matters most), then \`ReleaseStock\`, each retried until it succeeds. Both must be idempotent: the refund is requested with the order ID or UTR as its idempotency key, so a retry cannot refund twice, and the stock release deletes a \`RESERVATION#ORD-2026-000192\` marker in the same DynamoDB transaction, so a second run finds nothing to release. The execution then ends in a Fail state, which a CloudWatch alarm on \`ExecutionsFailed\` reports to the on-call engineer, and the store owner is told the order was refunded. If the cause was a throttling limit that has since been raised, an engineer could instead redrive the failed execution within 14 days so that it resumes at \`ConfirmOrder\`.` }
  ],
  mistakes: [
    { mistake: `Running the order saga as an Express workflow because it is cheaper per execution.`, fix: `Asynchronous Express runs at least once, so a payment step could run twice; Express also cannot wait for callbacks and keeps no execution history. Use Standard for orders and payments, and Express for short, idempotent, high-volume work such as cart pricing or event enrichment.` },
    { mistake: `Retrying everything with \`States.ALL\` and \`MaxAttempts: 10\`, including a declined payment and a failed stock condition.`, fix: `Retry only errors that can succeed later (timeouts, throttling, \`Lambda.ServiceException\`), with backoff and jitter. Send business failures (declined, out of stock) straight to a catcher. Every retry is a billed transition and may repeat a side effect.` },
    { mistake: `A compensation that is not idempotent: \`ReleaseStock\` adds the quantity again each time it is retried or redriven.`, fix: `Record the reservation as its own item (\`RESERVATION#<orderId>\`) and release with one transaction that adds the stock and deletes that item with \`attribute_exists\`. A second run fails the condition and changes nothing, which the step treats as done.` },
    { mistake: `Passing the whole order, invoice PDF and all, from state to state.`, fix: `States and executions accept at most 256 KiB. Store large data in S3 or DynamoDB and pass its key; keep the state small with \`Output\` (or \`ResultSelector\` and \`ResultPath\` in JSONPath).` },
    { mistake: `Writing a broad execution role (\`dynamodb:*\` on \`*\`) "because Step Functions needs access", or forgetting a permission and debugging a vague failure.`, fix: `List each integration's actions on its exact resources, as in the example. A missing permission shows up in the execution history as a TaskFailed event with \`AccessDenied\` and the action name.` }
  ],
  production: `### Cost per order
\`kl-order-saga\` enters six to twelve states per order, depending on how quickly the payer approves; call it eight transitions. At 1.2 million orders a month that is 9.6 million transitions, {{cost:sfn.standard.1k * 9600}} a month, or {{cost:sfn.standard.1k * 8}} per 1,000 orders: more than the API, the functions and DynamoDB together for the same orders. It buys exactly-once steps, a 90-day audit trail and compensation without custom code, which a payment flow needs. Keep loops tight: a \`WaitForPayer\` loop that polls every second instead of every two seconds doubles the transitions. For a payer who may take minutes, a callback (\`.waitForTaskToken\`, with the token stored for the webhook to return) costs one transition however long the wait.

### Operations
Alarm on \`ExecutionsFailed\`, \`ExecutionsTimedOut\` and \`ExecutionThrottled\`, and on the count of executions that ended in \`PaymentFailed\`, which is a business signal. Turn on CloudWatch Logs with execution data only where the data is not sensitive, and X-Ray tracing to see time spent in each integration. Set \`TimeoutSeconds\` on every Task and on the execution, so a lost callback cannot leave an order pending for a year. After fixing a bug, **redrive** failed Standard executions (within 14 days) so they resume from the failed state instead of starting again.

### Deployment
Publish **versions** and point an **alias** at them, so the API starts executions through \`kl-order-saga:live\` and you can shift traffic gradually to a new version; executions that are already running keep their version. Validate definitions in CI with \`validate-state-machine-definition\` and test single states with the \`TestState\` API before deploying.

### Security
The execution role is the saga's identity: least privilege on each table, function and topic, and \`aws:SourceArn\` conditions when other services start executions. Put nothing secret in execution input, because the history keeps it for 90 days.`,
  deeper: `### Callbacks for a real UPI flow
A real UPI collect request is approved on the payer's phone, possibly minutes later, and the gateway calls a webhook. With \`arn:aws:states:::lambda:invoke.waitForTaskToken\`, the task passes \`$states.context.Task.Token\` to the function that sends the collect request; the function stores the token with the order. The webhook function behind the function URL from lesson 8.4 looks the token up when the gateway calls back and sends \`SendTaskSuccess\` (approved) or \`SendTaskFailure\` (declined). Set \`HeartbeatSeconds\` or \`TimeoutSeconds\` so an unanswered request fails into the compensation instead of waiting a year.

### Distributed Map
For large batch jobs, such as re-pricing all 12,000 products every night from a CSV in S3, a Distributed Map reads the items from S3 (\`ItemReader\`), groups them (\`ItemBatcher\`), runs up to 10,000 child executions at once (\`MaxConcurrency\`), tolerates a share of failures (\`ToleratedFailurePercentage\`) and writes the results back to S3 (\`ResultWriter\`). Each iteration costs one state transition in the parent, and children are often Express workflows. Cap \`MaxConcurrency\` at what the downstream services can take.

### Variables, and a note on AWS Emulator
JSONata states can also store **workflow variables** with \`Assign\` and read them later as \`$name\`, which keeps the state output small. AWS Emulator 1.0.1367 loses variables across a Wait state, so this lesson's saga carries its data in each state's output instead; in AWS both styles work.

### Lambda durable functions
Lambda also offers **durable functions**: ordinary function code, written with the Durable Execution SDK (Java included), that checkpoints each step, waits without paying for compute and resumes after failures, for up to a year. They suit workflows that are tightly coupled to one application's code. Step Functions remains the better fit for orchestration across many services, a visual workflow, native integrations and a separate audit trail.`,
  interview: {
    answer: `I use a Standard Step Functions workflow for an order saga: it runs each step exactly once, can wait for days or for a callback, and keeps a 90-day history. Express workflows are cheaper per run but run for at most five minutes, at least once when asynchronous, with no callbacks, so I use them for short, idempotent, high-volume work such as cart pricing, often synchronously behind API Gateway. In the saga every step has a compensating action: ReserveStock is undone by ReleaseStock, a captured payment by a refund. Retries with backoff and jitter handle transient errors, catchers route business failures to the compensations, every step is idempotent, and the execution is named after the order so a retried request cannot start it twice.`,
    followups: [
      { q: 'Why not one database transaction instead of a saga?', a: 'The steps span systems that cannot join one transaction: DynamoDB items, an external payment gateway and later a notification. DynamoDB transactions cover only DynamoDB items, and two-phase commit is not available across these services. A saga gives eventual consistency with explicit compensation instead.' },
      { q: 'Choreography or orchestration for this flow?', a: 'Orchestration: one Step Functions definition shows the whole order flow, its retries and compensations, and its history answers "where is ORD-2026-000187?". Choreography with events suits loosely related reactions, such as notifications and analytics after OrderPlaced, where no central coordinator is needed (Module 9).' }
    ]
  },
  recall: {
    line: 'Standard: 1 year, exactly once, billed per transition, 90-day history, .sync and callbacks. Express: 5 minutes, at least once (async) or at most once (sync), billed per request and GB-second, logs only. States: Task, Choice, Wait, Parallel, Map (Inline 40, Distributed 10,000), Pass, Succeed, Fail. Retry (1 s, 3 attempts, ×2 by default) then Catch. Saga = local steps + idempotent compensations.',
    cards: [
      { front: 'Standard versus Express Step Functions workflows: four differences?', back: 'Duration (1 year / 5 minutes); semantics (exactly once / at least once async, at most once sync); pricing (per state transition / per request plus GB-seconds); history (90 days in the service / CloudWatch Logs only). Express also lacks .sync, callbacks and Distributed Map.' },
      { front: 'Default Retry settings in Step Functions?', back: 'IntervalSeconds 1, MaxAttempts 3, BackoffRate 2.0, no MaxDelaySeconds, JitterStrategy NONE. Each retry is a billed state transition in Standard workflows.' },
      { front: 'What makes a saga compensation safe?', back: 'It is idempotent (running it twice changes nothing more), retried until it succeeds, alarmed when it cannot, and run in reverse order of the steps that succeeded.' },
      { front: 'How do you make starting a Standard execution idempotent?', back: 'Name the execution after the business key, such as the order ID. A second start with the same name returns ExecutionAlreadyExists (names stay unique for 90 days).' }
    ]
  },
  quick: [
    { id: 'm08-l7-q1', type: 'single', stem: 'An IoT pipeline enriches 5,000 sensor events a second; each event takes about 300 ms to process and the processing is idempotent. Which Step Functions workflow type fits best?', options: [
      { text: 'Express, because the work is short, high volume and idempotent', correct: true, why: 'Express is built for high event rates, bills per request and duration, and its at-least-once semantics are fine for idempotent work.' },
      { text: 'Standard, because it runs each step exactly once', correct: false, why: 'Exactly-once is not needed for idempotent work, and per-transition pricing at this volume costs far more.' },
      { text: 'Standard with a Distributed Map for every event', correct: false, why: 'Distributed Map is for large batch datasets, not a stream of single events.' },
      { text: 'Express with .waitForTaskToken for each event', correct: false, why: 'Express workflows do not support the callback pattern.' }
    ] },
    { id: 'm08-l7-q2', type: 'match', stem: 'Match each state type to what it does.', pairs: [
      { left: 'Choice', right: 'Sends the execution down one of several paths based on the data' },
      { left: 'Parallel', right: 'Runs several branches at the same time and continues when all finish' },
      { left: 'Map', right: 'Runs the same steps for each item of an array' },
      { left: 'Wait', right: 'Pauses for a number of seconds or until a timestamp' },
      { left: 'Task', right: 'Does work through a service integration, such as invoking a function' }
    ], explain: 'Pass, Succeed and Fail complete the set: Pass shapes data, Succeed and Fail end the execution.' },
    { id: 'm08-l7-q3', type: 'short', stem: 'What is the maximum duration of a Step Functions Express workflow execution, in minutes?', accept: ['5', '5 minutes', 'five', 'five minutes', 're:^5\\s*(min|mins|minutes?)?$'], explain: 'Express executions run for at most 5 minutes; Standard executions for up to 1 year.' }
  ],
  refs: [
    { title: 'Choosing workflow type in Step Functions (Step Functions Developer Guide)', url: 'https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html' },
    { title: 'Handling errors in Step Functions workflows (Step Functions Developer Guide)', url: 'https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html' },
    { title: 'Saga orchestration pattern (AWS Prescriptive Guidance)', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga-orchestration.html' }
  ]
}]);
