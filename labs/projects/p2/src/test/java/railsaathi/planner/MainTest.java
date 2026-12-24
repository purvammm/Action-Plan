package railsaathi.planner;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import railsaathi.planner.data.NetworkFiles;

class MainTest {

    @TempDir
    Path dir;

    private String out = "", err = "";

    private int run(String... args) {
        ByteArrayOutputStream o = new ByteArrayOutputStream(), e = new ByteArrayOutputStream();
        int status = Main.run(args, new PrintStream(o, true, StandardCharsets.UTF_8), new PrintStream(e, true, StandardCharsets.UTF_8));
        out = o.toString(StandardCharsets.UTF_8);
        err = e.toString(StandardCharsets.UTF_8);
        return status;
    }

    @Test
    void generatesADatasetAndAnswersDirectQueries() throws IOException {
        assertEquals(0, run("generate", "--stations", "200", "--trains", "60", "--out", dir.toString()), err);
        assertTrue(out.startsWith("Wrote 200 stations, 60 trains"), out);
        NetworkFiles.read(dir);                                        // the files are complete
        assertEquals(0, run("info", "--data", dir.toString()), err);
        String suggestion = out.lines().filter(l -> l.startsWith("Try: direct ")).findFirst().orElseThrow();
        String[] pair = suggestion.substring("Try: direct ".length()).split(" ");
        assertEquals(0, run("direct", pair[0].toLowerCase(), pair[1], "--data", dir.toString()), err);   // codes in any case
        assertTrue(out.contains("by departure time:") && out.contains("Train  Departs"), out);
        assertEquals(0, run("time", "--data", dir.toString(), "--queries", "50"), err);
        assertTrue(out.contains("median"), out);
    }

    @Test
    void printsTheTimetableOfADirectQuery() throws IOException {
        NetworkFiles.write(TestNetworks.small(), dir);
        assertEquals(0, run("direct", "AMRJ", "SNPJ", "--data", dir.toString()), err);
        assertTrue(out.startsWith("2 direct trains from AMRJ Amarpur Junction to SNPJ Sonapur Junction"), out);
        assertTrue(out.contains("21001  23:30    01:15+1    1h 45m    180  Rs 198.00    Amarpur Sonapur Superfast"), out);
        assertEquals(0, run("direct", "TRK", "AMRJ", "--data", dir.toString()), err);
        assertEquals("No direct train from TRK Tarakot to AMRJ Amarpur Junction.", out.strip());
    }

    @Test
    void explainsBadInput() throws IOException {
        NetworkFiles.write(TestNetworks.small(), dir);
        assertEquals(1, run("direct", "XYZ", "AMRJ", "--data", dir.toString()));
        assertTrue(err.contains("unknown station XYZ"), err);
        assertEquals(1, run("direct", "AMRJ", "--data", dir.toString()));
        assertTrue(err.contains("expected 2 arguments"), err);
        assertEquals(1, run("generate", "--stations", "five"));
        assertTrue(err.contains("--stations needs a whole number"), err);
        assertEquals(1, run("direct", "AMRJ", "BLG", "--data", dir.resolve("nowhere").toString()));
        assertTrue(err.contains("Run the generate command first"), err);
    }

    @Test
    void saysWhichCommandsAreStillToBuild() {
        assertEquals(2, run("route", "AMRJ", "SNPJ"));
        assertTrue(err.contains("not built yet"), err);
        assertEquals(2, run("fly"));
        assertTrue(err.contains("unknown command fly"), err);
        assertEquals(0, run("help"));
        assertTrue(out.contains("Usage: java -jar target/rail-saathi-planner.jar"), out);
    }

    @Test
    void formatsTimesDurationsAndFares() {
        assertEquals("06:00", Format.time(360));
        assertEquals("01:15+1", Format.time(1515));
        assertEquals("45m", Format.duration(45));
        assertEquals("1h 05m", Format.duration(65));
        assertEquals("Rs 87.00", Format.rupees(8_700));
        assertEquals("Rs 39.70", Format.rupees(3_970));
        assertEquals("3,000", Format.count(3_000));
    }
}
