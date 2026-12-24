import java.util.*;

class BrowserHistory {
    // Invariant: pages[0..last] is the history that back and forward can reach, the current page
    // is pages[cur] with 0 <= cur <= last, and any entries after last are dead (a visit cut them off).
    private final List<String> pages = new ArrayList<>();
    private int cur = 0, last = 0;

    public BrowserHistory(String homepage) {
        pages.add(homepage);
        Trace.row("call", "BrowserHistory(" + homepage + ")", "returns", null, "cur", cur, "last", last, "stored pages", new ArrayList<>(pages)); // @trace
    }

    public void visit(String url) {
        cur++;
        if (cur == pages.size()) pages.add(url);
        else pages.set(cur, url);              // reuse a dead slot
        last = cur;                            // everything after cur is forward history: cut it off
        Trace.row("call", "visit(" + url + ")", "returns", null, "cur", cur, "last", last, "stored pages", new ArrayList<>(pages)); // @trace
    }

    public String back(int steps) {
        cur = Math.max(0, cur - steps);        // stop at the homepage
        Trace.row("call", "back(" + steps + ")", "returns", pages.get(cur), "cur", cur, "last", last, "stored pages", new ArrayList<>(pages)); // @trace
        return pages.get(cur);
    }

    public String forward(int steps) {
        cur = Math.min(last, cur + steps);     // stop at the newest live page
        Trace.row("call", "forward(" + steps + ")", "returns", pages.get(cur), "cur", cur, "last", last, "stored pages", new ArrayList<>(pages)); // @trace
        return pages.get(cur);
    }
}
