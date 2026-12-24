class Brute {
    // A recursive-descent parser for the grammar
    //     expr := term (('+' | '-') term)*        term := number (('*' | '/') number)*
    // which states the precedence rule directly. O(n) time, but a different method from the stack.
    private String s;
    private int pos;

    public int calculate(String s) {
        this.s = s.replace(" ", "");
        this.pos = 0;
        return (int) expr();
    }

    private long expr() {
        long value = term();
        while (pos < s.length()) {
            char op = s.charAt(pos++);
            long t = term();
            value = op == '+' ? value + t : value - t;
        }
        return value;
    }

    private long term() {
        long value = number();
        while (pos < s.length() && (s.charAt(pos) == '*' || s.charAt(pos) == '/')) {
            char op = s.charAt(pos++);
            long n = number();
            value = op == '*' ? value * n : value / n;
        }
        return value;
    }

    private long number() {
        long n = 0;
        while (pos < s.length() && Character.isDigit(s.charAt(pos))) n = n * 10 + (s.charAt(pos++) - '0');
        return n;
    }
}
