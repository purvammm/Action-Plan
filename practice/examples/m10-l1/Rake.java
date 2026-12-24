import java.util.List;

// Lesson 10.1 · A rake of coaches as a doubly linked list with two sentinel nodes.
// Run: java --source 21 Rake.java
public class Rake {
    static final class Coach {
        final String code;
        Coach prev, next;
        Coach(String code) { this.code = code; }
    }

    // Sentinels: two nodes that are always there, so every real coach has a prev and a next.
    private final Coach front = new Coach("FRONT"), rear = new Coach("REAR");
    private int size;

    Rake() {
        front.next = rear;
        rear.prev = front;
    }

    /** Puts x just after p: four links change, and x's own two links are set first. */
    void insertAfter(Coach p, Coach x) {
        x.prev = p;
        x.next = p.next;
        p.next.prev = x;
        p.next = x;
        size++;
    }

    void addLast(Coach x) { insertAfter(rear.prev, x); }

    /** Takes x out: its neighbours now point at each other. No null checks are needed. */
    void remove(Coach x) {
        x.prev.next = x.next;
        x.next.prev = x.prev;
        size--;
    }

    String forwards() {
        StringBuilder sb = new StringBuilder();
        for (Coach c = front.next; c != rear; c = c.next) sb.append(sb.length() > 0 ? " " : "").append(c.code);
        return sb.toString();
    }

    String backwards() {
        StringBuilder sb = new StringBuilder();
        for (Coach c = rear.prev; c != front; c = c.prev) sb.append(sb.length() > 0 ? " " : "").append(c.code);
        return sb.toString();
    }

    void print(String label) {
        System.out.printf("%-22s forwards: %-17s backwards: %-17s size %d%n", label, forwards(), backwards(), size);
    }

    public static void main(String[] args) {
        Rake rake = new Rake();
        Coach eng = new Coach("ENG"), a1 = new Coach("A1"), s1 = new Coach("S1"), gs = new Coach("GS"), b1 = new Coach("B1");
        for (Coach c : List.of(eng, a1, s1, gs)) rake.addLast(c);
        rake.print("built");
        rake.insertAfter(a1, b1);
        rake.print("B1 after A1");
        rake.remove(eng);
        rake.print("ENG detached");
        rake.remove(gs);
        rake.print("GS detached");
        System.out.println("GS still points at " + gs.prev.code + " and " + gs.next.code + ", but no coach points at GS");
    }
}
