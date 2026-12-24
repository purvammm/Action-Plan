// Wrong version w4 of P0678: Matching a leftover '(' with any star (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean checkValidString(String s) {
        int open = 0, stars = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') open++;
            else if (c == '*') stars++;
            else if (open > 0) open--;                    // close a real '(' first
            else if (stars > 0) stars--;                  // then let a star open for it
            else return false;
        }
        return open <= stars;                             // stars left over close the open brackets
    }
}
