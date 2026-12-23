// Wrong version w3 of P0242: Comparing two count arrays with equals (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isAnagram(String s, String t) {
        int[] countS = new int[26], countT = new int[26];
        for (char c : s.toCharArray()) countS[c - 'a']++;
        for (char c : t.toCharArray()) countT[c - 'a']++;
        return countS.equals(countT);             // arrays inherit equals from Object
    }
}
