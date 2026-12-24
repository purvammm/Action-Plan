class Brute {
    // Tries all three readings of every star ('(', ')' or nothing) and checks each resulting
    // string with a counter. 3^stars strings: tiny inputs only.
    public boolean checkValidString(String s) {
        return any(s.toCharArray(), 0);
    }

    private boolean any(char[] c, int i) {
        if (i == c.length) return balanced(c);
        if (c[i] != '*') return any(c, i + 1);
        for (char option : new char[]{'(', ')', ' '}) {
            c[i] = option;
            boolean ok = any(c, i + 1);
            c[i] = '*';
            if (ok) return true;
        }
        return false;
    }

    private boolean balanced(char[] c) {
        int open = 0;
        for (char x : c) {
            if (x == '(') open++;
            else if (x == ')' && --open < 0) return false;
        }
        return open == 0;
    }
}
