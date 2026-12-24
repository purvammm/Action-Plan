class Custom {
    // Accepts any valid split. If the expected output is IMPOSSIBLE, the answer must be exactly
    // that; otherwise it must give every pupil 1 or 2, and no friendship may lie inside a team.
    static boolean custom(String input, String expected, String actual) {
        String[] exp = expected.trim().split("\\s+"), act = actual.trim().split("\\s+");
        if (exp[0].equals("IMPOSSIBLE")) return act.length == 1 && act[0].equals("IMPOSSIBLE");
        String[] tok = input.trim().split("\\s+");
        int n = Integer.parseInt(tok[0]), m = Integer.parseInt(tok[1]);
        if (act.length != n) return false;
        int[] team = new int[n + 1];
        for (int p = 1; p <= n; p++) {
            if (act[p - 1].equals("1")) team[p] = 1;
            else if (act[p - 1].equals("2")) team[p] = 2;
            else return false;
        }
        for (int i = 0; i < m; i++) {
            int a = Integer.parseInt(tok[2 + 2 * i]), b = Integer.parseInt(tok[3 + 2 * i]);
            if (team[a] == team[b]) return false;
        }
        return true;
    }
}
