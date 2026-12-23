export default {
  id: "CSES1068", source: "CSES 1068", site: "cses", num: 1068, title: "Weird Algorithm", module: "m02",
  url: "https://cses.fi/problemset/task/1068", difficulty: "Easy", tier: 1, minutes: 15, patterns: ["io", "java"],
  wrong: [
    { id: "w1", label: "An int that overflows", defect: "overflow",
      find: "long n = Long.parseLong(in.readLine().trim());", replace: "int n = Integer.parseInt(in.readLine().trim());", why: "", testIndex: 6 }
  ]
};
