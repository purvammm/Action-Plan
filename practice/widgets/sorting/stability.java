// Mirror of the sorting/stability engine (src/app/widgets/sorting.js): the same records, sorted by
// key with insertion sort (stable: a record only moves past strictly bigger keys) and with
// selection sort (unstable: swapping the smallest key forward can carry a record past an equal
// one). Labels show the input order of records that share a key. Records are recorded as
// [key, label] pairs, the form of the input, by the hidden rows helper.
// Check: node tools/verify-widgets.mjs --only sorting/stability
import java.util.*;

class Stability {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            List<?> raw = (List<?>) in.raw("records");
            Item[] records = new Item[raw.size()];
            for (int i = 0; i < records.length; i++) {
                List<?> r = (List<?>) raw.get(i);
                records[i] = new Item((int) (long) (Long) r.get(0), (String) r.get(1));
            }
            compare(records);
        });
    }

    /** The records as [key, label] pairs. */
    static List<Object> rows(Item[] a) {
        List<Object> out = new ArrayList<>();
        for (Item it : a) out.add(List.of(it.key(), it.label()));
        return out;
    }

    // @code-start
    record Item(int key, String label) {}

    static void compare(Item[] records) {
        Steps.after("Start with the records", "records", rows(records)); // @step
        Item[] stable = records.clone();
        insertionSort(stable);
        Steps.after("Check the stable result", "stable", rows(stable)); // @step
        Item[] unstable = records.clone();
        selectionSort(unstable);
        Steps.after("Check the unstable result", "stable", rows(stable), "unstable", rows(unstable)); // @step
    }

    // stable: a record moves left only past strictly bigger keys
    static void insertionSort(Item[] records) {
        for (int i = 1; i < records.length; i++) {
            Item cur = records[i];
            int j = i - 1;
            while (j >= 0 && records[j].key() > cur.key()) {
                records[j + 1] = records[j];
                j--;
            }
            records[j + 1] = cur;
            Steps.after("Insertion sort: insert each record", "i", i, "j", j, "records", rows(records)); // @step
        }
    }

    // unstable: swapping the smallest key forward can jump a record over an equal one
    static void selectionSort(Item[] records) {
        for (int i = 0; i < records.length - 1; i++) {
            int min = i;
            for (int j = i + 1; j < records.length; j++) {
                if (records[j].key() < records[min].key()) {
                    min = j;
                }
            }
            Item t = records[i];
            records[i] = records[min];
            records[min] = t;
            Steps.after("Selection sort: swap the smallest forward", "i", i, "min", min, "records", rows(records)); // @step
        }
    }
    // @code-end
}
