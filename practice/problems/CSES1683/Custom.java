class Custom {
    // Any labelling of the kingdoms is accepted. The answer must state the same number of kingdoms k
    // as the expected output, use labels from 1 to k, and put two planets in the same kingdom exactly
    // when the expected output does: the labels must correspond one to one.
    static boolean custom(String input, String expected, String actual) {
        String[] e = expected.trim().split("\\s+"), a = actual.trim().split("\\s+");
        if (a.length != e.length || !a[0].equals(e[0])) return false;
        int k = Integer.parseInt(e[0]);
        int[] toActual = new int[k + 1], toExpected = new int[k + 1];
        for (int p = 1; p < e.length; p++) {
            int x = Integer.parseInt(e[p]), y;
            try { y = Integer.parseInt(a[p]); } catch (NumberFormatException ex) { return false; }
            if (y < 1 || y > k) return false;
            if (toActual[x] == 0 && toExpected[y] == 0) { toActual[x] = y; toExpected[y] = x; }
            else if (toActual[x] != y || toExpected[y] != x) return false;
        }
        return true;
    }
}
