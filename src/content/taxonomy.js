// taxonomy.js · fixed lists used across the course.

// The defect taxonomy (section A11). Each category links to a tracing drill and a
// "find the bug" item in drills.js.
export const defects = [
  { id: "contract", label: "Contract misread", hint: "Restate the output, the valid answers and the edge cases before planning." },
  { id: "constraint", label: "Constraint ignored", hint: "Read every bound: n, the value range, and whether values can be negative or repeated." },
  { id: "wrong-technique", label: "Wrong technique", hint: "Name the pattern and the cue that triggered it; try to break the choice with one input." },
  { id: "off-by-one", label: "Off-by-one or loop bound", hint: "Say what each index means (inclusive or exclusive) and check the first and last iteration." },
  { id: "state-leak", label: "State leaked or not reset (aliases, shared arrays)", hint: "Ask who else holds a reference, and what must be reset between uses." },
  { id: "invariant", label: "Invariant not stated or broken", hint: "Write the invariant as a comment above the loop and check it after every branch." },
  { id: "update-order", label: "Update order (record before query, move before check)", hint: "For each step, decide what must be read before it is overwritten." },
  { id: "edge-case", label: "Edge case missed", hint: "Run the checklist: empty, one, two, duplicates, all equal, negatives, zero, maximum values." },
  { id: "overflow", label: "Overflow", hint: "Multiply the largest count by the largest value; switch to long before it can exceed 2³¹ − 1." },
  { id: "collection-trap", label: "Boxed equality or a collection-API trap", hint: "Integer with ==, remove(int) versus remove(Object), mutated keys, comparator subtraction." },
  { id: "null-pointer", label: "Null or pointer order", hint: "Check for null before dereferencing; save next before you overwrite it." },
  { id: "visited", label: "Visited marked at the wrong time", hint: "Mark when you enqueue (BFS) or when you enter (DFS), and include every part of the state." },
  { id: "recursion", label: "Recursion base case or return value", hint: "State what the call returns for the smallest input and how the parent combines results." },
  { id: "greedy", label: "Greedy choice not justified", hint: "Write the exchange argument or find a counterexample before coding." },
  { id: "modulo", label: "Negative modulo or integer division", hint: "Java's % keeps the dividend's sign; use Math.floorMod and check rounding of /." },
  { id: "too-slow", label: "Complexity too high (time limit exceeded)", hint: "Compare your complexity with the constraints table before coding." },
  { id: "io", label: "Input or output handling", hint: "Use a fast reader, read every token, print in the exact format, flush once." },
  { id: "other", label: "Other", hint: "Describe it in the log; if it repeats, it deserves a category of its own." }
];

// The problem-solving stages (Loksa et al. 2016), used by the six questions and the
// "Which stage am I stuck in?" check at every hint.
export const stages = [
  { id: "reinterpret", label: "Reinterpret the prompt", question: "Can I restate the input, output and valid answers, with an example I solved by hand?" },
  { id: "related", label: "Look for related problems", question: "Which problems or patterns have I seen with the same cue?" },
  { id: "search", label: "Search for an approach", question: "What is the brute force, and where is its bottleneck?" },
  { id: "evaluate", label: "Evaluate the approach", question: "Does it meet the target complexity, and which input would break it?" },
  { id: "implement", label: "Implement", question: "Can I write it from the invariant, one subgoal at a time?" },
  { id: "verify", label: "Evaluate the implementation", question: "Which tests did I choose before running, and do they pass?" }
];

// The six questions asked before coding (carried over from the 90-day guide), with their stage.
export const sixQuestions = [
  { id: "contract", stage: "reinterpret", label: "The contract", prompt: "What goes in, what comes out, and what counts as a valid answer? Which clarifying questions would you ask?" },
  { id: "constraints", stage: "reinterpret", label: "Constraints and target complexity", prompt: "Copy the bounds. What complexity do they allow? Do values need long?" },
  { id: "example", stage: "reinterpret", label: "One example by hand", prompt: "Solve one example by hand and write the expected output. Your hand method is often the algorithm." },
  { id: "brute", stage: "search", label: "Brute force and its cost", prompt: "The slowest correct method and its time and space." },
  { id: "bottleneck", stage: "search", label: "The bottleneck", prompt: "Which repeated work does the brute force do, and what would remove it?" },
  { id: "invariant", stage: "evaluate", label: "The invariant and the input that breaks it", prompt: "What stays true after every step? Which input would break your technique?" }
];

// The time ladder for one attempt (minutes) and the hint levels it unlocks.
export const timeLadder = { hint1: 20, hint2: 28, idea: 33, solution: 40, cap: 60, weekdayStop: 40 };
export const hintLevels = [
  { level: 0, label: "No help" },
  { level: 1, label: "Hint 1: a direction" },
  { level: 2, label: "Hint 2: the key invariant or state" },
  { level: 3, label: "The key idea" },
  { level: 4, label: "Read the full solution" }
];
export const outcomes = [
  { id: "clean", label: "Clean solve (no hints, within time)" },
  { id: "hinted", label: "Solved with hints" },
  { id: "read", label: "Read the solution" },
  { id: "failed", label: "Failed (time cap reached, not solved)" }
];

// Lesson labels (B4) and difficulty levels.
export const lessonLabels = ["Core", "High priority", "Good to know"];
export const difficulties = ["Easy", "Medium", "Hard"];
