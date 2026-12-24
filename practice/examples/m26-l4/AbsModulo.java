public class AbsModulo {
    public static void main(String[] args) {
        int[] coaches = new int[10];
        int draw = Integer.MIN_VALUE;          // one of the 2^32 values rnd.nextInt() can return
        System.out.println(Math.abs(draw) % 10);
        try {
            coaches[Math.abs(draw) % 10]++;
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println(e.getMessage());
        }
    }
}
