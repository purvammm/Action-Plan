import java.util.ArrayList;
import java.util.List;

public class TrCollectionTrap2 {
    public static void main(String[] args) {
        List<Integer> platforms = new ArrayList<>(List.of(3, 1, 2, 5));
        platforms.remove(3);
        System.out.println(platforms);
        platforms.remove(Integer.valueOf(3));
        System.out.println(platforms);
    }
}
