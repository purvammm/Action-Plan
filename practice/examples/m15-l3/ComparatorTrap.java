import java.util.*;

// Lesson 15.3 · A TreeSet decides "equal" with its comparator, not with equals().
// Run: java --source 21 ComparatorTrap.java
public class ComparatorTrap {
    record Train(int number, int fare) {}

    public static void main(String[] args) {
        List<Train> trains = List.of(new Train(4012, 450), new Train(2210, 380), new Train(6105, 450), new Train(1301, 520));

        TreeSet<Train> byFare = new TreeSet<>(Comparator.comparingInt(Train::fare));
        byFare.addAll(trains);
        System.out.println("by fare only:      size " + byFare.size() + " " + byFare);

        TreeSet<Train> byFareThenNumber = new TreeSet<>(Comparator.comparingInt(Train::fare).thenComparingInt(Train::number));
        byFareThenNumber.addAll(trains);
        System.out.println("fare, then number: size " + byFareThenNumber.size() + " " + byFareThenNumber);
    }
}
