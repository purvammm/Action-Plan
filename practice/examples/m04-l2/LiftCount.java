public class LiftCount {
    static long move(int n, char from, char to, char via) {
        if (n == 0) return 0;
        long lifts = move(n - 1, from, via, to);
        lifts++;
        lifts += move(n - 1, via, to, from);
        return lifts;
    }

    public static void main(String[] args) {
        System.out.println("n = 4: " + move(4, 'A', 'C', 'B'));
        System.out.println("n = 10: " + move(10, 'A', 'C', 'B'));
    }
}
