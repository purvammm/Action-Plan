// Lesson 13.1 · Calling an LLM with Spring AI (optional, Good to know)
export default {
  id: 'l13-1',
  num: '13.1',
  title: 'Calling an LLM with Spring AI',
  minutes: 45,
  label: 'Good to know',
  prereqs: ['l10-1', 'l3-2'],
  simple:
    'Spring AI lets a Spring service send text to a large language model and get back text, a Java record, or a request to run one of your methods. You talk to it through `ChatClient`, and small interceptors called advisors can change every request on its way out, for example to remove phone numbers. The model is slow, paid per word and sometimes wrong, so treat what it says like any untrusted input.',
  analogy: {
    text:
      'The Baner store manager writes to a recipe consultant in another city through the office courier. The front desk blacks out customers\' phone numbers before an envelope leaves, and logs how many pages went out, because the consultant bills per page. The consultant cannot see the store, so when he needs stock levels he writes back "how much toned milk does Baner have?", the manager answers from the ledger, and the consultant sends his final letter. Asked to fill in an order form, he usually does, but now and then he writes a chatty letter instead.',
    limit:
      'A real consultant remembers last week\'s letters; the model remembers nothing, so every letter must carry the whole conversation again, and you pay for every repeated page.',
  },
  how: `#### Two layers: \`ChatModel\` and \`ChatClient\`

A *large language model* (LLM) is a remote service that continues a conversation: you send messages and it returns one message. Spring AI wraps each provider in a \`ChatModel\`, whose method \`call(Prompt)\` returns a \`ChatResponse\`. A \`Prompt\` is a list of messages (\`system\` for standing instructions, \`user\` for the request, \`assistant\` for the model's earlier replies, \`tool\` for tool results) plus \`ChatOptions\` such as the model name and temperature. \`OllamaChatModel\` talks to a local Ollama server; other starters wrap hosted APIs.

You rarely call \`ChatModel\` yourself. \`ChatClient\` is the fluent API on top: \`chat.prompt().user("...").call().content()\` returns text, \`.entity(RecipeBasket.class)\` a record, and \`.chatResponse()\` the whole response with its token usage. With a starter such as \`spring-ai-starter-model-ollama\`, Boot auto-configures a prototype-scoped \`ChatClient.Builder\` around the single \`ChatModel\` bean. Build one client per use case with \`defaultSystem(...)\`, \`defaultAdvisors(...)\` and \`defaultTools(...)\`, and reuse it. The property \`spring.ai.model.chat\` picks which provider's auto-configuration runs; \`none\` switches them all off, which is how the recorded run put a stub in the model's place.

Spring AI 2.1.1 is the current release (2.0 went GA on 12 June 2026). The 2.1 line requires Spring Boot 4.2 and Java 17 or later, uses Jackson 3, and is imported with \`spring-ai-bom\`.

#### Every call runs an advisor chain

An *advisor* wraps the rest of a call, the way a servlet filter wraps a request: it can change the request on the way down, change the response on the way up, run the rest of the chain more than once, or answer without calling the model at all. \`ChatClient\` builds a fresh chain for every call and sorts it by \`getOrder()\`. The lowest value runs first on the way out and last on the way back.

{{diagram:l13-1-chain}}

| Advisor | Order | Job |
|---|---|---|
| \`UsageAdvisor\`, \`PiiRedactionAdvisor\` (yours, in the run) | \`HIGHEST_PRECEDENCE + 50\` and \`+ 100\` | once per call: metering, masking, audit |
| \`MessageChatMemoryAdvisor\` | \`HIGHEST_PRECEDENCE + 200\` | adds earlier turns of the conversation |
| \`ToolCallingAdvisor\` | \`HIGHEST_PRECEDENCE + 300\` | auto-registered; runs the tool loop |
| \`SimpleLoggerAdvisor\`, \`SafeGuardAdvisor\` | \`0\` | inside the loop, so once per tool round |
| \`StructuredOutputValidationAdvisor\` | \`LOWEST_PRECEDENCE - 2000\` | added by \`validateSchema()\`; re-asks on invalid JSON |
| \`ChatModelCallAdvisor\` | \`LOWEST_PRECEDENCE\` | appends format instructions, calls the model |

Where an advisor sits relative to the tool loop decides how often it runs: before the loop, once per call; after it, once per round.

#### Structured output into records

\`entity(RecipeBasket.class)\` creates a \`BeanOutputConverter\`. It generates a JSON Schema (draft 2020-12) from the record, and \`ChatModelCallAdvisor\` appends it to the user message under instructions that begin "Your response should be in JSON format." In the recorded run those 40 lines raised the prompt from 26 to 317 tokens. The reply is cleaned (whitespace, thinking tags and a Markdown code fence are removed) and parsed with a Jackson 3 \`JsonMapper\`.

The model is asked, not forced. When the stub answered in prose, \`entity()\` threw \`tools.jackson.core.exc.StreamReadException\`. \`entity(type, spec -> spec.validateSchema())\` adds \`StructuredOutputValidationAdvisor\`, which checks the reply against the schema and re-asks with the error appended, up to 3 times. \`spec.useProviderStructuredOutput()\` instead sends the schema as an API constraint to models that support one. Neither checks meaning: a valid record can still name a SKU you do not sell, so validate it like any request body (lesson 4.3).

#### Tool calling: the model asks, your code acts

A *tool* is a method the model may ask you to run. Annotate it with \`@Tool(description = ...)\` and its parameters with \`@ToolParam\`, then pass the bean to \`.tools(...)\`. Spring AI sends every tool's name, description and parameter schema with each request.

{{diagram:l13-1-tools}}

The model cannot run anything. It replies with a *tool call*, a tool name and JSON arguments; \`ToolCallingAdvisor\` asks \`ToolCallingManager\` to run the method, then calls the model again with the whole conversation plus a \`tool\` message holding the result. The run shows the price: one \`ChatClient\` call, two model calls, and the second request carried \`[system, user, assistant, tool]\`. Spring AI 2 moved this loop out of each \`ChatModel\` into the advisor chain; calling a \`ChatModel\` with tools now returns the tool calls without running them.

Limits stop runaway loops: \`spring.ai.tools.limits.max-calls-per-tool-default\` (40), \`spring.ai.tools.limits.max-total-tool-calls\` (150) and \`spring.ai.tools.limits.on-limit-exceeded\` (\`THROW\`). \`@Tool(returnDirect = true)\` hands the result straight to the caller without a second model call, and \`requiresConfirmation = true\` pauses the loop until a person decides. Treat a tool as an API endpoint whose caller is a text generator that customers can steer: it runs with your service's credentials, so validate its arguments, check the customer's rights inside it (object-level checks, lesson 8.3), and prefer read-only tools.

#### Local or hosted: cost and privacy

| | Ollama on your laptop | Hosted API (free tier or paid key) |
|---|---|---|
| Where the prompt goes | stays on the machine | leaves your network; read the provider's retention terms |
| Cost | free; RAM, CPU and battery | a price per million input and output tokens |
| Speed and quality | smaller models, seconds per answer on a laptop CPU | larger models, rate limits per minute |
| Configuration | \`spring.ai.ollama.base-url\` (default \`http://localhost:11434\`), \`spring.ai.ollama.chat.model\` (default \`mistral\`) | an API key from the environment or Vault (lesson 8.7), never in Git |

The cost of a call is its prompt tokens times the input price plus its completion tokens times the output price. Three things in the run multiplied it: format instructions (about 290 tokens), a tool round (the conversation sent twice) and a schema retry (673 prompt tokens for one answer). Meter tokens per request with an advisor or with Spring AI's Micrometer observations, \`gen_ai.client.operation\` and \`gen_ai.client.token.usage\`.

The privacy rule is "send the minimum". Free text from customers carries mobile numbers, e-mail addresses and flat numbers, so mask them in an advisor that runs before everything else. Never send tokens, OTPs or Aadhaar numbers (lesson 3.4), and keep \`spring.ai.chat.client.observations.log-prompt\` and \`log-completion\` at their default, \`false\`, unless the logs are redacted.`,
  diagrams: [
    {
      id: 'l13-1-chain',
      type: 'layers',
      title: 'The advisor chain of one ChatClient call in the recorded run',
      desc:
        'A vertical stack. At the top, your code calls chat.prompt().call(). Below it, in order: UsageAdvisor at HIGHEST_PRECEDENCE plus 50, which records tokens and cost once per call; PiiRedactionAdvisor at plus 100, which masks mobile numbers and e-mail addresses once per call; ToolCallingAdvisor at plus 300, auto-registered, which repeats everything below it for each tool round; StructuredOutputValidationAdvisor at LOWEST_PRECEDENCE minus 2000, present only with validateSchema; ChatModelCallAdvisor at LOWEST_PRECEDENCE, which appends format instructions and calls the model; and at the bottom the ChatModel, which is Ollama, a hosted API or the stub. Requests travel down and responses travel back up.',
      layers: [
        { label: 'chat.prompt().user(...).call()', sub: 'your code', kind: 'muted' },
        { label: 'UsageAdvisor', sub: 'HIGHEST_PRECEDENCE + 50: tokens and cost, once per call', kind: 'box' },
        { label: 'PiiRedactionAdvisor', sub: '+ 100: masks mobiles and e-mails, once per call', kind: 'box' },
        { label: 'ToolCallingAdvisor', sub: '+ 300: repeats everything below for each tool round', kind: 'accent' },
        { label: 'StructuredOutputValidationAdvisor', sub: 'LOWEST - 2000: only with validateSchema()', kind: 'muted' },
        { label: 'ChatModelCallAdvisor', sub: 'LOWEST_PRECEDENCE: format instructions, model call', kind: 'box' },
        { label: 'ChatModel', sub: 'Ollama, a hosted API, or the stub in the run', kind: 'accent' },
      ],
      caption: 'Requests go down the chain; responses come back up.',
    },
    {
      id: 'l13-1-tools',
      type: 'sequence',
      title: 'One ChatClient call with one tool round',
      desc:
        'Order-service code calls ChatClient with a question and the StockTools bean. ChatClient sends the system and user messages and the checkStock tool definition to the model. The model replies with a tool call for checkStock with the SKU RR-SKU-0042 and the store PNQ-BANER. The ToolCallingAdvisor inside ChatClient runs checkStock in the application, which returns 42. ChatClient calls the model a second time with the system, user, assistant and tool messages. The model replies with the final text, which ChatClient returns to the code. The model never runs code itself.',
      actors: [
        { id: 'app', label: 'order-service code', kind: 'service' },
        { id: 'cc', label: 'ChatClient', kind: 'box' },
        { id: 'llm', label: 'Model', kind: 'external' },
        { id: 'tool', label: 'StockTools', kind: 'service' },
      ],
      steps: [
        { from: 'app', to: 'cc', label: 'prompt().tools(stockTools).call()' },
        { from: 'cc', to: 'llm', label: 'system + user + checkStock schema' },
        { from: 'llm', to: 'cc', label: 'tool call: checkStock(RR-SKU-0042, PNQ-BANER)', style: 'reply' },
        { from: 'cc', to: 'tool', label: 'checkStock(...)' },
        { from: 'tool', to: 'cc', label: '42', style: 'reply' },
        { from: 'cc', to: 'llm', label: 'system + user + assistant + tool' },
        { from: 'llm', to: 'cc', label: '"Yes, Baner has 42 packs..."', style: 'reply' },
        { from: 'cc', to: 'app', label: 'content()', style: 'reply' },
        { note: 'The model only asks. Your code decides and runs the tool.', over: ['llm'] },
      ],
    },
  ],
  example: {
    intro:
      'One Boot 4.2.1 application with the Ollama starter on the class path, Ollama\'s chat model switched off, and a `StubChatModel` bean in its place. No LLM runs in the build sandbox, so the stub prints what it receives and returns fixed replies chosen by the prompt. Everything else is real Spring AI 2.1.1: the auto-configured `ChatClient.Builder`, `BeanOutputConverter`, the `ToolCallingAdvisor` loop, schema validation and two advisors of your own. Token counts are JTokkit estimates of the message text; a real model reports its own counts and also bills the tool definitions.',
    tabs: [
      { label: 'ChatClient against a stub model', example: 'm13/l13-1/recipe-basket' },
      {
        label: 'With Ollama on your laptop',
        illustrative: true,
        code: {
          lang: 'bash',
          code: `# Install Ollama from https://ollama.com (Windows, macOS or Linux), then pull a small model with tool support
ollama pull llama3.2
ollama list                       # about 2 GB on disk; it answers on http://localhost:11434

# Remove the StubChatModel bean (or move it to a test profile), rebuild, and point the app at Ollama
./mvnw -q package -DskipTests
java -jar target/app.jar \\
  --spring.ai.model.chat=ollama \\
  --spring.ai.ollama.base-url=http://localhost:11434 \\
  --spring.ai.ollama.chat.model=llama3.2`,
        },
        why: 'No model server runs in the build sandbox and examples make no calls to model providers, so these commands were not run. Expect different wording and token counts from a real model on every run.',
      },
    ],
    after:
      'Read the token counts. Step 1 cost 26 prompt tokens; step 2 asked for the same kind of answer as a record and cost 317, because `ChatModelCallAdvisor` appended 40 lines of format instructions and schema. Step 3 made two model calls for one `ChatClient` call: the stub asked for `checkStock`, your code ran it, and the second request carried the whole conversation, `[system, user, assistant, tool]`. Step 4 shows that structured output is a request, not a guarantee: prose instead of JSON became a `StreamReadException`, and `validateSchema()` turned it into a second attempt with the parser\'s error appended, at 673 prompt tokens. Step 5 is the privacy rule in code: the model saw `[mobile]` and `[email]`, never the customer\'s details.',
  },
  tryIt: [
    {
      id: 'l13-1-t1',
      type: 'design',
      prompt: 'The capstone\'s optional *recipe to basket* feature turns "masala chai for 4" into basket lines with a model. Where do you call the model?',
      options: [
        { text: 'Inside `CheckoutService.checkout()`, which is `@Transactional`, so the suggested lines and the order commit together', correct: false, why: 'A model call takes seconds, and the transaction holds a pooled connection all that time; the lesson 13.3 drill measures exactly that failure. An outage at the provider would also stop checkout.' },
        { text: 'In its own endpoint behind a feature flag, with a read timeout, a circuit breaker and an empty-suggestions fallback; the customer reviews the basket before checkout', correct: true, why: 'Right. The feature can fail or be switched off without touching checkout, its latency and cost stay visible on its own endpoint, and a person confirms the lines before money moves.' },
        { text: 'In a gateway filter, so every product page carries a suggestion', correct: false, why: 'Every page view becomes a paid model call on the hottest path in the system. The gateway routes, authenticates and limits; it should not call models.' },
        { text: 'In a Kafka consumer that rebuilds a basket for every recipe on every price change', correct: false, why: 'It keeps the call off the request path, but the token bill now grows with catalogue changes instead of with use, and most baskets are never seen. A short-TTL cache of popular baskets is the cheap version.' },
      ],
    },
    {
      id: 'l13-1-t2',
      type: 'predict',
      prompt: 'In step 3 of the recorded run, one `ChatClient` call used one tool. How many times was the model called, and what did the last request carry?',
      options: [
        { text: 'Once: Spring AI ran the tool first and sent its result with the question', correct: false, why: 'Spring AI cannot know which tool to run, or with which arguments, until the model asks; the first call returns the tool call.' },
        { text: 'Twice: the second request carried the system and user messages, the assistant\'s tool call and a tool message with the result', correct: true, why: 'That is what the stub printed: `[system, user, assistant, tool]`. Each round resends the whole conversation, so the tokens grow with every round.' },
        { text: 'Twice: the second request carried only the tool result', correct: false, why: 'The model keeps no state between calls, so `ToolCallingAdvisor` sends the conversation again with the result appended.' },
        { text: 'Three times: once to ask, once to run the tool, once to answer', correct: false, why: 'Running the tool is your code, not a model call. The model was called twice.' },
      ],
    },
    {
      id: 'l13-1-t3',
      type: 'self',
      prompt:
        'A support agent wants to send this to a hosted model: *"Customer Rohan (+91 98450 22113, rohan@example.com, HSR Layout 560102) says order RR-BLR-2027-000481 arrived without toned milk. His last 20 orders are attached. Write a polite reply."* Rewrite the request so it follows the privacy rule, and list what the code must do around the call. Then compare with the model answer.',
      checklist: [
        'Removes the mobile number, e-mail address and address, and keeps only what the reply needs.',
        'Drops the 20-order history, which the reply does not depend on.',
        'Masks personal data in an advisor that runs before every other advisor, in case someone pastes it anyway.',
        'Keeps prompt and completion logging off, or redacts the logs.',
        'Has a person review the draft before it reaches the customer.',
        'Checks the provider\'s data-retention terms, or uses a local model for customer data.',
      ],
      model:
        'Send: *"A customer reports that order RR-BLR-2027-000481 arrived without toned milk 500 ml. Write a short, polite reply that apologises, confirms a refund of ₹30 to the original payment method, and invites them to reorder."* The order number gives context; the name, mobile number, e-mail address, address and order history are not needed, so they stay in the service. In code, a redaction advisor ordered before everything else masks mobile numbers and e-mail addresses in case an agent pastes them anyway, `log-prompt` and `log-completion` stay `false`, and the draft goes back to the agent for review instead of straight to Rohan. If customer text must reach a model regularly, check the provider\'s retention terms or run a local model with Ollama, so the data never leaves Rasoi Rush\'s machines.',
    },
  ],
  mistakes: [
    {
      mistake: 'Treating the record from `entity()` as valid data because it parsed.',
      fix: 'Parsing proves only the JSON shape. Validate the record with Bean Validation, check that every SKU exists and is in stock, cap quantities, and let the customer review the basket before anything is ordered.',
    },
    {
      mistake: 'Calling the model inside a `@Transactional` method, or on the checkout path.',
      fix: 'Give the feature its own endpoint behind a feature flag, with a read timeout, a circuit breaker and a fallback. A model call takes seconds; a transaction and a checkout must not wait for it.',
    },
    {
      mistake: 'Exposing a tool that changes data, such as `refundOrder`, without checking who is asking.',
      fix: 'Tools run with the service\'s credentials and customers can steer the model with text. Check the end user\'s rights inside the tool, validate arguments, prefer read-only tools, and mark dangerous ones `requiresConfirmation = true`.',
    },
    {
      mistake: 'Sending raw customer text to a hosted model, and logging prompts for debugging.',
      fix: 'Mask personal data in the first advisor, send only what the answer needs, keep `log-prompt` and `log-completion` off, and use a local model for anything you may not share.',
    },
    {
      mistake: 'Ignoring how tokens multiply.',
      fix: 'Every tool round and every schema retry resends the whole conversation, and format instructions add hundreds of tokens. Meter tokens per request, cap tool calls, keep tool lists short and cache repeated answers.',
    },
    {
      mistake: 'Testing against the live model and asserting on its exact words.',
      fix: 'Replace the `ChatModel` bean with a stub, as the recorded run does, to test prompts, parsing, tools and fallbacks deterministically. Judge answer quality separately, with a fixed set of examples.',
    },
  ],
  production:
    'Treat an LLM as the least reliable dependency you have: slow (seconds, not milliseconds), billed per token, rate-limited, and sometimes wrong in fluent prose. In the capstone, the *recipe to basket* endpoint is optional and sits behind a feature flag, so it can be switched off in seconds when the provider is down or the bill jumps. It has its own HTTP client with a read timeout, a circuit breaker and a bulkhead from lesson 11.4, and a fallback that returns no suggestions. Popular dishes such as masala chai and poha repeat all evening, so a short-TTL cache of baskets removes most calls. Cost is a metric like latency: chart tokens per request and per day from `gen_ai.client.token.usage`, and alert on sudden growth, which usually means a tool loop or a retry storm. A security review asks three questions: what data leaves the service (the redaction advisor and the provider\'s terms), what the tools can do (least privilege and ownership checks), and what happens when a customer types instructions instead of a recipe. The answer to the last one must be "nothing the model says grants access", because your code makes every decision.',
  deeper:
    'Two details explain most surprises. First, the model keeps no state: the conversation lives in your request. A memory advisor such as `MessageChatMemoryAdvisor` (order +200, before the loop) adds earlier turns from a `ChatMemory` store, while the tool loop keeps the rounds of one call in its own history, and switches that off when a memory advisor sits inside the loop. Second, a recursive advisor multiplies everything after it: an advisor after `ToolCallingAdvisor` runs once per round, and one after `StructuredOutputValidationAdvisor` once per attempt, which is why the validation advisor sits directly above the model call. With dozens of tools, sending every definition on every round wastes tokens and confuses the model; `ToolSearchToolCallingAdvisor` (`spring.ai.chat.client.tool-search-advisor.enabled=true`) sends one search tool and adds only the tools the model finds. Retrieval-augmented generation with vector stores and the Model Context Protocol belong to the Generative AI course.',
  interview: {
    answer:
      'I treat a model as a slow, paid and untrusted remote dependency. In Spring AI 2, I build a `ChatClient` once with default advisors: one masks personal data before anything leaves the service, one records token usage. For structured data I call `entity(RecipeBasket.class)`. Spring AI appends a JSON schema to the prompt and parses the reply with Jackson, but I still validate the result, because valid JSON can name a SKU we do not sell. For tools I annotate methods with `@Tool`. The model only asks; the auto-registered `ToolCallingAdvisor` runs my method and calls the model again, so every round costs another call. And I keep it off the checkout path, behind a feature flag, with a timeout, a breaker and a fallback.',
    followUps: [
      {
        q: 'How do you test code that calls an LLM?',
        a: 'Replace the `ChatModel` bean with a stub that returns fixed replies, as the recorded run does, and test prompts, parsing, tool calls and fallbacks deterministically. Judge answer quality separately, with a fixed set of example questions scored against expectations, outside the unit suite.',
      },
      {
        q: 'How do you keep the cost under control?',
        a: 'Measure tokens per request with an advisor or the `gen_ai.client.token.usage` metric, cap tool calls and schema retries, keep prompts and tool lists short, cache repeated answers with a TTL, and use a small local model wherever its quality is enough.',
      },
    ],
  },
  recall: {
    line: 'ChatClient is an advisor chain over a ChatModel: entity() appends a schema and parses with Jackson, your code runs tools in the ToolCallingAdvisor loop; mask first, meter tokens, keep it off the checkout path.',
    cards: [
      { front: 'What does `entity(RecipeBasket.class)` add to a ChatClient call?', back: 'A `BeanOutputConverter`: a JSON Schema of the record appended to the user message as format instructions (317 instead of 26 prompt tokens in the run), then cleaning and Jackson 3 parsing of the reply. Prose instead of JSON throws.' },
      { front: 'In Spring AI 2, who runs a tool that the model asks for?', back: 'Your application. The auto-registered `ToolCallingAdvisor` (order `HIGHEST_PRECEDENCE + 300`) runs the `@Tool` method through `ToolCallingManager`, then calls the model again with the result.' },
      { front: 'An advisor has order `HIGHEST_PRECEDENCE + 100`. How often does it run for a call with two tool rounds?', back: 'Once. Advisors ordered before the tool loop (+300) run once per `ChatClient` call; advisors after it run once per round.' },
      { front: 'Which property switches off every provider\'s chat-model auto-configuration?', back: '`spring.ai.model.chat=none`. A provider name such as `ollama` selects that provider instead.' },
    ],
  },
  quick: [
    {
      id: 'l13-1-q1',
      type: 'single',
      prompt: 'What does `entity(RecipeBasket.class, spec -> spec.validateSchema())` do when the reply does not match the record\'s schema?',
      options: [
        { text: 'It asks the model again with the validation error appended, up to 3 more times', correct: true, why: '`StructuredOutputValidationAdvisor` sits directly above the model call; in the run, one retry produced the lassi basket, for 673 prompt tokens in total.' },
        { text: 'It repairs the JSON itself', correct: false, why: 'It cannot invent missing fields; it can only ask again with the error as feedback.' },
        { text: 'It returns `null`', correct: false, why: 'Nothing in the chain turns a failure into `null`; without validation the parser throws, as step 4 of the run shows.' },
        { text: 'It switches to the provider\'s native structured output', correct: false, why: 'That is the separate option `useProviderStructuredOutput()`, which sends the schema as an API constraint where the model supports it.' },
      ],
    },
    {
      id: 'l13-1-q2',
      type: 'multi',
      prompt: 'Which of these raised the prompt tokens of a request in the recorded run? Select all that apply.',
      options: [
        { text: 'Asking for `entity(RecipeBasket.class)`', correct: true, why: 'The format instructions and schema took the prompt from 26 to 317 tokens.' },
        { text: 'Using a tool', correct: true, why: 'The second round resent the system, user, assistant and tool messages.' },
        { text: '`validateSchema()` after a prose reply', correct: true, why: 'Two attempts cost 673 prompt tokens for one answer.' },
        { text: 'The redaction advisor', correct: false, why: 'It replaced the details with shorter placeholders, so it saved a few tokens rather than adding any.' },
      ],
    },
    {
      id: 'l13-1-q3',
      type: 'short',
      prompt: 'Which property, set to `none`, switched off Ollama\'s chat model so that the stub was the only `ChatModel` bean?',
      accept: ['spring.ai.model.chat', 'spring.ai.model.chat=none', '/^spring\\.ai\\.model\\.chat(\\s*=\\s*none)?$/i'],
      answer: '`spring.ai.model.chat=none`.',
      why: 'Each provider\'s chat auto-configuration runs only when `spring.ai.model.chat` names it (Ollama\'s also runs when the property is missing), so `none` switches them off and Boot\'s `ChatClient.Builder` wraps your own bean.',
    },
  ],
  refs: [
    { title: 'Spring AI Reference: Chat Client API', url: 'https://docs.spring.io/spring-ai/reference/chatclient/index.html' },
    { title: 'Spring AI Reference: Tool Calling', url: 'https://docs.spring.io/spring-ai/reference/tools/index.html' },
    { title: 'Spring AI Reference: Advisors', url: 'https://docs.spring.io/spring-ai/reference/advisors/index.html' },
  ],
};
