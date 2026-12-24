// LaunchFirst.java · the layout of every course harness: the first top-level class holds main,
// and helper classes follow it in the same file. Expected on every JDK from 11 on:
//   java --source 21 LaunchFirst.java   prints "launched LaunchFirst; helper says hi"
public class LaunchFirst {
    public static void main(String[] args) {
        System.out.println("launched LaunchFirst; helper says " + Helper.greet());
    }
}

class Helper {
    static String greet() { return "hi"; }
}
