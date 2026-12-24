// Wrong version w1 of P1472: Appending a visit without cutting the forward pages (generated from the reference by tools/run-java.mjs)
import java.util.*;

class BrowserHistory {
    // Invariant: pages[0..last] is the history that back and forward can reach, the current page
    // is pages[cur] with 0 <= cur <= last, and any entries after last are dead (a visit cut them off).
    private final List<String> pages = new ArrayList<>();
    private int cur = 0, last = 0;

    public BrowserHistory(String homepage) {
        pages.add(homepage);
    }

    public void visit(String url) {
        pages.add(url);                        // always appended at the end
        cur = pages.size() - 1;
        last = cur;                            // everything after cur is forward history: cut it off
    }

    public String back(int steps) {
        cur = Math.max(0, cur - steps);        // stop at the homepage
        return pages.get(cur);
    }

    public String forward(int steps) {
        cur = Math.min(last, cur + steps);     // stop at the newest live page
        return pages.get(cur);
    }
}
