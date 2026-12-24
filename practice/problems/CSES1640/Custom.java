class Custom {
    // Accepts any valid pair, in either order. If the expected output is IMPOSSIBLE, the answer must be
    // exactly IMPOSSIBLE; otherwise it must name two different positions from 1 to n whose values add
    // up to x.
    static boolean custom(String input, String expected, String actual) {
        String[] exp = expected.trim().split("\\s+"), act = actual.trim().split("\\s+");
        if (exp[0].equals("IMPOSSIBLE")) return act.length == 1 && act[0].equals("IMPOSSIBLE");
        if (act.length != 2) return false;
        String[] tok = input.trim().split("\\s+");
        int n = Integer.parseInt(tok[0]);
        long x = Long.parseLong(tok[1]);
        int i, j;
        try { i = Integer.parseInt(act[0]); j = Integer.parseInt(act[1]); } catch (NumberFormatException e) { return false; }
        if (i < 1 || i > n || j < 1 || j > n || i == j) return false;
        return Long.parseLong(tok[1 + i]) + Long.parseLong(tok[1 + j]) == x;
    }
}
