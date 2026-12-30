package com.example.pravah.desk;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

/**
 * The desk's versioned prompts: one file each in the lab's prompts/ folder (copied onto the classpath by the build),
 * the same text that the course's prompt library shows. A prompt change is a new file with a new version.
 */
public final class Prompts {

    private Prompts() {
    }

    /** The text of {@code prompts/<id>.st}, for example {@code desk-booking.v1}. */
    public static String load(String id) {
        return resource("prompts/" + id + ".st");
    }

    /** Any file under the classpath, as UTF-8 text. */
    public static String resource(String path) {
        try (InputStream in = Prompts.class.getClassLoader().getResourceAsStream(path)) {
            if (in == null) {
                throw new IllegalStateException(path + " is not on the classpath (the build copies the lab's prompts/)");
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
