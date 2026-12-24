import java.io.*;

// Lesson 2.6 · try-it 1: what does this program print?
public class QuietWriter {
    public static void main(String[] args) {
        PrintWriter out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out)));
        for (int i = 1; i <= 3; i++) out.println(i);
    }
}
