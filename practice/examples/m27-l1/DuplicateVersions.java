import java.util.ArrayList;
import java.util.List;

public class DuplicateVersions {
    static int snapId = 0;
    static List<int[]> h = new ArrayList<>();          // (version, status) pairs of one seat

    static void setBuggy(int status) {
        h.add(new int[]{snapId, status});
    }

    static void setFixed(int status) {
        if (!h.isEmpty() && h.get(h.size() - 1)[0] == snapId) h.get(h.size() - 1)[1] = status; else h.add(new int[]{snapId, status});
    }

    // The first pair with version >= s; if it is exactly s, its status, else the pair before it.
    static int get(int s) {
        int lo = 0, hi = h.size();
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (h.get(mid)[0] >= s) hi = mid; else lo = mid + 1;
        }
        if (lo < h.size() && h.get(lo)[0] == s) return h.get(lo)[1];
        return lo == 0 ? 0 : h.get(lo - 1)[1];
    }

    public static void main(String[] args) {
        setBuggy(1);                                     // booked
        setBuggy(2);                                     // then blocked, before the same snapshot
        snapId++;
        System.out.println("buggy: get(0) = " + get(0) + ", pairs " + h.size());
        h.clear();
        snapId = 0;
        setFixed(1);
        setFixed(2);
        snapId++;
        System.out.println("fixed: get(0) = " + get(0) + ", pairs " + h.size());
    }
}
