public class TrOffByOne1 {
    public static void main(String[] args) {
        int[] load = {3, 1, 4, 1, 5};
        int k = 3, windows = 0, best = 0;
        for (int i = 0; i + k < load.length; i++) {
            int sum = 0;
            for (int j = i; j < i + k; j++) sum += load[j];
            windows++;
            best = Math.max(best, sum);
        }
        System.out.println(windows + " " + best);
    }
}
