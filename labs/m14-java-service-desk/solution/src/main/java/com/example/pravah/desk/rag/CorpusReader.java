package com.example.pravah.desk.rag;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.springframework.ai.document.Document;
import org.springframework.ai.document.DocumentReader;

/**
 * The extract step of Spring AI's ETL pipeline for the Pravah documents (labs/data/pravah/docs): one {@link Document}
 * per level-2 section, with lab 5's rules, so the chunk ids are the ones lab 5 and lab 8 cite:
 *
 * <ul>
 *   <li>a section {@code ## Water damage and code E-17 {#water-damage}} becomes {@code warranty-v2#water-damage};</li>
 *   <li>a section with more than 30 table lines is split into pieces of 20 rows, header repeated, with ids
 *       {@code price-list-2026#parts/1}, {@code /2}, ...;</li>
 *   <li>the metadata the filters need: document, section, version, status (superseded or current), access
 *       (public or staff) and language. A translation's chunks count as its source's section for labelled questions.</li>
 * </ul>
 *
 * The text the model reads starts with the chunk id in square brackets, so the answer can cite it.
 */
public final class CorpusReader implements DocumentReader {

    private static final Pattern FRONT = Pattern.compile("\\A---\\n(.*?)\\n---\\n(.*)\\z", Pattern.DOTALL);
    private static final Pattern SECTION = Pattern.compile("^## (.+?) \\{#([\\w-]+)\\}\\n(.*?)(?=^## |\\z)",
            Pattern.MULTILINE | Pattern.DOTALL);
    private static final int TABLE_LINES = 30;
    private static final int ROWS_PER_PIECE = 20;

    private final Path docs;

    /** @param docs labs/data/pravah/docs */
    public CorpusReader(Path docs) {
        this.docs = docs;
    }

    @Override
    public List<Document> get() {
        List<Map<String, String>> fronts = new ArrayList<>();
        List<String> bodies = new ArrayList<>();
        for (Path file : files()) {
            String text = read(file).replace("\r\n", "\n");
            Matcher m = FRONT.matcher(text);
            if (!m.matches()) {
                throw new IllegalStateException(file + ": no front matter");
            }
            fronts.add(frontMatter(m.group(1)));
            bodies.add(m.group(2));
        }
        // A document is superseded when it names a successor or another document says it replaces it (lab 5, step 2).
        Map<String, String> replacedBy = new HashMap<>();
        for (Map<String, String> f : fronts) {
            if (f.get("supersedes") != null) {
                replacedBy.put(f.get("supersedes"), f.get("doc_id"));
            }
        }
        List<Document> out = new ArrayList<>();
        for (int i = 0; i < fronts.size(); i++) {
            Map<String, String> f = fronts.get(i);
            String docId = f.get("doc_id");
            boolean superseded = f.get("superseded_by") != null || replacedBy.containsKey(docId);
            String source = f.get("translation_of") != null ? f.get("translation_of") : docId;
            Matcher s = SECTION.matcher(bodies.get(i));
            while (s.find()) {
                String title = s.group(1);
                String sectionId = s.group(2);
                List<String> pieces = pieces(s.group(3).strip());
                for (int n = 0; n < pieces.size(); n++) {
                    String chunkId = docId + "#" + sectionId + (pieces.size() > 1 ? "/" + (n + 1) : "");
                    Map<String, Object> meta = new LinkedHashMap<>();
                    meta.put("chunk_id", chunkId);
                    meta.put("doc_id", docId);
                    meta.put("section_id", sectionId);
                    meta.put("section", source + "#" + sectionId);
                    meta.put("title", f.get("title") + " > " + title);
                    meta.put("heading", title);
                    meta.put("doc_title", f.get("title"));
                    meta.put("version", f.get("version"));
                    meta.put("status", superseded ? "superseded" : "current");
                    meta.put("access", f.get("access"));
                    meta.put("language", f.get("language"));
                    meta.put("source_type", f.get("source_type"));
                    meta.put("effective_date", f.get("effective_date"));
                    out.add(Document.builder()
                            .id(UUID.nameUUIDFromBytes(chunkId.getBytes(StandardCharsets.UTF_8)).toString())  // stable
                            .text("[" + chunkId + "] " + title + "\n" + pieces.get(n))
                            .metadata(meta)
                            .build());
                }
            }
        }
        return out;
    }

    /** A section as one piece, or a long table split by rows with its header repeated (lab 5's rule). */
    static List<String> pieces(String text) {
        List<String> lines = List.of(text.split("\n", -1));
        long tableLines = lines.stream().filter(l -> l.startsWith("|")).count();
        if (tableLines <= TABLE_LINES) {
            return List.of(text);
        }
        int start = 0;
        while (!lines.get(start).startsWith("|")) {
            start++;
        }
        List<String> head = lines.subList(start, start + 2);
        List<String> rows = lines.subList(start + 2, lines.size());
        List<String> pieces = new ArrayList<>();
        List<String> first = new ArrayList<>(lines.subList(0, start));
        first.addAll(head);
        first.addAll(rows.subList(0, Math.min(ROWS_PER_PIECE, rows.size())));
        pieces.add(String.join("\n", first));
        for (int i = ROWS_PER_PIECE; i < rows.size(); i += ROWS_PER_PIECE) {
            List<String> piece = new ArrayList<>(head);
            piece.addAll(rows.subList(i, Math.min(i + ROWS_PER_PIECE, rows.size())));
            pieces.add(String.join("\n", piece));
        }
        return pieces;
    }

    private List<Path> files() {
        try (Stream<Path> top = Files.list(docs); Stream<Path> bulletins = Files.list(docs.resolve("bulletins"))) {
            return Stream.concat(top, bulletins)
                    .filter(p -> p.getFileName().toString().endsWith(".md"))
                    .sorted(Comparator.comparing(p -> docs.relativize(p).toString().replace('\\', '/')))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** The flat YAML front matter of the course documents: {@code key: value}, quotes removed, null as null. */
    static Map<String, String> frontMatter(String yaml) {
        Map<String, String> out = new HashMap<>();
        for (String line : yaml.split("\n")) {
            int colon = line.indexOf(':');
            if (colon > 0 && !line.startsWith(" ")) {
                String value = line.substring(colon + 1).strip();
                if (value.length() >= 2 && value.startsWith("\"") && value.endsWith("\"")) {
                    value = value.substring(1, value.length() - 1);
                }
                out.put(line.substring(0, colon).strip(), value.isEmpty() || value.equals("null") ? null : value);
            }
        }
        return out;
    }

    private static String read(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
