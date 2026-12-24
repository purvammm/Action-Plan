import java.util.*;

class Brute {
    // Tries every legal sequence of moves: let the next coach in, or let the coach at the open end
    // out when it is the next one requested. Exponential in general; tiny inputs only.
    public boolean canExitInOrder(int[] entry, int[] exit) {
        return search(entry, exit, 0, 0, new ArrayList<>());
    }

    private boolean search(int[] entry, int[] exit, int in, int out, List<Integer> siding) {
        if (out == exit.length) return true;
        if (!siding.isEmpty()) {
            int open = siding.get(siding.size() - 1);
            if (open == exit[out]) {
                List<Integer> after = new ArrayList<>(siding);
                after.remove(after.size() - 1);
                if (search(entry, exit, in, out + 1, after)) return true;
            }
        }
        if (in < entry.length) {
            List<Integer> after = new ArrayList<>(siding);
            after.add(entry[in]);
            if (search(entry, exit, in + 1, out, after)) return true;
        }
        return false;
    }
}
