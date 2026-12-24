// Wrong version w2 of P1472: Clamping forward to the list size (generated from the reference by tools/run-java.mjs)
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
        cur++;
        if (cur == pages.size()) pages.add(url);
        else pages.set(cur, url);              // reuse a dead slot
        last = cur;                            // everything after cur is forward history: cut it off
    }

    public String back(int steps) {
        cur = Math.max(0, cur - steps);        // stop at the homepage
        return pages.get(cur);
    }

    public String forward(int steps) {
        cur = Math.min(pages.size() - 1, cur + steps);
        return pages.get(cur);
    }
}
