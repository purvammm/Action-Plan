public class TrTooSlow1 {
    public static void main(String[] args) {
        int n = 16;
        long a = 0, b = 0, c = 0;
        for (int i = 0; i < n; i++)
            for (int j = i; j < n; j++) a++;
        for (int i = 1; i < n; i *= 2)
            for (int j = 0; j < n; j++) b++;
        for (int i = 1; i <= n; i++)
            for (int j = i; j <= n; j += i) c++;
        System.out.println(a + " " + b + " " + c);
    }
}
