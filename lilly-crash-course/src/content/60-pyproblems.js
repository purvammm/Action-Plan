/* Python problem bank. Every solution is executed against its tests during the build. */
COURSE.pyProblems.push(
{
  id: 'py-01', title: 'Reverse the words in a sentence', difficulty: 'Easy', minutes: 10, p: 'P0', mode: 'guided', tags: ['py-strings'],
  statement: `<p>Write <code>reverse_words(s)</code> that returns the words of <code>s</code> in reverse order, separated by single spaces, with no leading or trailing spaces.</p>`,
  fn: 'reverse_words', tests: [T(['  shipment  received today '], 'today received shipment'), T(['one'], 'one'), T([''], ''), T(['a b  c'], 'c b a'), T(['   '], '')], show: 2,
  starter: 'def reverse_words(s):\n    pass\n',
  hints: ['Which string method turns a sentence into a list of words and ignores repeated spaces?', '<code>s.split()</code> with no argument splits on any run of whitespace and drops empty strings.', 'Reverse the list with slicing <code>[::-1]</code> and join with <code>" ".join(...)</code>.'],
  approach: `<p>Split into words, reverse the list, join with one space. Calling <code>split()</code> without an argument handles multiple, leading and trailing spaces in one step.</p>`,
  solution: R`
    def reverse_words(s):
        return " ".join(s.split()[::-1])`,
  dryrun: TABLE(['Step', 'Value'], [['s', "'  shipment  received today '"], ['s.split()', "['shipment', 'received', 'today']"], ['[::-1]', "['today', 'received', 'shipment']"], ['" ".join(...)', "'today received shipment'"]]),
  edge: ['Empty string and only spaces → empty string.', 'Single word.', 'Multiple spaces between words.', 'Tabs or newlines (split() treats them as whitespace too).'],
  wrong: ['<code>s.split(" ")</code> keeps empty strings for repeated spaces, producing double spaces.', '<code>s[::-1]</code> reverses characters, not words.', 'Building the result with <code>+=</code> in a loop and leaving a trailing space.'],
  followups: ['Do it without split(): scan characters and collect words manually.', 'Reverse each word’s letters but keep word order.', 'What is the complexity? O(n) time and O(n) space for the list of words.'],
  complexity: '<p>O(n) time over the characters; O(n) extra space for the word list and result.</p>'
},
{
  id: 'py-02', title: 'First non-repeating character', difficulty: 'Easy', minutes: 10, p: 'P0', mode: 'guided', tags: ['py-dicts'],
  statement: `<p>Write <code>first_unique_char(s)</code> returning the first character that appears exactly once in <code>s</code>, or <code>None</code> if there is none. The check is case-sensitive.</p>`,
  fn: 'first_unique_char', tests: [T(['aabbcdc'], 'd'), T(['swiss'], 'w'), T(['aabb'], null), T([''], null), T(['Aa'], 'A'), T(['z'], 'z')], show: 3,
  starter: 'def first_unique_char(s):\n    pass\n',
  hints: ['You need to know how many times each character appears before you can decide.', 'First pass: count with a dict or <code>Counter</code>.', 'Second pass over the original string: return the first character whose count is 1.'],
  approach: `<p>Two passes. Counting first is necessary because a character that looks unique early may repeat later (the first <code>s</code> in "swiss"). The second pass preserves the original order.</p>`,
  solution: R`
    from collections import Counter

    def first_unique_char(s):
        counts = Counter(s)
        for ch in s:
            if counts[ch] == 1:
                return ch
        return None`,
  dryrun: TABLE(['Pass', 'State'], [['Count "swiss"', "{'s': 3, 'w': 1, 'i': 1}"], ['Scan s', "count 3 → skip"], ['Scan w', 'count 1 → return "w"']]),
  edge: ['Empty string → None.', 'All characters repeat → None.', 'Upper and lower case are different.', 'Single character string.'],
  wrong: ['Returning the first character not seen <i>yet</i> during one pass (it may repeat later).', 'Iterating over the Counter instead of the string (works since 3.7 because dicts keep insertion order, but say so explicitly).', '<code>s.count(ch)</code> inside the loop: correct but O(n²).'],
  followups: ['Return the index instead of the character.', 'Characters arrive as a stream: maintain counts plus an ordered structure of candidates.', 'Make it case-insensitive.'],
  complexity: '<p>O(n) time, O(k) space where k is the number of distinct characters.</p>'
},
{
  id: 'py-03', title: 'Group anagrams', difficulty: 'Medium', minutes: 15, p: 'P1', mode: 'timed', tags: ['py-collections'],
  statement: `<p>Write <code>group_anagrams(words)</code>. Words that are anagrams of each other (same letters, different order) belong in one group. Return a list of groups. Groups appear in the order their first word appears; words inside a group keep input order.</p>`,
  fn: 'group_anagrams', tests: [T([['eat', 'tea', 'tan', 'ate', 'nat', 'bat']], [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']]), T([[]], []), T([['a']], [['a']]), T([['ab', 'ba', 'ab']], [['ab', 'ba', 'ab']]), T([['abc', 'def']], [['abc'], ['def']])], show: 2,
  starter: 'def group_anagrams(words):\n    pass\n',
  hints: ['Anagrams become identical if you sort their letters.', 'Use the sorted letters as a dictionary key. A list is not hashable, so convert it to a string or tuple.', '<code>defaultdict(list)</code> keeps keys in first-insertion order, which gives the required group order.'],
  approach: `<p>Map each word to a canonical key (<code>"".join(sorted(word))</code>) and group by that key. Dict insertion order gives the group order for free.</p>`,
  solution: R`
    from collections import defaultdict

    def group_anagrams(words):
        groups = defaultdict(list)
        for w in words:
            groups["".join(sorted(w))].append(w)
        return list(groups.values())`,
  dryrun: TABLE(['word', 'key', 'groups after'], [['eat', 'aet', "{aet: [eat]}"], ['tea', 'aet', "{aet: [eat, tea]}"], ['tan', 'ant', "{aet: [...], ant: [tan]}"], ['ate', 'aet', "{aet: [eat, tea, ate], ant: [tan]}"], ['nat', 'ant', "{..., ant: [tan, nat]}"], ['bat', 'abt', "{..., abt: [bat]}"]]),
  edge: ['Empty input.', 'Duplicate words stay in the same group.', 'Single-letter words.', 'Upper/lower case (not normalised here; ask).'],
  wrong: ['Using <code>sorted(w)</code> (a list) as a dict key → TypeError: unhashable.', 'Comparing every pair of words: O(n² · m log m).', 'Returning a set of groups, which loses order.'],
  followups: ['Avoid sorting each word: use a 26-letter count tuple as the key (O(m) per word).', 'Return only groups with more than one word.', 'Handle Unicode or case-insensitivity.'],
  complexity: '<p>O(n · m log m) time for n words of length m (sorting each word); O(n · m) space.</p>'
},
{
  id: 'py-04', title: 'Two Sum: indexes of the pair', difficulty: 'Easy', minutes: 15, p: 'P0', mode: 'guided', tags: ['py-dicts', 'py-patterns'],
  statement: `<p>Write <code>two_sum(nums, target)</code> returning <code>[i, j]</code> with <code>i &lt; j</code> and <code>nums[i] + nums[j] == target</code>. Return the pair with the smallest <code>j</code>; if several <code>i</code> work for that <code>j</code>, use the smallest <code>i</code>. Return <code>[]</code> if no pair exists.</p>`,
  fn: 'two_sum', tests: [T([[2, 7, 11, 15], 9], [0, 1]), T([[3, 2, 4], 6], [1, 2]), T([[3, 3], 6], [0, 1]), T([[1, 2], 7], []), T([[5, 1, 5, 5], 10], [0, 2]), T([[], 3], [])], show: 3,
  starter: 'def two_sum(nums, target):\n    pass\n',
  hints: ['Brute force checks every pair. Can you avoid the inner loop?', 'For the current value x, the partner you need is <code>target - x</code>. Have you seen it before?', 'Keep a dict value → first index. Check before storing the current value.'],
  approach: `<p>One left-to-right pass. For index j, look up <code>target - nums[j]</code> in a dict of earlier values. The first time the lookup succeeds, j is the smallest possible. Storing only the first index of each value (<code>setdefault</code>) gives the smallest i.</p>`,
  solution: R`
    def two_sum(nums, target):
        first_index = {}
        for j, x in enumerate(nums):
            need = target - x
            if need in first_index:
                return [first_index[need], j]
            first_index.setdefault(x, j)
        return []`,
  dryrun: TABLE(['j', 'x', 'need', 'first_index before', 'action'], [['0', '5', '5', '{}', 'store 5→0'], ['1', '1', '9', '{5:0}', 'store 1→1'], ['2', '5', '5', '{5:0, 1:1}', 'found → [0, 2]']]),
  edge: ['Duplicates that form the pair ([3, 3]).', 'No pair → [].', 'Empty list.', 'Negative numbers.'],
  wrong: ['Storing the value before checking: [3] with target 6 would pair 3 with itself.', 'Overwriting with the latest index (<code>first_index[x] = j</code>) gives a larger i than required.', 'Sorting first and using two pointers loses the original indexes unless you keep them.'],
  followups: ['Return all pairs.', 'Input is sorted: use two pointers with O(1) space.', 'Count pairs instead of returning one.'],
  complexity: '<p>O(n) time, O(n) space for the dict. Brute force is O(n²) time, O(1) space.</p>'
},
{
  id: 'py-05', title: 'Remove duplicates, keep first-seen order', difficulty: 'Easy', minutes: 10, p: 'P0', mode: 'guided', tags: ['py-tuples-sets'],
  statement: `<p>Write <code>dedupe(items)</code> returning a new list with duplicates removed, keeping the first occurrence of each item in its original position.</p>`,
  fn: 'dedupe', tests: [T([[3, 1, 3, 2, 1]], [3, 1, 2]), T([[]], []), T([['SHP-1', 'SHP-1']], ['SHP-1']), T([['b', 'a', 'b', 'c', 'a']], ['b', 'a', 'c']), T([[1, true, 1.0]], [1])], show: 3,
  starter: 'def dedupe(items):\n    pass\n',
  hints: ['A set answers “have I seen this?” in O(1), but sets do not keep order.', 'Loop over the list, append items you have not seen, and record them in a set.', 'One-liner alternative: <code>list(dict.fromkeys(items))</code>.'],
  approach: `<p>The seen-set pattern: iterate once, keep a set of items already output, append only new ones. The output list preserves order; the set makes the check fast.</p>`,
  solution: R`
    def dedupe(items):
        seen = set()
        result = []
        for x in items:
            if x not in seen:
                seen.add(x)
                result.append(x)
        return result`,
  solutionNote: `<p>The last test is a Python curiosity: <code>1 == True == 1.0</code> and they have the same hash, so a set treats them as one value. It is a good follow-up talking point about equality and hashing.</p>`,
  dryrun: TABLE(['x', 'seen before', 'result'], [['3', '{}', '[3]'], ['1', '{3}', '[3, 1]'], ['3', '{3, 1}', 'skip'], ['2', '{3, 1}', '[3, 1, 2]'], ['1', '{3, 1, 2}', 'skip']]),
  edge: ['Empty list.', 'All duplicates.', 'Unhashable items like lists (would need a different key).', '1, True and 1.0 are equal in Python.'],
  wrong: ['<code>list(set(items))</code> loses order.', 'Checking <code>x not in result</code> (a list) makes it O(n²).', 'Removing from the list while iterating over it.'],
  followups: ['Dedupe records by one field (shipment_id), keeping the first or the latest.', 'Items are dicts (unhashable): use a key function.', 'Return the duplicates instead.'],
  complexity: '<p>O(n) average time, O(n) space.</p>'
},
{
  id: 'py-06', title: 'Top k frequent words with ties broken alphabetically', difficulty: 'Medium', minutes: 15, p: 'P0', mode: 'timed', tags: ['py-collections', 'py-sorting'],
  statement: `<p>Write <code>top_k_words(words, k)</code>. Count words case-insensitively (convert to lower case). Return the k most frequent words in lower case, sorted by frequency (high to low), ties broken alphabetically. If there are fewer than k distinct words, return all of them.</p>`,
  fn: 'top_k_words', tests: [T([['Pen', 'vial', 'pen', 'tablet', 'vial', 'pen'], 2], ['pen', 'vial']), T([['b', 'a', 'c', 'b', 'a'], 2], ['a', 'b']), T([['x'], 3], ['x']), T([[], 1], []), T([['B', 'a', 'A', 'b', 'c'], 3], ['a', 'b', 'c'])], show: 2,
  starter: 'def top_k_words(words, k):\n    pass\n',
  hints: ['Count first. Which collection class counts for you?', 'Sort the (word, count) pairs with a key that puts higher counts first and then alphabetical order.', 'Key: <code>lambda kv: (-kv[1], kv[0])</code>, then slice <code>[:k]</code>.'],
  approach: `<p>Normalise to lower case, count with <code>Counter</code>, sort items by <code>(-count, word)</code>, take the first k words. <code>most_common()</code> alone is not enough because it breaks ties by insertion order, not alphabetically.</p>`,
  solution: R`
    from collections import Counter

    def top_k_words(words, k):
        counts = Counter(w.lower() for w in words)
        ranked = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
        return [w for w, _ in ranked[:k]]`,
  dryrun: TABLE(['Step', 'Value'], [['lower + count', "{'pen': 3, 'vial': 2, 'tablet': 1}"], ['sort key', "pen (-3,'pen'), vial (-2,'vial'), tablet (-1,'tablet')"], ['[:2]', "['pen', 'vial']"]]),
  edge: ['k larger than the number of distinct words.', 'Empty input.', 'Mixed case.', 'All counts equal → purely alphabetical.'],
  wrong: ['<code>Counter.most_common(k)</code> without explicit tie-breaking.', 'Sorting by count ascending then reversing, which also reverses alphabetical order for ties.', 'Forgetting to lower-case before counting.'],
  followups: ['Use a heap (<code>heapq.nsmallest(k, ...)</code>) for O(n log k) when k is small.', 'Stream of words too large for memory: approximate counting.', 'Return counts too.'],
  complexity: '<p>O(n + d log d) time for n words and d distinct words; O(d) space. With a heap: O(n + d log k).</p>'
},
{
  id: 'py-07', title: 'Balanced brackets', difficulty: 'Medium', minutes: 15, p: 'P1', mode: 'guided', tags: ['py-lists'],
  statement: `<p>Write <code>is_balanced(s)</code>: True if every bracket <code>() [] {}</code> in <code>s</code> is closed by the same type in the correct order. Other characters are ignored.</p>`,
  fn: 'is_balanced', tests: [T(['f(a[1]) {ok}'], true), T(['([)]'], false), T(['(('], false), T([''], true), T(['}'], false), T(['{[()()]}'], true)], show: 3,
  starter: 'def is_balanced(s):\n    pass\n',
  hints: ['The most recent unclosed bracket must be closed first: last in, first out.', 'A Python list works as a stack: <code>append</code> and <code>pop</code>.', 'Map each closing bracket to its opener: <code>{")": "(", "]": "[", "}": "{"}</code>. At the end, the stack must be empty.'],
  approach: `<p>Push openers on a stack. For a closer, the stack must be non-empty and its top must be the matching opener; pop it. Return True only if the stack is empty at the end.</p>`,
  solution: R`
    def is_balanced(s):
        pairs = {")": "(", "]": "[", "}": "{"}
        stack = []
        for ch in s:
            if ch in "([{":
                stack.append(ch)
            elif ch in pairs:
                if not stack or stack.pop() != pairs[ch]:
                    return False
        return not stack`,
  dryrun: TABLE(['ch', 'stack after', 'note'], [['(', "['(']", 'push'], ['[', "['(', '[']", 'push'], [')', '—', "top is '[' but need '(' → False"]]),
  edge: ['Empty string → True.', 'Closer with an empty stack.', 'Unclosed openers at the end.', 'Non-bracket characters.'],
  wrong: ['Counting opens and closes per type: "([)]" has equal counts but is invalid.', 'Forgetting the final empty-stack check.', 'Calling <code>stack.pop()</code> on an empty list (IndexError).'],
  followups: ['Return the index of the first error.', 'Allow quotes in which brackets are ignored.', 'Use <code>collections.deque</code> as the stack.'],
  complexity: '<p>O(n) time, O(n) space for the stack in the worst case.</p>'
},
{
  id: 'py-08', title: 'Merge overlapping intervals', difficulty: 'Medium', minutes: 20, p: 'P1', mode: 'timed', tags: ['py-sorting'],
  statement: `<p>Write <code>merge_intervals(intervals)</code>. Each interval is <code>[start, end]</code> (for example cold-room booking hours). Merge intervals that overlap or touch, and return them sorted by start.</p>`,
  fn: 'merge_intervals', tests: [T([[[1, 3], [2, 6], [8, 10], [15, 18]]], [[1, 6], [8, 10], [15, 18]]), T([[[1, 4], [4, 5]]], [[1, 5]]), T([[]], []), T([[[5, 6], [1, 2]]], [[1, 2], [5, 6]]), T([[[1, 10], [2, 3], [4, 8]]], [[1, 10]])], show: 2,
  starter: 'def merge_intervals(intervals):\n    pass\n',
  hints: ['If the intervals were sorted by start, overlapping ones would be next to each other.', 'Sort, then keep a result list. Compare each interval with the last merged one.', 'Overlap when <code>start &lt;= last_end</code>; then extend <code>last_end = max(last_end, end)</code>. Do not mutate the input lists.'],
  approach: `<p>Sort by start. Walk once: if the current interval starts before or at the end of the last merged interval, extend that end with <code>max</code>; otherwise start a new merged interval. Copy intervals into the result so the caller’s lists are not changed.</p>`,
  solution: R`
    def merge_intervals(intervals):
        merged = []
        for start, end in sorted(intervals):
            if merged and start <= merged[-1][1]:
                merged[-1][1] = max(merged[-1][1], end)
            else:
                merged.append([start, end])
        return merged`,
  dryrun: TABLE(['interval', 'merged after'], [['[1,3]', '[[1,3]]'], ['[2,6]', '2 ≤ 3 → [[1,6]]'], ['[8,10]', '8 > 6 → [[1,6],[8,10]]'], ['[15,18]', '[[1,6],[8,10],[15,18]]']]),
  edge: ['Empty list.', 'Touching intervals [1,4] and [4,5].', 'One interval inside another.', 'Unsorted input.'],
  wrong: ['Not sorting first.', 'Setting <code>last_end = end</code> instead of <code>max</code> (breaks [1,10],[2,3]).', 'Appending the input list objects and then modifying them, which mutates the caller’s data.'],
  followups: ['Insert a new interval into an already merged list.', 'Find the total covered length.', 'Do intervals that only touch count as overlapping? Ask.'],
  complexity: '<p>O(n log n) for sorting plus O(n) merge; O(n) output space.</p>'
},
{
  id: 'py-09', title: 'Total quantity per product (data transformation)', difficulty: 'Easy', minutes: 10, p: 'P0', mode: 'guided', tags: ['py-dicts', 'py-collections'],
  statement: `<p>Write <code>total_by_product(records)</code>. Each record is a dict with <code>"product"</code> and <code>"qty"</code>; qty may be an int or a string like <code>" 12 "</code>. Normalise product names (strip spaces, lower case). Skip records whose qty is not a whole number. Return a dict product → total, with keys in first-seen order.</p>`,
  fn: 'total_by_product', tests: [T([[{ product: 'Pen', qty: 5 }, { product: ' pen ', qty: '7' }, { product: 'Vial', qty: 'x' }, { product: 'vial', qty: 2 }]], { pen: 12, vial: 2 }), T([[]], {}), T([[{ product: 'A', qty: '1.5' }]], {}), T([[{ product: 'B', qty: -3 }, { product: 'b', qty: 3 }]], { b: 0 })], show: 2,
  starter: 'def total_by_product(records):\n    pass\n',
  hints: ['Normalise the key first: <code>r["product"].strip().lower()</code>.', 'Convert qty with <code>int(str(r["qty"]).strip())</code> inside try/except ValueError.', 'Accumulate with <code>totals[key] = totals.get(key, 0) + qty</code>.'],
  approach: `<p>One pass: clean the key, try to convert the quantity, skip on ValueError, accumulate in a dict. Dict insertion order gives first-seen order.</p>`,
  solution: R`
    def total_by_product(records):
        totals = {}
        for r in records:
            name = r["product"].strip().lower()
            try:
                qty = int(str(r["qty"]).strip())
            except ValueError:
                continue
            totals[name] = totals.get(name, 0) + qty
        return totals`,
  dryrun: TABLE(['record', 'key', 'qty', 'totals'], [["Pen, 5", 'pen', '5', '{pen: 5}'], ["' pen ', '7'", 'pen', '7', '{pen: 12}'], ["Vial, 'x'", 'vial', 'error', 'skip'], ["vial, 2", 'vial', '2', '{pen: 12, vial: 2}']]),
  edge: ['Empty input.', 'Decimal strings like "1.5" → skipped.', 'Negative quantities (kept here; a business rule might reject them).', 'Same product with different spacing/case.'],
  wrong: ['Not normalising names, producing separate "Pen" and "pen" totals.', '<code>int("1.5")</code> raises ValueError, while <code>int(1.5)</code> silently truncates; converting through <code>str</code> keeps the behaviour consistent.', 'Catching every exception instead of ValueError.'],
  followups: ['Also return the rejected records with reasons.', 'Group by product and month.', 'Do the same in SQL with GROUP BY.'],
  complexity: '<p>O(n) time, O(p) space for p products.</p>'
},
{
  id: 'py-10', title: 'Palindrome ignoring punctuation (two pointers)', difficulty: 'Easy', minutes: 10, p: 'P0', mode: 'guided', tags: ['py-patterns', 'py-strings'],
  statement: `<p>Write <code>is_clean_palindrome(s)</code>: True if <code>s</code> reads the same forwards and backwards when you ignore case and every character that is not a letter or digit. Use two pointers; do not build a reversed copy.</p>`,
  fn: 'is_clean_palindrome', tests: [T(["No 'x' in Nixon"], true), T(['SHP-1001'], false), T([''], true), T(['A man, a plan, a canal: Panama'], true), T(['ab'], false), T(['.,'], true)], show: 3,
  starter: 'def is_clean_palindrome(s):\n    pass\n',
  hints: ['Start one pointer at each end.', 'Skip characters that are not alphanumeric with <code>str.isalnum()</code>.', 'Compare lower-cased characters; move both pointers inward when they match.'],
  approach: `<p>Two pointers moving inward. Skip non-alphanumeric characters on either side, compare the rest case-insensitively, stop when the pointers meet.</p>`,
  solution: R`
    def is_clean_palindrome(s):
        left, right = 0, len(s) - 1
        while left < right:
            if not s[left].isalnum():
                left += 1
            elif not s[right].isalnum():
                right -= 1
            elif s[left].lower() != s[right].lower():
                return False
            else:
                left += 1
                right -= 1
        return True`,
  dryrun: TABLE(['left', 'right', 'chars', 'action'], [['0 N', '14 n', 'n = n', 'move both'], ['1 o', '13 o', 'match', 'move both'], ['2 space', '…', 'skip', 'left += 1'], ['…', '…', '…', 'continue until left ≥ right → True']]),
  edge: ['Empty string or only punctuation → True.', 'Digits count as characters.', 'Odd and even lengths.'],
  wrong: ['Comparing without lower-casing.', 'Moving both pointers when only one side is punctuation.', '<code>while left &lt;= right</code> is harmless here but compares a character with itself.'],
  followups: ['Allow deleting at most one character (valid palindrome II).', 'What is the space complexity of the reversed-copy version? O(n).', 'Unicode letters: isalnum() accepts them; is that desired?'],
  complexity: '<p>O(n) time, O(1) extra space.</p>'
},
{
  id: 'py-11', title: 'Second largest distinct number', difficulty: 'Easy', minutes: 10, p: 'P0', mode: 'timed', tags: ['py-patterns'],
  statement: `<p>Write <code>second_largest(nums)</code> returning the second largest <b>distinct</b> value, or <code>None</code> if it does not exist. This is the Python twin of the SQL “second highest salary” question.</p>`,
  fn: 'second_largest', tests: [T([[4, 1, 4, 3]], 3), T([[5, 5]], null), T([[]], null), T([[-1, -2]], -2), T([[2, 3]], 2), T([[7]], null), T([[1, 2, 3, 3]], 2)], show: 3,
  starter: 'def second_largest(nums):\n    pass\n',
  hints: ['What should happen with duplicates of the maximum?', 'Simple version: <code>sorted(set(nums))</code> and check its length.', 'One-pass version: track <code>first</code> and <code>second</code>, skipping values equal to <code>first</code>.'],
  approach: `<p>Remove duplicates, then the answer is the second element from the top if it exists. The one-pass variant keeps two variables and is O(1) space, which is a good follow-up answer.</p>`,
  solution: R`
    def second_largest(nums):
        first = second = None
        for x in nums:
            if first is None or x > first:
                first, second = x, first
            elif x != first and (second is None or x > second):
                second = x
        return second`,
  solutionNote: `<p>Equivalent short version: <code>u = sorted(set(nums)); return u[-2] if len(u) &gt;= 2 else None</code> (O(n log n)).</p>`,
  wrongCode: [R`
    def second_largest(nums):
        return sorted(nums)[-2] if len(nums) >= 2 else None`],
  dryrun: TABLE(['x', 'first', 'second'], [['4', '4', 'None'], ['1', '4', '1'], ['4', '4', '1 (equal to first: ignored)'], ['3', '4', '3']]),
  edge: ['All values equal → None.', 'Fewer than two elements.', 'Negative numbers (do not initialise with 0).', 'Duplicates of the second value.'],
  wrong: ['<code>sorted(nums)[-2]</code> returns 4 for [4, 1, 4, 3] (duplicates of the max). The test suite includes this case.', 'Initialising first/second to 0, which breaks for negative numbers.', 'Using <code>if first</code> instead of <code>first is None</code> (0 is falsy).'],
  followups: ['k-th largest distinct: <code>heapq.nlargest(k, set(nums))</code>.', 'Write the SQL version (SQL problem 1).', 'What if the input is a stream? The two-variable version works unchanged.'],
  complexity: '<p>One pass: O(n) time, O(1) space. Sorting version: O(n log n) time, O(n) space.</p>'
},
{
  id: 'py-12', title: 'Flatten a nested list', difficulty: 'Medium', minutes: 15, p: 'P1', mode: 'guided', tags: ['py-functions', 'py-lists'],
  statement: `<p>Write <code>flatten(nested)</code> that returns all non-list values from an arbitrarily nested list, in order.</p>`,
  fn: 'flatten', tests: [T([[1, [2, [3, 4]], 5]], [1, 2, 3, 4, 5]), T([[]], []), T([[[[]]]], []), T([[[1], [2, [3]]]], [1, 2, 3]), T([['a', ['b']]], ['a', 'b'])], show: 2,
  starter: 'def flatten(nested):\n    pass\n',
  hints: ['A nested list is a list whose items are either values or nested lists: a recursive definition.', 'For each item: if <code>isinstance(item, list)</code>, flatten it and extend; otherwise append.', 'Alternative without recursion: an explicit stack of iterators.'],
  approach: `<p>Recursion mirrors the structure: the result for a list is the concatenation of results for its items, and a non-list item is its own result.</p>`,
  solution: R`
    def flatten(nested):
        out = []
        for item in nested:
            if isinstance(item, list):
                out.extend(flatten(item))
            else:
                out.append(item)
        return out`,
  dryrun: TABLE(['call', 'returns'], [['flatten([3, 4])', '[3, 4]'], ['flatten([2, [3, 4]])', '[2] + [3, 4] = [2, 3, 4]'], ['flatten([1, [2, [3, 4]], 5])', '[1] + [2, 3, 4] + [5]']]),
  edge: ['Empty lists at any depth.', 'Strings are not lists here (do not iterate them).', 'Very deep nesting can hit the recursion limit (about 1000 by default).'],
  wrong: ['A one-level comprehension that only flattens depth 2.', 'Checking <code>hasattr(item, "__iter__")</code>, which also splits strings into characters.', 'Using a mutable default <code>out=[]</code> to accumulate across recursive calls.'],
  followups: ['Write it as a generator with <code>yield from</code>.', 'Iterative version with a stack for very deep inputs.', 'Flatten tuples too.'],
  complexity: '<p>O(n) time for n total elements; O(d) call-stack space for depth d plus O(n) output.</p>'
},
{
  id: 'py-13', title: 'Best single boost (the 45 vs 35 problem)', difficulty: 'Medium', minutes: 20, p: 'P0', mode: 'guided', tags: ['py-mutability', 'py-patterns'],
  statement: `<p>Write <code>best_single_boost(arr, k)</code>. Add <code>k</code> to <b>exactly one</b> element of <code>arr</code> to maximise the sum of <code>max(arr[j], arr[j+1])</code> over all adjacent pairs. Return that maximum sum. Do not modify the input. For a list with fewer than 2 elements return 0.</p><p>Study <a href="#/ex1">Special exercise 1</a> first if you have not.</p>`,
  fn: 'best_single_boost', tests: [T([[5, 5, 5, 5], 10], 35), T([[1, 2, 3], 10], 24), T([[7], 3], 0), T([[], 3], 0), T([[3, 9], 4], 13), T([[-5, -1, -8], 2], 2), T([[10, 1, 10], 5], 25)], show: 2,
  starter: 'def best_single_boost(arr, k):\n    pass\n',
  hints: ['Each trial must start from the original array.', 'Brute force: for each i, copy the array, boost i, compute the sum, keep the best.', 'O(n): only the pairs (i−1, i) and (i, i+1) change. Compute the base sum once and adjust those two pairs.'],
  approach: `<p>Brute force with a fresh copy per trial is correct in O(n²). The optimised version computes the base sum once and, for each index, replaces only the contributions of the pairs that include that index.</p>`,
  solution: R`
    def best_single_boost(arr, k):
        n = len(arr)
        if n < 2:
            return 0
        base = sum(max(arr[j], arr[j + 1]) for j in range(n - 1))
        best = float("-inf")
        for i in range(n):
            old = new = 0
            if i > 0:
                old += max(arr[i - 1], arr[i])
                new += max(arr[i - 1], arr[i] + k)
            if i < n - 1:
                old += max(arr[i], arr[i + 1])
                new += max(arr[i] + k, arr[i + 1])
            best = max(best, base - old + new)
        return best`,
  wrongCode: [R`
    def best_single_boost(arr, k):
        best = 0
        for i in range(len(arr)):
            arr[i] += k
            total = 0
            for j in range(len(arr) - 1):
                total += max(arr[j], arr[j + 1])
            best = max(best, total)
        return best`],
  dryrun: TABLE(['i', 'old pairs', 'new pairs', 'candidate (base 15)'], [['0', '5', '15', '25'], ['1', '5 + 5', '15 + 15', '35'], ['2', '5 + 5', '15 + 15', '35'], ['3', '5', '15', '25']]),
  edge: ['Fewer than two elements → 0.', 'Negative numbers: [-5, -1, -8] with k = 2 → boosting -1 to 1 gives max(-5, 1) + max(1, -8) = 2, the best option.', 'k = 0 → the base sum.', 'Boosting an end element affects only one pair.'],
  wrong: ['Carrying the boost over to the next trial (the interview bug: returns 45).', 'Starting <code>best = 0</code> when all candidates are negative.', 'Recomputing the full sum for each i in the “optimised” version.'],
  followups: ['Boost two different elements.', 'Return the index to boost as well.', 'Prove the O(n) version is correct: other pairs’ elements do not change.'],
  complexity: '<p>O(n) time, O(1) space for the delta version; brute force O(n²) time and O(n) space for the copy.</p>'
},
{
  id: 'py-14', title: 'Validate shipment rows', difficulty: 'Medium', minutes: 20, p: 'P0', mode: 'timed', tags: ['py-exceptions', 'py-files'],
  statement: `<p>Write <code>validate_shipments(rows)</code>. Each row is a dict with string values for <code>"id"</code>, <code>"qty"</code> and <code>"date"</code>. Check the rules in order and give the first failing reason:</p>
<ol><li><code>MISSING_ID</code>: id empty after strip.</li><li><code>DUPLICATE</code>: an earlier <b>valid</b> row had the same id.</li><li><code>BAD_QTY</code>: qty is not a whole number greater than 0.</li><li><code>BAD_DATE</code>: date is not a real date in <code>YYYY-MM-DD</code> form.</li></ol>
<p>Return <code>{"valid": [ids in order], "rejected": [[row_index, reason], ...]}</code> where row_index starts at 0.</p>`,
  fn: 'validate_shipments', tests: [
    T([[{ id: 'S1', qty: '5', date: '2026-01-05' }, { id: 'S1', qty: '5', date: '2026-01-05' }, { id: ' ', qty: '1', date: '2026-01-01' }, { id: 'S2', qty: '0', date: '2026-01-02' }, { id: 'S3', qty: '4', date: '2026-02-30' }, { id: 'S4', qty: '12', date: '2026-03-01' }]],
      { valid: ['S1', 'S4'], rejected: [[1, 'DUPLICATE'], [2, 'MISSING_ID'], [3, 'BAD_QTY'], [4, 'BAD_DATE']] }),
    T([[]], { valid: [], rejected: [] }),
    T([[{ id: 'S9', qty: '2.5', date: '2026-01-01' }, { id: 'S9', qty: '3', date: '2026-01-01' }]], { valid: ['S9'], rejected: [[0, 'BAD_QTY']] }),
    T([[{ id: 'S5', qty: '3', date: '01/03/2026' }]], { valid: [], rejected: [[0, 'BAD_DATE']] })], show: 1,
  starter: 'from datetime import datetime\n\ndef validate_shipments(rows):\n    pass\n',
  hints: ['Write a helper that returns the first failing reason, or None if the row is valid.', 'For quantity: <code>q.isdigit() and int(q) &gt; 0</code>. For the date: <code>datetime.strptime(d, "%Y-%m-%d")</code> inside try/except ValueError.', 'Track ids of valid rows in a set. Note the third test: a rejected row does not “claim” its id.'],
  approach: `<p>Loop with <code>enumerate</code>. Check the rules in order and stop at the first failure. Only add an id to the seen-set when the row passes every rule, so a later corrected row with the same id is accepted.</p>`,
  solution: R`
    from datetime import datetime

    def validate_shipments(rows):
        seen = set()
        valid, rejected = [], []
        for i, row in enumerate(rows):
            sid = row["id"].strip()
            qty = row["qty"].strip()
            reason = None
            if not sid:
                reason = "MISSING_ID"
            elif sid in seen:
                reason = "DUPLICATE"
            elif not (qty.isdigit() and int(qty) > 0):
                reason = "BAD_QTY"
            else:
                try:
                    datetime.strptime(row["date"].strip(), "%Y-%m-%d")
                except ValueError:
                    reason = "BAD_DATE"
            if reason:
                rejected.append([i, reason])
            else:
                seen.add(sid)
                valid.append(sid)
        return {"valid": valid, "rejected": rejected}`,
  dryrun: TABLE(['i', 'row', 'reason', 'seen after'], [['0', 'S1, 5, 2026-01-05', 'valid', '{S1}'], ['1', 'S1 again', 'DUPLICATE', '{S1}'], ['2', 'blank id', 'MISSING_ID', '{S1}'], ['3', 'qty 0', 'BAD_QTY', '{S1}'], ['4', '2026-02-30', 'BAD_DATE', '{S1}'], ['5', 'S4', 'valid', '{S1, S4}']]),
  edge: ['February 30 is not a real date: strptime rejects it.', 'Decimal and negative quantities.', 'An invalid row followed by a valid row with the same id.', 'Whitespace around values.'],
  wrong: ['Adding the id to <code>seen</code> before checking the other rules.', 'Validating dates with a regex only: "2026-02-30" passes a pattern check.', 'Using <code>int(qty)</code> without handling ValueError.'],
  followups: ['Return all reasons per row, not just the first.', 'Compare with the full mini-project validator.', 'How would you unit test this function with pytest?'],
  complexity: '<p>O(n) time, O(n) space for the seen-set and results.</p>'
},
{
  id: 'py-15', title: 'Longest substring without repeating characters', difficulty: 'Medium', minutes: 20, p: 'P1', mode: 'timed', tags: ['py-patterns', 'py-dicts'],
  statement: `<p>Write <code>longest_unique_len(s)</code> returning the length of the longest substring of <code>s</code> with no repeated character.</p>`,
  fn: 'longest_unique_len', tests: [T(['abcabcbb'], 3), T(['bbbbb'], 1), T(['pwwkew'], 3), T([''], 0), T(['dvdf'], 3), T(['abba'], 2)], show: 3,
  starter: 'def longest_unique_len(s):\n    pass\n',
  hints: ['Keep a window [left, right] that never contains a repeat.', 'Store the last index where each character was seen.', 'When s[right] was seen at index ≥ left, move left to that index + 1. Update the best length each step.'],
  approach: `<p>Sliding window. Expand right one character at a time. If the new character already appears inside the window, jump the left edge past its previous position. The <code>&gt;= left</code> check matters: an old occurrence outside the window must not move left backwards (the "abba" test).</p>`,
  solution: R`
    def longest_unique_len(s):
        last = {}
        left = best = 0
        for right, ch in enumerate(s):
            if ch in last and last[ch] >= left:
                left = last[ch] + 1
            last[ch] = right
            best = max(best, right - left + 1)
        return best`,
  dryrun: TABLE(['right', 'ch', 'left', 'window', 'best'], [['0', 'a', '0', 'a', '1'], ['1', 'b', '0', 'ab', '2'], ['2', 'b', '2', 'b', '2'], ['3', 'a', '2', 'ba (old a at 0 is outside)', '2']]),
  edge: ['Empty string.', 'All the same character.', 'A repeat that is outside the current window ("abba").'],
  wrong: ['Checking every substring: O(n³).', 'Moving left to <code>last[ch] + 1</code> without the <code>&gt;= left</code> check.', 'Clearing the whole window on each repeat, which skips valid windows ("dvdf").'],
  followups: ['Return the substring itself.', 'At most k distinct characters.', 'What is the space complexity for ASCII input? O(1): at most 128 keys.'],
  complexity: '<p>O(n) time; O(min(n, alphabet)) space.</p>'
},
{
  id: 'py-16', title: 'Debug: fix the restock function', difficulty: 'Easy', minutes: 15, p: 'P0', mode: 'guided', tags: ['py-mutability', 'py-defaults'], debug: true,
  statement: `<p>The function below should return a <b>new</b> stock dict with deliveries added, the <b>average delivery size</b> as a float (0.0 if there are no deliveries), and the <b>number of deliveries in this call</b>. It has four bugs. The helper <code>restock_report</code> (do not change it) shows what the caller sees after the call, including whether the caller’s dict was modified. Fix <code>restock</code> so every test passes.</p>`,
  fn: 'restock_report', tests: [T([{ pen: 5 }, [['pen', 3], ['vial', 4]]], [{ pen: 5 }, { pen: 8, vial: 4 }, 3.5, 2]), T([{}, []], [{}, {}, 0.0, 0]), T([{ pen: 1 }, [['pen', 1]]], [{ pen: 1 }, { pen: 2 }, 1.0, 1])], show: 3,
  starter: R`
    def restock(stock, deliveries, history=[]):
        updated = stock
        for product, qty in deliveries:
            updated[product] = updated[product] + qty
            history.append(product)
        avg = sum(q for _, q in deliveries) // len(deliveries)
        return updated, avg, len(history)

    def restock_report(stock, deliveries):
        # do not edit: shows what the caller's dict looks like after the call
        new_stock, avg, count = restock(stock, deliveries)
        return [stock, new_stock, avg, count]`,
  hints: ['Run it first and read the error. Then look at line 2: is <code>updated</code> a new dict?', 'Line 4 fails for a product not yet in stock. Line 6 uses <code>//</code> and divides by zero for empty deliveries.', 'The default <code>history=[]</code> is shared between calls. You do not even need history: count deliveries in this call.'],
  approach: `<p>Four bugs: (1) <code>updated = stock</code> aliases the caller’s dict, so the caller’s stock changes; copy it with <code>dict(stock)</code>. (2) <code>updated[product]</code> raises KeyError for new products; use <code>get(product, 0)</code>. (3) The mutable default <code>history</code> accumulates across calls; count <code>len(deliveries)</code> instead. (4) <code>//</code> truncates and fails on an empty list; use <code>/</code> with a guard.</p>`,
  solution: R`
    def restock(stock, deliveries):
        updated = dict(stock)
        for product, qty in deliveries:
            updated[product] = updated.get(product, 0) + qty
        count = len(deliveries)
        avg = sum(q for _, q in deliveries) / count if count else 0.0
        return updated, avg, count

    def restock_report(stock, deliveries):
        new_stock, avg, count = restock(stock, deliveries)
        return [stock, new_stock, avg, count]`,
  dryrun: TABLE(['Bug', 'Symptom', 'Fix'], [['alias', "caller's {pen: 5} becomes {pen: 8, ...}", 'dict(stock)'], ['KeyError', "'vial' not in stock", 'get(product, 0)'], ['shared default', 'count grows across calls: 2, 2, 3', 'count this call only'], ['// and ZeroDivisionError', '7 // 2 = 3; empty list crashes', '/ with a guard']]),
  edge: ['No deliveries.', 'New product not in stock.', 'Several calls in a row (exposes the shared default).'],
  wrong: ['Fixing only the error you see first.', '<code>updated = stock.copy()</code> is fine for flat dicts but would be shallow for nested values.', 'Replacing <code>history=[]</code> with <code>history=None</code> but still returning a cumulative count.'],
  followups: ['How would you write a unit test that proves the input is not mutated?', 'What if stock values were lists of batches (nested)? → deep copy or rebuild.', 'Why does <code>restock_report</code> expose the alias bug while a plain return-value test would not?'],
  complexity: '<p>O(d + s) time for d deliveries and s stock items (the copy); O(s) space.</p>'
}
);
