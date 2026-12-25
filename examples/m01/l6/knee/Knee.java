// Knee.java: why designs plan for about 60-70% utilisation at the peak.
// One resource serves one request at a time (a disk queue, a lock, a single-threaded process), 2 ms per
// request on average. Requests arrive at random (Poisson). We push the arrival rate up and measure the wait.
// Run: java Knee.java   (Java 25; seeded, so every run prints the same numbers)
import java.util.Arrays;
import java.util.Random;

public class Knee {
    static final double SERVICE_MS = 2.0;           // mean service time: capacity is 500 requests a second
    static final int REQUESTS = 400_000;            // per utilisation level

    public static void main(String[] args) {
        System.out.println("One server, 2 ms mean service time (capacity 500 req/s), 400,000 requests per row");
        System.out.println();
        System.out.println("utilisation  arrivals/s  mean ms  p99 ms  p99 formula ms  p99 vs 50% load");
        double p99AtHalf = 0;
        for (double rho : new double[] {0.50, 0.60, 0.70, 0.80, 0.90, 0.95}) {
            double[] latency = simulate(rho, new Random(42));
            Arrays.sort(latency);
            double mean = Arrays.stream(latency).average().orElse(0);
            double p99 = latency[(int) Math.ceil(0.99 * latency.length) - 1];
            if (rho == 0.50) p99AtHalf = p99;
            // M/M/1 theory: response time is exponential with rate (mu - lambda), so p99 = ln(100) / (mu - lambda)
            double mu = 1000.0 / SERVICE_MS, lambda = rho * mu;
            double formula = Math.log(100) / (mu - lambda) * 1000.0;
            System.out.printf("    %3.0f%%       %5.0f      %5.1f   %5.1f       %5.1f          x%.1f%n",
                    rho * 100, lambda, mean, p99, formula, p99 / p99AtHalf);
        }
        System.out.println();
        System.out.println("From 50% to 90% busy, the work per request is the same but p99 grows about five times:");
        System.out.println("requests wait behind each other. That is the knee the 60% planning target stays below.");
    }

    /** Response times (queueing + service) of one FIFO server with Poisson arrivals and exponential service. */
    static double[] simulate(double utilisation, Random rnd) {
        double meanGap = SERVICE_MS / utilisation;    // arrivals per ms = utilisation / service time
        double[] out = new double[REQUESTS];
        double arrival = 0, serverFreeAt = 0;
        for (int i = 0; i < REQUESTS; i++) {
            arrival += exp(rnd, meanGap);
            double start = Math.max(arrival, serverFreeAt);   // wait if the server is still busy
            serverFreeAt = start + exp(rnd, SERVICE_MS);
            out[i] = serverFreeAt - arrival;                  // what the caller sees
        }
        return out;
    }

    static double exp(Random rnd, double mean) { return -Math.log(1.0 - rnd.nextDouble()) * mean; }
}
