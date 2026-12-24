// Wrong version w1 of P0020: Counting each kind separately (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isValid(String s) {
        int round = 0, square = 0, curly = 0;
        for (char c : s.toCharArray()) {
            switch (c) {
                case '(' -> round++;
                case ')' -> round--;
                case '[' -> square++;
                case ']' -> square--;
                case '{' -> curly++;
                default -> curly--;
            }
            if (round < 0 || square < 0 || curly < 0) return false;   // a closer with nothing open
        }
        return round == 0 && square == 0 && curly == 0;
    }
}
