// Lesson 2.5 · try-it 3: an old-style switch without break, and two fixes.
public class QuotaSwitch {
    static int buggyFare(char quota) {
        int fare = 0;
        switch (quota) {
            case 'G': fare = 50_000;
            case 'T': fare = 65_000;
            default: fare = 0;
        }
        return fare;
    }

    static int withBreak(char quota) {
        int fare = 0;
        switch (quota) {
            case 'G': fare = 50_000; break;
            case 'T': fare = 65_000; break;
            default: fare = 0;
        }
        return fare;
    }

    static int withArrows(char quota) {
        return switch (quota) {
            case 'G' -> 50_000;
            case 'T' -> 65_000;
            default -> 0;
        };
    }

    public static void main(String[] args) {
        for (char q : new char[]{'G', 'T'})
            System.out.println(q + ": buggy " + buggyFare(q) + ", with break " + withBreak(q) + ", with arrows " + withArrows(q));
    }
}
