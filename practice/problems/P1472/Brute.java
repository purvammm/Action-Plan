import java.util.*;

class Brute {
    // A list that really deletes the forward pages on every visit, and steps one page at a time:
    // slow (O(n) per visit, O(steps) per move) but obviously right.
    private final List<String> pages = new ArrayList<>();
    private int cur = 0;

    public Brute(String homepage) {
        pages.add(homepage);
    }

    public void visit(String url) {
        while (pages.size() > cur + 1) pages.remove(pages.size() - 1);
        pages.add(url);
        cur++;
    }

    public String back(int steps) {
        for (int s = 0; s < steps && cur > 0; s++) cur--;
        return pages.get(cur);
    }

    public String forward(int steps) {
        for (int s = 0; s < steps && cur + 1 < pages.size(); s++) cur++;
        return pages.get(cur);
    }
}
