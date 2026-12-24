// The "fix the bug" task of lesson 11.4: arrival times computed with integer division.
// Train A is behind (km 1, speed 3) and train B ahead (km 5, speed 2); the terminus is at km 12.
public class FleetDivision {
    public static void main(String[] args) {
        int terminus = 12;
        int kmA = 1, speedA = 3, kmB = 5, speedB = 2;
        double buggyA = (terminus - kmA) / speedA, buggyB = (terminus - kmB) / speedB;     // the bug
        double fixedA = (double) (terminus - kmA) / speedA, fixedB = (double) (terminus - kmB) / speedB;
        System.out.println("buggy: A " + buggyA + ", B " + buggyB + " -> " + (buggyA <= buggyB ? "1 convoy" : "2 convoys"));
        System.out.printf("fixed: A %.3f, B %.3f -> %s%n", fixedA, fixedB, fixedA <= fixedB ? "1 convoy" : "2 convoys");
    }
}
