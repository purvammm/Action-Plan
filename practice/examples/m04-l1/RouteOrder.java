public class RouteOrder {
    // Work done before the recursive call happens on the way down, in call order.
    static void outward(String[] route, int i, StringBuilder out) {
        if (i == route.length) return;                 // the smallest input: no stations left
        out.append(route[i]).append(i < route.length - 1 ? " -> " : "");
        outward(route, i + 1, out);
    }

    // Work done after the recursive call happens on the way back up, in reverse order.
    static void homeward(String[] route, int i, StringBuilder out) {
        if (i == route.length) return;
        homeward(route, i + 1, out);
        out.append(route[i]).append(i > 0 ? " -> " : "");
    }

    public static void main(String[] args) {
        String[] route = {"Mumbai", "Surat", "Vadodara", "Ahmedabad"};
        StringBuilder out = new StringBuilder();
        outward(route, 0, out);
        System.out.println("outward:  " + out);
        out.setLength(0);
        homeward(route, 0, out);
        System.out.println("homeward: " + out);
    }
}
