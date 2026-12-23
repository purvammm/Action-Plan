export default {
  id: "P0146", source: "LeetCode 146", site: "leetcode", num: 146, title: "LRU Cache", module: "m10",
  url: "https://leetcode.com/problems/lru-cache/", difficulty: "Medium", tier: 1, minutes: 35, patterns: ["design", "linked-list", "hashing"],
  wrong: [
    { id: "w1", label: "Evicting from the list but not from the map", defect: "state-leak",
      find: "            map.remove(lru.key);               // the node must know its key for this\n", replace: "",
      why: "", testIndex: 1 },
    { id: "w2", label: "A get that does not refresh recency", defect: "update-order",
      find: "        unlink(node);\n        pushFront(node);                       // a read makes the key most recent\n", replace: "",
      why: "", test: { ops: ["LRUCache", "put", "put", "get", "put", "get", "get"], a: [[2], [1, 1], [2, 2], [1], [3, 3], [2], [1]], e: [null, null, null, 1, null, -1, 1] } }
  ]
};
