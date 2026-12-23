// Wrong version w3 of P0344: Reversing into a new array and reassigning the parameter (generated from the reference by tools/run-java.mjs)
class Solution {
    public void reverseString(char[] s) {
        char[] reversed = new char[s.length];
        for (int i = 0; i < s.length; i++) reversed[i] = s[s.length - 1 - i];
        s = reversed;                            // changes only the local variable s
    }
}
