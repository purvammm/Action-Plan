import java.util.Arrays;

// The "predict" task of lesson 6.2: a three-way partition around the pivot 3.
public class ThreeWayPredict {
    public static void main(String[] args) {
        int[] a = {3, 5, 1, 3, 2};
        int pivot = 3, low = 0, mid = 0, high = a.length - 1;
        while (mid <= high) {
            if (a[mid] < pivot) { int t = a[low]; a[low] = a[mid]; a[mid] = t; low++; mid++; }
            else if (a[mid] == pivot) mid++;
            else { int t = a[high]; a[high] = a[mid]; a[mid] = t; high--; }
        }
        System.out.println(Arrays.toString(a) + " low=" + low + " mid=" + mid + " high=" + high);
    }
}
