public class IdToCell {
    public static void main(String[] args) {
        int rows = 4, cols = 5, id = 13;
        System.out.println("divide by cols: (" + id / cols + ", " + id % cols + ")");
        System.out.println("divide by rows: (" + id / rows + ", " + id % rows + ")");   // the classic slip
        System.out.println("back to an id: " + ((id / cols) * cols + id % cols));
    }
}
