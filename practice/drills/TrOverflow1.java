public class TrOverflow1 {
    public static void main(String[] args) {
        int coaches = 50_000, seatsPerCoach = 72, fare = 1_250;
        long revenue = coaches * seatsPerCoach * fare;
        long fixedRevenue = (long) coaches * seatsPerCoach * fare;
        System.out.println(revenue);
        System.out.println(fixedRevenue);
    }
}
