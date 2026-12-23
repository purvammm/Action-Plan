// Wrong version w1 of P1047: Replaying the removals literally (generated from the reference by tools/run-java.mjs)
class Solution {
    public String removeDuplicates(String s) {
        String before;
        do {                                          // remove every visible pair, then look again
            before = s;
            for (char c = 'a'; c <= 'z'; c++) s = s.replace("" + c + c, "");
        } while (!s.equals(before));
        return s;
    }
}
