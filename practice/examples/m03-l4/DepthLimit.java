// Lesson 3.4 · How deep can a simple recursion go on the default stack? It recurses until the JVM
// throws StackOverflowError and prints the depth it reached, three times. The number changes from
// run to run (it depends on how much of the method the JIT has compiled, which changes the frame
// size) and from machine to machine, so read it as an order of magnitude.
// Run: java --source 21 DepthLimit.java
public class DepthLimit {
    static int depth;

    static long down(int[] seats, int i) {
        depth++;
        return seats[i % seats.length] + down(seats, i + 1);
    }

    public static void main(String[] args) {
        int[] seats = {2, 3, 5};
        for (int attempt = 1; attempt <= 3; attempt++) {
            depth = 0;
            try {
                down(seats, 0);
            } catch (StackOverflowError e) {
                System.out.println("attempt " + attempt + ": StackOverflowError after " + depth + " nested calls");
            }
        }
        System.out.println("Java " + System.getProperty("java.version") + ", " + System.getProperty("os.name"));
    }
}
