// Lesson 4.3 · Validation
export default {
  id: 'l4-3',
  num: '4.3',
  title: 'Validation',
  minutes: 60,
  label: 'Core',
  prereqs: ['l4-2'],
  simple:
    'Validation checks that incoming data has the right shape before your code uses it: required fields, sizes, and formats such as a six-digit PIN code. You declare the rules as annotations on records, and Spring checks them when a request arrives. Rules that need the database or business context, such as whether a store delivers to a PIN code, belong in the service.',
  analogy: {
    text:
      'At the speed-post counter in Kothrud, the clerk checks the form before accepting the parcel: a sender name, a six-digit PIN code, a phone number, a declared weight under the limit. The clerk does not decide whether the address is inside today\'s delivery route; the sorting office decides that later with its route charts. Bean Validation is the counter check, and your service is the sorting office.',
    limit:
      'A clerk looks at every part of the form without being told to. Bean Validation does not: it checks nested objects and list elements only where you mark them with `@Valid`, and silently skips them everywhere else.',
  },
  how: `#### Constraints on records

\`spring-boot-starter-validation\` brings Hibernate Validator 9.1.6.Final, the reference implementation of Jakarta Validation 3.1. Boot auto-configures a \`LocalValidatorFactoryBean\` (bean name \`defaultValidator\`), which Spring MVC also uses, and a \`MethodValidationPostProcessor\` for beans marked \`@Validated\`. You declare constraints on record components:

| Constraint | Rejects | Note |
|---|---|---|
| \`@NotNull\` | \`null\` | an empty string passes |
| \`@NotEmpty\` | \`null\`, \`""\`, empty collections | \`" "\` passes |
| \`@NotBlank\` | \`null\`, \`""\`, whitespace only | strings only |
| \`@Size(max = 30)\` | longer strings or collections | \`null\` passes |
| \`@Pattern(regexp = ...)\` | strings that do not match fully | \`null\` passes |
| \`@Positive\`, \`@Min\`, \`@Max\`, \`@DecimalMin\`, \`@Digits(integer = 8, fraction = 2)\` | numbers out of range or precision | use \`@Digits\` for rupee amounts |

Every constraint except the three "not" ones treats \`null\` as valid, so a required, formatted field needs two annotations: \`@NotNull @PinCode String pinCode\`.

#### Nested objects and container elements

Validation does not descend into a nested object unless the component carries \`@Valid\`. \`@NotNull @Valid Address deliverTo\` checks the address itself, \`List<@Valid OrderLine> lines\` checks every element, and \`List<@NotBlank @Size(max = 40) String> instructions\` puts constraints on the elements of a container (a *container element constraint*). The recorded run reports the paths a client needs to locate each problem: \`deliverTo.pinCode\`, \`lines[1].quantity\`, \`lines[1].sku\` and \`instructions[1].<list element>\`.

#### Custom constraints: PIN code and GSTIN

A PIN code is six digits that do not start with 0, so \`@PinCode\` is a *composed constraint*: \`@Pattern(regexp = "[1-9][0-9]{5}")\` plus \`@ReportAsSingleViolation\`, which replaces the pattern's message with "must be a 6-digit PIN code", and \`@Constraint(validatedBy = {})\` because no extra code runs. A GSTIN needs code. Its 15 characters are a two-digit state code (27 for Maharashtra), a ten-character PAN, an entity number, the letter \`Z\` and a check character. \`GstinValidator implements ConstraintValidator<Gstin, String>\` first matches \`[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\`, then recomputes the check character: each of the first 14 characters becomes a value from 0 to 35, multiplied alternately by 1 and 2; the quotient and remainder of each product by 36 are added up; the check character is \`(36 - sum % 36) % 36\`. In the recorded run, the fictional GSTIN \`27AABFM2027Q1Z3\` passed, and changing only the last character gave "check character does not match", a message the validator built with \`context.buildConstraintViolationWithTemplate\`. The default message comes from \`ValidationMessages.properties\`. A validator returns \`true\` for \`null\` and leaves "required" to \`@NotNull\`.

#### \`@Valid\`, \`@Validated\` and groups

\`@Valid\` is Jakarta's: it triggers validation of an argument and cascades into nested objects. \`@Validated\` is Spring's: on a parameter it can name *groups*, for example \`@Validated(OnUpdate.class)\`, and on a class it asks \`MethodValidationPostProcessor\` for a validating proxy. Groups select which constraints run. A constraint declared with \`groups = OnCreate.class\` is not in the \`Default\` group, so plain \`@Valid\` skips it: the recorded \`ProductForm\` with an empty name was "valid" in the \`Default\` group. Separate records per operation, such as \`CreateProduct\` and \`RenameProduct\`, are usually clearer than groups.

#### Where Spring runs validation

{{diagram:l4-3-entry}}

| Entry point | What triggers it | Exception | Default status |
|---|---|---|---|
| A body or form object | \`@Valid @RequestBody PlaceOrder\` | \`MethodArgumentNotValidException\` | \`400\` |
| Constraints on handler parameters | \`@PathVariable @Pattern(...) String storeCode\` | \`HandlerMethodValidationException\` | \`400\` |
| A \`@Validated\` service | \`MethodValidationPostProcessor\` proxy | \`ConstraintViolationException\` | \`500\` |
| \`@Validated\` on a controller class | the same proxy, instead of MVC's | \`ConstraintViolationException\` | \`500\` |

The first two are Spring MVC's own and are recorded with their field and parameter errors. Built-in validation of handler parameters exists since Framework 6.1 and needs no annotation on the class; putting \`@Validated\` on the controller, a habit from older Boot versions, switches that controller to the AOP proxy, and the recorded \`/legacy\` request then failed with an unresolved \`ConstraintViolationException\`. Service-level validation also ends unresolved, which a real server turns into \`500\`. \`spring.validation.method.adapt-constraint-violations=true\` makes the proxy throw Spring's \`MethodValidationException\` instead, which is still a \`500\` unless you map it (lesson 4.4).

#### Shape here, business rules in the service

Bean Validation answers "is this request well formed?". Whether the Baner store delivers to 560102, whether \`RR-SKU-0042\` is in stock, or whether a coupon has expired depends on data and time, so it belongs in the service, which throws an exception that becomes \`422\` or \`409\`. Avoid database lookups inside a \`ConstraintValidator\`: they hide queries in annotation processing, run outside the transaction you expect and run again on every validation.`,
  diagrams: [
    {
      id: 'l4-3-entry',
      type: 'flow',
      title: 'Three places validation runs, and what each one throws',
      desc:
        'A grid of three rows. First row: @Valid on a @RequestBody is checked during argument resolution; failures become MethodArgumentNotValidException and a 400 response. Second row: a constraint such as @Pattern placed directly on a @PathVariable is checked by Spring MVC\'s built-in method validation; failures become HandlerMethodValidationException and a 400 response. Third row: a service bean annotated @Validated is wrapped in a validating proxy; failures become ConstraintViolationException, which no MVC resolver handles, so the client receives a 500 unless the application maps it.',
      cols: 3,
      rows: 3,
      cellW: 200,
      nodeH: 64,
      nodes: [
        { id: 'body', label: '@Valid @RequestBody', sub: 'argument resolution', kind: 'box', at: [0, 0] },
        { id: 'e1', label: 'MethodArgument NotValidException', kind: 'note', at: [1, 0] },
        { id: 's1', label: '400', sub: 'field errors', kind: 'state', at: [2, 0] },
        { id: 'param', label: '@Pattern on @PathVariable', sub: 'MVC method validation', kind: 'box', at: [0, 1] },
        { id: 'e2', label: 'HandlerMethod ValidationException', kind: 'note', at: [1, 1] },
        { id: 's2', label: '400', sub: 'parameter errors', kind: 'state', at: [2, 1] },
        { id: 'svc', label: '@Validated service', sub: 'AOP proxy', kind: 'service', at: [0, 2] },
        { id: 'e3', label: 'ConstraintViolation Exception', kind: 'danger', at: [1, 2] },
        { id: 's3', label: '500', sub: 'unless you map it', kind: 'danger', at: [2, 2] },
      ],
      edges: [
        { from: 'body', to: 'e1', style: 'call' },
        { from: 'e1', to: 's1', style: 'call' },
        { from: 'param', to: 'e2', style: 'call' },
        { from: 'e2', to: 's2', style: 'call' },
        { from: 'svc', to: 'e3', style: 'call' },
        { from: 'e3', to: 's3', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs. The first is a small Boot application without a web server that validates request records with the auto-configured `Validator`: a correct order for Ananya, a broken one, three supplier GSTINs and a form validated with and without groups. The second is a `@WebMvcTest` with `MockMvcTester` that sends invalid input to each of the four entry points and prints which exception Spring raised.',
    tabs: [
      { label: 'Constraints, paths and groups', example: 'm04/l4-3/constraints' },
      { label: 'Where MVC validates (MockMvcTester)', example: 'm04/l4-3/entry-points' },
    ],
    after:
      'Read the property paths in the first run: they tell a client exactly where to look, down to the second list element. The GSTIN with one changed character failed only the check character, which no regular expression can catch. The last three lines are the group trap: with `OnCreate` the id must be null, with `OnUpdate` it is required, and with neither (the `Default` group) nothing is checked, not even the blank name. In the second run, the body and the path variable both produced `400` with precise errors, while the `@Validated` service and the `@Validated` controller produced an exception that Spring MVC did not resolve. On a real server that is a `500` for what is really a client mistake.',
  },
  tryIt: [
    {
      id: 'l4-3-t1',
      type: 'predict',
      prompt:
        'The handler is `create(@Valid @RequestBody ProductForm form)` with `record ProductForm(@Null(groups = OnCreate.class) Long id, @NotBlank(groups = { OnCreate.class, OnUpdate.class }) String name)`. A client posts `{"id":42,"name":""}`. What happens?',
      options: [
        { text: 'The request passes validation and the handler runs', correct: true, why: 'Right. `@Valid` validates the `Default` group only, and both constraints belong to other groups, so none of them runs. The recorded "Default group: valid" line shows the same.' },
        { text: '400 with two errors: `id` must be null and `name` must not be blank', correct: false, why: 'That needs `@Validated(OnCreate.class)` on the parameter.' },
        { text: '400 with one error for `name`', correct: false, why: '`@NotBlank` is not in the `Default` group here.' },
        { text: 'Start-up fails because groups need `@Validated`', correct: false, why: 'The mapping is legal; it validates a group that has no constraints.' },
      ],
    },
    {
      id: 'l4-3-t2',
      type: 'fixbug',
      prompt:
        'Orders arrive with the PIN code `041104`, although `Address` declares `@NotNull @PinCode String pinCode`. Click the line that lets them through.',
      code: `record Address(@NotBlank String line1, @NotNull @PinCode String pinCode) {}
record OrderLine(@NotBlank String sku, @Positive int quantity) {}

record PlaceOrder(
        @NotNull Address deliverTo,
        @NotEmpty List<@Valid OrderLine> lines) {}

@PostMapping("/orders")
OrderView place(@Valid @RequestBody PlaceOrder order) { ... }`,
      bugLines: [5],
      fix: 'Cascade into the address: `@NotNull @Valid Address deliverTo`. The lines are already cascaded with `List<@Valid OrderLine>`.',
      why: 'Without `@Valid`, validation checks only that `deliverTo` is not null and never looks at the constraints inside `Address`.',
    },
    {
      id: 'l4-3-t3',
      type: 'fill',
      prompt: 'Complete the composed `@PinCode` constraint: six digits, not starting with 0, reported as one violation with its own message.',
      code: `@Pattern(regexp = "___")
@___
@Constraint(validatedBy = {})
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
public @interface PinCode {
    String message() default "must be a 6-digit PIN code";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}`,
      blanks: [['[1-9][0-9]{5}', '[1-9]\\d{5}', '^[1-9][0-9]{5}$', '^[1-9]\\d{5}$'], ['ReportAsSingleViolation', 'jakarta.validation.ReportAsSingleViolation']],
      why: '`@Pattern` must match the whole value, so no anchors are needed, though they do no harm. `@ReportAsSingleViolation` replaces the pattern\'s generic "must match" message with the composed constraint\'s own.',
    },
  ],
  mistakes: [
    {
      mistake: 'Forgetting `@Valid` on a nested record or on list elements, so their constraints never run.',
      fix: 'Write `@NotNull @Valid Address deliverTo` and `List<@Valid OrderLine> lines`, and keep one test that sends an invalid nested value.',
    },
    {
      mistake: 'Using `@NotNull` on strings that must contain text.',
      fix: 'Use `@NotBlank`, which also rejects `""` and whitespace. Use `@NotEmpty` for collections.',
    },
    {
      mistake: 'Putting `@Validated` on `@RestController` classes out of habit.',
      fix: 'Since Framework 6.1, Spring MVC validates handler parameters itself and returns `400`. The class-level annotation switches to the AOP proxy, whose `ConstraintViolationException` becomes a `500`.',
    },
    {
      mistake: 'Relying on `@Pattern` or `@Size` alone for a required field.',
      fix: 'Both accept `null`. Add `@NotNull` (or `@NotBlank`) whenever the field is mandatory.',
    },
    {
      mistake: 'Using validation groups on API records, then validating with plain `@Valid`.',
      fix: 'Constraints in other groups are skipped. Prefer one record per operation; if you keep groups, pass them with `@Validated(OnCreate.class)` and test each operation.',
    },
    {
      mistake: 'Querying the database inside a `ConstraintValidator` ("is this SKU sold in Kothrud?").',
      fix: 'Check data-dependent rules in the service inside its transaction, and throw a domain exception that becomes `422` or `409`.',
    },
  ],
  production:
    'Validation messages are part of the API: the Rasoi Rush app shows them under each form field, so keep them stable, plain and free of internals, and translate them with `ValidationMessages_<locale>.properties` when you serve Hindi or Marathi clients. Put an upper bound on everything a client controls (`@Size(max = 30)` order lines, `@Max(7)` days of slots, string lengths), because each unbounded list is a way to make one request do unbounded work; the module 8 lesson on resource consumption builds on this. Keep regular expressions simple and anchored by `@Pattern`\'s full-match rule, since a pattern with nested quantifiers can take seconds on a crafted 50-character input (ReDoS). Validation is not authorisation: a well-formed request for someone else\'s order is still forbidden (module 8), and validated strings still go into parameterised SQL (lesson 5.2). Finally, treat validation as a contract: springdoc turns these constraints into `pattern`, `maxLength` and `required` in the OpenAPI file (lesson 4.7), so changing one is an API change that clients may notice.',
  deeper:
    'A class-level constraint handles cross-field rules, for example `@ValidSlot` on `record DeliverySlot(LocalTime from, LocalTime to)` checking that `from` is before `to`; report it on a field with `context.buildConstraintViolationWithTemplate(...).addPropertyNode("to")`. `@GroupSequence` orders groups so that cheap checks run first and expensive ones are skipped when those fail. Hibernate Validator\'s fail-fast mode (`hibernate.validator.fail_fast=true`) stops at the first violation, which saves work but gives clients one error at a time. Return values can be validated too: `@Valid` on the return type of a `@Validated` bean. Spring creates constraint validators through `SpringConstraintValidatorFactory`, so a validator can have dependencies injected; keep that for configuration such as a list of state codes, not for queries. In message templates, `{max}` refers to an attribute of the annotation; never concatenate user input into a template, because templates are interpreted. `HandlerMethodValidationException` groups errors by parameter (`getParameterValidationResults()`), which is how the recorded test printed `storeCode` and `days` separately.',
  interview: {
    answer:
      'I put Bean Validation constraints on request records and annotate the body with @Valid. Spring MVC then throws MethodArgumentNotValidException with every field path, like deliverTo.pinCode or lines[1].quantity, and I map that to a 400 problem detail. I cascade explicitly with @Valid on nested records and list elements, because nothing is checked otherwise. For path variables and query parameters I put the constraints straight on the parameters; since Spring 6.1 MVC validates them itself and returns 400, so I avoid @Validated on controllers, which turns the same failure into a 500. Formats such as PIN codes and GSTINs get custom constraints. Rules that need data, like whether the Baner store delivers to a PIN code, live in the service and return 422.',
    followUps: [
      {
        q: 'What is the difference between @Valid and @Validated?',
        a: '`@Valid` is Jakarta\'s: it triggers validation and cascades into nested objects. `@Validated` is Spring\'s: it accepts validation groups, and on a class it creates a proxy that validates method parameters of that bean.',
      },
      {
        q: 'Why not check stock or delivery areas in a custom constraint?',
        a: 'Those rules depend on data and time, so they need the service\'s transaction and can change between validation and use. Inside a validator they also hide database queries in annotation processing. The service checks them and throws an exception mapped to 422 or 409.',
      },
    ],
  },
  recall: {
    line: 'Constraints on records; @Valid triggers and cascades (nested and list elements need it); body errors are MethodArgumentNotValidException (400), parameter errors HandlerMethodValidationException (400), @Validated beans throw ConstraintViolationException (500 unless mapped); groups skip Default; business rules in the service.',
    cards: [
      { front: 'Which exception does Spring MVC raise for an invalid `@Valid @RequestBody`?', back: '`MethodArgumentNotValidException`, with one field error per violation (for example `deliverTo.pinCode`). Spring maps it to 400.' },
      { front: 'What happens when you put `@Validated` on a `@RestController` class in Framework 7?', back: 'Parameter constraints are checked by the AOP proxy instead of Spring MVC\'s built-in validation, so failures become `ConstraintViolationException`, which ends as a 500 unless you map it.' },
      { front: 'Why did a blank name pass in the `Default` group?', back: 'Its `@NotBlank` was declared with `groups = {OnCreate.class, OnUpdate.class}`, so it belongs only to those groups, and plain `@Valid` validates `Default`.' },
      { front: 'How is a GSTIN\'s check character computed?', back: 'Map the first 14 characters to 0 to 35, multiply alternately by 1 and 2, add the quotient and remainder of each product by 36, then take `(36 - sum % 36) % 36` as the character.' },
    ],
  },
  quick: [
    {
      id: 'l4-3-q1',
      type: 'single',
      prompt: 'A `@PathVariable @Pattern(regexp = "[A-Z]{3}-[A-Z]+") String storeCode` receives `pnq-baner`. The controller class has no `@Validated`. What does the client get?',
      options: [
        { text: '`400`, from `HandlerMethodValidationException`', correct: true, why: 'Spring MVC\'s built-in method validation (Framework 6.1 and later) checks the parameter, as recorded.' },
        { text: '`200`, because constraints on parameters need `@Validated`', correct: false, why: 'That was true before Framework 6.1; now MVC validates handler parameters itself.' },
        { text: '`500`, from `ConstraintViolationException`', correct: false, why: 'That is what happens when the class is annotated `@Validated` and the AOP proxy validates instead.' },
        { text: '`404`, because the path does not match', correct: false, why: 'The path pattern `{storeCode}` matches any segment; the constraint is checked afterwards.' },
      ],
    },
    {
      id: 'l4-3-q2',
      type: 'multi',
      prompt: 'Which constraints reject a `null` value? Select all that apply.',
      options: [
        { text: '`@NotNull`', correct: true, why: 'That is its only job.' },
        { text: '`@NotBlank`', correct: true, why: 'It rejects null, empty and whitespace-only strings.' },
        { text: '`@NotEmpty`', correct: true, why: 'It rejects null and empty strings, collections, maps and arrays.' },
        { text: '`@Pattern`', correct: false, why: 'Null is valid for `@Pattern`; combine it with `@NotNull`.' },
        { text: '`@Size(min = 1)`', correct: false, why: 'Null is valid for `@Size`, whatever the minimum.' },
      ],
    },
    {
      id: 'l4-3-q3',
      type: 'short',
      prompt: 'Which annotation makes Bean Validation check the constraints inside a nested record such as `Address deliverTo`?',
      accept: ['@Valid', 'Valid', 'jakarta.validation.Valid', '/^@?(jakarta\\.validation\\.)?valid$/i'],
      answer: '`@Valid` on the component (`@NotNull @Valid Address deliverTo`), or inside a container (`List<@Valid OrderLine>`).',
      why: 'Validation never cascades by default; the recorded paths `deliverTo.pinCode` and `lines[1].quantity` exist only because of `@Valid`.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: Validation in Spring MVC', url: 'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html' },
    { title: 'Jakarta Validation 3.1 specification', url: 'https://jakarta.ee/specifications/bean-validation/3.1/' },
    { title: 'Spring Framework reference: Java Bean Validation', url: 'https://docs.spring.io/spring-framework/reference/core/validation/beanvalidation.html' },
  ],
};
