import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Checks a pitch script, STAR stories and resume bullets before you rehearse them aloud.
 * java StoryCheck.java pitch.md stories.md bullets.md drafts.md
 */
public class StoryCheck {

    static final int WORDS_PER_MINUTE = 140;
    static final Pattern TIMED = Pattern.compile("^## (.+?) \\((\\d+):(\\d\\d)\\)$");
    static final Pattern STORY = Pattern.compile("^## (?:Story(?: \\d+)?: )?(.+?) \\((P\\d)\\)(.*)$");
    static final Set<String> WEAK_OPENERS = Set.of("worked", "responsible", "helped", "involved", "participated",
            "assisted", "handled", "utilised", "utilized", "did");
    static final Set<String> IRREGULAR = Set.of("built", "cut", "led", "ran", "wrote", "made", "set", "kept",
            "found", "drove", "grew", "rebuilt", "shipped", "won", "taught", "brought");

    record Section(String title, String tags, List<String> lines, int budgetSeconds) {}

    public static void main(String[] args) throws Exception {
        for (String file : args) {
            List<String> lines = Files.readAllLines(Path.of(file));
            System.out.println("== " + file);
            List<Section> sections = sections(lines);
            if (sections.stream().anyMatch(s -> s.budgetSeconds() > 0)) pitch(sections);
            sections.stream().filter(s -> s.budgetSeconds() < 0).forEach(StoryCheck::story);
            lines.stream().filter(l -> l.startsWith("- ")).forEach(l -> bullet(l.substring(2)));
        }
    }

    static List<Section> sections(List<String> lines) {
        List<Section> out = new ArrayList<>();
        for (String line : lines) {
            Matcher timed = TIMED.matcher(line), story = STORY.matcher(line);
            if (timed.matches()) {
                int budget = Integer.parseInt(timed.group(2)) * 60 + Integer.parseInt(timed.group(3));
                out.add(new Section(timed.group(1), "", new ArrayList<>(), budget));
            } else if (story.matches()) {
                out.add(new Section(story.group(1) + " (" + story.group(2) + ")", story.group(3), new ArrayList<>(), -1));
            } else if (!out.isEmpty() && !line.isBlank() && !line.startsWith("- ")) {
                out.getLast().lines().add(line);
            }
        }
        return out;
    }

    // Pitch: speaking time per section at 140 words a minute against its budget.
    static void pitch(List<Section> sections) {
        int totalWords = 0, totalBudget = 0;
        for (Section s : sections) {
            int words = words(String.join(" ", s.lines()));
            int seconds = words * 60 / WORDS_PER_MINUTE;
            String verdict = seconds > s.budgetSeconds() ? "over by " + clock(seconds - s.budgetSeconds())
                    : seconds < s.budgetSeconds() * 0.7 ? "short by " + clock(s.budgetSeconds() - seconds) : "ok";
            System.out.printf("  %-26s %4d words  %5s of %5s  %s%n", s.title(), words, clock(seconds), clock(s.budgetSeconds()), verdict);
            totalWords += words;
            totalBudget += s.budgetSeconds();
        }
        int total = totalWords * 60 / WORDS_PER_MINUTE;
        System.out.printf("  %-26s %4d words  %5s of %5s  %s%n", "total", totalWords, clock(total), clock(totalBudget),
                total <= totalBudget - 30 ? "leaves " + clock(totalBudget - total) + " for pauses and questions" : "no room for pauses");
    }

    // A STAR story: all four parts, a number in the result, "I" more than "we", 1 to 3 minutes spoken.
    static void story(Section s) {
        Map<String, String> part = new java.util.LinkedHashMap<>();
        for (String l : s.lines()) {
            int colon = l.indexOf(':');
            if (colon > 0) part.put(l.substring(0, colon).trim(), l.substring(colon + 1).trim());
        }
        List<String> problems = new ArrayList<>();
        for (String p : List.of("Situation", "Task", "Action", "Result")) if (!part.containsKey(p)) problems.add("no " + p);
        String result = part.getOrDefault("Result", "");
        if (!result.matches(".*\\d.*")) problems.add("result has no number");
        String action = part.getOrDefault("Action", "");
        int i = count(action, "\\bI\\b"), we = count(action, "\\b[Ww]e\\b");
        if (we > i) problems.add("action says \"we\" " + we + " times and \"I\" " + i + " times");
        if (s.tags().contains("[q33]") && !part.containsKey("Afterwards")) problems.add("no \"Afterwards\": what you changed");
        int seconds = words(String.join(" ", part.values())) * 60 / WORDS_PER_MINUTE;
        if (seconds > 180) problems.add("too long to tell (" + clock(seconds) + ")");
        System.out.printf("  %-34s I %d / we %d, %s spoken  %s%n", s.title(), i, we, clock(seconds),
                problems.isEmpty() ? "ok" : "FIX: " + String.join("; ", problems));
    }

    // A resume bullet: a result verb first, a number, evidence you can show, at most 32 words.
    static void bullet(String text) {
        List<String> problems = new ArrayList<>();
        String first = text.split("\\s+")[0].toLowerCase();
        if (WEAK_OPENERS.contains(first)) problems.add("\"" + first + "\" describes duties, not results");
        else if (!first.endsWith("ed") && !IRREGULAR.contains(first)) problems.add("start with a past-tense verb");
        String claim = text.replaceAll("\\(evidence:.*\\)", "");
        if (!claim.matches(".*\\d.*")) problems.add("no number");
        if (!text.contains("(evidence:")) problems.add("no evidence link");
        if (words(claim) > 32) problems.add(words(claim) + " words");
        String shown = text.length() > 58 ? text.substring(0, text.lastIndexOf(' ', 54)) + " ..." : text;
        System.out.println(String.format("  %-4s %-58s %s", problems.isEmpty() ? "ok" : "FIX", shown,
                String.join("; ", problems)).stripTrailing());
    }

    static int words(String text) {
        return text.isBlank() ? 0 : text.trim().split("\\s+").length;
    }

    static int count(String text, String regex) {
        return (int) Pattern.compile(regex).matcher(text).results().count();
    }

    static String clock(int seconds) {
        return seconds / 60 + ":" + String.format("%02d", seconds % 60);
    }
}
