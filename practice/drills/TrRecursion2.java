public class TrRecursion2 {
    record Stop(int footfall, Stop left, Stop right) {}

    // Meant to count the stops whose daily footfall is above the limit.
    static int countAbove(Stop s, int limit) {
        if (s == null) return 0;
        int count = s.footfall() > limit ? 1 : 0;
        countAbove(s.left(), limit);
        countAbove(s.right(), limit);
        return count;
    }

    public static void main(String[] args) {
        Stop line = new Stop(7,
                new Stop(3, new Stop(1, null, null), new Stop(9, null, null)),
                new Stop(8, null, null));
        System.out.println(countAbove(line, 5));
        System.out.println(countAbove(line.left(), 5));
        System.out.println(countAbove(line, 10));
    }
}
