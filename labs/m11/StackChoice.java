import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.LinkedList;
import java.util.Random;
import java.util.Stack;

// Module 11 lab, the investigation: the Overtaking Trains scan (the first later train that arrives
// strictly earlier) with four different stacks, on two timetables of 2 000 000 trains:
//   random   - random arrival times: most trains are overtaken soon, so the stack stays shallow;
//   ordered  - arrivals in departure order: nobody is overtaken, so every train stays on the stack.
// It prints the pushes and pops of one scan (they do not depend on the stack class) and, for each
// class, the best time of 5 rounds after 2 warm-up rounds. Times differ between machines and runs.
// Run:   java --source 21 StackChoice.java
// Then:  java -XX:+UseParallelGC --source 21 StackChoice.java
public class StackChoice {
    static final int N = 2_000_000;
    static long pushes, pops;

    static int[] withArrayDeque(int[] arrival) {
        int[] answer = new int[arrival.length];
        Arrays.fill(answer, -1);
        ArrayDeque<Integer> waiting = new ArrayDeque<>();
        for (int i = 0; i < arrival.length; i++) {
            while (!waiting.isEmpty() && arrival[waiting.peek()] > arrival[i]) answer[waiting.pop()] = i;
            waiting.push(i);
        }
        return answer;
    }

    static int[] withStack(int[] arrival) {
        int[] answer = new int[arrival.length];
        Arrays.fill(answer, -1);
        Stack<Integer> waiting = new Stack<>();
        for (int i = 0; i < arrival.length; i++) {
            while (!waiting.isEmpty() && arrival[waiting.peek()] > arrival[i]) answer[waiting.pop()] = i;
            waiting.push(i);
        }
        return answer;
    }

    static int[] withLinkedList(int[] arrival) {
        int[] answer = new int[arrival.length];
        Arrays.fill(answer, -1);
        LinkedList<Integer> waiting = new LinkedList<>();
        for (int i = 0; i < arrival.length; i++) {
            while (!waiting.isEmpty() && arrival[waiting.peek()] > arrival[i]) answer[waiting.pop()] = i;
            waiting.push(i);
        }
        return answer;
    }

    // An int[] used as the stack: waiting[0..size) holds train indices, the top at size - 1.
    static int[] withIntArray(int[] arrival) {
        int[] answer = new int[arrival.length];
        Arrays.fill(answer, -1);
        int[] waiting = new int[arrival.length];
        int size = 0;
        for (int i = 0; i < arrival.length; i++) {
            while (size > 0 && arrival[waiting[size - 1]] > arrival[i]) {
                answer[waiting[--size]] = i;
                pops++;
            }
            waiting[size++] = i;
            pushes++;
        }
        return answer;
    }

    interface Scan { int[] run(int[] arrival); }

    static void time(String label, Scan scan, int[] arrival, int[] expected) {
        long best = Long.MAX_VALUE;
        for (int round = 0; round < 7; round++) {
            long t0 = System.nanoTime();
            int[] answer = scan.run(arrival);
            long t = System.nanoTime() - t0;
            if (round == 0 && !Arrays.equals(answer, expected)) throw new AssertionError(label + " gave a different answer");
            if (round >= 2) best = Math.min(best, t);
        }
        System.out.printf("    %-20s %6.1f ms%n", label, best / 1e6);
    }

    static void run(String shape, int[] arrival) {
        pushes = 0;
        pops = 0;
        int[] expected = withIntArray(arrival);
        long overtaken = Arrays.stream(expected).filter(x -> x >= 0).count();
        System.out.printf("%s: %d pushes, %d pops, %d trains overtaken%n", shape, pushes, pops, overtaken);
        time("ArrayDeque<Integer>", StackChoice::withArrayDeque, arrival, expected);
        time("Stack<Integer>", StackChoice::withStack, arrival, expected);
        time("LinkedList<Integer>", StackChoice::withLinkedList, arrival, expected);
        time("int[] stack", StackChoice::withIntArray, arrival, expected);
    }

    public static void main(String[] args) {
        System.out.println("Java " + System.getProperty("java.version") + ", " + N + " trains");
        Random rnd = new Random(9);
        int[] random = new int[N];
        for (int i = 0; i < N; i++) random[i] = rnd.nextInt(1_000_000_000);
        int[] ordered = new int[N];
        for (int i = 0; i < N; i++) ordered[i] = i;
        run("random", random);
        run("ordered", ordered);
    }
}
