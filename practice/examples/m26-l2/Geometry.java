public class Geometry {
    record Point(long x, long y) {}

    // (b - a) x (c - a): > 0 if a, b, c turn left (counter-clockwise), < 0 right, 0 if collinear.
    static long cross(Point a, Point b, Point c) {
        return (b.x() - a.x()) * (c.y() - a.y()) - (b.y() - a.y()) * (c.x() - a.x());
    }

    static long dist2(Point a, Point b) {             // squared distance: exact in a long
        long dx = a.x() - b.x(), dy = a.y() - b.y();
        return dx * dx + dy * dy;
    }

    static String turn(long c) {
        return c > 0 ? "left" : c < 0 ? "right" : "none: collinear";
    }

    public static void main(String[] args) {
        // Survey coordinates of stations on a new line, in metres.
        Point vapi = new Point(0, 0), valsad = new Point(4, 1), navsari = new Point(6, 5), bilimora = new Point(8, 2);
        System.out.println("Vapi -> Valsad -> Navsari: cross = " + cross(vapi, valsad, navsari) + ", turn " + turn(cross(vapi, valsad, navsari)));
        System.out.println("Vapi -> Valsad -> Bilimora: cross = " + cross(vapi, valsad, bilimora) + ", turn " + turn(cross(vapi, valsad, bilimora)));
        System.out.println("Vapi -> Navsari -> Valsad: cross = " + cross(vapi, navsari, valsad) + ", turn " + turn(cross(vapi, navsari, valsad)));

        // The nearest of two depots to a passenger, with coordinates in millimetres.
        Point passenger = new Point(0, 0), depotA = new Point(316_227_766, 0), depotB = new Point(316_227_766, 1);
        System.out.println("squared distances: " + dist2(passenger, depotA) + " and " + dist2(passenger, depotB));
        System.out.println("long comparison says A is nearer: " + (dist2(passenger, depotA) < dist2(passenger, depotB)));
        double dA = Math.sqrt(dist2(passenger, depotA)), dB = Math.sqrt(dist2(passenger, depotB));
        System.out.println("Math.sqrt gives " + dA + " and " + dB + ", equal: " + (dA == dB));
        System.out.println("as doubles the squares are equal: " + ((double) dist2(passenger, depotA) == (double) (dist2(passenger, depotA) + 1)));
        long big = 1_000_000_000L;                      // coordinates up to 10^9: products up to 4 * 10^18
        System.out.println("largest cross product term: " + (2 * big) * (2 * big) + " < Long.MAX_VALUE " + Long.MAX_VALUE);
    }
}
