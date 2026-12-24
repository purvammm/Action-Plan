// LaunchSecond.java · the first top-level class has no main; the class named after the file does.
// JDK 11 to 21 (JEP 330) launch the first top-level class, so they stop with
//   error: can't find main(String[]) method in class: Station
// JDK 22 and later (JEP 458) fall back to the class named after the file and print "launched LaunchSecond".
// This is why every course harness puts its main class first.
class Station {
    static String name() { return "Ahmedabad Junction"; }
}

public class LaunchSecond {
    public static void main(String[] args) {
        System.out.println("launched LaunchSecond; first class is " + Station.name());
    }
}
