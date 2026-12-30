package com.example.pravah.desk.support;

import com.example.pravah.desk.DeskSettings.ModelSettings;
import com.example.pravah.desk.LabPaths;
import com.example.pravah.desk.triage.DeskServiceRequest;
import com.example.pravah.desk.triage.Ticket;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Properties;
import java.util.TreeMap;

/**
 * The ten tickets both desks must agree on: the six of lesson 14.4's eval plus four more, three languages, nine
 * intents, IDs with hyphens, codes written "E17" and "E 26", a critical battery code and a complaint in Hindi.
 */
public final class RecordedTickets {

    public static final List<String> IDS = List.of("TK-1361", "TK-1371", "TK-1373", "TK-1376", "TK-1380", "TK-1381",
            "TK-1395", "TK-1397", "TK-1428", "TK-1358");

    private RecordedTickets() {
    }

    public static List<Ticket> load() {
        return Ticket.load(LabPaths.data().resolve("tickets/test.jsonl"), IDS);
    }

    /** The model settings of application.properties, pointed at {@code baseUrl}: what the service itself sends. */
    public static ModelSettings settings(String baseUrl) {
        Properties p = new Properties();
        try (InputStream in = RecordedTickets.class.getClassLoader().getResourceAsStream("application.properties")) {
            p.load(Objects.requireNonNull(in, "application.properties"));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return new ModelSettings(baseUrl, p.getProperty("desk.model"), Double.parseDouble(p.getProperty("desk.temperature")),
                Integer.parseInt(p.getProperty("desk.seed")), Integer.parseInt(p.getProperty("desk.num-predict")),
                Duration.ofMinutes(10));
    }

    /** Fields of the desk's record that agree with the human label, by field name. */
    public static Map<String, Boolean> agreement(DeskServiceRequest r, Ticket.Label label) {
        Map<String, Boolean> out = new TreeMap<>();
        out.put("issue_category", r.issueCategory().equals(label.issueCategory()));
        out.put("urgency", r.urgency().equals(label.urgency()));
        out.put("error_codes", r.errorCodes().equals(new ArrayList<>(new java.util.TreeSet<>(label.errorCodes()))));
        out.put("vehicle_id", Objects.equals(r.vehicleId(), label.vehicleId()));
        out.put("water_ingress", r.waterIngress() == label.waterIngress());
        out.put("needs_human", r.needsHuman() == label.needsHuman());
        return out;
    }
}
