import java.util.ArrayDeque;
import java.util.Arrays;

// The "predict" task of lesson 11.3: next strictly greater value of every element (-1 if none).
public class NextGreaterPredict {
    public static void main(String[] args) {
        int[] a = {3, 8, 2, 5, 9, 1};
        int[] ans = new int[a.length];
        Arrays.fill(ans, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < a.length; i++) {
            while (!stack.isEmpty() && a[stack.peek()] < a[i]) ans[stack.pop()] = a[i];
            stack.push(i);
        }
        System.out.println(Arrays.toString(ans));
    }
}
