/* Day 2 — Intermediate and practical Python, joins, S3 and IAM */
COURSE.lessons.push(
{
  id: 'py-mutability', day: 2, subj: 'py', p: 'P0', min: 30, tags: ['py-mutability'], title: 'Mutability, aliasing, copies and == versus is',
  intro: `This is the single most important Day 2 lesson. It is the root cause of the 45-instead-of-35 interview bug.`,
  what: `<p><b>Mutable</b> objects (list, dict, set, most class instances) can change in place. <b>Immutable</b> objects (int, float, str, tuple, frozenset) cannot; “changing” them creates a new object. Assignment never copies: <code>b = a</code> makes a second name for the same object (an <b>alias</b>). A <b>shallow copy</b> copies the outer container but shares the inner objects; a <b>deep copy</b> copies everything recursively. <code>==</code> compares values; <code>is</code> compares identity (same object).</p>`,
  why: `<p>Aliasing bugs are silent: no error, just wrong numbers. Output-prediction questions test exactly this, and carrying mutations between loop iterations caused your earlier interview answer of 45.</p>`,
  where: `<p>Passing a list of rows to a “clean” function that modifies it; reusing a template dict for each record; caching results; trying several options in a loop on the same array.</p>`,
  inside: `<p>Every object has an identity (<code>id()</code>), a type and a value. Names and container slots hold <b>references</b>. <code>a[:]</code>, <code>list(a)</code>, <code>a.copy()</code> and <code>copy.copy(a)</code> make a new outer list whose slots point to the same inner objects. <code>copy.deepcopy(a)</code> walks the structure and copies every mutable object it finds. For immutable objects, aliasing is harmless because nobody can change them; <code>x = x + (3,)</code> builds a new tuple and rebinds <code>x</code> only.</p>`,
  java: JP(R`
    List<Integer> a = new ArrayList<>(List.of(1, 2));
    List<Integer> b = a;          // alias, same as Python
    List<Integer> c = new ArrayList<>(a);  // shallow copy
    a == b;        // true  (identity)
    a.equals(c);   // true  (content)
    int[] arr = {5, 5};
    int[] same = arr;             // alias
    int[] copy = arr.clone();     // shallow copy`, R`
    a = [1, 2]
    b = a                 # alias
    c = list(a)           # shallow copy (or a[:], a.copy())
    a is b                # True  (identity, like Java ==)
    a == c                # True  (content, like .equals)
    import copy
    d = copy.deepcopy(a)  # copies nested objects too`) + `<p><b>The swap that confuses Java developers:</b> Java <code>==</code> on objects is identity, which is Python <code>is</code>. Python <code>==</code> is Java <code>.equals()</code>.</p>`,
  ex: { code: R`
    import copy
    a = [1, 2, [3, 4]]
    b = a
    b.append(5)
    c = a[:]
    c[2].append(99)
    d = copy.deepcopy(a)
    d[2].append(7)
    print(a)
    print(b is a, c is a, c == a, c[2] is a[2], d[2] is a[2])
    x = (1, 2)
    y = x
    x = x + (3,)
    print(x, y)`, out: R`
    [1, 2, [3, 4, 99], 5]
    True False True True False
    (1, 2, 3) (1, 2)`, trace: true,
    notes: { 3: '<code>b = a</code> copies the reference only. Both names will show the same object tag.', 4: 'Appending through <code>b</code> changes the one shared list, so <code>a</code> sees it.', 5: '<code>a[:]</code> makes a NEW outer list, but its third slot still points to the same inner list.', 6: 'Mutating the shared inner list through <code>c</code> also changes <code>a</code>. This is the shallow-copy trap.', 7: '<code>deepcopy</code> copies the inner list too. Watch for a new object tag for the inner list.', 13: 'Tuples are immutable: <code>x + (3,)</code> builds a new tuple and rebinds only <code>x</code>. <code>y</code> keeps the old one.' } },
  steps: `<p>Step through and watch the <b>Objects in memory</b> panel. The colour tag of each object is its identity. When two names show the same tag, they are aliases.</p>`,
  visual: TABLE(['Operation', 'New outer object?', 'New inner objects?', 'Changes visible through the original?'], [['<code>b = a</code>', 'No', 'No', 'Yes, all changes'], ['<code>a[:]</code>, <code>list(a)</code>, <code>a.copy()</code>', 'Yes', 'No', 'Only changes to nested objects'], ['<code>copy.deepcopy(a)</code>', 'Yes', 'Yes', 'No'], ['<code>x = x + (3,)</code> on a tuple', 'New tuple', 'n/a', 'No; other names keep the old tuple']]),
  mistakes: ['Thinking <code>b = a</code> copies a list.', 'Using a shallow copy for nested data (list of lists, list of dicts) and then mutating the inner objects.', 'Using <code>is</code> to compare strings or numbers. It can appear to work for small values because of caching, then fail.', 'Passing a list to a function that “cleans” it in place when the caller still needs the original.', 'Trying options in a loop by modifying the same list each time without undoing (Special Exercise 1).'],
  iq: { q: `<p>“What is the difference between <code>==</code> and <code>is</code>? When should you use <code>is</code>?”</p>`, a: `<p><code>==</code> calls <code>__eq__</code> and compares values. <code>is</code> checks whether both names refer to the very same object. Use <code>is</code> only for singletons, mainly <code>x is None</code>, and for sentinel objects. For strings and numbers always use <code>==</code>; small ints and some strings are cached by CPython, so <code>is</code> may accidentally return True, which makes bugs intermittent.</p>` },
  task: { q: `<p>Write <code>with_discount(prices, pct)</code> that returns a <b>new</b> list of dicts with each <code>"price"</code> reduced by <code>pct</code> percent (rounded to 2 decimals). The input list and its dicts must not change. Each dict has keys <code>"sku"</code> and <code>"price"</code>.</p>`, fn: 'with_discount', starter: 'def with_discount(prices, pct):\n    pass\n',
    tests: [T([[{ sku: 'A', price: 100 }, { sku: 'B', price: 50 }], 10], [{ sku: 'A', price: 90.0 }, { sku: 'B', price: 45.0 }]), T([[], 5], []), T([[{ sku: 'C', price: 9.99 }], 0], [{ sku: 'C', price: 9.99 }])],
    sol: R`
      def with_discount(prices, pct):
          result = []
          for item in prices:
              new_item = dict(item)            # copy each inner dict
              new_item["price"] = round(item["price"] * (100 - pct) / 100, 2)
              result.append(new_item)
          return result`,
    why: `<p>Copying only the outer list (<code>prices[:]</code>) is not enough: modifying <code>new["price"]</code> would change the caller’s dicts. <code>dict(item)</code> (or <code>{**item}</code>) copies each record. A test harness that checked the original input afterwards would catch the shallow-copy version.</p>` },
  fu: { q: `<p>“Why does <code>a = 256; b = 256; a is b</code> print True, but the same with 1000 may print False?”</p>`, a: `<p>CPython caches small integers from -5 to 256, so those names point to the same object. Larger ints may be different objects with equal values. This is an implementation detail, which is exactly why <code>is</code> must not be used for value comparison.</p>` },
  sum: ['Assignment creates an alias, never a copy.', 'Shallow copy: new outer, shared inner. Deep copy: everything new.', '<code>==</code> = value (Java equals); <code>is</code> = identity (Java ==).', 'Use <code>is</code> only for <code>None</code> and sentinels.', 'Immutable objects are safe to share.']
},
{
  id: 'py-defaults', day: 2, subj: 'py', p: 'P0', min: 15, tags: ['py-defaults'], title: 'Mutable default arguments',
  what: `<p>Default parameter values are evaluated <b>once</b>, when the <code>def</code> statement runs, not on every call. If the default is a mutable object (<code>[]</code>, <code>{}</code>), every call that relies on the default shares the same object.</p>`,
  why: `<p>It is one of the three most common Python output-prediction traps, and the official Python FAQ calls it a bug that “commonly bites neophyte programmers”.</p>`,
  where: `<p>Helper functions like <code>add_error(msg, errors=[])</code> in validation code, or caches written by accident.</p>`,
  inside: `<p>When Python executes <code>def</code>, it evaluates the default expressions and stores the resulting objects on the function in <code>__defaults__</code>. Each call that omits the argument binds the parameter to that stored object. Mutating it changes the stored object for all future calls. The fix: use <code>None</code> as the default and create a new object inside the function.</p>`,
  java: JP(R`
    // Java has no default parameters; you overload:
    List<String> addItem(String item) {
        return addItem(item, new ArrayList<>());  // new list each call
    }
    List<String> addItem(String item, List<String> bucket) {
        bucket.add(item);
        return bucket;
    }`, R`
    def add_item(item, bucket=None):
        if bucket is None:
            bucket = []          # new list on every call
        bucket.append(item)
        return bucket`) + `<p>The Java overload creates a new list each time, so Java developers expect the same from <code>bucket=[]</code>. Python does not do that.</p>`,
  ex: { code: R`
    def add_item(item, bucket=[]):
        bucket.append(item)
        return bucket

    first = add_item("pen")
    second = add_item("vial")
    print(first, second, first is second)

    def add_item_safe(item, bucket=None):
        if bucket is None:
            bucket = []
        bucket.append(item)
        return bucket

    print(add_item_safe("pen"), add_item_safe("vial"))
    print(add_item.__defaults__)`, out: R`
    ['pen', 'vial'] ['pen', 'vial'] True
    ['pen'] ['vial']
    (['pen', 'vial'],)`, trace: true,
    notes: { 2: 'Look at the object tag of <code>bucket</code>. On the second call it is the SAME tag as on the first call.', 11: 'With <code>None</code> as the default, a fresh list is created on each call. The tags differ.' } },
  steps: `<p>Step into both calls of <code>add_item</code>: the <code>bucket</code> parameter shows the same object tag both times, and the list grows across calls.</p>`,
  visual: TABLE(['Call', 'bucket object', 'Contents after call'], [['add_item("pen")', 'default list (created at def time)', "['pen']"], ['add_item("vial")', 'same default list', "['pen', 'vial']"], ['add_item_safe("pen")', 'new list', "['pen']"], ['add_item_safe("vial")', 'another new list', "['vial']"]]),
  mistakes: ['<code>def f(x, seen=set())</code> or <code>cache={}</code> by accident.', 'Fixing it with <code>bucket = bucket or []</code>, which also replaces an empty list the caller passed on purpose. Use <code>is None</code>.', 'Using <code>datetime.now()</code> as a default: it is evaluated once, so every call gets the same timestamp.', 'Thinking the problem affects immutable defaults like 0 or "" (it does not).'],
  iq: { q: `<p>“What does this print and how do you fix it? <code>def f(x, acc=[]): acc.append(x); return acc</code>, then <code>print(f(1), f(2))</code>.”</p>`, a: `<p>It prints <code>[1, 2] [1, 2]</code>. Both calls return the same list object, created once when <code>def</code> ran; by the time <code>print</code> shows it, it contains both items. Fix: <code>def f(x, acc=None): if acc is None: acc = []</code>.</p>` },
  task: { q: `<p>The function below should collect validation errors for one row and return them. It leaks errors between rows. Fix it so each call without an <code>errors</code> argument starts empty, while a caller can still pass their own list.</p>`, fn: 'check_row',
    starter: R`
      def check_row(row, errors=[]):
          if not row.get("id"):
              errors.append("missing id")
          if row.get("qty", 0) <= 0:
              errors.append("bad qty")
          return errors`,
    tests: [T([{ id: '', qty: 5 }], ['missing id']), T([{ id: 'A', qty: 0 }], ['bad qty']), T([{ id: 'A', qty: 3 }], []), T([{ id: '', qty: -1 }, ['earlier']], ['earlier', 'missing id', 'bad qty'])],
    sol: R`
      def check_row(row, errors=None):
          if errors is None:
              errors = []
          if not row.get("id"):
              errors.append("missing id")
          if row.get("qty", 0) <= 0:
              errors.append("bad qty")
          return errors`,
    why: `<p>The browser test runner calls the function several times in the same process, so the original version fails from the second test on. That is exactly how the bug appears in production: the first call is fine and later calls are wrong.</p>` },
  fu: { q: `<p>“Is a mutable default ever useful?”</p>`, a: `<p>Occasionally, as a deliberate per-function cache (memoisation), which the Python FAQ shows. Most teams prefer <code>functools.lru_cache</code> because it states the intent clearly.</p>` },
  sum: ['Defaults are evaluated once at def time.', 'Mutable defaults are shared across calls.', 'Use <code>None</code> and create inside.', 'Check with <code>is None</code>, not truthiness.', 'Same applies to timestamps as defaults.']
},
{
  id: 'py-args', day: 2, subj: 'py', p: 'P1', min: 15, tags: ['py-args'], title: 'Positional and keyword arguments, *args and **kwargs',
  what: `<p>Arguments can be passed by position or by name (<code>ship(qty=2, product="pen")</code>). <code>*args</code> collects extra positional arguments into a tuple; <code>**kwargs</code> collects extra keyword arguments into a dict. A bare <code>*</code> in the parameter list makes the following parameters keyword-only. At the call site, <code>*seq</code> and <code>**mapping</code> unpack.</p>`,
  why: `<p>Library functions (pandas, boto3, logging) use keyword arguments heavily. Wrappers and decorators need <code>*args, **kwargs</code> to forward everything.</p>`,
  where: `<p><code>boto3.client("s3").put_object(Bucket=..., Key=..., Body=...)</code> is all keyword arguments. Logging helpers use <code>**kwargs</code> to attach extra fields.</p>`,
  inside: `<p>Python matches arguments in this order: positional parameters, then <code>*args</code>, then keyword-only parameters, then <code>**kwargs</code>. Passing the same parameter twice (by position and by name) raises TypeError. Keyword-only parameters prevent mistakes like <code>ship("pen", 2, True)</code> where nobody can tell what <code>True</code> means.</p>`,
  java: JP(R`
    // varargs
    int total(int... amounts) { return IntStream.of(amounts).sum(); }
    // no keyword arguments: builders or overloads instead
    new Shipment.Builder().product("pen").qty(2).express(true).build();`, R`
    def total(*amounts):
        return sum(amounts)

    def ship(product, qty=1, *, express=False):
        ...
    ship("pen", qty=2, express=True)`),
  ex: { code: R`
    def ship(product, qty=1, *, express=False):
        mode = "express" if express else "standard"
        return f"{qty} x {product} ({mode})"

    def total(*amounts):
        return sum(amounts)

    def describe(**fields):
        return ", ".join(f"{k}={v}" for k, v in sorted(fields.items()))

    print(ship("pen"))
    print(ship("vial", 5, express=True))
    print(ship(qty=2, product="tablet"))
    print(total(), total(1, 2, 3))
    print(describe(site="Pune", qty=4))
    args = ["syringe", 3]
    opts = {"express": True}
    print(ship(*args, **opts))
    try:
        ship("pen", 2, True)
    except TypeError as e:
        print("TypeError:", e)`, out: R`
    1 x pen (standard)
    5 x vial (express)
    2 x tablet (standard)
    0 6
    qty=4, site=Pune
    3 x syringe (express)
    TypeError: ship() takes from 1 to 2 positional arguments but 3 were given`, trace: false },
  steps: TABLE(['Call', 'How Python binds it'], [['<code>ship("pen")</code>', 'product="pen", qty uses default 1, express default False'], ['<code>ship(qty=2, product="tablet")</code>', 'Order does not matter for keyword arguments'], ['<code>total(1, 2, 3)</code>', 'amounts = (1, 2, 3), a tuple'], ['<code>describe(site=..., qty=...)</code>', 'fields = {"site": "Pune", "qty": 4}, a dict'], ['<code>ship(*args, **opts)</code>', 'Unpacks to ship("syringe", 3, express=True)'], ['<code>ship("pen", 2, True)</code>', 'express is keyword-only, so the third positional argument is rejected']]),
  mistakes: ['Putting a parameter with a default before one without (SyntaxError).', 'Forgetting that <code>*args</code> is a tuple, not a list.', 'Swallowing typos in names with <code>**kwargs</code> and never validating them.', 'Passing a dict without <code>**</code>, so it arrives as one positional argument.'],
  iq: { q: `<p>“What are <code>*args</code> and <code>**kwargs</code> and when would you use them?”</p>`, a: `<p><code>*args</code> gathers any extra positional arguments into a tuple, and <code>**kwargs</code> gathers extra keyword arguments into a dict. I use them when writing wrappers or decorators that must forward arguments unchanged (<code>func(*args, **kwargs)</code>), or functions that accept a variable number of values. The names are convention; the stars are what matter.</p>` },
  task: { q: `<p>Write <code>build_key(*parts, sep="/")</code> that joins non-empty parts (converted to strings and stripped of leading/trailing <code>/</code>) with the separator. Example: <code>build_key("incoming/", 2026, "", "/file.csv")</code> → <code>"incoming/2026/file.csv"</code>.</p>`, fn: 'build_key', starter: 'def build_key(*parts, sep="/"):\n    pass\n',
    tests: [T(['incoming/', 2026, '', '/file.csv'], 'incoming/2026/file.csv'), T(['a', 'b'], 'a/b'), T([], ''), T(['x'], 'x')],
    sol: R`
      def build_key(*parts, sep="/"):
          cleaned = [str(p).strip("/") for p in parts]
          return sep.join(p for p in cleaned if p)`,
    why: `<p><code>parts</code> is a tuple of all positional arguments. Converting with <code>str()</code> handles the year. Filtering empty strings after stripping removes the blank part. This kind of helper builds S3 object keys.</p>` },
  fu: { q: `<p>“What does a <code>/</code> in a parameter list mean, as in <code>def f(a, /, b)</code>?”</p>`, a: `<p>Parameters before <code>/</code> are positional-only: callers cannot pass them by name. Many built-ins use this. It is the mirror image of <code>*</code>, which makes later parameters keyword-only.</p>` },
  sum: ['Keyword arguments make calls readable and order-independent.', '<code>*args</code> → tuple; <code>**kwargs</code> → dict.', 'Bare <code>*</code> → keyword-only parameters after it.', 'Unpack at call: <code>f(*seq, **mapping)</code>.', 'Defaults must come after non-defaults.']
},
{
  id: 'py-scope', day: 2, subj: 'py', p: 'P1', min: 15, tags: ['py-scope'], title: 'Scope, global, nonlocal and closures',
  what: `<p>Python looks up names in <b>LEGB</b> order: Local, Enclosing function, Global (module), Built-in. Assigning to a name inside a function makes it local to that function for the whole function body, unless declared <code>global</code> or <code>nonlocal</code>. A <b>closure</b> is an inner function that remembers variables from the enclosing function.</p>`,
  why: `<p><code>UnboundLocalError</code> surprises Java developers, and the “lambdas in a loop all return the last value” question appears in output-prediction rounds.</p>`,
  where: `<p>Counters and configuration in scripts, callback functions, decorators (which are closures).</p>`,
  inside: `<p>The compiler decides scope at compile time: if a function body contains <code>count += 1</code>, <code>count</code> is local everywhere in that function, so reading it before assignment fails. Closures capture <b>variables, not values</b>: they look the variable up when called. That is why lambdas created in a loop all see the loop variable’s final value. Binding the value as a default argument (<code>lambda i=i: i</code>) captures it at definition time. Note that <code>if</code> and <code>for</code> blocks do not create a new scope in Python, unlike Java braces.</p>`,
  java: JP(R`
    int count = 0;           // field
    void inc() { count++; }  // fields are visible in methods
    // lambdas can only capture effectively-final locals
    for (int i = 0; i < 3; i++) {
        final int j = i;
        list.add(() -> j);   // each lambda gets its own j
    }`, R`
    count = 0
    def inc():
        global count         # needed to assign a module name
        count += 1
    funcs = [lambda i=i: i for i in range(3)]
    # without i=i every lambda would return 2`),
  ex: { code: R`
    count = 0

    def increment_wrong():
        try:
            count += 1
        except UnboundLocalError as e:
            print("Error:", e)

    def increment_global():
        global count
        count += 1

    def make_counter():
        n = 0
        def step():
            nonlocal n
            n += 1
            return n
        return step

    increment_wrong()
    increment_global()
    counter = make_counter()
    counter()
    counter()
    print(count, counter())
    funcs = [lambda: i for i in range(3)]
    print([f() for f in funcs])
    funcs_fixed = [lambda i=i: i for i in range(3)]
    print([f() for f in funcs_fixed])`, out: R`
    Error: cannot access local variable 'count' where it is not associated with a value
    1 3
    [2, 2, 2]
    [0, 1, 2]`, trace: false },
  steps: OL(['<code>increment_wrong</code>: because the body assigns <code>count</code>, the compiler made it local. Reading it for <code>+=</code> fails before any assignment.', '<code>increment_global</code>: <code>global count</code> makes the assignment target the module variable: count becomes 1.', '<code>make_counter</code> returns <code>step</code>, which keeps <code>n</code> alive in a closure. Three calls give 1, 2, 3.', 'Each <code>lambda: i</code> looks up <code>i</code> when called. After the comprehension, <code>i</code> is 2 for all of them.', '<code>lambda i=i: i</code> stores the current value as a default when each lambda is created.']),
  mistakes: ['Assigning to a global inside a function without <code>global</code>.', 'Overusing <code>global</code> instead of returning values.', 'Expecting <code>for</code> or <code>if</code> blocks to create new scopes.', 'Naming a variable <code>list</code>, <code>id</code> or <code>sum</code>, which hides the built-in.', 'Late binding in closures created inside loops.'],
  iq: { q: `<p>“What is a closure? Give a use.”</p>`, a: `<p>A closure is a function that keeps access to variables from the scope where it was created, even after that outer function has returned. Uses: factories like <code>make_counter()</code>, callbacks with configuration baked in, and decorators, where the wrapper closes over the original function.</p>` },
  task: { q: `<p>Write <code>make_multiplier(k)</code> that returns a function which multiplies its argument by k. Then write <code>apply_all(k_values, x)</code> that returns <code>[make_multiplier(k)(x) for each k]</code>. Avoid the late-binding trap.</p>`, fn: 'apply_all', starter: 'def make_multiplier(k):\n    pass\n\ndef apply_all(k_values, x):\n    pass\n',
    tests: [T([[1, 2, 3], 10], [10, 20, 30]), T([[], 5], []), T([[-1], 4], [-4])],
    sol: R`
      def make_multiplier(k):
          def multiply(x):
              return x * k
          return multiply

      def apply_all(k_values, x):
          return [make_multiplier(k)(x) for k in k_values]`,
    why: `<p>Each call to <code>make_multiplier</code> creates a new enclosing scope with its own <code>k</code>, so there is no late-binding problem. The trap only appears when several lambdas share one loop variable.</p>` },
  fu: { q: `<p>“Does <code>x = 10</code> inside an <code>if</code> block exist after the block?”</p>`, a: `<p>Yes. Python has function-level scope, not block scope. The name exists after the block if that branch ran; if the branch did not run, using it raises <code>NameError</code> or <code>UnboundLocalError</code>.</p>` },
  sum: ['LEGB lookup order.', 'Assignment inside a function → local for the whole function.', '<code>global</code> / <code>nonlocal</code> to rebind outer names.', 'Closures capture variables, looked up at call time.', 'No block scope.']
},
{
  id: 'py-sorting', day: 2, subj: 'py', p: 'P0', min: 20, tags: ['py-sorting'], title: 'Lambda functions and sorting with key functions',
  what: `<p>A <code>lambda</code> is a small anonymous function with a single expression: <code>lambda r: r[1]</code>. <code>sorted(items, key=f)</code> sorts by <code>f(item)</code>. Return a tuple from the key to sort by several fields; negate numbers for descending order on one field. <code>min</code> and <code>max</code> also accept <code>key=</code>.</p>`,
  why: `<p>Ranking and “top k” questions need custom sort orders. Python replaces Java’s <code>Comparator</code> chains with one key function.</p>`,
  where: `<p>Sorting rejected rows by line number, products by quantity then name, or picking the latest record per ID.</p>`,
  inside: `<p>Python’s sort is <b>Timsort</b>: O(n log n), and <b>stable</b>, meaning equal keys keep their original order (Java’s object sort is also a stable Timsort). The key function is called once per element, and the computed keys are compared. Tuples compare element by element, which is why <code>(-qty, name)</code> sorts by quantity descending, then name ascending. Strings compare by Unicode code point, so uppercase letters sort before lowercase; use <code>key=str.lower</code> for case-insensitive order.</p>`,
  java: JP(R`
    rows.sort(Comparator.comparingInt(Row::qty).reversed()
              .thenComparing(Row::name));
    Row top = Collections.max(rows, Comparator.comparingInt(Row::qty));
    Function<Integer,Integer> square = x -> x * x;`, R`
    rows.sort(key=lambda r: (-r.qty, r.name))

    top = max(rows, key=lambda r: r.qty)
    square = lambda x: x * x   # style guides prefer def for named functions`),
  ex: { code: R`
    rows = [("Pune", 1000), ("Delhi", 400), ("Chennai", 5000), ("Mumbai", 1000)]
    print(sorted(rows, key=lambda r: r[1]))
    print(sorted(rows, key=lambda r: (-r[1], r[0])))
    names = ["vial", "Pen", "tablet", "ampoule"]
    print(sorted(names), sorted(names, key=str.lower), sorted(names, key=len))
    print(max(rows, key=lambda r: r[1]))
    square = lambda x: x * x
    print(square(7), list(map(lambda x: x + 1, [1, 2])))`, out: R`
    [('Delhi', 400), ('Pune', 1000), ('Mumbai', 1000), ('Chennai', 5000)]
    [('Chennai', 5000), ('Mumbai', 1000), ('Pune', 1000), ('Delhi', 400)]
    ['Pen', 'ampoule', 'tablet', 'vial'] ['ampoule', 'Pen', 'tablet', 'vial'] ['Pen', 'vial', 'tablet', 'ampoule']
    ('Chennai', 5000)
    49 [2, 3]`, trace: false },
  steps: `<p>Line 2: Pune and Mumbai tie on 1000. Because the sort is stable, Pune stays before Mumbai as in the input. Line 3: the key <code>(-1000, "Mumbai")</code> is smaller than <code>(-1000, "Pune")</code>, so Mumbai comes first.</p>` + TABLE(['row', 'key (-qty, name)'], [['("Pune", 1000)', '(-1000, "Pune")'], ['("Delhi", 400)', '(-400, "Delhi")'], ['("Chennai", 5000)', '(-5000, "Chennai")'], ['("Mumbai", 1000)', '(-1000, "Mumbai")']]),
  mistakes: ['Writing a Java-style comparator; Python 3 <code>sort</code> has no <code>cmp</code> argument (use <code>functools.cmp_to_key</code> only if you must).', 'Negating a string for descending order (TypeError); sort twice using stability, or use <code>reverse=True</code> when every field goes the same way.', 'Forgetting that <code>sorted</code> returns a new list while <code>list.sort()</code> returns None.', 'Long multi-line logic inside a lambda; use <code>def</code>.'],
  iq: { q: `<p>“Sort employees by department ascending and salary descending.”</p>`, a: `<p><code>sorted(emps, key=lambda e: (e.dept, -e.salary))</code>. If the descending field were a string, I would rely on stability: sort by the secondary key first, then by the primary key: <code>emps.sort(key=lambda e: e.name, reverse=True)</code> followed by <code>emps.sort(key=lambda e: e.dept)</code>.</p>` },
  task: { q: `<p>Write <code>rank_products(totals)</code> where <code>totals</code> is a dict product → quantity. Return product names ordered by quantity descending, ties broken alphabetically.</p>`, fn: 'rank_products', starter: 'def rank_products(totals):\n    pass\n',
    tests: [T([{ pen: 5, vial: 9, ampoule: 5 }], ['vial', 'ampoule', 'pen']), T([{}], []), T([{ b: 1, a: 1 }], ['a', 'b'])],
    sol: R`
      def rank_products(totals):
          return sorted(totals, key=lambda name: (-totals[name], name))`,
    why: `<p>Iterating a dict gives its keys. The key function looks up the quantity, negates it for descending order, and uses the name as the tie-breaker.</p>` },
  fu: { q: `<p>“What does stable sorting mean and why does it matter?”</p>`, a: `<p>Items with equal keys keep their relative order from the input. It lets you sort by several keys in separate passes, and it keeps results predictable, for example when two employees have the same salary.</p>` },
  sum: ['<code>sorted(x, key=f)</code>; <code>key</code> returns what to compare.', 'Tuple keys for multiple fields; negate numbers for descending.', 'Timsort: O(n log n), stable.', 'Uppercase sorts before lowercase; use <code>str.lower</code>.', 'lambda = one expression; use def for anything longer.']
},
{
  id: 'py-collections', day: 2, subj: 'py', p: 'P0', min: 20, tags: ['py-collections'], title: 'Counter and defaultdict',
  what: `<p><code>collections.Counter</code> counts hashable items: <code>Counter(words)</code>, <code>c.most_common(k)</code>, missing keys return 0. <code>collections.defaultdict(factory)</code> creates a default value the first time a missing key is accessed: <code>defaultdict(list)</code> for grouping, <code>defaultdict(int)</code> for sums.</p>`,
  why: `<p>Frequency counting and grouping are the two most common data-manipulation interview patterns, and these classes make the code short and correct.</p>`,
  where: `<p>Counting rejection reasons, grouping shipments by site, summing quantity per product before writing a report.</p>`,
  inside: `<p>Both are subclasses of <code>dict</code>. <code>defaultdict</code> overrides <code>__missing__</code>: on <code>d[key]</code> for a missing key it calls the factory, <b>stores</b> the result, and returns it. That means simply reading <code>d["x"]</code> inserts <code>"x"</code>. <code>Counter</code> returns 0 for missing keys without inserting them. <code>most_common</code> sorts by count; ties keep first-seen order.</p>`,
  java: JP(R`
    Map<String, Long> counts = reasons.stream()
        .collect(Collectors.groupingBy(r -> r, Collectors.counting()));
    Map<String, List<Integer>> bySite = new HashMap<>();
    bySite.computeIfAbsent(site, k -> new ArrayList<>()).add(qty);`, R`
    from collections import Counter, defaultdict
    counts = Counter(reasons)

    by_site = defaultdict(list)
    by_site[site].append(qty)`),
  ex: { code: R`
    from collections import Counter, defaultdict
    reasons = ["BAD_QTY", "BAD_DATE", "BAD_QTY", "MISSING_ID", "BAD_QTY"]
    c = Counter(reasons)
    print(c)
    print(c["BAD_QTY"], c["UNKNOWN"], c.most_common(2))
    by_site = defaultdict(list)
    for site, qty in [("Pune", 5), ("Delhi", 2), ("Pune", 7)]:
        by_site[site].append(qty)
    print(dict(by_site))
    totals = defaultdict(int)
    for site, qty in [("Pune", 5), ("Delhi", 2), ("Pune", 7)]:
        totals[site] += qty
    print(dict(totals), "Goa" in totals, totals["Goa"], "Goa" in totals)`, out: R`
    Counter({'BAD_QTY': 3, 'BAD_DATE': 1, 'MISSING_ID': 1})
    3 0 [('BAD_QTY', 3), ('BAD_DATE', 1)]
    {'Pune': [5, 7], 'Delhi': [2]}
    {'Pune': 12, 'Delhi': 2} False 0 True`, trace: true,
    notes: { 8: 'The first time a site appears, <code>defaultdict(list)</code> creates an empty list for it, then <code>append</code> runs.' } },
  steps: `<p>The last line is a trap worth remembering: reading <code>totals["Goa"]</code> on a defaultdict <b>creates</b> the key, so the membership test changes from False to True within one print call.</p>`,
  mistakes: ['Reading a defaultdict to “check” a key, which silently inserts it. Use <code>in</code> or <code>.get()</code>.', 'Passing <code>defaultdict([])</code> instead of the factory <code>list</code>.', 'Printing a defaultdict and being confused by its repr; wrap in <code>dict()</code> for display or JSON.', 'Reinventing <code>most_common</code> with manual sorting under time pressure.'],
  iq: { q: `<p>“Find the top 2 most frequent words in a list. Then explain how ties are handled.”</p>`, a: `<p><code>Counter(words).most_common(2)</code>. It is O(n) to count plus a sort or heap selection. Ties keep the order in which the words were first seen. If the interviewer wants alphabetical tie-breaking, I sort explicitly: <code>sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))[:2]</code>.</p>` },
  task: { q: `<p>Write <code>group_qty_by_site(records)</code>. Each record is a dict with <code>"site"</code> and <code>"qty"</code>. Return a plain dict site → list of quantities in input order.</p>`, fn: 'group_qty_by_site', starter: 'from collections import defaultdict\n\ndef group_qty_by_site(records):\n    pass\n',
    tests: [T([[{ site: 'Pune', qty: 5 }, { site: 'Delhi', qty: 2 }, { site: 'Pune', qty: 7 }]], { Pune: [5, 7], Delhi: [2] }), T([[]], {})],
    sol: R`
      from collections import defaultdict

      def group_qty_by_site(records):
          groups = defaultdict(list)
          for r in records:
              groups[r["site"]].append(r["qty"])
          return dict(groups)`,
    why: `<p><code>defaultdict(list)</code> removes the “if key not in dict” branch. Converting with <code>dict()</code> returns a normal dict so later code does not insert keys by accident.</p>` },
  fu: { q: `<p>“How would you do the same grouping without importing anything?”</p>`, a: `<p><code>groups.setdefault(r["site"], []).append(r["qty"])</code>. <code>setdefault</code> returns the existing value or inserts and returns the default. It creates the empty list on every call, even when unused, which is slightly wasteful but fine for small data.</p>` },
  sum: ['<code>Counter(iterable)</code>, <code>most_common(k)</code>, missing → 0.', '<code>defaultdict(list)</code> to group, <code>defaultdict(int)</code> to sum.', 'Reading a missing key on defaultdict inserts it.', 'Convert to <code>dict()</code> before returning or dumping JSON.', '<code>setdefault</code> is the no-import alternative.']
},
{
  id: 'py-exceptions', day: 2, subj: 'py', p: 'P0', min: 20, tags: ['py-exceptions'], title: 'Exception handling',
  what: `<p><code>try / except / else / finally</code> handles errors. <code>except ValueError as e</code> catches one type; a tuple catches several. <code>else</code> runs only if no exception occurred; <code>finally</code> always runs. <code>raise</code> throws. Custom exceptions subclass <code>Exception</code>. Python has <b>no checked exceptions</b> and no <code>throws</code> clause.</p>`,
  why: `<p>Data pipelines must reject bad rows without crashing, roll back database work on failure, and log clearly. Interviewers ask how you handle failures in your project.</p>`,
  where: `<p>Parsing quantities and dates, database transactions, retrying network calls, raising a clear <code>ValidationError</code> for business rules.</p>`,
  inside: `<p>When an exception is raised, Python unwinds the call stack looking for a matching <code>except</code>, checking classes with <code>isinstance</code>, so catching a base class also catches its subclasses. Order <code>except</code> clauses from specific to general. <code>finally</code> runs even when the <code>try</code> block returns. A bare <code>except:</code> also catches <code>KeyboardInterrupt</code> and <code>SystemExit</code>, which is why style guides forbid it. Python favours EAFP (“easier to ask forgiveness than permission”): try the operation and handle the failure, instead of checking every condition first.</p>`,
  java: JP(R`
    try {
        int q = Integer.parseInt(text);
    } catch (NumberFormatException e) {
        log.warn("bad qty {}", text);
    } finally {
        cleanup();
    }
    class ValidationException extends Exception { ... }
    throw new ValidationException("qty must be > 0");`, R`
    try:
        q = int(text)
    except ValueError:
        log.warning("bad qty %r", text)
    finally:
        cleanup()

    class ValidationError(Exception):
        pass
    raise ValidationError("qty must be > 0")`),
  ex: { code: R`
    def parse_qty(text):
        try:
            qty = int(text)
        except ValueError:
            print(f"bad quantity {text!r}")
            return None
        else:
            print("parsed", qty)
            return qty
        finally:
            print("checked", repr(text))

    class ValidationError(Exception):
        pass

    def validate(qty):
        if qty <= 0:
            raise ValidationError(f"quantity must be > 0, got {qty}")
        return qty

    print(parse_qty("12"))
    print(parse_qty("abc"))
    try:
        validate(-5)
    except ValidationError as e:
        print("rejected:", e)`, out: R`
    parsed 12
    checked '12'
    12
    bad quantity 'abc'
    checked 'abc'
    None
    rejected: quantity must be > 0, got -5`, trace: true,
    notes: { 11: '<code>finally</code> runs before the function actually returns, even though <code>return</code> already executed in <code>else</code> or <code>except</code>.' } },
  steps: `<p>Step through <code>parse_qty("12")</code>: try succeeds → <code>else</code> prints and returns → <code>finally</code> still prints → the caller prints 12. That order is a classic output question.</p>`,
  mistakes: ['Bare <code>except:</code> or <code>except Exception: pass</code>, which hides real bugs.', 'Catching <code>Exception</code> around a huge block instead of the one risky line.', 'Using exceptions for normal control flow in hot loops when a simple check is clearer.', 'Losing the original error: use <code>raise NewError(...) from e</code>.', 'Expecting Java-style checked exceptions; nothing forces callers to handle errors.'],
  iq: { q: `<p>“How do you handle a bad row in a 1-million-row file? Stop or continue?”</p>`, a: `<p>It depends on the business rule, so I would ask. Usually: validate each row inside a try/except for the expected errors (<code>ValueError</code>, a custom <code>ValidationError</code>), write the bad row and the reason to a reject log, count rejects, and continue. Unexpected exceptions should stop the run and roll back, because they mean a bug, not bad data. I would also set a threshold: if more than, say, 5% of rows fail, fail the whole load.</p>` },
  task: { q: `<p>Write <code>parse_rows(rows)</code>. Each row is a list <code>[id, qty_text]</code>. Return a dict <code>{"ok": [[id, qty_int], ...], "errors": [[id, reason], ...]}</code>. Reasons: <code>"not a number"</code> if qty cannot be parsed by <code>int()</code>, <code>"not positive"</code> if qty ≤ 0.</p>`, fn: 'parse_rows', starter: 'def parse_rows(rows):\n    pass\n',
    tests: [T([[['A', '5'], ['B', 'x'], ['C', '-2']]], { ok: [['A', 5]], errors: [['B', 'not a number'], ['C', 'not positive']] }), T([[]], { ok: [], errors: [] }), T([[['D', ' 7 ']]], { ok: [['D', 7]], errors: [] })],
    sol: R`
      def parse_rows(rows):
          result = {"ok": [], "errors": []}
          for row_id, text in rows:
              try:
                  qty = int(text)
              except ValueError:
                  result["errors"].append([row_id, "not a number"])
                  continue
              if qty <= 0:
                  result["errors"].append([row_id, "not positive"])
              else:
                  result["ok"].append([row_id, qty])
          return result`,
    why: `<p>Only the conversion is inside <code>try</code>, so an unrelated bug would not be mistaken for bad data. <code>continue</code> skips to the next row after recording the error.</p>` },
  fu: { q: `<p>“What does <code>raise ... from e</code> do?”</p>`, a: `<p>It chains exceptions: the new exception records the original as its <code>__cause__</code>, and the traceback shows both (“The above exception was the direct cause of…”). It preserves the root cause when you translate a low-level error into a domain error.</p>` },
  sum: ['try / except / else / finally; finally always runs.', 'Catch specific exceptions; never bare except.', 'No checked exceptions in Python.', 'Custom: <code>class MyError(Exception)</code>.', 'Bad data → log and continue; bugs → fail and roll back.']
},
{
  id: 'py-oop', day: 2, subj: 'py', p: 'P0', min: 30, tags: ['py-oop'], title: 'Classes, self, __init__, inheritance and polymorphism',
  what: `<p>A class bundles data and behaviour. <code>__init__</code> initialises a new instance (it is not quite a constructor; the object already exists). Every instance method takes the instance as its first parameter, called <code>self</code> by convention. Inheritance: <code>class Child(Parent)</code>, call the parent with <code>super().__init__(...)</code>. Polymorphism works by method overriding and by <b>duck typing</b>: any object with the right method works, no interface needed.</p>`,
  why: `<p>You know OOP from Java; the interview checks that you can express it in Python syntax and know the Python differences: explicit <code>self</code>, no access modifiers, class versus instance attributes.</p>`,
  where: `<p>Modelling a <code>Shipment</code> record, a <code>Validator</code> with rules, a database repository class, custom exceptions.</p>`,
  inside: `<p>Instance attributes live in each object’s <code>__dict__</code>. Class attributes live on the class and are shared by all instances. Attribute lookup checks the instance first, then the class, then parent classes in the <b>method resolution order</b> (MRO). <code>obj.method()</code> is turned into <code>Class.method(obj)</code>, which is why <code>self</code> must be written explicitly. There is no <code>private</code>: a single leading underscore means “internal by convention”; a double underscore triggers name mangling. <code>__repr__</code> and <code>__str__</code> are like Java <code>toString()</code>; <code>__eq__</code> and <code>__hash__</code> are like <code>equals()</code> and <code>hashCode()</code>.</p>`,
  java: JP(R`
    public class Shipment {
        private static int count = 0;
        private final String id;
        private int qty;
        public Shipment(String id, int qty) {
            this.id = id; this.qty = qty; count++;
        }
        public boolean isLarge() { return qty >= 1000; }
        @Override public String toString() { ... }
    }
    class ColdChainShipment extends Shipment {
        ColdChainShipment(String id, int qty, double t) { super(id, qty); ... }
        @Override public boolean isLarge() { return qty >= 500; }
    }`, R`
    class Shipment:
        count = 0                       # class attribute
        def __init__(self, shipment_id, qty):
            self.shipment_id = shipment_id
            self.qty = qty
            Shipment.count += 1
        def is_large(self):
            return self.qty >= 1000
        def __repr__(self):
            return f"Shipment({self.shipment_id!r})"

    class ColdChainShipment(Shipment):
        def __init__(self, shipment_id, qty, max_temp):
            super().__init__(shipment_id, qty)
            self.max_temp = max_temp
        def is_large(self):             # override
            return self.qty >= 500`),
  ex: { code: R`
    class Shipment:
        count = 0

        def __init__(self, shipment_id, qty):
            self.shipment_id = shipment_id
            self.qty = qty
            Shipment.count += 1

        def is_large(self):
            return self.qty >= 1000

        def __repr__(self):
            return f"{type(self).__name__}({self.shipment_id!r}, {self.qty})"

    class ColdChainShipment(Shipment):
        def __init__(self, shipment_id, qty, max_temp):
            super().__init__(shipment_id, qty)
            self.max_temp = max_temp

        def is_large(self):
            return self.qty >= 500

    items = [Shipment("SHP-1", 1200), ColdChainShipment("SHP-2", 600, 8.0)]
    for s in items:
        print(s, s.is_large(), isinstance(s, Shipment))
    print(Shipment.count, items[1].max_temp)`, out: R`
    Shipment('SHP-1', 1200) True True
    ColdChainShipment('SHP-2', 600) True True
    2 8.0`, trace: true,
    notes: { 17: '<code>super().__init__</code> runs the parent initialiser on the same object, setting <code>shipment_id</code> and <code>qty</code>.', 25: 'Same call <code>s.is_large()</code>, different method per class: polymorphism through overriding.' } },
  steps: `<p>The tracer shows <code>self</code> as an object tag inside <code>__init__</code>; the objects panel shows its attributes being added one by one.</p>`,
  mistakes: ['Forgetting <code>self</code> in the method definition (TypeError: takes 0 positional arguments but 1 was given).', 'Forgetting <code>self.</code> when reading attributes inside methods.', 'Using a mutable class attribute (<code>items = []</code>) expecting one list per instance.', 'Writing getters and setters for everything; use plain attributes, and <code>@property</code> if logic is needed later.', 'Overriding <code>__eq__</code> without <code>__hash__</code>, which makes instances unhashable.'],
  iq: { q: `<p>“What is <code>self</code>? Why is it explicit in Python but implicit (<code>this</code>) in Java?”</p>`, a: `<p><code>self</code> is the instance the method was called on. <code>obj.method(x)</code> is converted to <code>Class.method(obj, x)</code>, so the instance arrives as the first argument. Python makes it explicit by design (“explicit is better than implicit”), which also makes it clear when you are reading an instance attribute versus a local variable.</p>` },
  task: { q: `<p>Create class <code>Batch</code> with <code>__init__(self, batch_no, qty)</code> and method <code>split(self, size)</code> returning a list of quantities, each at most <code>size</code>, e.g. qty 2500 split by 1000 → <code>[1000, 1000, 500]</code>. Then write <code>split_batch(batch_no, qty, size)</code> that creates a Batch and returns <code>batch.split(size)</code>. Raise <code>ValueError</code> if size ≤ 0.</p>`, fn: 'split_batch', starter: 'class Batch:\n    pass\n\ndef split_batch(batch_no, qty, size):\n    return Batch(batch_no, qty).split(size)\n',
    tests: [T(['B1', 2500, 1000], [1000, 1000, 500]), T(['B2', 1000, 1000], [1000]), T(['B3', 0, 10], []), T(['B4', 7, 3], [3, 3, 1])],
    sol: R`
      class Batch:
          def __init__(self, batch_no, qty):
              self.batch_no = batch_no
              self.qty = qty

          def split(self, size):
              if size <= 0:
                  raise ValueError("size must be positive")
              full, rest = divmod(self.qty, size)
              return [size] * full + ([rest] if rest else [])

      def split_batch(batch_no, qty, size):
          return Batch(batch_no, qty).split(size)`,
    why: `<p><code>divmod</code> returns the quotient and remainder together. <code>[size] * full</code> is safe here because ints are immutable (the <code>[[0]*n]*m</code> trap only matters for mutable items).</p>` },
  fu: { q: `<p>“What is duck typing?”</p>`, a: `<p>If an object has the method you call, it works, regardless of its class: “if it walks like a duck and quacks like a duck”. Any object with <code>read()</code> can be passed where a file is expected. Java needs a shared interface; Python only needs the method at run time. For static checking, Python offers <code>typing.Protocol</code>.</p>` },
  sum: ['<code>__init__</code> initialises; <code>self</code> is explicit.', 'Instance attributes on <code>self</code>; class attributes shared.', '<code>super().__init__(...)</code> to call the parent.', 'No private: <code>_name</code> by convention.', '<code>__repr__</code>/<code>__eq__</code>/<code>__hash__</code> ≈ toString/equals/hashCode.']
},
{
  id: 'py-modules', day: 2, subj: 'py', p: 'P1', min: 15, tags: ['py-modules'], title: 'Modules, packages and virtual environments',
  what: `<p>A <b>module</b> is a <code>.py</code> file; a <b>package</b> is a folder of modules (usually with <code>__init__.py</code>). <code>import x</code>, <code>from x import y</code>, <code>import x as z</code>. The guard <code>if __name__ == "__main__":</code> runs code only when the file is executed directly. A <b>virtual environment</b> is an isolated folder with its own interpreter and installed packages; <code>pip</code> installs packages into it.</p>`,
  why: `<p>Every project has a <code>requirements.txt</code> or <code>pyproject.toml</code> and a venv. “How do you manage dependencies?” is a common practical question.</p>`,
  where: `<p>A <code>pipeline/</code> package with <code>validate.py</code>, <code>load.py</code>, <code>reports.py</code>; Lambda deployment packages; reproducible environments for teammates.</p>`,
  inside: `<p>On the first import Python finds the module on <code>sys.path</code>, executes it top to bottom once, and caches the module object in <code>sys.modules</code>. Later imports reuse the cache. When you run <code>python file.py</code>, that file’s <code>__name__</code> is <code>"__main__"</code>; when imported, it is the module name. A venv contains its own <code>site-packages</code>; activating it puts its <code>python</code> and <code>pip</code> first on your PATH.</p>`,
  java: JP(R`
    package com.helix.pipeline;
    import java.util.List;
    import static java.lang.Math.max;
    // Maven/Gradle: dependencies in pom.xml / build.gradle
    public static void main(String[] args) { ... }`, R`
    # file pipeline/validate.py -> module pipeline.validate
    from typing import List
    from math import ceil
    # pip + requirements.txt / pyproject.toml
    if __name__ == "__main__":
        main()`),
  ex: { code: R`
    import math
    from datetime import date
    import json as j

    def main():
        print(math.ceil(7 / 2), date(2026, 12, 18).isoformat(), j.dumps({"ok": True}))

    if __name__ == "__main__":
        main()
    print(__name__)`, out: R`
    4 2026-12-18 {"ok": true}
    __main__`, trace: false },
  steps: `<p>Typical setup commands (run in a terminal; Windows differences shown):</p>` + SH`
    python3 -m venv .venv               # Windows: py -m venv .venv
    source .venv/bin/activate           # Windows: .venv\Scripts\activate
    pip install requests                # installs into .venv only
    pip freeze > requirements.txt       # record exact versions
    pip install -r requirements.txt     # teammate recreates the same environment
    deactivate`,
  mistakes: ['Naming your file <code>json.py</code> or <code>csv.py</code>, which shadows the standard library module.', '<code>from module import *</code>, which hides where names come from.', 'Installing packages globally with <code>sudo pip</code>.', 'Committing the <code>.venv</code> folder to Git; commit <code>requirements.txt</code> instead.', 'Circular imports between two modules.'],
  iq: { q: `<p>“What does <code>if __name__ == "__main__":</code> do?”</p>`, a: `<p>It runs the block only when the file is executed as a script, not when it is imported. That lets one file be both a reusable module (others import its functions) and a command-line tool, and it keeps tests from triggering the script’s main logic on import.</p>` },
  task: { kind: 'text', q: `<p>A teammate says “it works on my machine” but your run fails with <code>ModuleNotFoundError: No module named 'requests'</code>. List the steps you would take.</p>`,
    model: `<p><b>Model answer:</b> (1) Check which interpreter is running: <code>which python</code> / <code>python -c "import sys; print(sys.executable)"</code>. (2) Create or activate the project venv. (3) Install dependencies from the project’s <code>requirements.txt</code> (<code>pip install -r requirements.txt</code>), not one by one. (4) If <code>requests</code> is missing from the file, add it with a pinned version and commit it. (5) Re-run. The root cause is usually a different interpreter or an unrecorded dependency.</p>` },
  fu: { q: `<p>“Module versus package?”</p>`, a: `<p>A module is a single <code>.py</code> file. A package is a directory that groups modules, imported with dotted names like <code>pipeline.validate</code>. Packages can be nested.</p>` },
  sum: ['Module = file, package = folder.', 'Imports run the module once and cache it.', '<code>__name__ == "__main__"</code> guard.', 'venv per project; <code>pip install -r requirements.txt</code>.', 'Do not shadow standard-library names.']
},
{
  id: 'py-files', day: 2, subj: 'py', p: 'P0', min: 30, tags: ['py-files'], title: 'File handling, CSV, JSON and context managers',
  what: `<p><code>open(path, mode, encoding=...)</code> returns a file object. The <code>with</code> statement is a <b>context manager</b>: it closes the file automatically, even if an error occurs. The <code>csv</code> module reads and writes CSV correctly (quoting, commas inside values); <code>csv.DictReader</code> yields each row as a dict keyed by the header. The <code>json</code> module converts between JSON text and dicts/lists: <code>json.load/loads</code>, <code>json.dump/dumps</code>.</p>`,
  why: `<p>The mini-project and most data tasks start with “read this file”. Interviewers check that you use <code>with</code>, handle encodings, and do not split CSV lines by hand.</p>`,
  where: `<p>Reading shipment CSVs, writing a rejects file, loading JSON configuration, and parsing JSON event payloads in AWS Lambda.</p>`,
  inside: `<p><code>with open(...) as f:</code> calls <code>f.__enter__()</code> at the start and <code>f.__exit__()</code> at the end, which closes the file. It is Python’s version of Java try-with-resources. Iterating over a file yields one line at a time, so large files do not need to fit in memory. Open CSV files with <code>newline=""</code> so the csv module handles line endings itself. Always pass <code>encoding="utf-8"</code>: Python 3.15 (October 2026) made UTF-8 the default, but older versions used the operating system’s encoding, and the client’s servers may run older Python.</p>`,
  java: JP(R`
    try (BufferedReader br = Files.newBufferedReader(path, UTF_8)) {
        String line;
        while ((line = br.readLine()) != null) {
            String[] parts = line.split(",");   // breaks on quoted commas
        }
    }
    // JSON needs a library such as Jackson:
    Map<String,Object> m = mapper.readValue(text, Map.class);`, R`
    import csv, json
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):       # handles quoting correctly
            print(row["shipment_id"])

    # JSON is in the standard library:
    data = json.loads(text)                 # -> dict / list`),
  ex: { code: R`
    import csv, json

    rows = [{"id": "SHP-1", "qty": "1200"}, {"id": "SHP-2", "qty": "abc"}]
    with open("demo.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["id", "qty"])
        writer.writeheader()
        writer.writerows(rows)

    good, bad = [], []
    with open("demo.csv", newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            (good if row["qty"].isdigit() else bad).append(row)
    print(good, bad, f.closed)

    with open("demo.json", "w", encoding="utf-8") as f:
        json.dump({"valid": len(good), "rejected": bad}, f)
    with open("demo.json", encoding="utf-8") as f:
        summary = json.load(f)
    print(summary["valid"], summary["rejected"][0]["id"], type(summary).__name__)`, out: R`
    [{'id': 'SHP-1', 'qty': '1200'}] [{'id': 'SHP-2', 'qty': 'abc'}] True
    1 SHP-2 dict`, trace: false, note: 'This example writes two small files in the current folder. In the browser it uses Pyodide’s in-memory file system.' },
  steps: OL(['<code>DictWriter</code> writes the header row and then each dict as a CSV line.', 'Reading with <code>DictReader</code> gives dicts whose values are <b>strings</b>; you convert types yourself.', 'After the <code>with</code> block ends, <code>f.closed</code> is True: the context manager closed it.', '<code>json.dump</code> writes Python objects as JSON text (<code>True</code> becomes <code>true</code>, <code>None</code> becomes <code>null</code>).', '<code>json.load</code> parses it back into a dict.']),
  visual: TABLE(['Mode', 'Meaning'], [['"r"', 'read text (default)'], ['"w"', 'write text, truncating the file'], ['"a"', 'append'], ['"x"', 'create, fail if it exists'], ['"rb" / "wb"', 'binary read/write'], ['newline=""', 'required for csv module'], ['encoding="utf-8"', 'always specify for text']]) + TABLE(['JSON', 'Python'], [['object {}', 'dict'], ['array []', 'list'], ['string', 'str'], ['number', 'int / float'], ['true / false', 'True / False'], ['null', 'None']]),
  mistakes: ['Opening files without <code>with</code> and forgetting to close them.', 'Splitting CSV lines on commas by hand; product names can contain commas inside quotes.', 'Forgetting that every CSV value is a string, including numbers and empty cells.', 'Leaving out <code>encoding</code> and getting <code>UnicodeDecodeError</code> on another machine.', 'Confusing <code>json.load</code> (file) with <code>json.loads</code> (string).'],
  iq: { q: `<p>“What is a context manager and why use <code>with</code>?”</p>`, a: `<p>A context manager is an object with <code>__enter__</code> and <code>__exit__</code> methods. <code>with</code> calls them around a block, guaranteeing cleanup even if an exception occurs, like Java try-with-resources. Common uses: files, database connections and transactions (<code>with conn:</code> in sqlite3 commits or rolls back), and locks. You can write your own with a class or with <code>contextlib.contextmanager</code>.</p>` },
  task: { q: `<p>Write <code>summarise_csv(text)</code> that takes CSV <b>text</b> (header <code>product,qty</code>) and returns a dict product → total qty (int). Skip rows whose qty is not a whole number. Use <code>csv.DictReader(io.StringIO(text))</code>.</p>`, fn: 'summarise_csv', starter: 'import csv, io\n\ndef summarise_csv(text):\n    pass\n',
    tests: [T(['product,qty\npen,5\nvial,2\npen,7\n'], { pen: 12, vial: 2 }), T(['product,qty\n"Pen, blue",3\npen,x\n'], { 'Pen, blue': 3 }), T(['product,qty\n'], {})],
    sol: R`
      import csv, io

      def summarise_csv(text):
          totals = {}
          for row in csv.DictReader(io.StringIO(text)):
              qty = row["qty"].strip()
              if not qty.isdigit():
                  continue
              totals[row["product"]] = totals.get(row["product"], 0) + int(qty)
          return totals`,
    why: `<p><code>io.StringIO</code> wraps a string so it behaves like a file. The second test has a product name containing a comma inside quotes; <code>line.split(",")</code> would break it, the csv module does not.</p>` },
  fu: { q: `<p>“How would you process a 5 GB CSV file?”</p>`, a: `<p>Stream it: iterate over <code>csv.DictReader</code> row by row instead of reading everything with <code>readlines()</code>; process and write in batches (for example insert 1,000 rows per transaction); keep only counters in memory. For heavy analytics I would consider pandas with <code>chunksize</code>, or a distributed tool such as Spark, which appears in Lilly data-engineering job descriptions.</p>` },
  sum: ['Always <code>with open(..., encoding="utf-8")</code>.', 'CSV: <code>newline=""</code>, <code>DictReader</code>, values are strings.', 'JSON: load/loads, dump/dumps; dict ↔ object.', 'Context manager = guaranteed cleanup.', 'Stream large files line by line.']
},
{
  id: 'py-generators', day: 2, subj: 'py', p: 'P2', min: 20, tags: ['py-generators'], title: 'Generators, iterators and decorators (stretch)',
  what: `<p>A <b>generator</b> function uses <code>yield</code> to produce values lazily, one at a time. An <b>iterator</b> is any object with <code>__next__</code> (and <code>__iter__</code>). A <b>decorator</b> is a function that takes a function and returns a wrapped version; <code>@timed</code> above a <code>def</code> applies it.</p>`,
  why: `<p>Generators process large data without loading it all. Decorators add logging, retries or timing without changing the function body. Both show up as “advanced” follow-up questions.</p>`,
  where: `<p>Reading a big file in batches, paginating API results, a <code>@retry</code> decorator around network calls, Flask/FastAPI route decorators.</p>`,
  inside: `<p>Calling a generator function does not run its body; it returns a generator object. Each <code>next()</code> runs until the next <code>yield</code>, pauses, and keeps all local variables. When the body finishes, <code>StopIteration</code> is raised, which ends a <code>for</code> loop. A generator can be consumed only once. <code>@decorator</code> on <code>def f</code> means <code>f = decorator(f)</code>. <code>functools.wraps</code> copies the name and docstring to the wrapper.</p>`,
  java: JP(R`
    // Closest Java: Iterator / Stream, which are also lazy
    Stream<List<Integer>> batches = ...;
    // Decorator pattern: wrap an object implementing the same interface
    Service s = new TimingService(new RealService());`, R`
    def read_batches(items, size):
        for i in range(0, len(items), size):
            yield items[i:i + size]

    @timed
    def add(a, b):
        return a + b`),
  ex: { code: R`
    def read_batches(items, size):
        for i in range(0, len(items), size):
            yield items[i:i + size]

    gen = read_batches([1, 2, 3, 4, 5], 2)
    print(next(gen))
    print(list(gen))
    print(list(gen))

    import functools
    def counted(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            wrapper.calls += 1
            return func(*args, **kwargs)
        wrapper.calls = 0
        return wrapper

    @counted
    def add(a, b):
        return a + b

    print(add(2, 3), add(4, 5), add.calls, add.__name__)`, out: R`
    [1, 2]
    [[3, 4], [5]]
    []
    5 9 2 add`, trace: true,
    notes: { 6: 'Calling <code>next</code> runs the generator body until the first <code>yield</code>.', 8: 'The generator is already exhausted, so <code>list(gen)</code> is empty.' } },
  steps: `<p>In the tracer, watch execution jump into <code>read_batches</code> on each <code>next</code>, pause at <code>yield</code>, and resume later with <code>i</code> preserved.</p>`,
  mistakes: ['Iterating a generator twice and getting nothing the second time.', 'Forgetting <code>functools.wraps</code>, which loses the function name in logs.', 'Using a generator when you need <code>len()</code> or indexing.', 'Writing a decorator that forgets to <code>return</code> the result of <code>func</code>.'],
  iq: { q: `<p>“What is the difference between <code>return</code> and <code>yield</code>?”</p>`, a: `<p><code>return</code> ends the function and sends back one value. <code>yield</code> sends back a value and pauses; the function resumes from the same point on the next <code>next()</code> call. A function containing <code>yield</code> becomes a generator function that produces a lazy sequence.</p>` },
  task: { q: `<p>Write a generator <code>chunked(items, size)</code>, then <code>chunk_sums(items, size)</code> returning <code>[sum(chunk) for chunk in chunked(items, size)]</code>.</p>`, fn: 'chunk_sums', starter: 'def chunked(items, size):\n    pass\n\ndef chunk_sums(items, size):\n    return [sum(c) for c in chunked(items, size)]\n',
    tests: [T([[1, 2, 3, 4, 5], 2], [3, 7, 5]), T([[], 3], []), T([[4], 10], [4])],
    sol: R`
      def chunked(items, size):
          for i in range(0, len(items), size):
              yield items[i:i + size]

      def chunk_sums(items, size):
          return [sum(c) for c in chunked(items, size)]`,
    why: `<p>The generator yields slices; the list comprehension consumes it once. For arbitrary iterables (not only lists) you would use <code>itertools.islice</code> in a loop.</p>` },
  fu: { q: `<p>“How would you write a retry decorator?”</p>`, a: `<p>A decorator factory: <code>def retry(times):</code> returns a decorator whose wrapper loops up to <code>times</code>, calls the function inside <code>try</code>, returns on success, sleeps with backoff on a specific exception, and re-raises after the last attempt. Retry only operations that are safe to repeat (idempotent).</p>` },
  sum: ['<code>yield</code> → lazy generator, single use.', 'Generators keep state between <code>next()</code> calls.', '<code>@dec</code> means <code>f = dec(f)</code>.', 'Use <code>functools.wraps</code>.', 'Great for streaming and cross-cutting concerns.']
},
{
  id: 'py-two-pointers', day: 2, subj: 'py', p: 'P0', min: 15, tags: ['py-patterns'], title: 'Two pointers',
  what: `<p>Two pointers means keeping two indexes into a sequence (often one at each end, or one slow and one fast) and moving them according to a rule, instead of checking every pair with nested loops.</p>`,
  why: `<p>It turns many O(n²) pair problems on sorted data into O(n) with O(1) extra space. Interviewers ask for it as the “optimise your brute force” follow-up.</p>`,
  where: `<p>Merging two sorted lists of records, checking palindromes, removing duplicates from sorted data, finding pairs with a target sum.</p>`,
  inside: `<p>On sorted input, if <code>a[left] + a[right]</code> is too small, only moving <code>left</code> right can increase the sum; if too big, only moving <code>right</code> left can decrease it. Each step discards one candidate permanently, so at most n steps happen.</p>`,
  java: JP(R`
    int l = 0, r = a.length - 1;
    while (l < r) {
        int s = a[l] + a[r];
        if (s == target) return new int[]{a[l], a[r]};
        if (s < target) l++; else r--;
    }`, R`
    left, right = 0, len(a) - 1
    while left < right:
        s = a[left] + a[right]
        if s == target:
            return a[left], a[right]
        if s < target: left += 1
        else: right -= 1`),
  ex: { code: R`
    def pair_with_sum(sorted_nums, target):
        left, right = 0, len(sorted_nums) - 1
        while left < right:
            s = sorted_nums[left] + sorted_nums[right]
            if s == target:
                return sorted_nums[left], sorted_nums[right]
            if s < target:
                left += 1
            else:
                right -= 1
        return None

    print(pair_with_sum([1, 3, 4, 6, 8, 11], 10))
    print(pair_with_sum([1, 2, 3], 7))`, out: R`
    (4, 6)
    None`, trace: true },
  steps: `<p>Watch <code>left</code>, <code>right</code> and <code>s</code>: 1+11=12 (too big) → 1+8=9 (too small) → 3+8=11 → 3+6=9 → 4+6=10 found.</p>`,
  mistakes: ['Using two pointers on unsorted data.', 'Using <code>left &lt;= right</code> and pairing an element with itself.', 'Moving both pointers when only one should move.', 'Forgetting the “not found” return.'],
  iq: { q: `<p>“Your pair-sum uses a set and O(n) memory. Can you do O(1) memory?”</p>`, a: `<p>If the array is sorted (or I may sort it in O(n log n)), yes: two pointers from both ends give O(n) time after sorting and O(1) extra space.</p>` },
  task: { q: `<p>Write <code>merge_sorted(a, b)</code> that merges two sorted lists into one sorted list using two pointers. Do not call <code>sorted()</code>.</p>`, fn: 'merge_sorted', starter: 'def merge_sorted(a, b):\n    pass\n',
    tests: [T([[1, 4, 9], [2, 3, 10, 12]], [1, 2, 3, 4, 9, 10, 12]), T([[], [1]], [1]), T([[5, 5], [5]], [5, 5, 5]), T([[], []], [])],
    sol: R`
      def merge_sorted(a, b):
          i = j = 0
          out = []
          while i < len(a) and j < len(b):
              if a[i] <= b[j]:
                  out.append(a[i]); i += 1
              else:
                  out.append(b[j]); j += 1
          out.extend(a[i:])
          out.extend(b[j:])
          return out`,
    why: `<p>Each step appends the smaller head and advances that pointer. When one list runs out, the rest of the other is already sorted, so <code>extend</code> finishes. O(n + m) time.</p>` },
  fu: { q: `<p>“Where is this used outside interviews?”</p>`, a: `<p>The merge step of merge sort, merging sorted files, and sort-merge joins in databases, which walk two sorted inputs with two pointers.</p>` },
  sum: ['Sorted input + pairs → two pointers.', 'Move the pointer that can improve the result.', 'O(n) time, O(1) space.', '<code>left &lt; right</code> avoids self-pairs.', 'Merge two sorted lists the same way.']
},
{
  id: 'sql-joins', day: 2, subj: 'sql', p: 'P0', min: 30, tags: ['sql-joins'], title: 'INNER and LEFT JOIN, missing matches and duplicate rows',
  what: `<p><code>INNER JOIN</code> keeps only row pairs where the <code>ON</code> condition is true. <code>LEFT JOIN</code> keeps every left-table row; when there is no match, the right-table columns are NULL. A join can <b>multiply</b> rows: one customer with three orders appears three times.</p>`,
  why: `<p>Join questions are the core of SQL interviews, and candidate reports specifically mention tricky row-matching cases. The two classic bugs are losing unmatched rows and double counting after a join.</p>`,
  where: `<p>Shipments with product names, customers with no orders, departments with no employees, revenue reports combining orders and contacts.</p>`,
  inside: `<p>Conceptually a join starts from every combination of left and right rows and keeps those where <code>ON</code> is TRUE; a LEFT JOIN then adds back each left row that found no partner, padded with NULLs. Engines implement this with nested loops, hash joins or merge joins, but the result is the same. The number of output rows for a key is (left rows with that key) × (right rows with that key). Filtering the right table in <code>WHERE</code> runs after the NULL padding and removes those padded rows (Special Exercise 2).</p>`,
  java: `<p>In Java you might have loaded two lists and matched them with a <code>Map&lt;customerId, List&lt;Order&gt;&gt;</code>. INNER JOIN = only customers found in the map. LEFT JOIN = loop over all customers and use <code>map.getOrDefault(id, emptyList())</code>. Fan-out = iterating the nested list inside the outer loop.</p>`,
  ex: { sql: R`
    SELECT c.name,
           COUNT(o.order_id)          AS orders,
           COALESCE(SUM(o.amount), 0) AS total_amount
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.customer_id
    GROUP BY c.customer_id, c.name
    ORDER BY c.customer_id;`, db: 'hr', note: 'Dhanvantari has no orders: LEFT JOIN keeps it with 0. Note <code>COUNT(o.order_id)</code>, not <code>COUNT(*)</code>, which would count the padded row as 1.' },
  steps: OL(['Start from customers (5 rows).', 'Match each to its orders; Apollo matches 3, BlueCross 2, CareFirst 3, EverWell 1.', 'Dhanvantari has none: one row with NULL order columns.', 'GROUP BY customer; COUNT(o.order_id) skips the NULL, giving 0.', 'SUM of only NULLs is NULL; COALESCE turns it into 0.']),
  visual: SQLRUN('hr', R`
    -- Customers with NO orders: the anti-join pattern
    SELECT c.customer_id, c.name
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.customer_id
    WHERE o.order_id IS NULL;`, { title: 'Missing matches (anti-join)' }) + SQLRUN('hr', R`
    -- Fan-out: joining two child tables multiplies rows
    SELECT c.name, COUNT(*) AS joined_rows, SUM(o.amount) AS wrong_total
    FROM customers c
    JOIN orders o            ON o.customer_id = c.customer_id AND o.status = 'SHIPPED'
    JOIN customer_contacts k ON k.customer_id = c.customer_id
    GROUP BY c.name
    ORDER BY c.name;`, { title: 'Duplicate rows: shipped totals doubled or tripled by contacts' }) + `<p>Apollo really shipped 2000, but it has 2 contacts, so each order row appears twice and the “total” becomes 4000. CareFirst’s 2700 becomes 8100 (3 contacts). Fix: aggregate each child table separately first (SQL problem 13).</p><p><a class="btn sm" href="#/ex2">Open Special Exercise 2: the LEFT JOIN filter trap</a></p>`,
  mistakes: ['Putting a right-table filter in WHERE after a LEFT JOIN (turns it into an INNER JOIN).', 'Using <code>COUNT(*)</code> after a LEFT JOIN and counting unmatched rows as 1.', 'Joining two one-to-many tables and summing (fan-out).', 'Forgetting the join condition, producing a Cartesian product.', 'Fixing duplicates with DISTINCT without understanding why they appeared.'],
  iq: { q: `<p>“How do you find customers who have never placed an order? Give two ways.”</p>`, a: `<p>(1) Anti-join: <code>LEFT JOIN orders o ON ... WHERE o.order_id IS NULL</code>, testing a column that cannot be NULL in a real match, usually the primary key. (2) <code>WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)</code>. I avoid <code>NOT IN</code> because a NULL in the subquery makes it return nothing.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>List <b>every department</b> (dept_name) with its <b>headcount</b>, including departments with nobody. Order by headcount descending, then dept_name.</p>`, ordered: true,
    sol: R`
      SELECT d.dept_name, COUNT(e.emp_id) AS headcount
      FROM departments d
      LEFT JOIN employees e ON e.dept_id = d.dept_id
      GROUP BY d.dept_id, d.dept_name
      ORDER BY headcount DESC, d.dept_name;`,
    why: `<p>Departments are the left table, so Clinical Operations (no employees) survives with 0. Counting <code>e.emp_id</code> rather than <code>*</code> gives 0 instead of 1. Liam (no department) is not shown because the question is about departments.</p>` },
  fu: { q: `<p>“After a join your counts are too high. How do you debug it?”</p>`, a: `<p>Check the grain: run the join without GROUP BY for one key and see how many rows appear; compare with the row counts of each table for that key. If a one-to-many relationship multiplies rows, aggregate that table in a subquery or CTE first, or use <code>COUNT(DISTINCT ...)</code> when it is only a count. Do not hide it with DISTINCT on the whole row.</p>` },
  sum: ['INNER = matches only; LEFT = all left rows + NULL padding.', 'Anti-join: LEFT JOIN … WHERE right.pk IS NULL, or NOT EXISTS.', 'COUNT(right.col) after LEFT JOIN.', 'One-to-many joins multiply rows; pre-aggregate.', 'Right-table filters belong in ON for LEFT JOIN.']
},
{
  id: 'aws-s3', day: 2, subj: 'aws', p: 'P0', min: 20, tags: ['aws-s3'], title: 'Amazon S3 basics',
  what: `<p>Amazon S3 (Simple Storage Service) is object storage. You create a <b>bucket</b> in a Region and store <b>objects</b> (files plus metadata) under <b>keys</b> such as <code>incoming/2026/12/shipments.csv</code>. Prefixes look like folders but the namespace is flat. S3 can notify other services, for example invoke a Lambda function, when an object is created.</p>`,
  why: `<p>S3 is where files land in most AWS data pipelines. In Lilly’s published data-engineering job descriptions, S3 sits next to Python, SQL, Lambda and IAM.</p>`,
  where: `<p>A landing zone for incoming CSV files, an archive for processed files, a store for reports, the data lake behind query engines like Athena and Databricks.</p>`,
  inside: `<p>You access S3 through an HTTPS API (<code>PutObject</code>, <code>GetObject</code>, <code>ListObjectsV2</code>), usually via an SDK like boto3. AWS documents that S3 provides <b>strong read-after-write consistency</b>: after a successful PUT, a GET returns the new data. Buckets and objects are <b>private by default</b> and Block Public Access is on by default. <b>Versioning</b> keeps every version of an object so accidental overwrites and deletes can be recovered. Event notifications are delivered <b>at least once</b>, typically within seconds, so the same event can arrive twice. Lifecycle rules move old objects to cheaper storage classes or delete them.</p>`,
  java: `<p>Think of S3 as a huge, durable <code>Map&lt;String key, byte[] object&gt;</code> behind an HTTP API, not a file system: there is no “rename”, no appending to an object, and listing a “folder” is listing keys with a prefix. From Java you would use the AWS SDK for Java; from Python, <code>boto3</code>.</p>`,
  ex: { html: PY`
    # Illustration only: needs an AWS account and credentials, which this course does NOT require.
    import boto3
    s3 = boto3.client("s3")
    s3.upload_file("shipments.csv", "helix-shipments-landing", "incoming/2026/12/shipments.csv")
    obj = s3.get_object(Bucket="helix-shipments-landing", Key="incoming/2026/12/shipments.csv")
    text = obj["Body"].read().decode("utf-8")` + TABLE(['Concept', 'Example'], [['Bucket', '<code>helix-shipments-landing</code> (name unique in its namespace)'], ['Key', '<code>incoming/2026/12/shipments.csv</code>'], ['Prefix', '<code>incoming/</code> — used to organise and to filter event triggers'], ['Storage class', 'Standard (frequent access), Infrequent Access, Glacier (archive)'], ['Versioning', 'Keeps previous versions; protects against overwrite/delete'], ['Event notification', 'ObjectCreated → Lambda, SQS, SNS or EventBridge']]) },
  steps: OL(['A partner system uploads <code>incoming/shipments.csv</code>.', 'S3 stores the object (strongly consistent: an immediate GET sees it).', 'S3 emits an <code>ObjectCreated</code> event for the <code>incoming/</code> prefix.', 'The event invokes a Lambda function (at least once).', 'The function writes rejects to <code>rejected/</code>, a different prefix, so it does not trigger itself.']),
  visual: WIDGET('awsflow', 's3'),
  mistakes: ['Calling S3 a file system or a database.', 'Making a bucket public to “fix” access problems; fix IAM permissions instead.', 'Writing output into the same prefix that triggers the Lambda, creating a loop (AWS documentation warns about this).', 'Assuming each event is delivered exactly once.', 'Forgetting that the bucket lives in one Region.'],
  iq: { q: `<p>“What is S3 and how would you secure a bucket holding shipment files?”</p>`, a: `<p>S3 is AWS object storage: buckets in a Region holding objects under keys, accessed through an API. To secure it: keep Block Public Access on (the default), grant access with least-privilege IAM roles (for example the Lambda role can read only <code>incoming/*</code> and write only <code>rejected/*</code>), enable default encryption, enable versioning so overwrites and deletes are recoverable, and use CloudTrail to audit access.</p>` },
  task: { kind: 'text', q: `<p>Design the key layout (prefixes) for a bucket that receives daily shipment files from three sites, keeps processed files, and stores rejected rows. Explain how it prevents a trigger loop.</p>`,
    model: `<p><b>Model answer:</b> <code>incoming/site=pune/2026/12/18/shipments.csv</code> for new files (the Lambda trigger filters on <code>incoming/</code> and suffix <code>.csv</code>); <code>processed/site=pune/2026/12/18/...</code> for files after a successful load; <code>rejected/site=pune/2026/12/18/rejects.csv</code> for bad rows; <code>reports/</code> for outputs. Because the function writes only to <code>processed/</code>, <code>rejected/</code> and <code>reports/</code>, none of its writes match the trigger prefix, so it cannot invoke itself. Date and site in the key make listing and lifecycle rules simple.</p>` },
  fu: { q: `<p>“How do you recover a file someone overwrote by mistake?”</p>`, a: `<p>If versioning was enabled, list the object versions and restore the previous version (copy it over the current one). If versioning was not enabled, the old data is gone unless there was a backup or replication, which is why versioning is recommended for important buckets.</p>` },
  sum: ['Bucket (Region) → objects under keys; prefixes ≈ folders.', 'Private by default; Block Public Access on.', 'Strong read-after-write consistency.', 'Events: at least once → design for duplicates.', 'Never write to the trigger prefix.']
},
{
  id: 'aws-iam', day: 2, subj: 'aws', p: 'P0', min: 25, tags: ['aws-iam'], title: 'IAM users, roles, policies and least privilege',
  what: `<p>IAM (Identity and Access Management) controls <b>who</b> can do <b>what</b> on <b>which</b> AWS resources. <b>Users</b> are long-term identities for people or legacy tools. <b>Groups</b> collect users. <b>Roles</b> are identities that a person or service <i>assumes</i> to get <b>temporary credentials</b>. <b>Policies</b> are JSON documents listing allowed or denied actions on resources. <b>Least privilege</b> means granting only what the task needs.</p>`,
  why: `<p>Most “it doesn’t work in AWS” problems are permission problems (AccessDenied). In regulated environments like pharma, access control and auditability are mandatory.</p>`,
  where: `<p>The Lambda execution role that lets the function read the incoming S3 prefix and write logs; developer access through single sign-on; read-only roles for auditors.</p>`,
  inside: `<p>Every API request is evaluated against the applicable policies. By default everything is denied (implicit deny). An explicit <code>Allow</code> permits an action, but any explicit <code>Deny</code> overrides every Allow. A policy statement has <code>Effect</code>, <code>Action</code>, <code>Resource</code> and optional <code>Condition</code>. AWS’s IAM best-practice guide says to require temporary credentials: humans should use federation (for example IAM Identity Center), and workloads on EC2 or Lambda should use IAM roles, whose temporary credentials AWS delivers automatically, so no access keys are stored in code. It also recommends MFA and protecting the root user.</p>`,
  java: `<p>Compare it with Spring Security: authentication proves who you are; authorisation decides what you may do. An IAM policy is like a very fine-grained <code>@PreAuthorize</code> rule written as JSON. A role is like a service account whose password rotates automatically every few hours.</p>`,
  ex: { html: JSN`
    {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Sid": "ReadIncomingFiles",
          "Effect": "Allow",
          "Action": "s3:GetObject",
          "Resource": "arn:aws:s3:::helix-shipments-landing/incoming/*"
        },
        {
          "Sid": "WriteRejects",
          "Effect": "Allow",
          "Action": "s3:PutObject",
          "Resource": "arn:aws:s3:::helix-shipments-landing/rejected/*"
        }
      ]
    }` + `<p class="small">A least-privilege policy for the shipment Lambda’s role: read only <code>incoming/</code>, write only <code>rejected/</code>. Logging permissions come from a separate basic-execution policy.</p>` },
  steps: OL(['Lambda starts and AWS hands it temporary credentials for its execution role.', 'The code calls <code>s3:GetObject</code> on <code>incoming/file.csv</code>.', 'IAM collects the policies that apply (role policies, bucket policy, any boundaries).', 'Any explicit Deny? → denied. Else any Allow matching action + resource? → allowed. Else → implicit deny.', 'The same call on <code>processed/file.csv</code> is denied because no statement allows it.']),
  visual: TABLE(['', 'IAM user', 'IAM role'], [['Who uses it', 'One person or legacy tool', 'Anyone or any service allowed to assume it'], ['Credentials', 'Long-term password / access keys', 'Temporary, auto-expiring'], ['Typical use', 'Break-glass or tools that cannot assume roles', 'Lambda, EC2, cross-account access, federated humans'], ['Risk', 'Leaked keys stay valid until rotated', 'Leaked credentials expire']]),
  mistakes: ['Putting access keys in code or Git.', 'Using <code>"Action": "*"</code> and <code>"Resource": "*"</code> to make an error go away.', 'Using the root user for daily work.', 'Confusing authentication (who) with authorisation (what).', 'Forgetting that an explicit Deny beats any Allow.'],
  iq: { q: `<p>“What is the difference between an IAM user and an IAM role? Which would your Lambda use?”</p>`, a: `<p>A user is a long-term identity with a password or access keys. A role has no long-term credentials; a trusted principal assumes it and receives temporary credentials. The Lambda uses an execution role: AWS supplies the temporary credentials automatically and the SDK finds them, so there are no keys in the code. I would grant that role only the S3 prefixes and database secrets the function needs.</p>` },
  task: { kind: 'text', q: `<p>A developer says: “My Lambda gets AccessDenied on GetObject, so let’s attach AdministratorAccess.” Write what you would say and do instead.</p>`,
    model: `<p><b>Model answer:</b> “Admin access would hide the cause and break least privilege. Let’s read the exact error: which action and which resource were denied? Then check the function’s execution role for an Allow on <code>s3:GetObject</code> for that bucket and prefix, check the bucket policy for an explicit Deny, and if the bucket uses a KMS key, check <code>kms:Decrypt</code> on that key. We add only the missing permission, scoped to the prefix, and confirm with a test event. CloudTrail shows the denied call if we need more detail.”</p>` },
  fu: { q: `<p>“What does least privilege mean in practice?”</p>`, a: `<p>Start from the actions the workload really performs, grant those actions on the specific resources (bucket prefix, table, secret), add conditions where useful, and review regularly using last-accessed information or IAM Access Analyzer to remove unused permissions. AWS’s own guidance is to start from managed policies and move toward custom least-privilege policies.</p>` },
  sum: ['Users = long-term; roles = temporary credentials.', 'Policies: Effect, Action, Resource, Condition.', 'Default deny; explicit Deny wins.', 'Workloads use roles; no keys in code.', 'Least privilege, MFA, protect root.']
}
);
