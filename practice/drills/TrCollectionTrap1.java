import java.util.HashMap;
import java.util.Map;

public class TrCollectionTrap1 {
    public static void main(String[] args) {
        Map<String, Integer> sold = new HashMap<>();
        sold.put("NDLS", 127);
        sold.put("BCT", 127);
        System.out.println(sold.get("NDLS") == sold.get("BCT"));
        sold.put("NDLS", 1000);
        sold.put("BCT", 1000);
        System.out.println(sold.get("NDLS") == sold.get("BCT"));
        System.out.println(sold.get("NDLS").equals(sold.get("BCT")));
    }
}
