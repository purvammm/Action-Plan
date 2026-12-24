import java.util.Comparator;

public class TrCollectionTrap3 {
    public static void main(String[] args) {
        Comparator<Integer> bySubtraction = (a, b) -> a - b;
        System.out.println(bySubtraction.compare(5, 3));
        System.out.println(bySubtraction.compare(1_500_000_000, -1_500_000_000));
        System.out.println(Integer.compare(1_500_000_000, -1_500_000_000));
    }
}
