// Lesson 2.3 · try-it 2.
public class PredictImmutable {
    public static void main(String[] args) {
        String s = "pune";
        s.toUpperCase();
        s.concat("!");
        s.replace('p', 'P');
        System.out.println(s);
    }
}
