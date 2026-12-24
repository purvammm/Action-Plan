// The "predict" task of lesson 6.4: the longest window with at most one late day.
public class LateWindow {
    public static void main(String[] args) {
        String days = "LOOLOOL";
        int k = 1, left = 0, late = 0, best = 0;
        StringBuilder lefts = new StringBuilder();
        for (int right = 0; right < days.length(); right++) {
            if (days.charAt(right) == 'L') late++;
            while (late > k) {
                if (days.charAt(left) == 'L') late--;
                left++;
            }
            best = Math.max(best, right - left + 1);
            lefts.append(left).append(' ');
        }
        System.out.println("best " + best + ", left after each step: " + lefts.toString().trim());
    }
}
