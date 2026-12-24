class Brute {
    // Java's own regular-expression engine gives '.' and '*' the same meaning (a letter, any one
    // character, zero or more copies of the element before), and String.matches demands that the
    // whole string matches. It is an independent implementation, so it serves as the oracle.
    public boolean isMatch(String s, String p) {
        return java.util.regex.Pattern.matches(p, s);
    }
}
