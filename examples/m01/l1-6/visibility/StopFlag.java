// A worker spins until another thread sets a flag. Without volatile the JIT
// may hoist the read out of the loop, so the worker never sees the change.
public class StopFlag {
    static boolean running = true;            // try: static volatile boolean running = true;

    public static void main(String[] args) throws Exception {
        Thread worker = new Thread(() -> {
            long spins = 0;
            while (running) { spins++; }
            System.out.println("worker stopped after " + (spins > 0 ? "many" : "no") + " spins");
        });
        worker.setDaemon(true);
        worker.start();
        Thread.sleep(500);                    // let the JIT compile the hot loop
        running = false;
        worker.join(2000);
        System.out.println(worker.isAlive() ? "worker is STILL RUNNING: it never saw running=false" : "worker saw the flag");
    }
}
