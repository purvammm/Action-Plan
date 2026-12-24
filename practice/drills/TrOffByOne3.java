public class TrOffByOne3 {
    public static void main(String[] args) {
        String route = "NDLS-BCT";
        int dash = route.indexOf('-');
        System.out.println(route.substring(0, dash));
        System.out.println(route.substring(dash));
        System.out.println(route.substring(dash + 1, route.length() - 1));
    }
}
