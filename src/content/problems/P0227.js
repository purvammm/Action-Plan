export default {
  id: "P0227",
  source: "LeetCode 227",
  site: "leetcode",
  num: 227,
  title: "Basic Calculator II",
  url: "https://leetcode.com/problems/basic-calculator-ii/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["stack", "strings"],
  module: "m11",

  contract: `<p><code>s</code> is a valid arithmetic expression made of non-negative integers, the operators <code>+ - * /</code> and spaces. There are no parentheses and no unary minus. Evaluate it with the usual rules: <code>*</code> and <code>/</code> before <code>+</code> and <code>-</code>, operators of the same level from left to right, and integer division that truncates toward zero. Return the value as an <code>int</code>. A built-in expression evaluator is not allowed.</p>`,
  clarify: [
    { q: "Can there be parentheses or a minus sign in front of a number?", a: "No. Only non-negative integers, the four operators and spaces. The expression always starts with a number." },
    { q: "How does division round?", a: "Toward zero, which is exactly what Java's / does on int values: 7 / 2 is 3. In 1 - 7 / 2 the division happens first, so the answer is -2." },
    { q: "Can numbers have several digits, and where can spaces appear?", a: "Numbers go up to 2³¹ − 1, so up to ten digits. Any number of spaces can appear before or after a token, but never inside a number." },
    { q: "Can anything overflow an int?", a: "No: LeetCode guarantees that every intermediate result, and so the answer, fits in a 32-bit int. Without that promise, a product followed by a division (such as 100000 * 100000 / 100000) would need long." },
    { q: "Can a division by zero occur?", a: "No, the expression is always valid." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 3·10⁵ · <code>s</code> contains digits, <code>+ - * /</code> and spaces · <code>s</code> is a valid expression · every number is in [0, 2³¹ − 1] · every intermediate result fits in a 32-bit <code>int</code></p>`,
  target: `<p>n = 3·10⁵ characters calls for O(n) or O(n log n). Doing it the way we would on paper, by repeatedly finding a <code>*</code> and replacing its three tokens in an <code>ArrayList</code> with the result, shifts the rest of the list on every removal, which is O(n²) element moves in the worst case: about 4·10¹⁰ for 1.5·10⁵ multiplications. A single left-to-right pass needs only 3·10⁵ steps and is simpler to get right.</p>`,
  handExample: {
    input: "s = \"20 - 6 / 4 * 3\"",
    answer: "17",
    accept: ["17"],
    explain: `<p>The term after the minus is 6 / 4 * 3, evaluated left to right: 6 / 4 truncates to 1, and 1 * 3 = 3. Then 20 - 3 = 17. Evaluating strictly from left to right would give ((20 - 6) / 4) * 3 = 3 * 3 = 9.</p>`
  },
  six: {
    contract: "Evaluate + - * / on non-negative integers with spaces: * and / first, left to right within a level, division truncates toward zero; every intermediate result fits in an int.",
    constraints: "n ≤ 3·10⁵ characters: one O(n) pass; int arithmetic is enough.",
    example: "\"2+3*4\" → 14; \" 7 - 10 / 3 \" → 4; \"20 - 6 / 4 * 3\" → 17.",
    brute: "Tokenise, then repeatedly find the first * or / and replace its three tokens with the result, then add up from the left: O(n²) with ArrayList removals.",
    bottleneck: "Once a + or - has been read, every earlier term is final: only the last term can still be changed by a * or /. So the earlier terms never need to be looked at again.",
    invariant: "The stack holds the signed terms read so far; their sum is the value of everything before the pending operator, and only the top can still change. It breaks if the last number is never applied, or if spaces are treated as operators."
  },
  hints: {
    h1: `<p>In <code>2 + 3 * 4</code>, you cannot add the 3 when you reach the <code>+</code>, because a <code>*</code> may follow. Which parts of the expression can never change once you have read past them?</p>`,
    h2: `<p>Split the expression into <i>terms</i> separated by <code>+</code> and <code>-</code>; each term is numbers joined by <code>*</code> and <code>/</code>. When a term is finished, only its value with its sign matters. Keep the finished terms in a structure where the last one is easy to change.</p>`,
    idea: `<p>Scan once, building <code>num</code> digit by digit and remembering <code>op</code>, the operator in front of it (start with <code>'+'</code>). When <code>num</code> is complete, at an operator or at the last character: for <code>+</code> push <code>num</code>, for <code>-</code> push <code>-num</code>, for <code>*</code> push <code>pop() * num</code>, for <code>/</code> push <code>pop() / num</code>. Then set <code>op</code> to the current character and <code>num</code> to 0. The answer is the sum of the stack.</p>`
  },
  steps: [
    { label: "Read a whole number", html: `<p>For a digit, <code>num = num * 10 + (c - '0')</code>. Spaces are skipped: they never complete a number and never act as an operator.</p>` },
    { label: "Apply the operator in front of it", html: `<p>A number is complete when the scan meets an operator or reaches the last character. Then the operator <i>before</i> the number decides what happens: <code>+</code> and <code>-</code> start a new term (push <code>num</code> or <code>-num</code>), while <code>*</code> and <code>/</code> continue the current term (replace the top with <code>top * num</code> or <code>top / num</code>).</p>` },
    { label: "Remember the next operator", html: `<p>Set <code>op = c</code> and <code>num = 0</code>. At the last character <code>c</code> may be a digit or a space, but nothing reads <code>op</code> after that.</p>` },
    { label: "Add up the terms", html: `<p>Every term is now final, so the value of the expression is the sum of the stack. All multiplications and divisions have already happened inside the terms.</p>` }
  ],
  correctness: `<p><b>Terms.</b> By the precedence rules the value of the expression is t₁ ± t₂ ± … ± tₖ, where each term tᵢ is a chain of numbers joined by <code>*</code> and <code>/</code>, evaluated from left to right.</p>
<p><b>Invariant.</b> When a number <code>num</code> with operator <code>op</code> in front of it is complete, the stack holds the finished terms with their signs, and on top the current term with its sign, evaluated up to the number before <code>num</code>.</p>
<p><b>Maintenance.</b> If <code>op</code> is <code>+</code> or <code>-</code>, the current term is finished and <code>num</code> starts a new one, so pushing <code>±num</code> keeps the invariant. If <code>op</code> is <code>*</code> or <code>/</code>, <code>num</code> is the next factor of the current term. The top holds the term with its sign, and that is fine: (−a)·b = −(a·b), and Java's division truncates toward zero, so (−a)/b = −(a/b). Replacing the top with <code>top * num</code> or <code>top / num</code> therefore gives the signed value of the term extended by <code>num</code>.</p>
<p><b>Every number is applied once.</b> A number ends exactly at the next operator, or at the end of the string, which the test <code>i == s.length() - 1</code> covers whether the last character is a digit or a space. Spaces between tokens never trigger anything.</p>
<p><b>Termination.</b> After the last number every term is complete, so the sum of the stack is t₁ ± t₂ ± … ± tₖ, the value of the expression. Because each intermediate result fits in an <code>int</code>, no step overflows.</p>`,
  complexity: `<p><b>Time:</b> each character is examined once with <code>Character.isDigit</code>, O(1). Each number causes one <code>push</code> and at most one <code>pop</code> on the <code>ArrayDeque</code>, O(1) amortised each. The final sum visits at most one entry per number. Total O(n).</p>
<p><b>Space:</b> O(n) in the worst case, when the expression is a long sum: up to about 1.5·10⁵ boxed <code>Integer</code> terms, roughly 2–3 MB. Since only the top of the stack ever changes, it can be replaced by two variables, as the first follow-up shows.</p>`,
  traceNote: `<p>Each row is one number being applied, at the index of the character that completed it. Watch the second to fourth rows: the minus pushes -3 as a new term, and then <code>*</code> and <code>/</code> never push; they replace the top, so -3 becomes -12 and then -6. The final stack holds 5, -6 and 14, which add up to 13.</p>`,
  wrong: [
    {
      id: "w1", label: "Applying every operator from left to right", defect: "wrong-technique",
      code: "class Solution {\n    public int calculate(String s) {\n        int result = 0, num = 0;\n        char op = '+';\n        for (int i = 0; i < s.length(); i++) {\n            char c = s.charAt(i);\n            if (Character.isDigit(c)) num = num * 10 + (c - '0');\n            if ((!Character.isDigit(c) && c != ' ') || i == s.length() - 1) {\n                switch (op) {\n                    case '+' -> result += num;\n                    case '-' -> result -= num;\n                    case '*' -> result *= num;\n                    case '/' -> result /= num;\n                }\n                op = c;\n                num = 0;\n            }\n        }\n        return result;\n    }\n}\n",
      why: `<p>One running result is what a pocket calculator does, and it ignores precedence: <code>2+3*4</code> becomes (2 + 3) * 4 = 20 instead of 14. A <code>*</code> must apply only to the last term, so the earlier terms have to be kept apart from it, which is what the stack (or a separate <code>last</code> variable) does.</p>`,
      test: { a: ["2+3*4"], e: 14 }
    },
    {
      id: "w2", label: "Never applying the last number", defect: "off-by-one",
      find: "            if ((!Character.isDigit(c) && c != ' ') || i == s.length() - 1) {   // num is complete",
      replace: "            if (!Character.isDigit(c) && c != ' ') {   // only an operator completes num",
      why: `<p>A number is applied when the <i>next</i> operator arrives, and the last number has no next operator. Without the end-of-string case, <code>1+2</code> applies 1 at the <code>+</code> and then forgets the 2, returning 1. Always check what happens at the last iteration of a loop that acts on "the thing before".</p>`,
      test: { a: ["1+2"], e: 3 }
    },
    {
      id: "w3", label: "Treating a space as an operator", defect: "edge-case",
      find: "            if ((!Character.isDigit(c) && c != ' ') || i == s.length() - 1) {   // num is complete",
      replace: "            if (!Character.isDigit(c) || i == s.length() - 1) {   // a space also completes num",
      why: `<p>A space is not a digit, so this version treats it like an operator: the space after 3 in <code>3 + 2</code> applies the 3 and makes the space the pending operator. The <code>+</code> then applies "space", which matches no case, and the 2 is finally applied with the space operator as well, so it is lost: the result is 3. Spaces must be skipped completely.</p>`,
      test: { a: ["3 + 2"], e: 5 }, stress: true
    }
  ],
  variations: [
    `<p><b>Constant extra space:</b> only the top of the stack ever changes, so keep <code>total</code> (the sum of the finished terms) and <code>last</code> (the current term). For <code>+</code> or <code>-</code>, add <code>last</code> to <code>total</code> and set <code>last = ±num</code>; for <code>*</code> or <code>/</code>, update <code>last</code>. Return <code>total + last</code>.</p>`,
    `<p><b>Basic Calculator (LeetCode 224):</b> <code>+</code>, <code>-</code> and parentheses, including a unary minus. Keep a running result and a sign; at <code>(</code> push the result and the sign and start afresh, at <code>)</code> pop them and combine.</p>`,
    `<p><b>Evaluate Reverse Polish Notation (LeetCode 150):</b> in postfix notation there is no precedence to handle at all: push numbers, and let each operator pop two operands and push the result.</p>`,
    `<p><b>Full expressions</b> with parentheses and many precedence levels use Dijkstra's shunting-yard algorithm (an operator stack and an operand stack) or recursive descent, one method per precedence level, like the course's brute force for this problem.</p>`
  ],
  explain: `<p>"There are two precedence levels and no parentheses, so I think of the expression as a sum of terms, where each term is numbers joined by times and divide. When I meet a plus or a minus, the term before it is finished and will never change. So I scan once, building the current number, and I remember the operator that came before it. When the number is complete, at the next operator or at the last character, I apply that earlier operator: plus pushes the number on a stack, minus pushes its negative, and times or divide pop the top term, combine it with the number and push it back. Keeping the sign inside the term is safe because Java's division truncates toward zero, so minus a over b equals minus of a over b. At the end I add up the stack. Each character is read once and each number is pushed once, so it's O(n) time and O(n) space, and I can drop the stack to two variables. I'd test spaces everywhere, a single number, and a truncating division after a minus."</p>`,
  followups: [
    { q: "Can you do it without the stack?", a: "Yes: only the last term can change, so keep total, the sum of the finished terms, and last, the current signed term. A + or - adds last into total and starts a new term; * and / update last. The answer is total + last, in O(1) extra space." },
    { q: "How would you support parentheses?", a: "Treat a parenthesised part as a number: on '(' evaluate the inside recursively with the same routine until the matching ')', and use its value as num. Iteratively, push the current state (the terms so far and the pending operator) at '(' and combine it with the inner value at ')'." }
  ],
  insight: {
    trigger: "Evaluate an expression with two precedence levels and no parentheses, in one pass.",
    technique: "A stack of signed terms: + and - push a new term, * and / update the top; the answer is the sum of the stack.",
    invariant: "The stack's sum is the value of everything before the pending operator, and only the top term can still change.",
    trap: "Forgetting to apply the last number, treating spaces as operators, and applying the operators strictly from left to right."
  },
  related: ["P0224", "P0150", "P0394", "P0020"]
};
