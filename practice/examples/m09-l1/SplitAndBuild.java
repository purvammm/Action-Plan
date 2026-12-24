import java.util.Arrays;

// A route typed by a booking agent, with untidy spaces, turned into a clean list of stations.
public class SplitAndBuild {
    public static void main(String[] args) {
        String typed = "  Delhi   Agra  Jhansi ";

        String[] bySpace = typed.split(" ");
        System.out.println("split(\" \")          -> " + bySpace.length + " parts " + Arrays.toString(bySpace));
        String[] byRuns = typed.split("\\s+");
        System.out.println("split(\"\\\\s+\")       -> " + byRuns.length + " parts " + Arrays.toString(byRuns));
        String[] clean = typed.trim().split("\\s+");
        System.out.println("trim().split(\"\\\\s+\") -> " + clean.length + " parts " + Arrays.toString(clean));
        System.out.println("an all-space field  -> " + "   ".trim().split("\\s+").length + " part, and it is empty: "
                + "   ".trim().split("\\s+")[0].isEmpty());
        System.out.println("\"Pune,Surat,,\".split(\",\")     -> " + Arrays.toString("Pune,Surat,,".split(",")));
        System.out.println("\"Pune,Surat,,\".split(\",\", -1) -> " + Arrays.toString("Pune,Surat,,".split(",", -1)));

        // trim() removes only characters <= ' '; strip() removes any Unicode white space.
        String padded = "\u2003Delhi\u2003";   // EM SPACE on both sides
        System.out.println("em-space padding: trim() length " + padded.trim().length()
                + ", strip() length " + padded.strip().length());

        // StringBuilder: append is amortised O(1); setLength(len - 1) drops the last char in O(1).
        StringBuilder route = new StringBuilder();
        for (String station : clean) route.append(station).append(" > ");
        route.setLength(route.length() - 3);              // remove the last " > "
        System.out.println("route: " + route);

        // The words in reverse order, written from the back: one pass, no insert(0, ...).
        StringBuilder back = new StringBuilder();
        for (int i = clean.length - 1; i >= 0; i--) {
            back.append(clean[i]);
            if (i > 0) back.append(' ');
        }
        System.out.println("return journey: " + back);
        System.out.println("String.join: " + String.join(" > ", clean));

        route.insert(0, "Route: ");                        // O(n): every char moves right
        System.out.println(route + " (length " + route.length() + ")");
    }
}
