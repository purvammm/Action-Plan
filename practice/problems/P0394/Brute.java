class Brute {
    // Recursive descent: decode(i) reads letters and k[...] groups until a ']' or the end.
    // The position is shared through a field. O(output length) time, recursion depth = nesting.
    private String s;
    private int pos;

    public String decodeString(String s) {
        this.s = s;
        this.pos = 0;
        return decode();
    }

    private String decode() {
        StringBuilder out = new StringBuilder();
        while (pos < s.length() && s.charAt(pos) != ']') {
            char c = s.charAt(pos);
            if (Character.isLetter(c)) {
                out.append(c);
                pos++;
            } else {
                int k = 0;
                while (Character.isDigit(s.charAt(pos))) k = k * 10 + (s.charAt(pos++) - '0');
                pos++;                                  // skip '['
                String inner = decode();
                pos++;                                  // skip ']'
                for (int r = 0; r < k; r++) out.append(inner);
            }
        }
        return out.toString();
    }
}
