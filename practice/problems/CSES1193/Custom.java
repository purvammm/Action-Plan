class Custom {
    // Accepts any shortest path. The expected output says NO, or YES with the shortest length;
    // the actual path must have that length, start at A, stay on the map and off the walls at
    // every step, and finish on B.
    static boolean custom(String input, String expected, String actual) {
        String[] exp = expected.trim().split("\\s+"), act = actual.trim().split("\\s+");
        if (exp[0].equals("NO")) return act.length == 1 && act[0].equals("NO");
        if (act.length != 3 || !act[0].equals("YES")) return false;
        int len;
        try { len = Integer.parseInt(act[1]); } catch (NumberFormatException e) { return false; }
        if (len != Integer.parseInt(exp[1]) || act[2].length() != len) return false;
        String[] lines = input.split("\\R");
        String[] size = lines[0].trim().split("\\s+");
        int n = Integer.parseInt(size[0]), m = Integer.parseInt(size[1]);
        int r = -1, c = -1;
        for (int i = 0; i < n; i++) { int j = lines[1 + i].indexOf('A'); if (j >= 0) { r = i; c = j; } }
        for (char step : act[2].toCharArray()) {
            switch (step) {
                case 'U' -> r--;
                case 'D' -> r++;
                case 'L' -> c--;
                case 'R' -> c++;
                default -> { return false; }
            }
            if (r < 0 || r >= n || c < 0 || c >= m || lines[1 + r].charAt(c) == '#') return false;
        }
        return lines[1 + r].charAt(c) == 'B';
    }
}
