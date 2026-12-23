export default {
  id: "P0210", source: "LeetCode 210", site: "leetcode", num: 210, title: "Course Schedule II", module: "m20",
  url: "https://leetcode.com/problems/course-schedule-ii/", difficulty: "Medium", tier: 2, minutes: 30, patterns: ["topo-sort"],
  wrong: [
    { id: "w1", label: "Reversed edge direction", defect: "contract",
      find: "            next.get(p[1]).add(p[0]);\n            indegree[p[0]]++;", replace: "            next.get(p[0]).add(p[1]);\n            indegree[p[1]]++;", why: "", test: { a: [2, [[1, 0]]], e: [0, 1] } },
    { id: "w2", label: "Returning a partial order when a cycle remains", defect: "edge-case",
      find: "return size == numCourses ? order : new int[0];", replace: "return order;", why: "", test: { a: [2, [[1, 0], [0, 1]]], e: [] } }
  ]
};
