package com.example.pravah.desk;

import java.nio.file.Path;

/** Where the tests find the lab's shared folders: the build passes the lab folder as {@code desk.lab-dir}. */
public final class LabPaths {

    private LabPaths() {
    }

    /** labs/m14-java-service-desk */
    public static Path lab() {
        return Path.of(System.getProperty("desk.lab-dir", "..")).toAbsolutePath().normalize();
    }

    /** labs/data/pravah: documents, tickets, labelled questions */
    public static Path data() {
        return lab().resolve("../data/pravah").normalize();
    }

    /** The recorded model answers for the ten tickets. */
    public static Path triageRecordings() {
        return lab().resolve("fixtures/triage-recorded.jsonl");
    }

    /** labs/m05-pravah-mitra-v0/fixtures: lab 5's chunk fingerprints. */
    public static Path lab5Fixtures() {
        return lab().resolve("../m05-pravah-mitra-v0/fixtures").normalize();
    }
}
