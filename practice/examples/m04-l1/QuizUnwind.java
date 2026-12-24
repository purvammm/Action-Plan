public class QuizUnwind {
    // The module quiz asks for this output: the print runs after the call, on the way back up.
    static void p(int n) {
        if (n == 0) return;
        p(n - 1);
        System.out.print(n);
    }

    public static void main(String[] args) {
        p(3);
        System.out.println();
    }
}
