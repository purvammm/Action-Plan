public class TrNullPointer2 {
    static final class Coach {
        final int id;
        Coach next;
        Coach(int id, Coach next) { this.id = id; this.next = next; }
    }

    static Coach reverse(Coach head) {
        Coach prev = null, cur = head;
        while (cur != null) {
            cur.next = prev;
            prev = cur;
            cur = cur.next;
        }
        return prev;
    }

    public static void main(String[] args) {
        Coach train = new Coach(1, new Coach(2, new Coach(3, null)));
        StringBuilder sb = new StringBuilder();
        for (Coach c = reverse(train); c != null; c = c.next) sb.append(c.id).append(' ');
        System.out.println(sb.toString().trim());
    }
}
