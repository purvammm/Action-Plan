// Wrong version w3 of P0779: Building the rows (generated from the reference by tools/run-java.mjs)
class Solution {
    public int kthGrammar(int n, int k) {
        String row = "0";
        for (int r = 2; r <= n; r++) {                  // build every row, as the statement describes
            StringBuilder next = new StringBuilder();
            for (int i = 0; i < row.length(); i++) next.append(row.charAt(i) == '0' ? "01" : "10");
            row = next.toString();
        }
        return row.charAt(k - 1) - '0';
    }
}
