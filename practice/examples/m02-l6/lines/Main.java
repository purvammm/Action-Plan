import java.io.*;

// Lesson 2.6 · reading line by line until the end of the input: readLine() returns null.
// Input: one station name per line, possibly with spaces around it, and possibly blank lines.
// Output: the number of stations and the longest name.
public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int count = 0;
        String longest = "";
        String line;
        while ((line = in.readLine()) != null) {
            String name = line.trim();
            if (name.isEmpty()) continue;             // skip blank lines
            count++;
            if (name.length() > longest.length()) longest = name;
        }
        System.out.println(count + " stations, longest name: " + longest);
    }
}
