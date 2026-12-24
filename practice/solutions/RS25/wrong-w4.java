// Wrong version w4 of RS25: The plain recursion on both lists (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minEdits(String[] oldStops, String[] newStops) {
        return edits(oldStops, newStops, 0, 0);
    }

    private int edits(String[] a, String[] b, int i, int j) {   // turn a[i..] into b[j..]
        if (i == a.length) return b.length - j;                  // insert the rest
        if (j == b.length) return a.length - i;                  // delete the rest
        if (a[i].equals(b[j])) return edits(a, b, i + 1, j + 1);
        return 1 + Math.min(edits(a, b, i + 1, j), edits(a, b, i, j + 1));
    }
}
