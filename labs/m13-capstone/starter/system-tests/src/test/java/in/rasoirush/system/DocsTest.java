package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/** The capstone is published as its README, ADRs and demo script (step 7); this checks their shape, not their prose. */
@Order(10)
class DocsTest {

    static final List<String> SECTIONS = List.of("Overview", "Architecture", "Run it", "Decisions", "Test strategy", "Results", "Limitations");
    static final List<String> ADR_SECTIONS = List.of("Status", "Context", "Decision", "Consequences");

    @Test
    void theReadmeAdrsAndDemoScriptAreWritten() throws Exception {
        Path project = Env.project();
        List<String> problems = new ArrayList<>();
        String readme = Files.exists(project.resolve("README.md")) ? Files.readString(project.resolve("README.md")) : "";
        SECTIONS.stream().filter(s -> !Pattern.compile("(?mi)^## +" + s + "\\b").matcher(readme).find())
                .forEach(s -> problems.add("README.md has no \"## " + s + "\" section"));
        if (!readme.contains("```mermaid")) {
            problems.add("README.md has no C4 container diagram (a mermaid block)");
        }
        long markers = Pattern.compile("STEP 7").matcher(readme).results().count();
        if (markers > 0) {
            problems.add("README.md still has " + markers + " \"STEP 7\" placeholders");
        }
        List<Path> adrs = List.of();
        if (Files.isDirectory(project.resolve("docs/adr"))) {
            try (Stream<Path> files = Files.list(project.resolve("docs/adr"))) {
                adrs = files.filter(f -> f.getFileName().toString().matches("\\d{4}-.*\\.md")).sorted().toList();
            }
        }
        for (Path adr : adrs) {
            String text = Files.readString(adr);
            ADR_SECTIONS.stream().filter(s -> !text.contains("## " + s)).forEach(s -> problems.add(adr.getFileName() + " has no \"## " + s + "\""));
            if (text.contains("STEP 7")) {
                problems.add(adr.getFileName() + " is still a template");
            }
        }
        if (adrs.size() < 3) {
            problems.add("docs/adr has " + adrs.size() + " of 3 ADRs");
        }
        Path demo = project.resolve("docs/demo-script.md");
        String script = Files.exists(demo) ? Files.readString(demo) : "";
        var times = Pattern.compile("(?m)^\\| *(\\d):(\\d\\d)").matcher(script).results()
                .map(m -> Integer.parseInt(m.group(1)) * 60 + Integer.parseInt(m.group(2))).toList();
        if (times.isEmpty() || script.contains("STEP 7") || times.getLast() > 180) {
            problems.add("docs/demo-script.md needs a timed table that ends by 3:00, without STEP 7 placeholders");
        }
        if (problems.isEmpty()) {
            Report.pass("docs: README.md has the 7 sections (overview, C4 container diagram, run steps, decisions, test strategy, results, "
                    + "limitations); %d ADRs with status, context, decision and consequences; a %d-part demo script that ends by 3:00"
                            .formatted(adrs.size(), times.size()));
        } else {
            Report.fail("docs (step 7): %d to do: %s".formatted(problems.size(),
                    String.join("; ", problems.subList(0, Math.min(5, problems.size()))) + (problems.size() > 5 ? "; ..." : "")));
        }
        assertThat(problems).isEmpty();
    }
}
