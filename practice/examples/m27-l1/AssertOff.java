public class AssertOff {
    public static void main(String[] args) {
        boolean on = false;
        assert on = true;                         // runs only when assertions are enabled
        System.out.println("assertions enabled: " + on);
        int size = -1;
        assert size >= 0 : "size went negative";  // silently skipped without -ea
        System.out.println("still running with size = " + size);
    }
}
