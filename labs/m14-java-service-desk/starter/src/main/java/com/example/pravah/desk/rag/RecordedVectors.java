package com.example.pravah.desk.rag;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lab 5's recorded embeddings (labs/m05-pravah-mitra-v0/fixtures/embeddings.npz): 263 vectors of the local embedding
 * model for its 182 chunks, its 80 labelled questions and one probe, keyed as lab 5 keys them, by a SHA-256 over the
 * back end, model, model digest, dimensions and the exact input, prompt included. The desk embeds the same inputs, so
 * a recorded vector is the vector the model would return; any other input is embedded live. Lab 8 reuses the same
 * file the same way.
 */
public final class RecordedVectors {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final Map<String, float[]> vectors;
    private final String model;
    private final String digest;
    private final int dimensions;

    private RecordedVectors(Map<String, float[]> vectors, String model, String digest, int dimensions) {
        this.vectors = vectors;
        this.model = model;
        this.digest = digest;
        this.dimensions = dimensions;
    }

    public static RecordedVectors none() {
        return new RecordedVectors(Map.of(), "", "", 0);
    }

    /** Loads {@code embeddings.npz} and {@code embeddings.json} from lab 5's fixtures folder; empty if they are missing. */
    public static RecordedVectors load(Path fixtures, String model) {
        Path npz = fixtures.resolve("embeddings.npz");
        Path meta = fixtures.resolve("embeddings.json");
        if (!Files.exists(npz) || !Files.exists(meta)) {
            return none();
        }
        JsonNode m = JSON.readTree(meta.toFile());
        if (!m.path("model").asString().equals(model)) {
            return none();                     // recorded with another model: every vector would be wrong
        }
        int dims = m.path("dimensions").asInt();
        try (ZipFile zip = new ZipFile(npz.toFile())) {
            String[] keys = strings(read(zip, "keys.npy"));
            float[][] rows = halfFloats(read(zip, "vectors.npy"), keys.length, dims);
            Map<String, float[]> out = new HashMap<>();
            for (int i = 0; i < keys.length; i++) {
                out.put(keys[i], rows[i]);
            }
            return new RecordedVectors(out, model, m.path("digest").asString(), dims);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public int size() {
        return vectors.size();
    }

    /** The recorded vector for this exact input, or null. */
    public float[] find(String input) {
        return vectors.isEmpty() ? null : vectors.get(key(input));
    }

    /** Lab 5's key: sha256 of Python's json.dumps(["ollama", model, digest, dimensions, input]). */
    String key(String input) {
        String dumped = "[\"ollama\", " + py(model) + ", " + py(digest) + ", " + dimensions + ", " + py(input) + "]";
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(dumped.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** A JSON string as Python's json.dumps writes it by default: ASCII only, lower-case \\u escapes. */
    static String py(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                default -> {
                    if (c < 0x20 || c > 0x7e) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"').toString();
    }

    private static byte[] read(ZipFile zip, String name) throws IOException {
        try (InputStream in = zip.getInputStream(zip.getEntry(name))) {
            return in.readAllBytes();
        }
    }

    private static final Pattern DESCR = Pattern.compile("'descr':\\s*'([<>|]?)([A-Za-z])(\\d+)'");

    /** The data of a .npy file (format 1.0 to 3.0) and its dtype. */
    private static ByteBuffer data(byte[] npy, StringBuilder descr) {
        ByteBuffer b = ByteBuffer.wrap(npy).order(ByteOrder.LITTLE_ENDIAN);
        int major = npy[6];
        int headerLen = major == 1 ? Short.toUnsignedInt(b.getShort(8)) : b.getInt(8);
        int start = major == 1 ? 10 : 12;
        String header = new String(npy, start, headerLen, StandardCharsets.ISO_8859_1);
        Matcher m = DESCR.matcher(header);
        if (!m.find() || header.contains("'fortran_order': True")) {
            throw new IllegalStateException("unexpected .npy header: " + header);
        }
        descr.append(m.group(2)).append(m.group(3));
        return ByteBuffer.wrap(npy, start + headerLen, npy.length - start - headerLen).slice().order(ByteOrder.LITTLE_ENDIAN);
    }

    private static String[] strings(byte[] npy) {
        StringBuilder descr = new StringBuilder();
        ByteBuffer b = data(npy, descr);
        int width = Integer.parseInt(descr.substring(1));          // U64: 64 UTF-32 code points per key
        String[] out = new String[b.remaining() / (4 * width)];
        for (int i = 0; i < out.length; i++) {
            StringBuilder s = new StringBuilder();
            for (int j = 0; j < width; j++) {
                int cp = b.getInt();
                if (cp != 0) {
                    s.appendCodePoint(cp);
                }
            }
            out[i] = s.toString();
        }
        return out;
    }

    /** float16 rows, cast to float32 and normalised again, as lab 5 does. */
    private static float[][] halfFloats(byte[] npy, int rows, int dims) {
        ByteBuffer b = data(npy, new StringBuilder());
        float[][] out = new float[rows][dims];
        for (int i = 0; i < rows; i++) {
            double norm = 0;
            for (int j = 0; j < dims; j++) {
                out[i][j] = Float.float16ToFloat(b.getShort());
                norm += out[i][j] * out[i][j];
            }
            float scale = (float) (1 / Math.sqrt(norm));
            for (int j = 0; j < dims; j++) {
                out[i][j] *= scale;
            }
        }
        return out;
    }
}
