export default {
  id: "P0008",
  source: "LeetCode 8",
  site: "leetcode",
  num: 8,
  title: "String to Integer (atoi)",
  url: "https://leetcode.com/problems/string-to-integer-atoi/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["strings", "java"],
  module: "m09",

  contract: `<p>Write <code>myAtoi(s)</code>, which reads a 32-bit signed integer from the front of a string by these rules (a stricter cousin of C's <code>atoi</code>). Skip any leading space characters, then read at most one <code>'+'</code> or <code>'-'</code>, then read digits until the first character that is not a digit (or the end of the string). Leading zeros are ordinary digits. Everything after the digits is ignored. If no digit was read the answer is 0. If the value lies outside the <code>int</code> range [−2³¹, 2³¹ − 1], return the nearer end of the range instead.</p>`,
  clarify: [
    { q: "Which characters count as whitespace?", a: "Only the space character ' '. The input contains English letters, digits, spaces, '+', '-' and '.', so tabs and newlines do not appear." },
    { q: "What if a sign is followed by another sign or by a space?", a: "Reading stops there. \"+-12\" and \"- 12\" both give 0, because after the one optional sign only digits are read." },
    { q: "What happens to the text after the number?", a: "It is ignored: \"42 trains\" gives 42 and \"3.14\" gives 3." },
    { q: "What if the number does not fit in an int?", a: "Clamp it: return 2 147 483 647 when it is too large and −2 147 483 648 when it is too small. Leading zeros never cause an overflow, because they do not change the value." },
    { q: "Can I read the digits into a long and check at the end?", a: "Not safely. The string can hold 200 digits and a long overflows after 19. A long works only if you stop as soon as the value passes the int range." }
  ],
  constraints: `<p>0 ≤ <code>s.length</code> ≤ 200 · <code>s</code> contains English letters (upper and lower case), digits, <code>' '</code>, <code>'+'</code>, <code>'-'</code> and <code>'.'</code></p>`,
  target: `<p>With at most 200 characters, any single pass is instant, so speed is not the difficulty. The target is one left-to-right scan, O(n) time and O(1) extra space, that never overflows. The number itself can have up to 200 digits, far beyond both <code>int</code> (10 digits) and <code>long</code> (19 digits), so the overflow decision has to be made digit by digit.</p>`,
  handExample: {
    input: "s = \"  -0042abc\"",
    answer: "-42",
    accept: ["-42", "−42"],
    explain: `<p>Skip the two spaces. Read the <code>'-'</code>, so the sign is negative. Read the digits 0, 0, 4, 2: the value grows 0, 0, 4, 42. The letter <code>'a'</code> stops the scan, and the rest is ignored. Applying the sign gives −42.</p>`
  },
  six: {
    contract: "Skip leading spaces, read one optional sign and then the digits; ignore the rest; return 0 if there are no digits; clamp to the int range.",
    constraints: "Length ≤ 200, so O(n) is trivial; up to 200 digits, so neither an int nor a long can hold the raw value.",
    example: "\"  -0042abc\" → −42; \"-91283472332\" → −2147483648 (clamped).",
    brute: "Cut out the sign and digits, parse them with BigInteger and clamp: O(n) time and O(n) space, but it hides the overflow handling an interviewer wants to see.",
    bottleneck: "Not speed. The risk is that result * 10 + digit wraps around before you look at it, so the check must come before the multiplication.",
    invariant: "Before each digit, result is the value of the digits read so far and at most Integer.MAX_VALUE. It breaks if you multiply first and check afterwards."
  },
  hints: {
    h1: `<p>Split the scan into stages: skip spaces, read at most one sign, read digits. Each stage must also stop safely at the end of the string.</p>`,
    h2: `<p>Keep <code>result</code> as an <code>int</code> that never goes above <code>Integer.MAX_VALUE</code>. Before you compute <code>result * 10 + digit</code>, decide whether that value would pass the maximum, using only operations that cannot overflow.</p>`,
    idea: `<p><code>result * 10 + digit</code> passes the maximum exactly when <code>result &gt; MAX / 10</code>, or <code>result == MAX / 10</code> and <code>digit &gt; MAX % 10</code> (which is 7). When it would, return <code>MAX</code> for a plus sign and <code>MIN</code> for a minus sign straight away. Otherwise multiply, add and move on. At the end return <code>sign * result</code>.</p>`
  },
  steps: [
    { label: "Skip the spaces", html: `<p>Move an index <code>i</code> past every <code>' '</code> at the front, stopping at the end of the string. Only the space character is skipped.</p>` },
    { label: "Read the sign", html: `<p>If <code>i &lt; n</code> and <code>s.charAt(i)</code> is <code>'+'</code> or <code>'-'</code>, record the sign and move one step. The <code>i &lt; n</code> test matters: the string may be empty or contain only spaces.</p>` },
    { label: "Read digits behind a guard", html: `<p>While the character is between <code>'0'</code> and <code>'9'</code>, take <code>digit = c - '0'</code>. First test whether <code>result * 10 + digit</code> would pass <code>Integer.MAX_VALUE</code>; if it would, return the clamped value for the sign. Otherwise set <code>result = result * 10 + digit</code>.</p>` },
    { label: "Apply the sign", html: `<p>Return <code>sign * result</code>. This cannot overflow: <code>result</code> is at most <code>MAX</code>, and −<code>MAX</code> is in range. The one value below −<code>MAX</code>, −2³¹ itself, comes from the clamp, because its magnitude 2 147 483 648 already passes <code>MAX</code>.</p>` }
  ],
  correctness: `<p>Write <code>MAX = 10q + r</code> with <code>q = MAX / 10 = 214748364</code> and <code>r = MAX % 10 = 7</code>.</p>
<p><b>Invariant.</b> Before each digit is read, <code>result</code> equals the value of the digits read so far, and <code>0 ≤ result ≤ MAX</code>.</p>
<p><b>Initialisation.</b> Before the first digit, no digits have been read and <code>result = 0</code>.</p>
<p><b>Maintenance.</b> Let <code>v = 10 · result + digit</code> be the value after one more digit. If <code>result ≥ q + 1</code> then <code>v ≥ 10q + 10 &gt; MAX</code>. If <code>result ≤ q − 1</code> then <code>v ≤ 10q − 1 &lt; MAX</code>. If <code>result = q</code> then <code>v &gt; MAX</code> exactly when <code>digit &gt; r</code>. So the guard is true exactly when <code>v &gt; MAX</code>, and it is evaluated using only a comparison and constants, so it cannot overflow itself. When the guard is false, <code>result</code> becomes <code>v ≤ MAX</code> and the invariant holds. When it is true, the magnitude already exceeds <code>MAX</code>, and further digits can only make it larger (each multiplies by 10 and adds a non-negative digit), so the true value is above <code>MAX</code> for a plus sign and at most −2³¹ for a minus sign. Returning <code>MAX</code> or <code>MIN</code> is then exactly the clamp.</p>
<p><b>Termination.</b> The loop stops at the first non-digit or at the end, having read every digit of the number. By the invariant <code>result</code> is its exact magnitude, so <code>sign * result</code> is the exact value, and it lies in range.</p>`,
  complexity: `<p><b>Time:</b> the index only moves forward, and each character is examined at most twice (once by the loop condition, once in the body), so the scan is O(n) with n ≤ 200. <code>String.charAt</code> is O(1) because a <code>String</code> is backed by an array.</p>
<p><b>Space:</b> O(1): a few <code>int</code> variables. The method creates no substrings and no <code>StringBuilder</code>; calling <code>s.trim()</code> or <code>substring</code> first would allocate a copy of up to n characters.</p>`,
  traceNote: `<p>Watch the last row. <code>result</code> is 214748364, which equals <code>MAX / 10</code>, and the digit 9 is greater than 7, so the guard fires and the method clamps before multiplying. The minus sign only matters in the clamp.</p>`,
  wrong: [
    {
      id: "w1", label: "Checking for overflow after multiplying", defect: "overflow",
      find: "            if (result > Integer.MAX_VALUE / 10\n                    || (result == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)) {",
      replace: "            if (result * 10 + digit > Integer.MAX_VALUE) {",
      why: `<p><code>result * 10 + digit</code> is computed in <code>int</code> arithmetic, so it wraps around before the comparison happens, and no <code>int</code> is ever greater than <code>Integer.MAX_VALUE</code>. The guard can never fire. For "2147483648" the last step computes 2 147 483 640 + 8, which wraps to −2 147 483 648, and that is what the method returns.</p>`,
      test: { a: ["2147483648"], e: 2147483647 }
    },
    {
      id: "w2", label: "A long, clamped once at the end", defect: "overflow",
      code: "class Solution {\n    public int myAtoi(String s) {\n        int n = s.length(), i = 0;\n        while (i < n && s.charAt(i) == ' ') i++;\n        int sign = 1;\n        if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {\n            if (s.charAt(i) == '-') sign = -1;\n            i++;\n        }\n        long result = 0;\n        while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') {\n            result = result * 10 + (s.charAt(i) - '0');   // a long also overflows, after 19 digits\n            i++;\n        }\n        result *= sign;\n        if (result > Integer.MAX_VALUE) return Integer.MAX_VALUE;\n        if (result < Integer.MIN_VALUE) return Integer.MIN_VALUE;\n        return (int) result;\n    }\n}\n",
      why: `<p>A <code>long</code> only moves the problem: it holds 19 digits, and the string may hold 200. "9223372036854775808" is 2⁶³, one more than <code>Long.MAX_VALUE</code>, so the last step wraps to <code>Long.MIN_VALUE</code>, which is negative, and the clamp at the end returns the minimum instead of the maximum. The invariant needs the check inside the loop, before each step.</p>`,
      test: { a: ["9223372036854775808"], e: 2147483647 }, stress: true
    },
    {
      id: "w3", label: "Reading the sign without checking the end", defect: "edge-case",
      find: "        if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {",
      replace: "        if (s.charAt(i) == '+' || s.charAt(i) == '-') {",
      why: `<p>After the spaces are skipped, <code>i</code> may already equal <code>n</code>: the string was empty or held only spaces. <code>s.charAt(n)</code> then throws <code>StringIndexOutOfBoundsException</code>. Every stage of the scan needs its own <code>i &lt; n</code> test.</p>`,
      test: { a: [" "], e: 0 }
    },
    {
      id: "w4", label: "Clamping to the maximum whatever the sign", defect: "edge-case",
      find: "                return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;   // out of range: clamp",
      replace: "                return Integer.MAX_VALUE;                                 // ignores the sign",
      why: `<p>The guard measures the magnitude, which is the same for "2147483649" and "-2147483649". A large negative number must clamp to <code>Integer.MIN_VALUE</code>, so the clamp has to look at the sign.</p>`,
      test: { a: ["-2147483649"], e: -2147483648 }
    }
  ],
  variations: [
    `<p><b>Reverse Integer (LeetCode 7):</b> the same "check before you multiply" guard, applied while digits are popped off an <code>int</code> with <code>% 10</code> and <code>/ 10</code> instead of read from a string. There the input can be negative, so the guard is written for both ends of the range.</p>`,
    `<p><b>Rejecting bad input instead of clamping:</b> this is the contract of <code>Integer.parseInt</code>, which throws <code>NumberFormatException</code> for "42abc", " 42" and "2147483648" but accepts "+42". Use it when invalid text is an error, and the hand-written scan when the contract says to clamp or to stop at the first non-digit.</p>`,
    `<p><b>Valid Number (LeetCode 65):</b> the same left-to-right stages, with a decimal point and an exponent added. A small state machine (one state per stage) keeps the rules readable.</p>`,
    `<p><b>Multiply Strings (LeetCode 43):</b> when the numbers are too long for any primitive type, keep the digits in an array and do schoolbook multiplication, carrying between positions.</p>`
  ],
  explain: `<p>"First I pinned down the rules: skip spaces, take at most one sign, read digits until something else appears, and clamp to the int range. The input is at most 200 characters, so speed isn't the problem; overflow is. Two hundred digits overflow even a long, so I can't parse everything and check at the end. I scan once with an index. I skip the spaces, read an optional sign, and then for each digit I ask whether result times ten plus the digit would pass Integer.MAX_VALUE. That happens when result is already above MAX over ten, or equal to it and the digit is above seven. If so, I return MAX or MIN depending on the sign; otherwise I multiply and add. The invariant is that result never exceeds MAX, so applying the sign at the end is safe. It's O(n) time and O(1) space. I'd test the empty string, only spaces, a plus sign followed by a minus sign, exactly MAX and MIN, one past each, and a two-hundred-digit number."</p>`,
  followups: [
    { q: "How would you change it to reject invalid input instead of clamping?", a: "Return an OptionalInt (or throw) when there are no digits, when anything other than the end follows the digits, or when the guard fires. That is the contract Integer.parseInt follows, which throws NumberFormatException in those cases." },
    { q: "Why compare with '0' and '9' instead of calling Character.isDigit?", a: "Character.isDigit also accepts digits from other scripts: it returns true for the Devanagari digit ५, and '५' − '0' is 2363, not 5. Comparing with '0' and '9' accepts exactly the ASCII digits the contract allows." }
  ],
  insight: {
    trigger: "Parse a number from text by hand, and the value can be bigger than the type you return.",
    technique: "One left-to-right scan in stages (spaces, sign, digits) with an overflow guard before each multiplication.",
    invariant: "result is the value read so far and never exceeds Integer.MAX_VALUE: test result > MAX / 10 || (result == MAX / 10 && digit > 7) before computing result * 10 + digit.",
    trap: "Checking after the multiplication (the int has already wrapped), or trusting a long (200 digits overflow it too)."
  },
  related: ["P0007", "P0043", "P0065"]
};
