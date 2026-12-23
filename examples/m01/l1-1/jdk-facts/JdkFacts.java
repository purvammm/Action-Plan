// Prints the facts you check first on a new machine or CI runner.
public class JdkFacts {
    public static void main(String[] args) {
        Runtime.Version v = Runtime.version();
        System.out.println("feature release : " + v.feature());
        System.out.println("full version    : " + v);
        System.out.println("vendor          : " + System.getProperty("java.vendor"));
        System.out.println("vm              : " + System.getProperty("java.vm.name"));
        System.out.println("os / arch       : " + System.getProperty("os.name") + " / " + System.getProperty("os.arch"));
        System.out.println("processors      : " + Runtime.getRuntime().availableProcessors());
        System.out.println("max heap        : " + Runtime.getRuntime().maxMemory() / (1024 * 1024) + " MiB");
    }
}
