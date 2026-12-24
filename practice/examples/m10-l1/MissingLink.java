// Lesson 10.1 · Try it: a doubly linked insert that forgets one of its four links.
// Run: java --source 21 MissingLink.java
public class MissingLink {
    static final class Coach {
        final String code;
        Coach prev, next;
        Coach(String code) { this.code = code; }
    }

    static void insertAfterBuggy(Coach p, Coach x) {
        x.prev = p;
        x.next = p.next;
        p.next = x;
    }

    static void insertAfterFixed(Coach p, Coach x) {
        x.prev = p;
        x.next = p.next;
        x.next.prev = x;
        p.next = x;
    }

    public static void main(String[] args) {
        for (boolean fixed : new boolean[]{false, true}) {
            Coach front = new Coach("FRONT"), rear = new Coach("REAR");
            front.next = rear;
            rear.prev = front;
            Coach a1 = new Coach("A1"), s1 = new Coach("S1"), b1 = new Coach("B1");
            insertAfterFixed(front, a1);
            insertAfterFixed(a1, s1);
            if (fixed) insertAfterFixed(a1, b1); else insertAfterBuggy(a1, b1);
            StringBuilder fw = new StringBuilder(), bw = new StringBuilder();
            for (Coach c = front.next; c != rear; c = c.next) fw.append(c.code).append(' ');
            for (Coach c = rear.prev; c != front; c = c.prev) bw.append(c.code).append(' ');
            System.out.println((fixed ? "fixed: " : "buggy: ") + "forwards " + fw.toString().trim() + ", backwards " + bw.toString().trim());
        }
    }
}
