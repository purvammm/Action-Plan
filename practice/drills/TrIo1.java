import java.util.Scanner;

public class TrIo1 {
    public static void main(String[] args) {
        Scanner in = new Scanner("2\nDelhi Mail\nPune Express\n");
        int n = in.nextInt();
        for (int i = 0; i < n; i++) System.out.println("[" + in.nextLine() + "]");
    }
}
