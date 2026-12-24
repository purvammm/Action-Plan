// Wrong version w1 of P0227: Applying every operator from left to right (generated from the reference by tools/run-java.mjs)
class Solution {
    public int calculate(String s) {
        int result = 0, num = 0;
        char op = '+';
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isDigit(c)) num = num * 10 + (c - '0');
            if ((!Character.isDigit(c) && c != ' ') || i == s.length() - 1) {
                switch (op) {
                    case '+' -> result += num;
                    case '-' -> result -= num;
                    case '*' -> result *= num;
                    case '/' -> result /= num;
                }
                op = c;
                num = 0;
            }
        }
        return result;
    }
}
