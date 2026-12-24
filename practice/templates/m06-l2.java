import java.util.function.IntPredicate;

// Lesson 6.2 · Same-direction and partition pointers.
class SameDirectionAndPartition {

    // Three-way partition around a pivot value (the Dutch national flag, generalised).
    static void threeWay(int[] a, int pivot) {
        int low = 0, mid = 0, high = a.length - 1;
        // Invariant: a[0..low) < pivot, a[low..mid) == pivot, a[mid..high] not examined yet,
        //            a(high..n - 1] > pivot. Each step examines a[mid] and shrinks mid..high by one.
        while (mid <= high) {                  // <=: the cell at mid == high is still unexamined
            if (a[mid] < pivot) swap(a, low++, mid++);        // a[low] was == pivot (or the same cell)
            else if (a[mid] == pivot) mid++;
            else swap(a, mid, high--);         // mid stays: the value from high is not examined yet
        }
    }

    // Fast and slow in the same direction: keep the values that pass, in their original order.
    // Returns how many were kept; they are in a[0..kept).
    static int keepIf(int[] a, IntPredicate keep) {
        int write = 0;
        // Invariant: a[0..write) holds, in order, the kept values among a[0..read).
        for (int read = 0; read < a.length; read++) {
            if (keep.test(a[read])) a[write++] = a[read];
        }
        return write;
    }

    // Converging pointers that skip what does not count (here: anything but letters and digits).
    static boolean isPalindrome(String s) {
        int i = 0, j = s.length() - 1;
        // Invariant: the counted characters outside [i, j] match in mirror pairs.
        while (i < j) {
            if (!Character.isLetterOrDigit(s.charAt(i))) { i++; continue; }
            if (!Character.isLetterOrDigit(s.charAt(j))) { j--; continue; }
            if (Character.toLowerCase(s.charAt(i)) != Character.toLowerCase(s.charAt(j))) return false;
            i++;
            j--;
        }
        return true;
    }

    // At most one deletion: at the first mismatch the deleted character must be s[i] or s[j].
    static boolean palindromeAfterOneDeletion(String s) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            if (s.charAt(i) != s.charAt(j)) return isRange(s, i + 1, j) || isRange(s, i, j - 1);
            i++;
            j--;
        }
        return true;
    }

    static boolean isRange(String s, int i, int j) {
        while (i < j) if (s.charAt(i++) != s.charAt(j--)) return false;
        return true;
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
