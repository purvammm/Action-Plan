package com.example.pravah.desk.triage;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;

/**
 * One ticket as the desk receives it, plus the labels a person wrote (labs/data/pravah/tickets/test.jsonl). Only
 * {@code id} and {@code text} reach a model; the labels are for measuring.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record Ticket(String id, @JsonProperty("received_at") String receivedAt, String language, String text,
                     String intent, Label label) {

    /** The human labels: a ServiceRequest whose issue_category equals the ticket's intent. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Label(@JsonProperty("issue_category") String issueCategory, String urgency,
                        @JsonProperty("error_codes") List<String> errorCodes,
                        @JsonProperty("vehicle_id") String vehicleId,
                        @JsonProperty("water_ingress") boolean waterIngress,
                        @JsonProperty("needs_human") boolean needsHuman) {
    }

    /** A ticket that arrives through the desk's API, without labels. */
    public static Ticket of(String id, String text) {
        return new Ticket(id, null, null, text, null, null);
    }

    /** The tickets with the given ids, in the order of {@code ids}; fails if one is missing. */
    public static List<Ticket> load(Path file, Collection<String> ids) {
        JsonMapper json = JsonMapper.builder().build();
        List<String> order = List.copyOf(ids);
        try (var lines = Files.lines(file)) {
            List<Ticket> found = lines.filter(l -> !l.isBlank()).map(l -> json.readValue(l, Ticket.class))
                    .filter(t -> order.contains(t.id()))
                    .sorted(Comparator.comparingInt(t -> order.indexOf(t.id())))
                    .toList();
            if (found.size() != order.size()) {
                throw new IllegalStateException("expected tickets " + order + " in " + file + ", found "
                        + found.stream().map(Ticket::id).toList());
            }
            return found;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
