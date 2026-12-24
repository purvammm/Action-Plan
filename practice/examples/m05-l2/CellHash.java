import java.util.HashSet;
import java.util.Set;

public class CellHash {
    record Cell(int r, int c) {}

    public static void main(String[] args) {
        // In JDK 21 a record's hashCode combines its components as 31 * h(r) + h(c).
        // (The exact formula is not specified and may change between releases.)
        System.out.println("Cell(0, 31): " + new Cell(0, 31).hashCode() + ", Cell(1, 0): " + new Cell(1, 0).hashCode());

        // A 1000 x 1000 grid: how many different hash codes do its cells produce?
        Set<Integer> recordHashes = new HashSet<>(), idHashes = new HashSet<>();
        for (int r = 0; r < 1000; r++) {
            for (int c = 0; c < 1000; c++) {
                recordHashes.add(new Cell(r, c).hashCode());
                idHashes.add(Integer.hashCode(r * 1000 + c));   // the cell as one int id
            }
        }
        System.out.println("1000000 cells: " + recordHashes.size() + " record hash codes, " + idHashes.size() + " id hash codes");
    }
}
