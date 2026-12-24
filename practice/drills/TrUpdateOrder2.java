public class TrUpdateOrder2 {
    public static void main(String[] args) {
        // Meant to print the Fibonacci numbers F(2) to F(6): 1 2 3 5 8
        int prev = 0, cur = 1;
        StringBuilder sb = new StringBuilder();
        for (int i = 2; i <= 6; i++) {
            prev = cur;
            cur = prev + cur;
            sb.append(cur).append(' ');
        }
        System.out.println(sb.toString().trim());
    }
}
