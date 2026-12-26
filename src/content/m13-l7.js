/* Lesson 13.7 (30 minutes, optional, Good to know): generative AI on AWS with Amazon Bedrock at awareness level
   (model access and inference profiles in ap-south-1, Knowledge Bases, Guardrails, AgentCore, data and cost
   controls), using a KiranaLoop store assistant as the idea. Depth is left to the Generative AI and LLM
   Engineering course. Examples: Bedrock catalogue and a guardrail against AWS Emulator (which runs no model), a
   Python model of the billed quantities per 1,000 questions, and an illustrative Converse call. Task m13b; sources
   in research/modules/m13-b.md. */
COURSE.addLessons('m13', [{
  id: 'm13-l7',
  num: '13.7',
  title: 'Generative AI on AWS with Amazon Bedrock',
  minutes: 30,
  label: 'Good to know',
  prereqs: ['m13-l5', 'm13-l4', 'm02-l2', 'm08-l1'],
  exam: ['1.2', '1.3'],
  simple: `Amazon Bedrock lets an application call large language models through an AWS API, so you run no GPUs and pay per piece of text (token) sent and received. A knowledge base lets the model answer from your own documents, a guardrail checks what goes in and comes out, and AgentCore runs agents that call your APIs as tools. This lesson is optional: it gives you the map and the controls an architect is asked about, and leaves the depth to the Generative AI and LLM Engineering course.`,
  analogy: {
    text: `Think of a translation agency in Pune. You send text and get text back, billed by the word, and you never see their staff. Give them your price list and policy booklet and they quote from it (a knowledge base). A supervisor reads every letter before it leaves and blacks out phone numbers (a guardrail). And for some jobs they may phone your warehouse to check stock before they answer (an agent calling tools).`,
    limit: `A translator who does not know an answer says so; a language model can produce a fluent, confident and wrong answer, which is why grounding in your documents and automated checks are part of the design, not extras.`
  },
  how: [
    { type: 'callout', kind: 'note', title: 'Optional lesson', md: `This lesson is **Good to know** and optional. Nothing later in the course depends on it, and it is not part of the SAA-C03 exam's core. Read it for interview awareness; prompt design, evaluation and model choice are taught in depth in the Generative AI and LLM Engineering course.` },
    `### Models and how you reach them
Bedrock serves **foundation models** (large pretrained models) from Amazon (Nova, Titan) and other providers (Anthropic, Meta, Mistral AI and more) behind one API: \`Converse\` for chat-style requests, \`InvokeModel\` for provider-specific bodies. In commercial Regions most models are enabled on first use. A third-party model sold through AWS Marketplace subscribes your account on its first call, which needs the \`aws-marketplace:Subscribe\` permission and a payment method; older Anthropic models also need a one-time use-case form. To stop a team using a model, deny \`bedrock:*\` on its foundation-model ARN in an IAM policy or SCP: deleting the subscription does not block it. On the Free plan every call is paid from your credits, and the plan excludes certain Marketplace offers, so a third-party model may need the Paid plan.

Where a request runs is your choice, and in ap-south-1 it matters. **In-Region** inference stays in Mumbai, but many models are not offered that way there. A **geographic inference profile** routes within one geography: the India profile (model IDs starting \`in.\`, for example \`in.anthropic.claude-haiku-4-5-20251001-v1:0\`) uses only Mumbai and Hyderabad, while the \`apac.\` profiles can use Tokyo, Seoul, Singapore or Sydney. A **global** profile can use any commercial Region and is sometimes cheaper. Titan Text Embeddings V2 runs in-Region in Mumbai.

### Knowledge Bases: answers from your documents
**Retrieval-augmented generation** (RAG) looks up the passages most relevant to a question and puts them into the prompt, so the model answers from your text and cites it. {{term:Bedrock Knowledge Bases}} does this for you. A **managed knowledge base** (since {{fact:values.bedrock.managedKbSince}}) ingests S3, SharePoint, Confluence and other sources and runs parsing, embeddings, storage, reranking and retrieval itself, for {{price:bedrock.kb.managed.gbmonth}} and {{price:bedrock.kb.managed.retrieve.1k}}. A **customer-managed** one uses a vector store you run, such as OpenSearch Serverless, Aurora PostgreSQL or S3 Vectors, and you pay for that store.

### Guardrails: checks on the way in and out
{{term:Bedrock Guardrails}} evaluates prompts and responses against your policy: **content filters** (hate, insults, prompt attacks and more), **denied topics** described in plain words, word filters, **sensitive information filters** that mask or block personal data such as phone numbers, and **contextual grounding checks** that flag answers not supported by the retrieved source. It works with any model through \`Converse\`, or on its own through \`ApplyGuardrail\`. Each enabled filter is billed per 1,000 text units of up to 1,000 characters: {{price:bedrock.guardrail.content.1k}} for content filters, {{price:bedrock.guardrail.topic.1k}} for denied topics, {{price:bedrock.guardrail.pii.1k}} for PII detection.

### AgentCore: running agents
An **agent** is a model in a loop that decides which tool to call next (look up an order, search the catalogue) and acts on the result. **Amazon Bedrock AgentCore**, {{fact:values.bedrock.agentCoreGa}}, runs agents built with any framework: Runtime (isolated sessions), Gateway (turns APIs and Lambda functions into tools), Identity, Memory, Observability and Policy. It is billed by consumption, for example Runtime at {{price:agentcore.runtime.vcpu.hour}} and {{price:agentcore.runtime.gb.hour}}. The older service is {{fact:values.bedrock.agentsClassic}}.`,
    { type: 'diagram', id: 'm13-l7-d1', title: 'Idea: a KiranaLoop store assistant on Bedrock', desc: 'A store owner asks a question in the KiranaLoop app. The request goes through the HTTP API, authenticated with the Cognito token, to the Lambda function kl-store-assistant. The function retrieves passages from a managed knowledge base built from FAQ and how-to documents in S3, and reads the order status from the kl-orders table with a read-only role when the question names an order. It then calls Bedrock Converse with the India geographic inference profile, so the request is processed only in Mumbai or Hyderabad, and with the guardrail kl-store-assistant, which checks the question and the answer, masks phone numbers and blocks financial advice. The answer goes back to the store owner.', w: 5, h: 3,
      groups: [ { label: 'India geography: ap-south-1 and ap-south-2', from: [3, 0], to: [4, 2], kind: 'boundary' } ],
      nodes: [
        { id: 'user', label: 'Store owner', sub: 'ST-PUN-0042', icon: 'phone', at: [0, 1] },
        { id: 'api', label: 'HTTP API', sub: 'Cognito JWT', icon: 'api', at: [1, 1] },
        { id: 'fn', label: 'kl-store-assistant', sub: 'Lambda', icon: 'function', at: [2, 1], tone: 'accent' },
        { id: 'kb', label: 'Managed knowledge base', sub: 'FAQ and how-to docs in S3', icon: 'file', at: [2, 0] },
        { id: 'ddb', label: 'kl-orders', sub: 'read-only order status', icon: 'table', at: [2, 2] },
        { id: 'br', label: 'Bedrock Converse', sub: 'in. inference profile', icon: 'api', at: [3, 1] },
        { id: 'gr', label: 'Guardrail', sub: 'PII masked, topics denied', icon: 'shield', at: [3, 0] },
        { id: 'fm', label: 'Foundation model', sub: 'Claude Haiku 4.5', icon: 'box', at: [4, 1] }
      ],
      edges: [
        { from: 'user', to: 'api', label: 'question' }, { from: 'api', to: 'fn' },
        { from: 'fn', to: 'kb', label: 'Retrieve' }, { from: 'fn', to: 'ddb', label: 'GetItem' },
        { from: 'fn', to: 'br', label: 'prompt and passages' }, { from: 'br', to: 'gr', label: 'in and out', dir: '<->', style: 'dashed' },
        { from: 'br', to: 'fm', label: 'tokens' }
      ] },
    `### Data and cost controls
**Data.** Model providers have no access to your prompts or answers; Bedrock runs their models in accounts the providers cannot reach and shares content with them under no setting. You choose a **data retention mode** per Region (\`none\` keeps nothing, at the price of models that require retention), the Region or geography where inference runs, KMS keys for knowledge bases and logs, and interface VPC endpoints so traffic stays on AWS's network. If you turn on model invocation logging, the logs contain prompts and answers: encrypt and restrict them like customer data. Mask personal data with a guardrail before it reaches the model.

**Cost.** You pay per input and output token, so cost follows prompt length: system prompt, retrieved passages and chat history are all input tokens, every question. Cap \`maxTokens\`, retrieve fewer and shorter passages, use the smallest model that passes your tests, run offline work as batch inference (half the on-demand price for supported models), and tag an **application inference profile** per feature so Cost Explorer shows the assistant as its own line. Then put the cost of 1,000 questions next to the cost of 1,000 orders from {{lesson:m13-l5}}.`
  ],
  examples: [
    {
      title: 'A guardrail for the store assistant, and what 1,000 questions cost',
      intro: `The first two tabs run against AWS Emulator: they look at the emulator's model catalogue and create, version and test the guardrail \`kl-store-assistant\`. AWS Emulator runs no language model and does not apply guardrail filters (it returns the billed units and \`NONE\`), so the run shows the API shape and the billing units, not real masking. The Python tab computes the quantities billed for 1,000 questions; the last tab is the real model call, not run.`,
      tabs: [
        { label: 'guardrail.json', lang: 'json', file: 'guardrail.json', code: `{
  "name": "kl-store-assistant",
  "description": "KiranaLoop orders and products only; no phone numbers or emails in answers",
  "blockedInputMessaging": "Sorry, I can only help with KiranaLoop orders, products and deliveries.",
  "blockedOutputsMessaging": "Sorry, I cannot answer that.",
  "topicPolicyConfig": { "topicsConfig": [ { "name": "Financial advice", "type": "DENY",
      "definition": "Advice on loans, shares, insurance or other investments.",
      "examples": ["Should I take a loan to buy more stock?", "Which bank shares should I buy?"] } ] },
  "contentPolicyConfig": { "filtersConfig": [
      { "type": "HATE", "inputStrength": "HIGH", "outputStrength": "HIGH" },
      { "type": "INSULTS", "inputStrength": "HIGH", "outputStrength": "HIGH" },
      { "type": "PROMPT_ATTACK", "inputStrength": "HIGH", "outputStrength": "NONE" } ] },
  "sensitiveInformationPolicyConfig": { "piiEntitiesConfig": [
      { "type": "PHONE", "action": "ANONYMIZE" }, { "type": "EMAIL", "action": "ANONYMIZE" } ] },
  "tags": [ { "key": "project", "value": "kiranaloop" }, { "key": "component", "value": "store-assistant" } ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# The emulator's own catalogue (126 entries); your account's list differs by Region
aws bedrock list-foundation-models --query 'length(modelSummaries)'
aws bedrock list-foundation-models --by-provider amazon --by-output-modality EMBEDDING \\
  --query 'modelSummaries[].[modelId,inferenceTypesSupported[0]]' --output text
aws bedrock get-foundation-model-availability --model-id amazon.titan-embed-text-v2:0 \\
  --query '[agreementAvailability.status,authorizationStatus,regionAvailability]' --output text

# Create the guardrail, freeze version 1, then test an answer before any model is involved
GID=$(aws bedrock create-guardrail --cli-input-json file://guardrail.json --query guardrailId --output text)
aws bedrock create-guardrail-version --guardrail-identifier "$GID" --description "first release" --query version --output text
aws bedrock get-guardrail --guardrail-identifier "$GID" --guardrail-version 1 \\
  --query '[name,status,topicPolicy.topics[0].name,sensitiveInformationPolicy.piiEntities[].type]' --output json
aws bedrock-runtime apply-guardrail --guardrail-identifier "$GID" --guardrail-version 1 --source OUTPUT \\
  --content '[{"text":{"text":"Your order ORD-2026-000187 left the Hyderabad depot. Call the driver on 98765 43210."}}]' \\
  --query '{action:action,usage:usage}'

# A guardrail costs nothing while unused, but delete experiments anyway
aws bedrock delete-guardrail --guardrail-identifier "$GID"
aws bedrock list-guardrails --query 'length(guardrails)'`, run: { id: 'm13-l7-guardrail', env: 'emulator', transcript: true } },
        { label: 'Python', lang: 'python', code: `"""Billed quantities for 1,000 store-assistant questions (prices are applied after the run)."""
QUESTIONS = 1000
SYSTEM_PROMPT = 400       # tokens: instructions, tone, the list of tools
PASSAGES = 3 * 300        # tokens: three retrieved FAQ passages of about 300 tokens
QUESTION = 60             # tokens: "Where is ORD-2026-000187 and can I add 2 bags of atta?"
TOOL_RESULT = 140         # tokens: the order status read from kl-orders
ANSWER = 250              # tokens: a short answer with one citation
CHARS_IN, CHARS_OUT = 240, 1000                 # characters the guardrail checks per question
FILTERS = ("content", "denied topics", "PII")   # paid filters enabled on input and output

input_tokens = QUESTIONS * (SYSTEM_PROMPT + PASSAGES + QUESTION + TOOL_RESULT)
output_tokens = QUESTIONS * ANSWER
units = QUESTIONS * (-(-CHARS_IN // 1000) + -(-CHARS_OUT // 1000))   # text units round up per 1,000 characters
print(f"input tokens:        {input_tokens:>9,}  ({input_tokens / 1e6:.2f} million)")
print(f"output tokens:       {output_tokens:>9,}  ({output_tokens / 1e6:.2f} million)")
print(f"knowledge base calls:{QUESTIONS:>9,}  (one Retrieve per question)")
for f in FILTERS:
    print(f"guardrail units, {f + ':':<14}{units:>6,}")
share = SYSTEM_PROMPT + PASSAGES
print(f"system prompt and passages are {share / (share + QUESTION + TOOL_RESULT):.0%} of every input")`, run: { id: 'm13-l7-cost', env: 'python' } },
        { label: 'Converse (real account)', lang: 'bash', code: `aws bedrock-runtime converse --region ap-south-1 \\
  --model-id in.anthropic.claude-haiku-4-5-20251001-v1:0 \\
  --system '[{"text":"You are the KiranaLoop store assistant. Answer only from the passages and tool results."}]' \\
  --messages '[{"role":"user","content":[{"text":"Where is ORD-2026-000187?"}]}]' \\
  --inference-config '{"maxTokens":300,"temperature":0.2}' \\
  --guardrail-config "{\\"guardrailIdentifier\\":\\"$GID\\",\\"guardrailVersion\\":\\"1\\"}" \\
  --query '{answer:output.message.content[0].text,stop:stopReason,usage:usage}'`, illustrative: 'needs a real account: no language model runs in AWS Emulator, and every call is billed per token' }
      ],
      after: `The quantities at ap-south-1 prices (Claude Haiku 4.5 through the India profile):

| Line | Per 1,000 questions | Cost |
| --- | --- | --- |
| Input tokens | 1.50 million | {{cost:bedrock.haiku45.in.input.million * 1.5}} |
| Output tokens | 0.25 million | {{cost:bedrock.haiku45.in.output.million * 0.25}} |
| Managed knowledge base retrievals | 1,000 | {{cost:bedrock.kb.managed.retrieve.1k * 1}} |
| Guardrail: content filters, denied topics, PII | 2,000 text units each | {{cost:bedrock.guardrail.content.1k * 2 + bedrock.guardrail.topic.1k * 2 + bedrock.guardrail.pii.1k * 2}} |
| API Gateway and Lambda (512 MB, about 2 s waiting for the model) | 1,000 requests, 1,000 GB-s | {{cost:apigw.http.million * 0.001 + lambda.requests.million * 0.001 + lambda.gbsecond.arm * 1000}} |
| **Total per 1,000 questions** | | **{{cost:bedrock.haiku45.in.input.million * 1.5 + bedrock.haiku45.in.output.million * 0.25 + bedrock.kb.managed.retrieve.1k * 1 + bedrock.guardrail.content.1k * 2 + bedrock.guardrail.topic.1k * 2 + bedrock.guardrail.pii.1k * 2 + apigw.http.million * 0.001 + lambda.requests.million * 0.001 + lambda.gbsecond.arm * 1000}}** |

What to notice:

- **One question costs more than ten orders.** At 1.2 million orders a month, 1,000 orders cost about ${'{{cost:' + 'apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038 + (cognito.essentials.mau * 10000 + kms.key.month + secrets.secret.month + cloudwatch.alarm.month * 12 + cloudwatch.metric.month * 4 + ddb.pitr.gbmonth * 10) / 1200' + '}}'} ({{lesson:m13-l5}}). An assistant is a product decision with a unit cost, and a free chat box for 20,000 stores needs a budget and a quota.
- **The fixed prompt is most of the input.** The system prompt and the passages are 87% of every input; trimming them is the cheapest optimisation. The knowledge base also bills its stored source data every month, used or not.
- **The guardrail run.** Version 1 froze the configuration, and \`usage\` shows one billed unit each for topics, content and PII on an 84-character answer. In AWS the action would be \`GUARDRAIL_INTERVENED\` with the phone number masked as \`{PHONE}\`; AWS Emulator does not apply filters, so it says \`NONE\`.
- **The real call** names the India profile, so the question and answer are processed only in Mumbai or Hyderabad, caps the answer at 300 tokens and attaches the guardrail version, not the draft.`
    }
  ],
  tryIt: [
    { type: 'mcq', prompt: `KiranaLoop's legal team requires that store owners' questions are processed only in India. In ap-south-1 the chosen model has no in-Region option. Which model ID should \`kl-store-assistant\` call?`, options: [
      { text: 'The India geographic profile, `in.anthropic.claude-haiku-4-5-20251001-v1:0`', correct: true, why: 'The in. profile routes only between Mumbai and Hyderabad, so data stays in the geography; it is priced at the source Region\'s rate.' },
      { text: 'The global profile, `global.anthropic.claude-haiku-4-5-20251001-v1:0`, because it is cheaper', correct: false, why: 'Global inference may process the request in any commercial Region worldwide, which breaks the requirement.' },
      { text: 'An `apac.` profile, because India is in Asia Pacific', correct: false, why: 'APAC profiles can route to Tokyo, Seoul, Singapore, Sydney and others outside India.' },
      { text: 'Any model ID; Bedrock always processes requests in the Region you call', correct: false, why: 'Only in-Region inference does that. Profiles route across the Regions they list.' }
    ] },
    { type: 'open', prompt: `Sketch the controls you would put around \`kl-store-assistant\` before 20,000 store owners can use it: who may call which model, what data may reach it, what a bad answer costs, and what stops the bill from running away. Five to eight bullet points.`, checklist: [
      'IAM: the function role may invoke only the chosen inference profile; other models denied',
      'Data: India geography, a retention mode chosen deliberately, PII masked by the guardrail, read-only tool access to one store\'s orders',
      'Quality: answers grounded in the knowledge base with citations, contextual grounding check, a fallback to a human',
      'Cost: maxTokens, short prompts, an application inference profile tag, a budget and an anomaly monitor',
      'Abuse: a per-store question quota and Bedrock\'s tokens-per-minute quota as the ceiling'
    ], model: `- **Who:** the Lambda role allows \`bedrock:InvokeModel\` (which \`Converse\` uses) only on the \`in.\` profile and the model it routes to, and \`bedrock:ApplyGuardrail\` on \`kl-store-assistant\`; an SCP later denies every other model.
- **Data:** India geographic profile only; a data retention mode agreed with legal; the guardrail masks phone numbers and emails; the order tool reads only the caller's \`STORE#\` items, checked against the Cognito claim.
- **Quality:** answers come from the knowledge base with citations, a contextual grounding check flags unsupported answers, and anything about payments or disputes hands over to a person.
- **Cost:** \`maxTokens\` 300, three passages at most, an application inference profile tagged \`component=store-assistant\`, a monthly budget with a forecast alert and an anomaly monitor on Bedrock.
- **Abuse:** a daily question quota per store, counted in DynamoDB by the function, and the account's tokens-per-minute quota as the hard ceiling; alarms on throttles and guardrail interventions.` }
  ],
  mistakes: [
    { mistake: `Calling a global or APAC profile because it was the first example in the documentation, while the data must stay in India.`, fix: `Choose the inference option from the data requirement: in-Region, the \`in.\` geography (Mumbai and Hyderabad), or global only when residency does not matter.` },
    { mistake: `Sending the whole product catalogue and every past message in each prompt.`, fix: `Input tokens are billed on every call. Retrieve only the few passages that answer the question, summarise long chats, and cap \`maxTokens\`.` },
    { mistake: `Trusting the model to refuse unsafe or off-topic requests by itself.`, fix: `Attach a guardrail version to every call (content filters, denied topics, PII masking, grounding checks) and test it with \`ApplyGuardrail\` in CI, as you test code.` },
    { mistake: `Building new agents on Bedrock Agents.`, fix: `Bedrock Agents is now Agents Classic and closed to new customers; build new agents on AgentCore.` }
  ],
  production: `**Treat it like any other service.** The assistant gets an owner, a cost line (application inference profile tags), alarms (latency, throttles, guardrail interventions) and a runbook. Prompts and guardrail configurations live in version control and are tested with a fixed set of questions before each release, because a new model version or a changed prompt can change answers without any code change.

**Keep the model away from writes.** Tools the agent can call should read, or ask a person to confirm: an order is placed by the existing order API with its idempotency key ({{lesson:m08-l3}}), never by text a model produced.

**Budget for the experiment.** On the Free plan every token comes out of your credits. Use AWS Emulator for the API shape, a playground session of a few dozen questions for quality, and delete knowledge bases and vector stores after the experiment: they bill for storage every month.`,
  deeper: `### Embeddings and vector stores in one paragraph
An **embedding model** turns a passage into a list of numbers (a vector) so that passages with similar meaning end up close together. A knowledge base splits documents into chunks, stores a vector per chunk, and at question time embeds the question and fetches the nearest chunks. Chunk size, overlap and the number of chunks retrieved decide both answer quality and token cost; that tuning, plus evaluation with test questions, is the core of the follow-on course.

### Tokens, tiers and quotas
A token is a piece of a word (a simplification: very roughly four characters of English text; the exact count depends on the model's tokeniser and the language). Bedrock offers service tiers (Standard, Flex, Priority, Reserved) that trade price for latency or guaranteed capacity, and batch inference for jobs that can wait. Every account has tokens-per-minute and requests-per-minute quotas per model; plan a festival-day assistant like any other capacity, with a quota increase requested in advance.`,
  interview: {
    answer: `For a generative AI feature I start from the data and the unit cost. On AWS I would use Amazon Bedrock so we run no model infrastructure: a managed knowledge base for retrieval over our FAQ and policy documents, and a guardrail that masks personal data, denies off-topic requests and checks grounding. Because our data must stay in India, I would call the model through the India geographic inference profile, with a deliberate data retention mode. IAM limits the function to that one profile, an application inference profile tag gives the feature its own cost line, and I compare the cost per 1,000 questions with the value of each answer before scaling it.`,
    followups: [
      { q: 'How do you stop the assistant from making up answers?', a: 'Ground it: retrieve passages from the knowledge base and instruct it to answer only from them with citations, add a contextual grounding check in the guardrail, and hand over to a person when confidence is low. Then measure with a fixed set of test questions.' },
      { q: 'What does a knowledge base cost when nobody asks anything?', a: 'A managed knowledge base still bills its stored source data every month; a customer-managed one bills its vector store, which for some stores is an hourly charge. Delete experiments.' }
    ]
  },
  recall: {
    line: 'Bedrock = models through an API, paid per token; access on first use, block with an IAM deny; in. profile keeps inference in Mumbai and Hyderabad; Knowledge Bases for grounded answers; Guardrails per 1,000 text units; AgentCore for agents (Agents Classic is closed to new customers); optional lesson.',
    cards: [
      { front: 'In-Region, geographic and global inference: where does the request run?', back: 'In-Region: only the Region you call. Geographic: any Region in that geography (in. = Mumbai and Hyderabad; apac. = several Asia Pacific Regions). Global: any commercial Region, sometimes cheaper.' },
      { front: 'What does a Bedrock guardrail check, and how is it billed?', back: 'Content filters, denied topics, word filters, sensitive information (mask or block PII) and contextual grounding, on input and output. Each enabled filter is billed per 1,000 text units of up to 1,000 characters.' },
      { front: 'Managed or customer-managed knowledge base?', back: 'Managed: Bedrock runs ingestion, embeddings, storage and retrieval (billed per GB of source data and per 1,000 retrievals). Customer-managed: your own vector store, such as OpenSearch Serverless, Aurora PostgreSQL or S3 Vectors.' }
    ]
  },
  quick: [
    { id: 'm13-l7-q1', type: 'single', stem: 'Which Bedrock feature lets the store assistant answer from KiranaLoop\'s own FAQ documents and cite them?', options: [
      { text: 'Bedrock Knowledge Bases', correct: true, why: 'A knowledge base retrieves the relevant passages and adds them to the prompt (retrieval-augmented generation), with citations.' },
      { text: 'Bedrock Guardrails', correct: false, why: 'Guardrails check and filter prompts and answers; they do not supply your documents.' },
      { text: 'A global inference profile', correct: false, why: 'Profiles decide where inference runs, not what the model knows.' },
      { text: 'Batch inference', correct: false, why: 'Batch runs many prompts cheaply offline; it adds no knowledge.' }
    ] },
    { id: 'm13-l7-q2', type: 'multi', stem: 'Which two measures reduce the token cost of each assistant answer? (Choose two.)', options: [
      { text: 'Retrieving three short passages instead of twenty', correct: true, why: 'Retrieved passages are input tokens on every call.' },
      { text: 'Capping maxTokens for the answer', correct: true, why: 'Output tokens are the most expensive per token, and the cap bounds them.' },
      { text: 'Adding more denied topics to the guardrail', correct: false, why: 'Guardrails cost per text unit per enabled filter; they do not reduce tokens.' },
      { text: 'Calling the India profile from Hyderabad instead of Mumbai', correct: false, why: 'The prompt and answer have the same number of tokens; a profile is priced at the rate of the Region you call from, so this changes where you are billed, not how much you send.' }
    ] },
    { id: 'm13-l7-q3', type: 'short', stem: 'Which Bedrock service do you use to build and run new agents, now that Bedrock Agents (Agents Classic) is closed to new customers?', accept: ['AgentCore', 'Amazon Bedrock AgentCore', 'Bedrock AgentCore', 're:^(amazon\\s+)?(bedrock\\s+)?agentcore$'], explain: 'Amazon Bedrock AgentCore (generally available since October 2025) runs agents from any framework with Runtime, Gateway, Identity, Memory, Observability and Policy.' }
  ],
  refs: [
    { title: 'Request access to models (Amazon Bedrock User Guide)', url: 'https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html' },
    { title: 'Retrieve data and generate AI responses with Amazon Bedrock Knowledge Bases', url: 'https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html' },
    { title: 'Detect and filter harmful content by using Amazon Bedrock Guardrails', url: 'https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html' }
  ]
}]);
