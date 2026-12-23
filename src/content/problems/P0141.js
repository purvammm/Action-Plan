export default {
  id: "P0141", source: "LeetCode 141", site: "leetcode", num: 141, title: "Linked List Cycle", module: "m10",
  url: "https://leetcode.com/problems/linked-list-cycle/", difficulty: "Easy", tier: 1, minutes: 20, patterns: ["fast-slow", "linked-list"],
  wrong: [
    { id: "w1", label: "Checking fast.next before fast", defect: "null-pointer",
      find: "while (fast != null && fast.next != null)", replace: "while (fast.next != null && fast != null)", why: "", test: { a: [[1, 2], -1], e: false } },
    { id: "w2", label: "Comparing values instead of nodes", defect: "collection-trap",
      find: "if (slow == fast) return true;", replace: "if (slow.val == fast.val) return true;", why: "", test: { a: [[7, 7, 7], -1], e: false } }
  ]
};
