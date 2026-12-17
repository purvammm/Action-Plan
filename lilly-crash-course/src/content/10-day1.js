/* Day 1 — Java to Python transition, SQL refresh, cloud intro */
COURSE.lessons.push(
{
  id: 'py-start', day: 1, subj: 'py', p: 'P0', min: 20, tags: ['py-syntax'], title: 'Python syntax, indentation and dynamic typing',
  intro: 'You already know programming. This lesson only covers what is different from Java and what Java habits break in Python.',
  what: `<p>A Python file is a script that runs top to bottom. There is no required class and no <code>main</code> method. Indentation (4 spaces) marks a block instead of braces. A <b>variable is a name bound to an object</b>; the type belongs to the object, not to the name.</p>`,
  why: `<p>Project work in Python is mostly short scripts, data transformations, Lambda handlers and tests. You will read and write a lot of small files quickly, so the syntax must feel automatic.</p>`,
  where: `<p>ETL scripts that clean CSV files, automation jobs that call APIs, AWS Lambda functions, unit tests with <code>pytest</code>, and notebooks used by analysts.</p>`,
  inside: `<p>CPython compiles your file to bytecode and a virtual machine loop executes it, much like the JVM runs <code>.class</code> files. The difference: compilation happens automatically when you run the file and there is no type checking. Each module has a namespace (a dictionary) that maps names to objects. <code>x = 5</code> means “make the name <code>x</code> refer to the int object 5”. Rebinding <code>x = "five"</code> just points the name at a different object.</p>`,
  java: JP(R`
    public class Main {
        public static void main(String[] args) {
            int count = 3;          // type fixed at compile time
            // count = "three";     // compile error
            String msg = "Total: " + 15;   // int auto-converted
            System.out.println(msg);
        }
    }`, R`
    count = 3              # no type declaration
    count = "three"        # allowed: the name is rebound
    msg = "Total: " + str(15)   # you must convert explicitly
    print(msg)`) + `<p><b>Key difference:</b> Java is statically typed (types checked at compile time). Python is dynamically typed (checked at run time) but still <b>strongly</b> typed: it never silently turns <code>15</code> into <code>"15"</code>.</p>`,
  ex: { code: R`
    count = 3
    print(type(count))
    count = "three"
    print(type(count))
    total = 10 + 5
    print("Total:", total)
    print("Total: " + str(total))`, out: R`
    <class 'int'>
    <class 'str'>
    Total: 15
    Total: 15`, trace: true,
    notes: { 3: 'The name <code>count</code> is about to point at a brand-new str object. The int 3 is untouched.', 6: '<code>print</code> with commas converts each argument with <code>str()</code> and separates them with a space.', 7: '<code>"Total: " + total</code> would raise TypeError. Converting first is required.' } },
  steps: `<p>Use the step-through below. Watch the <b>Global names</b> panel: the same name changes from an int to a str. Nothing like that is possible with a Java local variable.</p>`,
  mistakes: ['Writing braces, semicolons or <code>else if</code>. Python uses a colon plus indentation, and <code>elif</code>.', 'Mixing tabs and spaces. Configure your editor to insert 4 spaces.', 'Expecting <code>"Total: " + 15</code> to work as in Java. It raises <code>TypeError</code>.', 'Using <code>count++</code>. Python has no ++ or --; write <code>count += 1</code>.', 'Forgetting the colon at the end of <code>if</code>, <code>for</code>, <code>def</code> and <code>class</code> lines.'],
  iq: { q: '<p>“Python is dynamically typed. Does that mean it is weakly typed?”</p>', a: `<p>No. <b>Dynamic</b> means types are checked while the program runs and a name can be rebound to an object of another type. <b>Strong</b> means Python refuses implicit conversions between unrelated types: <code>"1" + 1</code> raises <code>TypeError</code>. Java is static and strong. JavaScript is dynamic and weak (<code>"1" + 1</code> gives <code>"11"</code>).</p>` },
  task: { q: '<p><b>Debug a Java-flavoured function.</b> Fix every syntax problem so <code>grade(95)</code> returns <code>"A"</code>, <code>grade(75)</code> returns <code>"B"</code> and anything lower returns <code>"C"</code>.</p>', fn: 'grade',
    starter: R`
      def grade(score)
          if score >= 90 {
              return "A";
          } else if score >= 75:
              return "B"
          else:
          return "C"`,
    tests: [T([95], 'A'), T([90], 'A'), T([75], 'B'), T([74], 'C'), T([0], 'C')],
    sol: R`
      def grade(score):
          if score >= 90:
              return "A"
          elif score >= 75:
              return "B"
          else:
              return "C"`,
    why: '<p>Four fixes: colon after the <code>def</code> line, colon instead of braces, <code>elif</code> instead of <code>else if</code>, and the last <code>return</code> must be indented inside <code>else</code>. Semicolons are legal but unidiomatic, so remove them.</p>' },
  fu: { q: '<p>“What happens if a file mixes tabs and spaces for indentation?”</p>', a: '<p>Python 3 raises <code>TabError</code> when the meaning of the indentation would depend on the tab width. PEP 8, the official style guide, says to use 4 spaces per level.</p>' },
  sum: ['No class or main needed; code runs top to bottom.', 'Blocks = colon + 4-space indentation.', 'Names are bound to objects; the object carries the type.', 'Dynamic and strong: convert explicitly with <code>str()</code>, <code>int()</code>, <code>float()</code>.', 'No <code>++</code>, no semicolons, <code>elif</code> not <code>else if</code>.']
},
{
  id: 'py-types', day: 1, subj: 'py', p: 'P0', min: 25, tags: ['py-types', 'py-truthy'], title: 'Data types, conversion, operators and truthiness',
  what: `<p>Core built-in types: <code>int</code> (unlimited size), <code>float</code>, <code>bool</code>, <code>str</code>, <code>None</code>, plus the collections <code>list</code>, <code>tuple</code>, <code>set</code>, <code>dict</code>. Every value can be tested in an <code>if</code>: empty and zero values are “falsy”, everything else is “truthy”.</p>`,
  why: `<p>Output-prediction questions love division, <code>and</code>/<code>or</code> and truthiness because Java developers guess wrong. Data cleaning code converts strings from files into numbers all the time.</p>`,
  where: `<p>Converting CSV text like <code>"1200"</code> to <code>int</code>, checking for empty values with <code>if not value:</code>, and computing averages without accidental integer truncation.</p>`,
  inside: `<p><code>/</code> always produces a float. <code>//</code> is floor division: it rounds toward negative infinity, so <code>-7 // 2</code> is <code>-4</code> (Java gives -3). <code>%</code> takes the sign of the divisor: <code>-7 % 2</code> is <code>1</code>. <code>and</code> and <code>or</code> do not return True/False; they return one of their operands: <code>a or b</code> returns <code>a</code> if <code>a</code> is truthy, otherwise <code>b</code>. Integers never overflow because Python switches to arbitrary-precision arithmetic.</p>`,
  java: JP(R`
    int a = 7 / 2;          // 3 (integer division)
    double b = 7 / 2.0;     // 3.5
    int c = -7 / 2;         // -3 (truncates toward zero)
    int d = -7 % 2;         // -1
    boolean e = s != null && !s.isEmpty();
    String f = (name != null) ? name : "guest";`, R`
    a = 7 / 2        # 3.5  (true division, always float)
    a2 = 7 // 2      # 3
    c = -7 // 2      # -4  (floor, not truncate!)
    d = -7 % 2       # 1
    e = bool(s)      # True if s is a non-empty string
    f = name or "guest"   # falsy name -> "guest"`) + `<p>Falsy values: <code>False, None, 0, 0.0, "", [], {}, set(), ()</code>. Note that <code>"0"</code> and <code>"False"</code> are non-empty strings, so they are truthy.</p>`,
  ex: { code: R`
    print(7 / 2, 7 // 2, -7 // 2, -7 % 2)
    print(int("42") + 1, float("2.5") * 2, int(3.99))
    print(bool(""), bool("0"), bool([]), bool([0]))
    name = ""
    print(name or "guest")
    print(0 and 5, 3 and 5, None or 0 or "x")
    print(1 < 3 < 5, 10 == 10.0, 2 ** 100 > 10 ** 30)`, out: R`
    3.5 3 -4 1
    43 5.0 3
    False True False True
    guest
    0 5 x
    True True True`, trace: false },
  steps: TABLE(['Expression', 'Result', 'Why'], [['<code>-7 // 2</code>', '-4', 'Floor of -3.5 is -4'], ['<code>int(3.99)</code>', '3', 'int() truncates toward zero; use round() to round'], ['<code>bool("0")</code>', 'True', 'Non-empty string'], ['<code>0 and 5</code>', '0', '<code>and</code> stops at the first falsy operand and returns it'], ['<code>None or 0 or "x"</code>', "'x'", '<code>or</code> returns the first truthy operand, or the last one'], ['<code>1 &lt; 3 &lt; 5</code>', 'True', 'Chained comparison means 1&lt;3 and 3&lt;5']]),
  visual: TABLE(['Value', 'Truthy?'], [['0, 0.0', 'No'], ['"" (empty string)', 'No'], ['"0", " ", "False"', 'Yes'], ['[], {}, set(), ()', 'No'], ['[0], [None]', 'Yes (non-empty)'], ['None', 'No']]),
  mistakes: ['Expecting <code>7/2</code> to be 3. Use <code>//</code> for integer division.', 'Assuming <code>-7 // 2 == -3</code> like Java.', 'Writing <code>&&</code>, <code>||</code>, <code>!</code>. Python uses <code>and</code>, <code>or</code>, <code>not</code>.', 'Treating <code>"0"</code> from a CSV as falsy. Convert first: <code>int(value) == 0</code>.', 'Using <code>if x == None</code>. Use <code>if x is None</code>.'],
  iq: { q: `<p>“What does <code>print([] or None or 'default')</code> print, and why?”</p>`, a: "<p><code>default</code>. <code>or</code> evaluates left to right and returns the first truthy operand. <code>[]</code> and <code>None</code> are falsy, so it returns the string. This is the idiom for default values, but be careful: it also replaces a legitimate <code>0</code> or empty string.</p>" },
  task: { q: '<p>Write <code>safe_int(text, default)</code> that converts a CSV cell to <code>int</code>. Strip spaces first. Return <code>default</code> when the cell is empty or not a whole number. <code>"12.5"</code> is not a whole number.</p>', fn: 'safe_int',
    starter: R`
      def safe_int(text, default):
          # your code here
          pass`,
    tests: [T([' 42 ', 0], 42), T(['', -1], -1), T(['abc', null], null), T(['12.5', 0], 0), T(['-7', 0], -7), T(['0', 99], 0)],
    sol: R`
      def safe_int(text, default):
          text = text.strip()
          try:
              return int(text)
          except ValueError:
              return default`,
    why: '<p><code>int()</code> accepts surrounding whitespace and a sign, and raises <code>ValueError</code> for empty strings, letters and decimals, so one <code>try/except</code> covers every bad case. Note <code>"0"</code> returns 0, not the default. A version using <code>text or default</code> would get that wrong.</p>' },
  fu: { q: '<p>“Why does <code>0.1 + 0.2 == 0.3</code> return False, and what would you use for money?”</p>', a: '<p>Floats are binary IEEE-754 numbers, the same as Java <code>double</code>; 0.1 has no exact binary representation. Compare with <code>math.isclose()</code>, and use <code>decimal.Decimal</code> (like Java <code>BigDecimal</code>) or integer cents for money.</p>' },
  sum: ['<code>/</code> → float; <code>//</code> → floor; <code>%</code> follows the divisor’s sign.', '<code>and</code>/<code>or</code> return an operand, not necessarily a bool.', 'Empty and zero values are falsy; <code>"0"</code> is truthy.', 'Convert with <code>int()</code>, <code>float()</code>, <code>str()</code>; <code>int()</code> truncates.', 'Use <code>is None</code>, not <code>== None</code>.']
},
{
  id: 'py-control', day: 1, subj: 'py', p: 'P0', min: 20, tags: ['py-control'], title: 'Input, output, conditionals, loops and range',
  what: `<p><code>print()</code> writes output, <code>input()</code> reads one line as a string. <code>if / elif / else</code> branch. <code>for</code> loops iterate over any iterable (list, string, dict, file, <code>range</code>). <code>while</code> loops on a condition. There is no C-style <code>for (int i = 0; ...)</code> loop.</p>`,
  why: `<p>Every coding question needs loops. Writing them the Python way (iterate over items, use <code>enumerate</code> and <code>range</code> correctly) prevents off-by-one errors under pressure.</p>`,
  where: `<p>Looping over rows of a CSV file, retrying an API call with <code>while attempts &lt; 3</code>, and printing progress in scripts.</p>`,
  inside: `<p><code>for x in obj</code> calls <code>iter(obj)</code> and then <code>next()</code> repeatedly until <code>StopIteration</code>; this is the same idea as Java’s <code>Iterator.hasNext()/next()</code> behind the enhanced for loop. <code>range(start, stop, step)</code> is a lazy sequence: it does not build a list, and <code>stop</code> is excluded. <code>enumerate(items)</code> yields <code>(index, item)</code> pairs. A loop’s optional <code>else:</code> block runs only if the loop did not <code>break</code>.</p>`,
  java: JP(R`
    for (int i = 0; i < names.length; i++) {
        System.out.println(i + ": " + names[i]);
    }
    for (int i = 10; i > 0; i -= 3) { ... }
    Scanner sc = new Scanner(System.in);
    int n = Integer.parseInt(sc.nextLine());`, R`
    for i, name in enumerate(names):
        print(f"{i}: {name}")

    for i in range(10, 0, -3):   # 10, 7, 4, 1
        ...
    n = int(input())             # input() always returns str`),
  ex: { code: R`
    names = ["Asha", "Ben", "Chen"]
    for i, name in enumerate(names, start=1):
        print(f"{i}. {name}")
    print(list(range(5)), list(range(2, 10, 3)), list(range(5, 0, -2)))
    n = 0
    while n < 3:
        n += 1
    print("n =", n)
    for x in [4, 9, 15]:
        if x % 5 == 0:
            print("found", x)
            break
    else:
        print("no multiple of 5")`, out: R`
    1. Asha
    2. Ben
    3. Chen
    [0, 1, 2, 3, 4] [2, 5, 8] [5, 3, 1]
    n = 3
    found 15`, trace: true,
    notes: { 2: '<code>enumerate</code> hands back the position and the item together. No index arithmetic needed.', 13: 'This <code>else</code> belongs to the <code>for</code>. It runs only when the loop finishes without <code>break</code>.' } },
  steps: `<p>Step through and watch <code>i</code>, <code>name</code> and <code>x</code>. Notice the <code>else</code> on line 13 is skipped because <code>break</code> ran.</p>`,
  visual: TABLE(['Call', 'Values produced', 'Remember'], [['<code>range(5)</code>', '0 1 2 3 4', 'stop is excluded'], ['<code>range(2, 10, 3)</code>', '2 5 8', 'start included'], ['<code>range(5, 0, -2)</code>', '5 3 1', 'negative step counts down'], ['<code>range(len(xs))</code>', '0 … len-1', 'prefer <code>enumerate(xs)</code>']]),
  mistakes: ['Writing <code>for (i = 0; ...)</code>. Use <code>for i in range(n)</code>.', 'Forgetting that <code>input()</code> returns a string; <code>input() + 1</code> fails.', 'Using <code>range(1, n)</code> when you meant 1..n inclusive; use <code>range(1, n + 1)</code>.', 'Modifying a list while looping over it (skips elements). Loop over a copy or build a new list.', 'Expecting a <code>do-while</code>. Use <code>while True:</code> with <code>break</code>.'],
  iq: { q: '<p>“How do you loop over a list when you need both the index and the value?”</p>', a: '<p>Use <code>for i, value in enumerate(items):</code>. It is clearer and less error-prone than <code>range(len(items))</code>. If I need two lists in parallel I use <code>zip(a, b)</code>.</p>' },
  task: { q: '<p>Write <code>fizzbuzz(n)</code> returning a list of strings for 1..n inclusive: "Fizz" for multiples of 3, "Buzz" for multiples of 5, "FizzBuzz" for both, otherwise the number as a string.</p>', fn: 'fizzbuzz',
    starter: 'def fizzbuzz(n):\n    result = []\n    # your loop here\n    return result\n',
    tests: [T([5], ['1', '2', 'Fizz', '4', 'Buzz']), T([15], ['1', '2', 'Fizz', '4', 'Buzz', 'Fizz', '7', '8', 'Fizz', 'Buzz', '11', 'Fizz', '13', '14', 'FizzBuzz']), T([0], []), T([1], ['1'])],
    sol: R`
      def fizzbuzz(n):
          result = []
          for i in range(1, n + 1):
              if i % 15 == 0:
                  result.append("FizzBuzz")
              elif i % 3 == 0:
                  result.append("Fizz")
              elif i % 5 == 0:
                  result.append("Buzz")
              else:
                  result.append(str(i))
          return result`,
    why: '<p><code>range(1, n + 1)</code> makes the range inclusive of n. Checking 15 first avoids the classic ordering bug. <code>str(i)</code> is needed because the list holds strings.</p>' },
  fu: { q: '<p>“What is the <code>else</code> clause on a loop for?”</p>', a: '<p>It runs when the loop ends normally, without <code>break</code>. It is useful for search loops: break when found, and handle “not found” in <code>else</code>. Many teams avoid it for readability, so a flag variable is also acceptable.</p>' },
  sum: ['<code>for x in iterable</code>; use <code>enumerate</code> for indexes and <code>zip</code> for parallel lists.', '<code>range(start, stop, step)</code>: stop excluded, lazy.', '<code>input()</code> returns str.', '<code>while True: ... break</code> replaces do-while.', 'Loop <code>else</code> runs only without <code>break</code>.']
},
{
  id: 'py-strings', day: 1, subj: 'py', p: 'P0', min: 25, tags: ['py-strings', 'py-slicing'], title: 'Strings and slicing',
  what: `<p>Strings are immutable sequences of Unicode characters. You can index them (<code>s[0]</code>, <code>s[-1]</code>), slice them (<code>s[start:stop:step]</code>), loop over them, and use many methods: <code>strip, split, join, replace, lower, upper, startswith, find, count</code>. f-strings format values: <code>f"{qty:,} units"</code>.</p>`,
  why: `<p>String manipulation is the most common category of warm-up coding question, and data cleaning is mostly string work: trimming, splitting, normalising case.</p>`,
  where: `<p>Cleaning product names from a CSV, parsing IDs like <code>SHP-1001</code>, building log messages and file names.</p>`,
  inside: `<p>A slice creates a <b>new</b> string object. Out-of-range slices never raise errors; they just return what exists. Negative indexes count from the end: <code>s[-1]</code> is the last character. <code>s[::-1]</code> walks with step -1, giving the reversed string. Because strings are immutable, building a long string with <code>+=</code> in a loop copies repeatedly; <code>"".join(parts)</code> is the efficient way, like Java’s <code>StringBuilder</code>.</p>`,
  java: JP(R`
    String s = "  Insulin Pen  ";
    s.trim();                      // "Insulin Pen"
    s.substring(2, 9);             // index 2..8
    s.charAt(s.length() - 1);
    new StringBuilder(s).reverse().toString();
    String.join(",", list);
    s.equals("x");                 // never ==`, R`
    s = "  Insulin Pen  "
    s.strip()                      # "Insulin Pen"
    s[2:9]                         # index 2..8
    s[-1]
    s[::-1]
    ",".join(items)                # method is on the separator
    s == "x"                       # == compares content in Python`) + `<p><b>Big Java trap reversed:</b> in Python, <code>==</code> compares string <i>contents</i>. Use it. <code>is</code> checks identity and is wrong for strings.</p>`,
  ex: { code: R`
    s = "SHP-1001,Insulin Pen"
    print(s[0], s[-1], s[4:8], s[:3], s[-3:])
    print(s[::-1][:4], s[100:], len(s))
    shipment_id, product = s.split(",")
    print(shipment_id, "|", product.upper())
    print("-".join(["a", "b", "c"]), "  x  ".strip() + "!")
    qty = 12500
    print(f"{product}: {qty:,} units, {qty / 3:.2f} per day")`, out: R`
    S n 1001 SHP Pen
    neP   20
    SHP-1001 | INSULIN PEN
    a-b-c x!
    Insulin Pen: 12,500 units, 4166.67 per day`, trace: false },
  steps: `<p>Index map for <code>s = "SHP-1001,Insulin Pen"</code> (length 20):</p>` + TABLE(['char', 'S', 'H', 'P', '-', '1', '0', '0', '1', ',', 'I', '…', 'P', 'e', 'n'], [['index', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '…', '17', '18', '19'], ['negative', '-20', '-19', '-18', '-17', '-16', '-15', '-14', '-13', '-12', '-11', '…', '-3', '-2', '-1']]) + `<p><code>s[4:8]</code> takes indexes 4, 5, 6, 7 → <code>1001</code>. <code>s[::-1][:4]</code> reverses first, then takes 4 characters → <code>neP </code> (with the space). <code>s[100:]</code> is an empty string, not an error. <code>print</code> still puts a separator space before and after that empty string, which is why the output shows three spaces before 20.</p>`,
  mistakes: ['Trying <code>s[0] = "X"</code>. Strings are immutable; build a new string.', 'Calling <code>list.join(",")</code>. It is <code>",".join(list)</code> and every item must be a string.', 'Forgetting that <code>split()</code> with no argument splits on any whitespace and drops empty pieces, while <code>split(" ")</code> keeps them.', 'Using <code>s.find(x)</code> without checking for -1.', 'Expecting <code>strip("abc")</code> to remove the word "abc"; it removes any of those characters from both ends.'],
  iq: { q: '<p>“Reverse a string in Python. Then reverse the order of words in a sentence.”</p>', a: '<p><code>s[::-1]</code> reverses characters. For words: <code>" ".join(s.split()[::-1])</code>. <code>split()</code> without arguments also collapses repeated spaces. Both are O(n) time and create new strings because strings are immutable.</p>' },
  task: { q: '<p>Write <code>is_valid_shipment_id(s)</code>: True only if the stripped string is exactly <code>SHP-</code> followed by 4 digits, like <code>SHP-1001</code>. Use string methods, not regular expressions.</p>', fn: 'is_valid_shipment_id',
    starter: 'def is_valid_shipment_id(s):\n    pass\n',
    tests: [T(['SHP-1001'], true), T([' SHP-0042 '], true), T(['SHP-101'], false), T(['shp-1001'], false), T(['SHP-10a1'], false), T(['SHP-10011'], false), T([''], false)],
    sol: R`
      def is_valid_shipment_id(s):
          s = s.strip()
          return len(s) == 8 and s.startswith("SHP-") and s[4:].isdigit()`,
    why: '<p>Length check first, then the prefix, then the slice after the prefix must be all digits. <code>"".isdigit()</code> is False, so an empty tail fails. Note: <code>isdigit()</code> also accepts some Unicode digits like "²"; production code would use <code>re.fullmatch(r"SHP-[0-9]{4}", s)</code>.</p>' },
  fu: { q: '<p>“How would you count the vowels in a string?”</p>', a: '<p><code>sum(1 for ch in s.lower() if ch in "aeiou")</code>. Membership in a string is a substring test, which works for single characters. For many lookups a set <code>{"a","e","i","o","u"}</code> is the clearer choice.</p>' },
  sum: ['Strings are immutable; slices return new strings.', '<code>s[start:stop:step]</code>; stop excluded; negatives count from the end.', '<code>s[::-1]</code> reverses; out-of-range slices are safe.', '<code>",".join(list_of_str)</code>; <code>split()</code> splits on whitespace.', '<code>==</code> compares content; f-strings for formatting.']
},
{
  id: 'py-functions', day: 1, subj: 'py', p: 'P0', min: 20, tags: ['py-functions'], title: 'Functions and return values',
  what: `<p><code>def name(params):</code> defines a function. There are no declared parameter or return types (type hints are optional and not enforced). A function without a <code>return</code> statement returns <code>None</code>. A function can return several values as a tuple.</p>`,
  why: `<p>Interview coding is “write a function that…”. Knowing that missing returns give <code>None</code>, and that you can return multiple values, prevents silent bugs.</p>`,
  where: `<p>Validation helpers like <code>clean_row(row)</code>, Lambda handlers <code>def handler(event, context)</code>, and reusable report functions.</p>`,
  inside: `<p><code>def</code> is a statement executed at run time: it creates a function object and binds it to a name. Functions are first-class objects; you can pass them to other functions (<code>sorted(items, key=len)</code>). Arguments are passed by <b>object reference</b> (“call by sharing”): the parameter is a new name for the same object. Rebinding the parameter does not affect the caller; mutating a mutable object does. Java behaves the same way for object references.</p>`,
  java: JP(R`
    static int[] minMax(int[] a) {
        int lo = a[0], hi = a[0];
        for (int x : a) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
        return new int[]{lo, hi};   // or a small record
    }
    int[] r = minMax(data);`, R`
    def min_max(a):
        lo = hi = a[0]
        for x in a:
            lo, hi = min(lo, x), max(hi, x)
        return lo, hi            # really returns a tuple

    lo, hi = min_max(data)       # tuple unpacking`) + `<p>Type hints exist (<code>def min_max(a: list[int]) -> tuple[int, int]:</code>) and help tools like mypy, but Python does not check them at run time.</p>`,
  ex: { code: R`
    def min_max(values):
        lo = hi = values[0]
        for v in values[1:]:
            if v < lo:
                lo = v
            if v > hi:
                hi = v
        return lo, hi

    def log(msg):
        print("LOG:", msg)

    low, high = min_max([7, 2, 9, 4])
    result = log("done")
    print(low, high, result)`, out: R`
    LOG: done
    2 9 None`, trace: true,
    notes: { 8: 'Returning two names actually builds one tuple <code>(lo, hi)</code>.', 13: 'The tuple is unpacked into two names in one assignment.', 14: '<code>log</code> has no return statement, so it returns <code>None</code>.' } },
  steps: `<p>The step-through shows a separate <b>Inside min_max()</b> frame appear and disappear. Local names never leak to the caller.</p>`,
  mistakes: ['Forgetting <code>return</code> and then using the result, which is <code>None</code>.', 'Printing inside the function instead of returning, when the question says “return”.', 'Assuming overloading works: a second <code>def</code> with the same name replaces the first. Use default parameters instead.', 'Calling a function before the <code>def</code> line has run in a script.', 'Returning inside a loop too early (only the first iteration runs).'],
  iq: { q: '<p>“Is Python pass-by-value or pass-by-reference?”</p>', a: '<p>Neither exactly: it is “pass by object reference”. The function receives a reference to the same object. If the function mutates a mutable object (<code>lst.append(1)</code>) the caller sees it. If it rebinds the parameter (<code>lst = []</code>) the caller does not. This is the same as passing object references in Java; the difference is that in Python everything, including ints, is an object (ints are immutable, so they behave like values).</p>' },
  task: { q: '<p>Write <code>stats(nums)</code> returning a tuple <code>(count, total, average)</code>. For an empty list return <code>(0, 0, None)</code>. Average should be a float.</p>', fn: 'stats', starter: 'def stats(nums):\n    pass\n',
    tests: [T([[2, 4, 6]], [3, 12, 4.0]), T([[]], [0, 0, null]), T([[5]], [1, 5, 5.0]), T([[1, 2]], [2, 3, 1.5])],
    sol: R`
      def stats(nums):
          if not nums:
              return 0, 0, None
          total = sum(nums)
          return len(nums), total, total / len(nums)`,
    why: '<p><code>if not nums</code> handles the empty list before dividing. <code>/</code> always gives a float. Returning three values builds a tuple (the tests compare it as a list).</p>' },
  fu: { q: '<p>“How do you make a parameter optional?”</p>', a: '<p>Give it a default: <code>def greet(name, greeting="Hello"):</code>. Defaults are evaluated once, when <code>def</code> runs, so never use a mutable default like <code>[]</code>. Day 2 covers this trap.</p>' },
  sum: ['No return → <code>None</code>.', 'Return several values as a tuple; unpack with <code>a, b = f()</code>.', 'Arguments are object references (call by sharing).', 'No overloading; use defaults or <code>*args</code>.', 'Functions are objects you can pass around.']
},
{
  id: 'py-lists', day: 1, subj: 'py', p: 'P0', min: 25, tags: ['py-lists'], title: 'Lists',
  what: `<p>A list is an ordered, mutable, growable sequence, the Python version of <code>ArrayList</code>. It can hold mixed types. Key methods: <code>append, extend, insert, pop, remove, sort, reverse, index, count</code>. Built-ins: <code>len, sorted, sum, min, max, in</code>.</p>`,
  why: `<p>Arrays in interview problems become lists in Python. Knowing which operations are O(1) and which are O(n) lets you state complexity confidently.</p>`,
  where: `<p>Collecting valid rows, holding a batch for insertion, and building a result to return from a function.</p>`,
  inside: `<p>CPython stores a list as a dynamic array of pointers to objects, like <code>ArrayList&lt;Object&gt;</code>. <code>append</code> and <code>pop()</code> from the end are amortised O(1). <code>insert(0, x)</code>, <code>pop(0)</code>, <code>remove(x)</code> and <code>x in lst</code> are O(n). Slicing <code>lst[a:b]</code> copies the references into a new list. <code>[[0] * 3] * 3</code> creates three references to the <b>same</b> inner list.</p>`,
  java: JP(R`
    List<Integer> a = new ArrayList<>(List.of(3, 1, 2));
    a.add(4);
    a.get(0);  a.set(0, 9);
    a.remove(a.size() - 1);
    Collections.sort(a);
    a.contains(2);
    a.size();`, R`
    a = [3, 1, 2]
    a.append(4)
    a[0];  a[0] = 9
    a.pop()
    a.sort()           # in place, returns None
    2 in a
    len(a)`),
  ex: { code: R`
    a = [3, 1, 2]
    a.append(4)
    a.extend([7, 5])
    print(a, len(a), a[-1], a[1:3])
    last = a.pop()
    print(last, a)
    b = sorted(a, reverse=True)
    r = a.sort()
    print(a, b, r)
    grid_bad = [[0] * 3] * 2
    grid_bad[0][0] = 1
    grid_ok = [[0] * 3 for _ in range(2)]
    grid_ok[0][0] = 1
    print(grid_bad, grid_ok)`, out: R`
    [3, 1, 2, 4, 7, 5] 6 5 [1, 2]
    5 [3, 1, 2, 4, 7]
    [1, 2, 3, 4, 7] [7, 4, 3, 2, 1] None
    [[1, 0, 0], [1, 0, 0]] [[1, 0, 0], [0, 0, 0]]`, trace: true,
    notes: { 8: '<code>sort()</code> sorts in place and returns <code>None</code>. <code>sorted()</code> returns a new list.', 10: 'Multiplying a list of lists copies references. Both rows are the SAME object. Watch the object tags.', 12: 'A comprehension creates a new inner list on each iteration.' } },
  steps: `<p>In the step-through, look at <code>grid_bad</code>: both rows show the same object tag, so changing one “row” changes both. <code>grid_ok</code> has two different tags.</p>`,
  mistakes: ['Writing <code>a = a.sort()</code>, which sets <code>a</code> to <code>None</code>.', 'Building a 2D grid with <code>[[0]*n]*m</code>.', 'Using <code>a.length</code> or <code>a.size()</code>; it is <code>len(a)</code>.', 'Using <code>pop(0)</code> in a loop as a queue (O(n) each); use <code>collections.deque</code>.', 'Confusing <code>append([1,2])</code> (adds one element, a list) with <code>extend([1,2])</code> (adds two).'],
  iq: { q: '<p>“What is the time complexity of <code>x in my_list</code> and how would you make lookups faster?”</p>', a: '<p>O(n): it scans every element. If I need many lookups I convert to a <code>set</code> (or <code>dict</code>) once, which gives average O(1) membership because it is a hash table, like <code>HashSet</code>.</p>' },
  task: { q: '<p>Write <code>rotate_right(nums, k)</code> returning a <b>new</b> list rotated right by k steps without modifying the input. <code>rotate_right([1,2,3,4,5], 2)</code> → <code>[4,5,1,2,3]</code>. k may be larger than the length; the list may be empty.</p>', fn: 'rotate_right', starter: 'def rotate_right(nums, k):\n    pass\n',
    tests: [T([[1, 2, 3, 4, 5], 2], [4, 5, 1, 2, 3]), T([[1, 2, 3], 3], [1, 2, 3]), T([[1, 2, 3], 7], [3, 1, 2]), T([[], 4], []), T([[9], 1], [9])],
    sol: R`
      def rotate_right(nums, k):
          if not nums:
              return []
          k %= len(nums)
          return nums[-k:] + nums[:-k] if k else nums[:]`,
    why: '<p><code>k %= len(nums)</code> handles k larger than the length. Slicing builds new lists, so the input is untouched. The <code>if k</code> guard matters: <code>nums[-0:]</code> is the whole list, which would double it.</p>' },
  fu: { q: '<p>“What is the difference between <code>a.sort()</code> and <code>sorted(a)</code>?”</p>', a: '<p><code>a.sort()</code> sorts the list in place and returns <code>None</code>; it only exists on lists. <code>sorted(a)</code> works on any iterable and returns a new list, leaving the original unchanged. Both are stable (Timsort) and accept <code>key=</code> and <code>reverse=</code>.</p>' },
  sum: ['List ≈ ArrayList: append/pop end O(1); insert/remove/in O(n).', '<code>sort()</code> in place returns None; <code>sorted()</code> returns new.', 'Slices copy (shallowly).', 'Never <code>[[0]*n]*m</code>; use a comprehension.', '<code>len(a)</code>, <code>x in a</code>, <code>a[-1]</code>.']
},
{
  id: 'py-tuples-sets', day: 1, subj: 'py', p: 'P0', min: 20, tags: ['py-tuples-sets'], title: 'Tuples and sets',
  what: `<p>A <b>tuple</b> is an ordered, immutable sequence: <code>(lat, lon)</code>. A <b>set</b> is an unordered collection of unique, hashable items with fast membership tests and set algebra (<code>|</code> union, <code>&amp;</code> intersection, <code>-</code> difference).</p>`,
  why: `<p>Tuples appear everywhere: multiple return values, dictionary keys, database rows from <code>cursor.fetchall()</code>. Sets solve deduplication and “seen before?” checks in O(1).</p>`,
  where: `<p>Rows from SQLite come back as tuples. A set of already-loaded shipment IDs prevents duplicate inserts. Comparing two ID lists for missing records is a set difference.</p>`,
  inside: `<p>A tuple is a fixed-size array of references; because it cannot change, it can be hashed if its items are hashable, so it can be a dict key or set member. A set is a hash table (like <code>HashSet</code>): membership is average O(1) and it uses <code>__hash__</code> and <code>__eq__</code>, like Java’s <code>hashCode</code>/<code>equals</code>. Lists cannot go into sets because they are mutable and unhashable. Sets do not keep insertion order. One-element tuples need a trailing comma: <code>(5,)</code>.</p>`,
  java: JP(R`
    Set<String> seen = new HashSet<>();
    if (!seen.add(id)) { /* duplicate */ }
    Set<String> both = new HashSet<>(a);
    both.retainAll(b);              // intersection
    record Point(int x, int y) {}  // immutable pair`, R`
    seen = set()
    if id in seen: ...             # duplicate
    seen.add(id)
    both = set(a) & set(b)         # intersection
    point = (3, 4)                 # immutable pair
    x, y = point                   # unpacking`),
  ex: { code: R`
    point = (3, 4)
    x, y = point
    single = (5,)
    not_tuple = (5)
    print(x + y, type(single).__name__, type(not_tuple).__name__)
    a, b = 1, 2
    a, b = b, a
    print(a, b)
    loaded = {"SHP-1", "SHP-2", "SHP-3"}
    incoming = ["SHP-2", "SHP-4", "SHP-4", "SHP-5"]
    print(sorted(set(incoming) - loaded))
    print(sorted(loaded & set(incoming)), len(set(incoming)))
    first, *rest = [10, 20, 30, 40]
    print(first, rest)`, out: R`
    7 tuple int
    2 1
    ['SHP-4', 'SHP-5']
    ['SHP-2'] 3
    10 [20, 30, 40]`, trace: false },
  steps: TABLE(['Line', 'What happens'], [['<code>x, y = point</code>', 'Unpacking: the tuple’s two items are assigned to two names.'], ['<code>(5,)</code> vs <code>(5)</code>', 'The comma makes the tuple; parentheses alone are just grouping.'], ['<code>a, b = b, a</code>', 'The right side builds the tuple (2, 1) first, then unpacks. No temp variable.'], ['<code>set(incoming) - loaded</code>', 'IDs not yet loaded: {SHP-4, SHP-5}. Sorted for stable output because sets are unordered.'], ['<code>first, *rest = …</code>', 'Starred unpacking collects the remainder into a list.']]),
  mistakes: ['Writing <code>(5)</code> for a one-item tuple.', 'Expecting a set to keep order; sort or use a dict if order matters.', 'Creating an empty set with <code>{}</code>, which is an empty dict. Use <code>set()</code>.', 'Putting lists inside a set (TypeError: unhashable). Convert inner lists to tuples.', 'Trying to modify a tuple item; build a new tuple instead.'],
  iq: { q: '<p>“When would you use a tuple instead of a list?”</p>', a: '<p>When the data is a fixed record that should not change, such as coordinates or a database row, or when I need it to be hashable for use as a dict key or set member. Lists are for collections that grow or change. Tuples also signal intent to readers.</p>' },
  task: { q: '<p>Write <code>missing_ids(expected, received)</code> returning a sorted list of IDs that are in <code>expected</code> but not in <code>received</code>. Both inputs are lists and may contain duplicates.</p>', fn: 'missing_ids', starter: 'def missing_ids(expected, received):\n    pass\n',
    tests: [T([['A', 'B', 'C'], ['B']], ['A', 'C']), T([['A', 'A', 'B'], ['A', 'B', 'B']], []), T([[], ['X']], []), T([['C', 'B', 'A'], []], ['A', 'B', 'C'])],
    sol: R`
      def missing_ids(expected, received):
          return sorted(set(expected) - set(received))`,
    why: '<p>Converting both lists to sets removes duplicates and makes the difference O(n + m). <code>sorted</code> returns a list in a predictable order.</p>' },
  fu: { q: '<p>“Can a tuple contain a list? Is that tuple hashable?”</p>', a: '<p>Yes, a tuple can contain a list, and the list inside can still be mutated. But such a tuple is not hashable, because hashing a tuple hashes every item and a list has no hash. <code>hash((1, [2]))</code> raises TypeError.</p>' },
  sum: ['Tuple: ordered, immutable, hashable if its items are.', '<code>(5,)</code> needs the comma.', 'Set: unique items, O(1) membership, no order.', '<code>set()</code> is empty set; <code>{}</code> is empty dict.', 'Unpacking: <code>a, b = b, a</code>, <code>first, *rest = seq</code>.']
},
{
  id: 'py-dicts', day: 1, subj: 'py', p: 'P0', min: 25, tags: ['py-dicts'], title: 'Dictionaries',
  what: `<p>A dict maps unique, hashable keys to values, like <code>HashMap</code>. Since Python 3.7 dicts preserve insertion order. Access with <code>d[key]</code> (KeyError if missing) or <code>d.get(key, default)</code>. Loop with <code>for k, v in d.items():</code>.</p>`,
  why: `<p>Most “easy/medium” data problems are dictionary problems: counting, grouping, indexing records by ID. JSON objects load into dicts, and so do CSV rows via <code>csv.DictReader</code>.</p>`,
  where: `<p>A product-name-to-ID lookup, counting rejected rows by reason, grouping shipments by location, and Lambda <code>event</code> payloads (which are dicts).</p>`,
  inside: `<p>A dict is a hash table. Average O(1) for get, set and delete. CPython keeps a compact array of entries in insertion order plus a sparse index table, which is why iteration order is predictable. Keys must be hashable (str, int, tuple of hashables). Changing a dict’s size while iterating over it raises <code>RuntimeError</code>.</p>`,
  java: JP(R`
    Map<String, Integer> stock = new HashMap<>();
    stock.put("pen", 3);
    int q = stock.getOrDefault("vial", 0);
    stock.merge("pen", 1, Integer::sum);
    for (Map.Entry<String,Integer> e : stock.entrySet()) {
        System.out.println(e.getKey() + "=" + e.getValue());
    }`, R`
    stock = {}
    stock["pen"] = 3
    q = stock.get("vial", 0)
    stock["pen"] = stock.get("pen", 0) + 1
    for name, qty in stock.items():
        print(f"{name}={qty}")`),
  ex: { code: R`
    stock = {"pen": 3, "vial": 0}
    stock["tablet"] = 10
    print(stock.get("syringe"), stock.get("syringe", 0), "pen" in stock)
    counts = {}
    for loc in ["Pune", "Delhi", "Pune", "Pune"]:
        counts[loc] = counts.get(loc, 0) + 1
    print(counts)
    for name, qty in stock.items():
        if qty == 0:
            print("out of stock:", name)
    print(list(stock.keys()), sum(stock.values()))
    removed = stock.pop("vial")
    print(removed, stock)
    try:
        print(stock["syringe"])
    except KeyError as e:
        print("KeyError:", e)`, out: R`
    None 0 True
    {'Pune': 3, 'Delhi': 1}
    out of stock: vial
    ['pen', 'vial', 'tablet'] 13
    0 {'pen': 3, 'tablet': 10}
    KeyError: 'syringe'`, trace: true,
    notes: { 6: '<code>counts.get(loc, 0) + 1</code> reads the current count (0 if new) and writes it back. This is the core counting idiom.' } },
  steps: `<p>Watch <code>counts</code> grow in the objects panel during the loop on lines 5–6.</p>`,
  mistakes: ['Using <code>d[key]</code> for a key that may be missing. Use <code>get</code> or check <code>in</code>.', 'Deleting keys while looping over <code>d</code>; loop over <code>list(d)</code> instead.', 'Using a list as a key (unhashable).', 'Writing <code>for k in d.items()</code> and then treating <code>k</code> as a key; it is a (key, value) tuple.', 'Assuming <code>d.keys()</code> returns a list; it is a live view. Wrap it in <code>list()</code> for indexing.'],
  iq: { q: '<p>“How does a Python dict compare to a Java HashMap?”</p>', a: '<p>Both are hash tables with average O(1) get and put and both need keys with consistent hash and equality. Differences: a Python dict preserves insertion order (like <code>LinkedHashMap</code>), uses <code>[]</code> syntax, raises <code>KeyError</code> for missing keys instead of returning null, and its keys must be immutable/hashable values.</p>' },
  task: { q: '<p>Write <code>index_by_id(rows)</code>. Each row is a dict with an <code>"id"</code> key. Return a dict mapping id → row. If an id repeats, keep the <b>first</b> row.</p>', fn: 'index_by_id', starter: 'def index_by_id(rows):\n    pass\n',
    tests: [T([[{ id: 'a', q: 1 }, { id: 'b', q: 2 }]], { a: { id: 'a', q: 1 }, b: { id: 'b', q: 2 } }), T([[{ id: 'a', q: 1 }, { id: 'a', q: 9 }]], { a: { id: 'a', q: 1 } }), T([[]], {})],
    sol: R`
      def index_by_id(rows):
          result = {}
          for row in rows:
              if row["id"] not in result:
                  result[row["id"]] = row
          return result`,
    why: '<p>The membership check keeps the first occurrence. A dict comprehension <code>{r["id"]: r for r in rows}</code> would keep the <i>last</i> occurrence, because later assignments overwrite earlier ones. Interviewers like asking which one you need.</p>' },
  fu: { q: '<p>“How would you invert a dict (values become keys)?”</p>', a: '<p><code>{v: k for k, v in d.items()}</code>, if values are unique and hashable. If values repeat, group instead: build a dict of lists with <code>setdefault</code> or <code>defaultdict(list)</code>.</p>' },
  sum: ['dict ≈ HashMap, but keeps insertion order.', '<code>d.get(k, default)</code> avoids KeyError.', '<code>for k, v in d.items()</code>.', 'Counting idiom: <code>d[k] = d.get(k, 0) + 1</code>.', 'Keys must be hashable; never change size while iterating.']
},
{
  id: 'py-comprehensions', day: 1, subj: 'py', p: 'P0', min: 20, tags: ['py-comprehensions'], title: 'Comprehensions',
  what: `<p>A comprehension builds a list, set or dict from an iterable in one expression: <code>[f(x) for x in items if cond(x)]</code>, <code>{x for x in items}</code>, <code>{k: v for k, v in pairs}</code>. A generator expression uses parentheses and produces items lazily.</p>`,
  why: `<p>It is the idiomatic replacement for Java streams’ <code>map/filter/collect</code>. Interviewers notice when a Java developer writes Pythonic code.</p>`,
  where: `<p>Cleaning a column (<code>[s.strip() for s in names]</code>), filtering valid rows, building lookup dicts from query results.</p>`,
  inside: `<p>A list comprehension runs like a <code>for</code> loop that appends, but in its own scope, so the loop variable does not leak. Read it left to right as: “give me <i>expression</i> for each <i>item</i> in <i>iterable</i> if <i>condition</i>”. Nested <code>for</code> clauses run in the same order as nested loops. <code>sum(x for x in nums)</code> uses a generator: no temporary list is built.</p>`,
  java: JP(R`
    List<String> names = rows.stream()
        .filter(r -> r.qty() > 0)
        .map(r -> r.name().trim())
        .collect(Collectors.toList());
    Map<String, Integer> byId = rows.stream()
        .collect(Collectors.toMap(Row::id, Row::qty));`, R`
    names = [r["name"].strip() for r in rows if r["qty"] > 0]

    by_id = {r["id"]: r["qty"] for r in rows}`),
  ex: { code: R`
    nums = [3, -1, 4, -1, 5, 9]
    squares = [n * n for n in nums if n > 0]
    unique = {abs(n) for n in nums}
    labels = ["even" if n % 2 == 0 else "odd" for n in nums[:3]]
    pairs = [(r, c) for r in range(2) for c in range(3) if r != c]
    lengths = {w: len(w) for w in ["pen", "vial"]}
    print(squares)
    print(sorted(unique))
    print(labels)
    print(pairs)
    print(lengths, sum(n for n in nums if n < 0))`, out: R`
    [9, 16, 25, 81]
    [1, 3, 4, 5, 9]
    ['odd', 'odd', 'even']
    [(0, 1), (0, 2), (1, 0), (1, 2)]
    {'pen': 3, 'vial': 4} -2`, trace: false },
  steps: `<p>Rewrite of line 5 as loops (same order):</p>` + PY`
    pairs = []
    for r in range(2):
        for c in range(3):
            if r != c:
                pairs.append((r, c))` + `<p>Note the two positions for conditions: <code>if</code> at the end filters items; <code>a if cond else b</code> at the start chooses a value for every item.</p>`,
  mistakes: ['Putting <code>else</code> in the filter position: <code>[x for x in a if x else 0]</code> is a SyntaxError. Move the conditional expression to the front.', 'Writing huge nested comprehensions nobody can read. Use a loop when it gets long.', 'Using a list comprehension only for side effects (<code>[print(x) for x in a]</code>).', 'Forgetting that <code>{}</code> with <code>k: v</code> is a dict and without is a set.', 'Building a full list inside <code>sum([...])</code> when a generator works.'],
  iq: { q: '<p>“Flatten <code>[[1,2],[3],[4,5]]</code> with a comprehension.”</p>', a: '<p><code>[x for row in matrix for x in row]</code>. The outer loop comes first, exactly like nested for loops. For arbitrary nesting depth you need recursion (see Python problem “Flatten a nested list”).</p>' },
  task: { q: '<p>Write <code>clean_names(names)</code>: strip spaces, drop empty strings, title-case the rest, and remove duplicates while keeping first-seen order. Use comprehensions where they help.</p>', fn: 'clean_names', starter: 'def clean_names(names):\n    pass\n',
    tests: [T([['  pune', 'Delhi ', 'PUNE', '', '  ']], ['Pune', 'Delhi']), T([[]], []), T([['a', 'b', 'A']], ['A', 'B'])],
    sol: R`
      def clean_names(names):
          cleaned = [n.strip().title() for n in names if n.strip()]
          return list(dict.fromkeys(cleaned))`,
    why: '<p>The comprehension strips, filters blanks and title-cases. <code>dict.fromkeys</code> keeps the first occurrence of each key in insertion order, so converting back to a list is an order-preserving dedupe. A set would lose the order.</p>' },
  fu: { q: '<p>“What is the difference between <code>[x*2 for x in a]</code> and <code>(x*2 for x in a)</code>?”</p>', a: '<p>The first builds the whole list in memory immediately. The second is a generator: it produces values one at a time when iterated and can be consumed only once. Use generators for large data or when passing straight into <code>sum</code>, <code>max</code>, <code>any</code>.</p>' },
  sum: ['<code>[expr for x in it if cond]</code>.', 'Value choice goes in front: <code>a if c else b</code>.', 'Set <code>{x ...}</code>, dict <code>{k: v ...}</code>.', 'Nested fors read left to right like loops.', 'Generators <code>( ... )</code> are lazy and single-use.']
},
{
  id: 'py-patterns', day: 1, subj: 'py', p: 'P0', min: 25, tags: ['py-patterns'], title: 'Basic problem-solving patterns',
  what: `<p>Five patterns solve most warm-up questions: <b>accumulate</b> (running total/min/max), <b>count with a dict</b>, <b>seen-set</b> (have I met this before?), <b>two passes</b> (count first, then decide), and <b>build a new result</b> instead of mutating the input.</p>`,
  why: `<p>Recognising the pattern quickly is what lets you code independently under time pressure instead of freezing. It also helps you explain your approach before writing code, which interviewers expect.</p>`,
  where: `<p>Detecting duplicate shipment IDs (seen-set), totals per product (count/accumulate), first unique error code (two passes).</p>`,
  inside: `<p>Each pattern trades memory for speed. A seen-set turns a nested O(n²) search into O(n) with O(n) extra space because set membership is O(1) on average. Two passes are still O(n): 2n operations is linear. Building a new result avoids the class of bugs where earlier iterations change data later iterations read, which is exactly the array-mutation bug in Special Exercise 1.</p>`,
  java: JP(R`
    Set<Integer> seen = new HashSet<>();
    for (int x : nums) {
        if (!seen.add(x)) return x;   // first duplicate
    }
    return -1;`, R`
    seen = set()
    for x in nums:
        if x in seen:
            return x                  # first duplicate
        seen.add(x)
    return None`),
  ex: { code: R`
    def first_duplicate(nums):
        seen = set()
        for x in nums:
            if x in seen:
                return x
            seen.add(x)
        return None

    def first_unique(s):
        counts = {}
        for ch in s:
            counts[ch] = counts.get(ch, 0) + 1
        for ch in s:
            if counts[ch] == 1:
                return ch
        return None

    print(first_duplicate([3, 1, 4, 1, 5, 3]))
    print(first_unique("aabcbd"))`, out: R`
    1
    c`, trace: true,
    notes: { 4: 'The membership test is O(1) on average because <code>seen</code> is a hash set.', 13: 'Second pass: walk the original order and return the first character whose count is 1.' } },
  steps: `<p>The tracer shows <code>seen</code> growing until 1 is met the second time. In <code>first_unique</code>, the first loop fills <code>counts</code>; the second loop reads it.</p>`,
  visual: TABLE(['Signal in the question', 'Pattern', 'Typical complexity'], [['“first / any duplicate”', 'seen-set', 'O(n) time, O(n) space'], ['“how many of each”', 'dict counting / Counter', 'O(n)'], ['“first unique / non-repeating”', 'count, then second pass', 'O(n)'], ['“pair that sums to target”', 'dict of value → index', 'O(n)'], ['“sorted input, pairs”', 'two pointers', 'O(n), O(1) space'], ['“try each option”', 'loop over options on a COPY, or compute the delta', 'O(n²) brute / O(n) optimised']]),
  mistakes: ['Jumping into code before saying the approach out loud.', 'Nested loops (O(n²)) where a set or dict gives O(n).', 'Mutating the input while trying options.', 'Forgetting the “not found” return value.', 'Not testing the empty input and the single-element input.'],
  iq: { q: '<p>“Find whether any two numbers in a list add up to a target. What is your approach and its complexity?”</p>', a: '<p>Brute force checks every pair: O(n²). Better: one pass with a set of numbers seen so far; for each <code>x</code>, if <code>target - x</code> is in the set, a pair exists. O(n) time, O(n) space. If the list is already sorted, two pointers from both ends give O(n) time and O(1) space.</p>' },
  task: { q: '<p>Write <code>has_pair_with_sum(nums, target)</code> returning True if two <b>different positions</b> add up to target. Use the seen-set pattern.</p>', fn: 'has_pair_with_sum', starter: 'def has_pair_with_sum(nums, target):\n    pass\n',
    tests: [T([[8, 3, 5, 1], 6], true), T([[3], 6], false), T([[3, 3], 6], true), T([[], 0], false), T([[1, 2, 4], 8], false), T([[-2, 7, 11], 5], true)],
    sol: R`
      def has_pair_with_sum(nums, target):
          seen = set()
          for x in nums:
              if target - x in seen:
                  return True
              seen.add(x)
          return False`,
    why: '<p>Checking before adding guarantees the two numbers come from different positions, which is why <code>[3]</code> with target 6 is False but <code>[3, 3]</code> is True.</p>' },
  fu: { q: '<p>“Now return the indexes of the pair.”</p>', a: '<p>Store a dict of value → index instead of a set. When <code>target - x</code> is found, return <code>[seen[target - x], i]</code>. That is the classic Two Sum (Python problem 4).</p>' },
  sum: ['Say the pattern and complexity before coding.', 'seen-set for duplicates/pairs; dict for counts/indexes.', 'Two passes are still O(n).', 'Do not mutate input while trying options.', 'Always test empty and single-element inputs.']
},
{
  id: 'sql-select', day: 1, subj: 'sql', p: 'P0', min: 20, tags: ['sql-basics', 'sql-order'], title: 'SELECT, WHERE, DISTINCT, ORDER BY, LIMIT',
  what: `<p><code>SELECT</code> chooses columns, <code>FROM</code> the table, <code>WHERE</code> filters rows, <code>DISTINCT</code> removes duplicate result rows, <code>ORDER BY</code> sorts, <code>LIMIT</code> (SQLite, PostgreSQL, MySQL) or <code>FETCH FIRST n ROWS ONLY</code> (Oracle 12c+, SQL standard) or <code>TOP n</code> (SQL Server) restricts the count.</p>`,
  why: `<p>You have taught this, but the goal now is speed in a blank editor: write correct filters without hesitation and know the dialect differences when the interviewer’s database is unknown.</p>`,
  where: `<p>Pulling shipments for one site, listing distinct product names for a dropdown, finding the 10 most recent orders.</p>`,
  inside: `<p>Logically, the database builds the rows from <code>FROM</code>, filters with <code>WHERE</code>, computes the <code>SELECT</code> list, removes duplicates for <code>DISTINCT</code>, sorts for <code>ORDER BY</code>, then applies <code>LIMIT</code>. Without <code>ORDER BY</code> the row order is <b>not guaranteed</b>. <code>DISTINCT</code> applies to the whole selected row, not one column. In SQLite, string comparison with <code>=</code> is case-sensitive by default; <code>LIKE</code> is case-insensitive for ASCII letters.</p>`,
  java: `<p>In Java you sent these strings through JDBC. Think of <code>WHERE</code> as the predicate in <code>stream().filter()</code>, <code>SELECT</code> as <code>map()</code>, <code>DISTINCT</code> as <code>distinct()</code>, <code>ORDER BY</code> as <code>sorted(comparator)</code> and <code>LIMIT</code> as <code>limit(n)</code>. The database does the work close to the data instead of in application memory.</p>`,
  ex: { sql: R`
    SELECT name, salary, hire_date
    FROM employees
    WHERE dept_id = 2
      AND salary >= 100000
    ORDER BY salary DESC, name ASC
    LIMIT 3;`, db: 'hr', note: 'Live query on the course database. Edit and press Run. Ben and Chen tie on salary, so <code>name ASC</code> decides their order.' },
  steps: OL(['FROM employees: all 12 rows.', 'WHERE dept_id = 2 AND salary ≥ 100000: Asha, Ben, Chen remain (Divya earns 95000).', 'SELECT keeps name, salary, hire_date.', 'ORDER BY salary DESC, then name ASC breaks the Ben/Chen tie.', 'LIMIT 3 keeps the first three rows.']),
  visual: SQLRUN('hr', R`
    -- DISTINCT applies to the whole row: compare these two
    SELECT DISTINCT dept_id FROM employees ORDER BY dept_id;`, { title: 'Try: DISTINCT on one column (note the NULL group)' }) + SQLRUN('hr', R`
    SELECT DISTINCT dept_id, salary FROM employees ORDER BY dept_id, salary;`, { title: 'DISTINCT on two columns keeps more rows' }),
  mistakes: ['Relying on the natural order of rows without ORDER BY.', 'Writing <code>WHERE dept_id = NULL</code>; it never matches. Use <code>IS NULL</code>.', 'Thinking <code>DISTINCT name, salary</code> makes only name distinct.', 'Mixing <code>AND</code>/<code>OR</code> without parentheses: AND binds tighter.', 'Using <code>LIMIT</code> on Oracle or SQL Server, which use other syntax.'],
  iq: { q: '<p>“How do you get the top 3 highest-paid employees, and what changes on Oracle and SQL Server?”</p>', a: '<p><code>SELECT ... ORDER BY salary DESC LIMIT 3</code> in SQLite, MySQL and PostgreSQL. Oracle 12c+ and the SQL standard: <code>FETCH FIRST 3 ROWS ONLY</code>. SQL Server: <code>SELECT TOP 3 ...</code>. Then I ask whether ties should be included, because plain LIMIT cuts ties arbitrarily; with ties I would use <code>DENSE_RANK()</code>.</p>' },
  task: { kind: 'sql', db: 'hr', q: '<p>List the <b>name and city</b> of customers who signed up in <b>2026</b>, newest first. Dates are stored as ISO text <code>YYYY-MM-DD</code>.</p>', ordered: true,
    sol: R`
      SELECT name, city
      FROM customers
      WHERE signup_date >= '2026-01-01'
        AND signup_date <  '2027-01-01'
      ORDER BY signup_date DESC;`,
    why: '<p>ISO date text sorts and compares correctly as strings. A half-open range (<code>&gt;=</code> start, <code>&lt;</code> next start) is safer than <code>BETWEEN</code> when timestamps include times, and it lets the database use an index, unlike wrapping the column in a function.</p>' },
  fu: { q: `<p>“Is <code>WHERE strftime('%Y', signup_date) = '2026'</code> also correct? Why might you avoid it?”</p>`, a: '<p>It returns the same rows, but applying a function to the column usually stops the database from using an index on that column, so on large tables it forces a full scan. A range on the raw column is “sargable” and can use the index.</p>' },
  sum: ['No ORDER BY → no guaranteed order.', 'DISTINCT applies to the entire selected row.', 'NULL needs IS NULL.', 'LIMIT / FETCH FIRST / TOP depend on the database.', 'Prefer ranges over functions on columns.']
},
{
  id: 'sql-null', day: 1, subj: 'sql', p: 'P0', min: 20, tags: ['sql-null'], title: 'NULL handling and three-valued logic',
  what: `<p><code>NULL</code> means “unknown or missing”, not zero and not an empty string. Any comparison with NULL (<code>=</code>, <code>&lt;&gt;</code>, <code>&gt;</code>) gives <b>UNKNOWN</b>, and <code>WHERE</code> keeps only rows that are TRUE. Test with <code>IS NULL</code> / <code>IS NOT NULL</code> and replace with <code>COALESCE(x, default)</code>.</p>`,
  why: `<p>NULL causes the most wrong answers in SQL interviews: missing rows after filters, wrong averages, empty results from <code>NOT IN</code>. It is also the reason the LEFT JOIN trap (Special Exercise 2) exists.</p>`,
  where: `<p>Optional columns like bonus, end date or manager; outer join results; reporting “not yet shipped” items.</p>`,
  inside: `<p>SQL uses three truth values. <code>NULL = NULL</code> is UNKNOWN. <code>NOT UNKNOWN</code> is still UNKNOWN. Aggregates skip NULLs: <code>COUNT(col)</code> counts non-null values, <code>COUNT(*)</code> counts rows, <code>AVG(col)</code> divides by the non-null count. <code>x NOT IN (1, NULL)</code> is never TRUE, because <code>x &lt;&gt; NULL</code> is UNKNOWN. Sorting places NULLs first in ascending order in SQLite, MySQL and SQL Server, and last in Oracle and PostgreSQL (use <code>NULLS FIRST/LAST</code> where supported).</p>`,
  java: `<p>Java has two-valued booleans and <code>null == null</code> is true. SQL is different: <code>NULL = NULL</code> is UNKNOWN. When you read a NULL through JDBC you call <code>rs.getInt()</code> and get 0, so you must call <code>rs.wasNull()</code>. In Python’s sqlite3, NULL arrives as <code>None</code>, which is clearer.</p>`,
  ex: { sql: R`
    SELECT COUNT(*)                         AS all_rows,
           COUNT(bonus)                     AS with_bonus,
           SUM(bonus)                       AS total_bonus,
           AVG(bonus)                       AS avg_ignoring_null,
           ROUND(AVG(COALESCE(bonus, 0)), 2) AS avg_null_as_zero
    FROM employees;`, db: 'hr', note: 'Four employees have NULL bonus, and Jai has a real 0. Compare the two averages.' },
  steps: OL(['12 rows in total: <code>COUNT(*) = 12</code>.', 'Only 8 rows have a non-null bonus: <code>COUNT(bonus) = 8</code>.', 'SUM skips NULLs: 74000.', 'AVG = 74000 / 8 = 9250 (NULLs excluded from the divisor).', 'Treating NULL as 0 changes the meaning: 74000 / 12 = 6166.67. Which one is right is a business question, so ask.']),
  visual: SQLRUN('hr', R`
    -- Predict the row counts before running each line separately
    SELECT 'bonus = NULL'     AS test, COUNT(*) AS matched FROM employees WHERE bonus = NULL
    UNION ALL
    SELECT 'bonus IS NULL',  COUNT(*) FROM employees WHERE bonus IS NULL
    UNION ALL
    SELECT 'bonus <> 0',     COUNT(*) FROM employees WHERE bonus <> 0
    UNION ALL
    SELECT 'NOT IN (0, NULL)', COUNT(*) FROM employees WHERE bonus NOT IN (0, NULL);`, { title: 'Three-valued logic in action' }),
  mistakes: ['<code>WHERE col = NULL</code> (always UNKNOWN).', 'Expecting <code>WHERE bonus &lt;&gt; 0</code> to include NULL bonuses.', '<code>NOT IN (subquery)</code> where the subquery can return NULL; use <code>NOT EXISTS</code>.', 'Using <code>COUNT(col)</code> when you meant <code>COUNT(*)</code>.', 'Forgetting that string concatenation with NULL gives NULL in most databases (Oracle treats empty string as NULL).'],
  iq: { q: '<p>“What is the difference between <code>COUNT(*)</code>, <code>COUNT(column)</code> and <code>COUNT(DISTINCT column)</code>?”</p>', a: '<p><code>COUNT(*)</code> counts rows. <code>COUNT(column)</code> counts rows where that column is not NULL. <code>COUNT(DISTINCT column)</code> counts different non-null values. On our table: 12, 8, and 8 distinct bonus values (20000, 10000, 5000, 15000, 3000, 12000, 0, 9000).</p>' },
  task: { kind: 'sql', db: 'hr', q: `<p>Show every employee’s <b>name</b> and a column <b>bonus_label</b>: the bonus as a number, or the text <code>'pending'</code> when it is NULL. Keep Jai’s real 0 as 0. Order by name.</p>`, ordered: true,
    sol: R`
      SELECT name, COALESCE(CAST(bonus AS TEXT), 'pending') AS bonus_label
      FROM employees
      ORDER BY name;`,
    why: '<p><code>COALESCE</code> returns its first non-null argument. Casting to text keeps the column type consistent (strict databases like PostgreSQL require both branches to have the same type). A <code>CASE WHEN bonus IS NULL THEN ... ELSE ... END</code> is equally correct. Note the checker compares values, so 0 must stay 0, not become “pending”.</p>' },
  fu: { q: '<p>“Why can <code>WHERE x NOT IN (SELECT y FROM t)</code> return no rows at all?”</p>', a: '<p>If any <code>y</code> is NULL, then for every x the test includes <code>x &lt;&gt; NULL</code>, which is UNKNOWN, so the whole <code>NOT IN</code> is never TRUE. <code>NOT EXISTS (SELECT 1 FROM t WHERE t.y = x)</code> does not have this problem, or filter <code>WHERE y IS NOT NULL</code> inside the subquery.</p>' },
  sum: ['NULL = unknown; comparisons give UNKNOWN; WHERE keeps only TRUE.', 'IS NULL / IS NOT NULL / COALESCE.', 'Aggregates skip NULLs; COUNT(*) does not.', 'NOT IN + NULL = empty result. Prefer NOT EXISTS.', 'NULL sort position differs by database.']
},
{
  id: 'sql-group', day: 1, subj: 'sql', p: 'P0', min: 25, tags: ['sql-aggregates'], title: 'Aggregate functions, GROUP BY and HAVING',
  what: `<p><code>GROUP BY</code> collapses rows that share the same values into one row per group, and aggregate functions (<code>COUNT, SUM, AVG, MIN, MAX</code>) summarise each group. <code>WHERE</code> filters rows <b>before</b> grouping; <code>HAVING</code> filters groups <b>after</b> grouping.</p>`,
  why: `<p>Department-wise analysis, duplicates detection and “customers with more than N orders” are standard interview questions, and all of them are GROUP BY plus HAVING.</p>`,
  where: `<p>Total quantity per product, rejected rows per reason code, monthly revenue per site in the mini-project reports.</p>`,
  inside: `<p>The engine builds groups (often by sorting or hashing on the group key), then computes one value per aggregate per group. Every selected column must be either in <code>GROUP BY</code> or inside an aggregate. SQLite and MySQL (without ONLY_FULL_GROUP_BY) allow “bare” columns and return a value from an arbitrary row; PostgreSQL, Oracle and SQL Server reject the query. Write the strict form. NULL group keys form one group.</p>`,
  java: `<p>The closest Java is <code>Collectors.groupingBy(Employee::dept, Collectors.averagingInt(Employee::salary))</code>. HAVING is like filtering the resulting map’s entries. In Python you will do the same with a dict (Day 2, <code>defaultdict</code>).</p>`,
  ex: { sql: R`
    SELECT dept_id,
           COUNT(*)            AS headcount,
           SUM(salary)         AS payroll,
           ROUND(AVG(salary))  AS avg_salary,
           MAX(salary)         AS top_salary
    FROM employees
    WHERE hire_date < '2024-01-01'
    GROUP BY dept_id
    HAVING COUNT(*) >= 2
    ORDER BY payroll DESC;`, db: 'hr', note: 'WHERE removes Jai (2024) and Liam (2025) before grouping. HAVING then removes departments with fewer than 2 remaining people.' },
  steps: OL(['FROM employees: 12 rows.', 'WHERE hire_date &lt; 2024-01-01 removes Jai and Liam: 10 rows.', 'GROUP BY dept_id: groups 1 (3 people), 2 (4), 3 (2), 4 (1).', 'Aggregates computed per group.', 'HAVING COUNT(*) ≥ 2 removes department 4.', 'ORDER BY payroll DESC.']),
  visual: WIDGET('stages', 'groupby'),
  mistakes: ['Putting an aggregate in WHERE (<code>WHERE COUNT(*) &gt; 1</code>). Use HAVING.', 'Selecting a column that is neither grouped nor aggregated.', 'Using HAVING for row filters that belong in WHERE (works, but slower and unclear).', 'Forgetting that AVG of integers may be a decimal; round explicitly.', 'Expecting groups with zero rows to appear; use a LEFT JOIN from the parent table (Day 2).'],
  iq: { q: '<p>“What is the difference between WHERE and HAVING?”</p>', a: '<p>WHERE filters individual rows before grouping and cannot use aggregates. HAVING filters whole groups after aggregation and can use aggregates. Example: <code>WHERE status = \'SHIPPED\'</code> keeps shipped orders; <code>HAVING SUM(amount) &gt; 1000</code> keeps customers whose shipped total exceeds 1000.</p>' },
  task: { kind: 'sql', db: 'hr', q: '<p>For <b>SHIPPED</b> orders only, show <b>customer_id</b>, <b>orders</b> (count) and <b>total</b> (sum of amount) for customers whose shipped total is <b>at least 2000</b>. Highest total first.</p>', ordered: true,
    sol: R`
      SELECT customer_id, COUNT(*) AS orders, SUM(amount) AS total
      FROM orders
      WHERE status = 'SHIPPED'
      GROUP BY customer_id
      HAVING SUM(amount) >= 2000
      ORDER BY total DESC;`,
    why: '<p>The status filter is a row filter (WHERE). The threshold is on an aggregate (HAVING). CareFirst has 2700 shipped (2000 + 700), Apollo 2000 (1200 + 800). BlueCross has 950 and is removed by HAVING.</p>' },
  fu: { q: '<p>“Can you use a column alias like <code>total</code> in HAVING?”</p>', a: '<p>It depends on the database. SQLite and MySQL allow it; PostgreSQL, Oracle and SQL Server do not, because HAVING is logically evaluated before SELECT. The portable form repeats the expression: <code>HAVING SUM(amount) &gt;= 2000</code>. ORDER BY can use the alias everywhere because it runs after SELECT.</p>' },
  sum: ['WHERE = rows before grouping; HAVING = groups after.', 'Selected columns: grouped or aggregated.', 'COUNT(*), SUM, AVG, MIN, MAX skip NULLs (except COUNT(*)).', 'Aliases in HAVING are not portable.', 'Empty groups need an outer join.']
},
{
  id: 'aws-intro', day: 1, subj: 'aws', p: 'P0', min: 15, tags: ['aws-cloud', 'aws-regions'], title: 'Cloud computing, Regions and Availability Zones',
  what: `<p>Cloud computing means renting computing resources (servers, storage, databases) over the internet, on demand, and paying for what you use. AWS runs its infrastructure in <b>Regions</b> (separate geographic areas such as <code>ap-south-1</code> Mumbai or <code>us-east-1</code> N. Virginia). Each Region has multiple isolated <b>Availability Zones</b> (AZs), each made of one or more data centres with their own power and networking.</p>`,
  why: `<p>A pharma client’s data and applications run in specific Regions for latency, cost and regulatory reasons, and teams deploy across several AZs so one data-centre failure does not take the system down. Interviewers ask this as the first AWS question.</p>`,
  where: `<p>Choosing a Region close to users or required by data-residency rules; running a database with a standby in a second AZ; spreading servers across AZs behind a load balancer.</p>`,
  inside: `<p>According to the AWS documentation, Regions are designed to be isolated from each other, and AWS does not automatically replicate your resources across Regions. AZs inside a Region are connected with low-latency, redundant networking, and because they are physically separate, an event such as a fire or flood should affect only one AZ. Some resources are regional (an S3 bucket lives in one Region), others are zonal (an EC2 instance runs in one AZ). The best practice is to deploy across multiple AZs.</p>`,
  java: `<p>Think of a Region as “which city’s data centre hosts my app server and database” and an AZ as “which building in that city”. Your Java app in a single on-premises server room is like one AZ: if the room loses power, everything stops.</p>`,
  ex: { html: TABLE(['Term', 'Plain meaning', 'Example'], [['Region', 'A geographic area with its own independent infrastructure', 'ap-south-1 (Mumbai), us-east-1 (N. Virginia)'], ['Availability Zone', 'An isolated location (one or more data centres) inside a Region', 'ap-south-1a, ap-south-1b'], ['Regional resource', 'Exists in one Region', 'S3 bucket, Lambda function'], ['Zonal resource', 'Exists in one AZ', 'EC2 instance, EBS volume'], ['Multi-AZ', 'Copies in two or more AZs so one AZ failure is survivable', 'RDS Multi-AZ, EC2 in 2 AZs behind a load balancer']]) },
  steps: OL(['Pick a Region: latency to users, data rules, service availability, price.', 'Inside it, place resources in at least two AZs.', 'If one AZ fails, traffic continues in the other.', 'For disaster recovery across Regions, you must set up replication yourself.']),
  visual: WIDGET('awsflow', 'regions'),
  mistakes: ['Saying an AZ is a single data centre (it can be several).', 'Saying “Region” and “AZ” interchangeably.', 'Assuming AWS copies your data to other Regions automatically.', 'Putting all servers in one AZ and calling it highly available.', 'Memorising Region counts; they change, and interviewers rarely care.'],
  iq: { q: '<p>“What is the difference between a Region and an Availability Zone, and why does it matter for a project?”</p>', a: '<p>A Region is a separate geographic area, isolated from other Regions. An AZ is one of several isolated locations inside a Region, each with independent power and networking, connected to the others by low-latency links. It matters because I choose the Region for latency, cost and data-residency rules, and I deploy across multiple AZs so that the loss of one AZ does not cause an outage.</p>' },
  task: { kind: 'text', q: '<p>In 3–4 sentences, explain to a non-technical manager why the team should run the shipment database in two Availability Zones instead of one.</p>',
    model: '<p><b>Model answer:</b> “If we run the database in one zone and that zone has a power or network failure, shipment processing stops until it recovers. With a standby copy in a second zone, AWS can switch to it automatically, usually within a minute or two, so work continues. The second copy costs more, roughly double the database cost, but for a system that tracks medicine shipments the downtime risk is usually worth it. We can confirm the exact failover time and price for our setup.”</p>' },
  fu: { q: '<p>“Does Multi-AZ protect you from deleting data by mistake?”</p>', a: '<p>No. Multi-AZ copies every change, including a bad DELETE, to the standby. It protects against infrastructure failure, not human error. For that you need backups, point-in-time recovery, or S3 versioning.</p>' },
  sum: ['Cloud = on-demand resources, pay for use.', 'Region = isolated geographic area; AZ = isolated location inside it.', 'Deploy across ≥ 2 AZs for availability.', 'Cross-Region copies are your job.', 'Multi-AZ ≠ backup.']
}
);
