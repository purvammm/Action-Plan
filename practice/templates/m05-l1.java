class InPlaceTemplates {
    // Compact in place: keep the elements that pass a test, in their original order.
    // Invariant: nums[0..write) holds the kept elements of nums[0..read) in order, and
    // write <= read, so a write never overwrites a value that has not been read yet.
    // Returns the new length; nums[write..n) is leftover and means nothing.
    static int keepAtMostK(int[] nums, int k) {          // sorted input: at most k copies of each value
        int write = 0;
        for (int read = 0; read < nums.length; read++) {  // the for loop owns read: one step per element
            if (write < k || nums[read] != nums[write - k]) {   // what varies: the keep test
                nums[write] = nums[read];
                write++;                                  // only a kept element moves write
            }
        }
        return write;
    }

    // Merge two sorted runs into a, which has room for both: a[0..m) and b[0..n), a.length >= m + n.
    // Fill from the back. Invariant: a[write + 1..m + n) holds the largest elements, sorted, and
    // write == i + j + 1, so while b has elements left (j >= 0) write > i: no unread slot of a is written.
    static void mergeFromBack(int[] a, int m, int[] b, int n) {
        int i = m - 1, j = n - 1, write = m + n - 1;
        while (j >= 0) {                                  // once b is used up, a's rest is already in place
            if (i >= 0 && a[i] > b[j]) a[write--] = a[i--];
            else a[write--] = b[j--];
        }
    }

    // Reverse a[i..j] inclusive. Invariant: a[..i) and a(j..] are already in their final places.
    static void reverse(int[] a, int i, int j) {
        while (i < j) {
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
            i++;
            j--;
        }
    }

    // Rotate right by k with three reversals: O(n) time, O(1) extra space.
    static void rotateRight(int[] a, int k) {
        int n = a.length;
        if (n == 0) return;
        k %= n;                                           // k may be larger than n
        reverse(a, 0, n - 1);                             // the last k elements are now at the front, reversed
        reverse(a, 0, k - 1);                             // put them back in order
        reverse(a, k, n - 1);                             // and the other n - k as well
    }

    // Cyclic placement: value v in 1..n belongs at index v - 1. Each swap sends one value home
    // for good, so there are at most n swaps in total (O(n) amortised, although the loops nest).
    // Invariant after the first loop: nums[v - 1] == v for every v in 1..n that occurs in nums.
    static int firstMissingPositive(int[] nums) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {                     // the for loop owns i; the while never moves it
            while (nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) {
                int home = nums[i] - 1;                   // compare with the home slot, not with i + 1,
                int t = nums[home];                       // or a duplicate swaps with itself for ever
                nums[home] = nums[i];
                nums[i] = t;
            }
        }
        for (int i = 0; i < n; i++) {
            if (nums[i] != i + 1) return i + 1;           // what varies: the question asked of the placed array
        }
        return n + 1;
    }
}
