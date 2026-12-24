// Wrong version w4 of P0028: Comparing substrings with == (generated from the reference by tools/run-java.mjs)
class Solution {
    public int strStr(String haystack, String needle) {
        for (int i = 0; i + needle.length() <= haystack.length(); i++)
            if (haystack.substring(i, i + needle.length()) == needle) return i;   // compares references
        return -1;
    }
}
