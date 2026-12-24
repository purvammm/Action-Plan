import java.util.Arrays;

public class PredictReturn {
    public static void main(String[] args) {
        int[] fares = {120, 150, 150, 200};
        System.out.println(Arrays.binarySearch(fares, 160));
    }
}
