// Module quiz snippet for M1: an array parameter and an int parameter, changed inside a method.
public class QuizBump {
    static void bump(int[] a, int x) {
        a[0]++;
        x++;
    }

    public static void main(String[] args) {
        int[] v = {1};
        int x = 1;
        bump(v, x);
        System.out.println(v[0] + " " + x);
    }
}
