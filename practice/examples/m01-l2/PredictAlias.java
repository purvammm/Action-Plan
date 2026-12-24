// Try-it snippet for lesson 1.2: predict both printed numbers before running.
public class PredictAlias {
    public static void main(String[] args) {
        int[] fares = {50, 80, 120};
        int[] f = fares;
        f[2] = 100;
        System.out.print(fares[2] + " ");
        fares = new int[]{1, 2, 3};
        System.out.println(f[2] + fares[2]);
    }
}
