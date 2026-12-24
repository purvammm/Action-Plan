public class Tally {
    static void tally(int[] delays, int i, int count) {
        if (i == delays.length) return;
        if (delays[i] > 5) count++;
        tally(delays, i + 1, count);
    }

    public static void main(String[] args) {
        int count = 0;
        tally(new int[]{9, 0, 14}, 0, count);
        System.out.println(count);
    }
}
