public class Containers {
    // Contract: move(n, from, to, via) lifts the top n containers of wagon `from` onto wagon `to`,
    // one at a time, using `via` as the spare. It assumes those n are the n lightest containers in
    // the yard, never puts a heavier container on a lighter one, leaves every other container
    // where it was, and returns the number of lifts it made.
    static long move(int n, char from, char to, char via, StringBuilder log) {
        if (n == 0) return 0;                                  // nothing to move
        long lifts = move(n - 1, from, via, to, log);          // trusted: the n - 1 lighter ones go to via
        if (log != null) log.append("lift container ").append(n).append(": ")
                            .append(from).append(" -> ").append(to).append('\n');
        lifts++;                                               // container n, now on top of from
        lifts += move(n - 1, via, to, from, log);              // trusted: the n - 1 go back on top of n
        return lifts;
    }

    public static void main(String[] args) {
        StringBuilder log = new StringBuilder();
        long lifts = move(3, 'A', 'C', 'B', log);
        System.out.print(log);
        System.out.println("3 containers: " + lifts + " lifts");
        System.out.println("20 containers: " + move(20, 'A', 'C', 'B', null) + " lifts");
    }
}
