import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Encodes SangamPlay's ScoreUpdate message in the Protocol Buffers wire format by hand (no
 * library), compares its size with JSON, frames it as gRPC does, and then lets an old app that
 * only knows schema v1 read two newer messages: one that adds a field (safe) and one that reuses
 * a deleted field number (silently wrong).
 *   message ScoreUpdate {                     enum Event { EVENT_UNSPECIFIED = 0; DOT = 1;
 *     string match_id = 1; uint32 innings = 2;   RUNS = 2; FOUR = 3; SIX = 4; WICKET = 5; }
 *     uint32 over = 3; uint32 ball = 4; uint32 runs = 5; uint32 wickets = 6;
 *     Event event = 7; string text = 8; }
 * Run with: java ProtoWire.java
 */
public class ProtoWire {

    static final int VARINT = 0, I64 = 1, LEN = 2, I32 = 5;           // wire types
    /** Schema v1 as the old app knows it: field number -> name (all varints except 1 and 8). */
    static final Map<Integer, String> V1 = new LinkedHashMap<>();
    static {
        String[] names = {"match_id", "innings", "over", "ball", "runs", "wickets", "event", "text"};
        for (int i = 0; i < names.length; i++) V1.put(i + 1, names[i]);
    }

    public static void main(String[] args) {
        Msg v1 = new Msg().str(1, "T20F-2027-MM-BB").num(2, 2).num(3, 19).num(4, 4).num(5, 187).num(6, 6)
                .num(7, 5).str(8, "Caught at long-on");
        byte[] proto = v1.bytes();
        String json = "{\"matchId\":\"T20F-2027-MM-BB\",\"innings\":2,\"over\":19,\"ball\":4,\"runs\":187,"
                + "\"wickets\":6,\"event\":\"WICKET\",\"text\":\"Caught at long-on\"}";
        System.out.println("ScoreUpdate v1, 19.4 overs, 187 for 6, wicket");
        System.out.println("  protobuf: " + HexFormat.ofDelimiter(" ").formatHex(proto));
        System.out.printf("  %d bytes as protobuf, %d bytes as JSON%n", proto.length, json.getBytes(StandardCharsets.UTF_8).length);
        byte[] prefix = {0, (byte) (proto.length >>> 24), (byte) (proto.length >>> 16), (byte) (proto.length >>> 8), (byte) proto.length};
        System.out.printf("  gRPC frame: %s + the message = %d bytes (1 flag byte, 4 length bytes)%n%n",
                HexFormat.ofDelimiter(" ").formatHex(prefix), prefix.length + proto.length);

        System.out.println("Field by field (tag byte = field number << 3 | wire type):");
        explain(proto);
        System.out.println();
        System.out.println("The old app (schema v1) reads v1:");
        decode(proto);
        Msg v2 = new Msg().str(1, "T20F-2027-MM-BB").num(2, 2).num(3, 19).num(4, 4).num(5, 187).num(6, 6)
                .num(7, 5).str(8, "Caught at long-on").num(9, 7350);      // v2 adds win_probability_bp = 9
        System.out.println("The old app reads v2 (new field 9, win_probability_bp = 7350):");
        decode(v2.bytes());
        Msg v3 = new Msg().str(1, "T20F-2027-MM-BB").num(2, 2).num(3, 19).num(4, 4).num(5, 187)
                .num(7, 5).str(8, "Caught at long-on").num(6, 12);        // v3 deleted wickets, reused 6 for extras
        System.out.println("The old app reads v3 (wickets deleted, number 6 reused for extras = 12):");
        decode(v3.bytes());
    }

    /** A message builder that writes fields in the order they are added. */
    static class Msg {
        final ByteArrayOutputStream out = new ByteArrayOutputStream();
        Msg num(int field, long value) { varint(out, (field << 3) | VARINT); varint(out, value); return this; }
        Msg str(int field, String s) {
            byte[] b = s.getBytes(StandardCharsets.UTF_8);
            varint(out, (field << 3) | LEN); varint(out, b.length); out.writeBytes(b);
            return this;
        }
        byte[] bytes() { return out.toByteArray(); }
    }

    /** Base-128 varint: 7 bits per byte, low bits first, the top bit says "more bytes follow". */
    static void varint(ByteArrayOutputStream out, long v) {
        while ((v & ~0x7FL) != 0) { out.write((int) ((v & 0x7F) | 0x80)); v >>>= 7; }
        out.write((int) v);
    }

    /** Decodes with schema v1: known fields are printed, unknown ones skipped by their wire type. */
    static void decode(byte[] b) {
        int[] pos = {0};
        StringBuilder known = new StringBuilder(), skipped = new StringBuilder();
        while (pos[0] < b.length) {
            long tag = readVarint(b, pos);
            int field = (int) (tag >>> 3), type = (int) (tag & 7);
            String name = V1.get(field);
            String value;
            switch (type) {
                case VARINT -> value = Long.toString(readVarint(b, pos));
                case LEN -> {
                    int n = (int) readVarint(b, pos);
                    value = '"' + new String(b, pos[0], n, StandardCharsets.UTF_8) + '"';
                    pos[0] += n;
                }
                case I64 -> { value = "(8 bytes)"; pos[0] += 8; }
                case I32 -> { value = "(4 bytes)"; pos[0] += 4; }
                default -> throw new IllegalStateException("wire type " + type);
            }
            if (name == null) skipped.append(" ").append(field).append(" (").append(type == VARINT ? "varint" : "wire type " + type).append(")");
            else if (field == 5 || field == 6 || field == 3 || field == 4) known.append(name).append('=').append(value).append(' ');
        }
        System.out.println("  " + known.toString().trim() + (skipped.isEmpty() ? "" : "; skipped unknown field" + skipped));
    }

    /** Prints each field's bytes with what they mean. */
    static void explain(byte[] b) {
        HexFormat hex = HexFormat.ofDelimiter(" ");
        int[] pos = {0};
        while (pos[0] < b.length) {
            int start = pos[0];
            long tag = readVarint(b, pos);
            int field = (int) (tag >>> 3), type = (int) (tag & 7);
            String what;
            if (type == LEN) {
                int n = (int) readVarint(b, pos);
                String text = new String(b, pos[0], n, StandardCharsets.UTF_8);
                what = String.format("%-24s field %d %s, length-delimited, %d bytes: \"%s\"",
                        hex.formatHex(b, start, pos[0]) + " …", field, V1.get(field), n, text);
                pos[0] += n;
            } else {
                long v = readVarint(b, pos);
                what = String.format("%-24s field %d %s = %d%s", hex.formatHex(b, start, pos[0]), field, V1.get(field), v,
                        v >= 128 ? " (a two-byte varint: 0x3b + 1 x 128)" : field == 7 ? " (WICKET)" : "");
            }
            System.out.println("  " + what);
        }
    }

    static long readVarint(byte[] b, int[] pos) {
        long v = 0;
        for (int shift = 0; ; shift += 7) {
            int x = b[pos[0]++] & 0xFF;
            v |= (long) (x & 0x7F) << shift;
            if ((x & 0x80) == 0) return v;
        }
    }
}
