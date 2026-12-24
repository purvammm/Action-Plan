import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.Consumer;

/**
 * Steps · the recorder used by every visualiser mirror in practice/widgets/<widget>/<engine>.java.
 *
 * A mirror holds the exact Java method that a JavaScript engine animates. Inside the method,
 * lines that end with "// @step" call Steps.after(...) or Steps.before(...); those lines are
 * removed from the code the learner sees, so they never change the displayed line numbers.
 * Each call prints one line,
 *
 *     STEP {"subgoal":"…","src":<source line of the call>,"dir":-1|1,"vars":{…}}
 *
 * and tools/verify-widgets.mjs turns "src" into a displayed line number ("dir" -1: the nearest
 * code line above the call, +1: the nearest code line below it) and compares the sequence of
 * (subgoal, line, vars) with the steps of the JavaScript engine. Protocol: docs/WIDGETS.md §8.
 *
 * Values: int, long, double, boolean, char (a one-letter string), String, null, arrays, Lists,
 * Maps ({"$map": [[key, value], …]} sorted by key) and Sets ({"$set": […]} sorted).
 */
public final class Steps {
    private Steps() {}

    /** Thrown to end a replay early: a repeated state (see stopIfRepeated) or too many steps. */
    public static final class Stop extends RuntimeException {
        private static final long serialVersionUID = 1L;
        public Stop(String why) { super(why, null, false, false); }
    }

    /** A replay with more steps than this is stopped (the JavaScript side has its own limit). */
    public static final int MAX_STEPS = 2000;

    private static int count;
    private static final Map<Integer, Set<String>> seenAt = new HashMap<>();

    /** A step that belongs to the nearest code line above this call: the line that just ran. */
    public static void after(String subgoal, Object... nameValuePairs) {
        emit(subgoal, -1, callerLine(), nameValuePairs);
    }

    /** A step that belongs to the nearest code line below this call: the line about to run (a return, a break). */
    public static void before(String subgoal, Object... nameValuePairs) {
        emit(subgoal, 1, callerLine(), nameValuePairs);
    }

    /**
     * A replay guard for a loop that may never end (bug replays). The first time a state reaches
     * this call nothing is recorded. When the same name/value pairs arrive again, it records one
     * step for the code line above (normally the loop header) and stops the replay, because a
     * loop whose body depends only on these values will repeat the same steps forever.
     */
    public static void stopIfRepeated(String subgoal, Object... nameValuePairs) {
        int line = callerLine();
        String state = vars(nameValuePairs);
        if (!seenAt.computeIfAbsent(line, k -> new HashSet<>()).add(state)) {
            emit(subgoal, -1, line, nameValuePairs);
            throw new Stop("state repeated at line " + line);
        }
    }

    /** The non-zero entries of a count array indexed by character (int[128] and similar), as a map. */
    public static Map<Character, Integer> nonZero(int[] countByChar) {
        Map<Character, Integer> out = new TreeMap<>();
        for (int c = 0; c < countByChar.length; c++) if (countByChar[c] != 0) out.put((char) c, countByChar[c]);
        return out;
    }

    private static int callerLine() {
        return StackWalker.getInstance()
            .walk(s -> s.filter(f -> !f.getClassName().equals(Steps.class.getName())).findFirst())
            .map(StackWalker.StackFrame::getLineNumber).orElse(-1);
    }

    private static void emit(String subgoal, int dir, int line, Object[] kv) {
        StringBuilder sb = new StringBuilder("STEP {\"subgoal\":");
        str(sb, subgoal);
        sb.append(",\"src\":").append(line).append(",\"dir\":").append(dir).append(",\"vars\":").append(vars(kv)).append('}');
        System.out.println(sb);
        if (++count > MAX_STEPS) throw new Stop("more than " + MAX_STEPS + " steps");
    }

    private static String vars(Object[] kv) {
        if (kv.length % 2 != 0) throw new IllegalArgumentException("Steps: name/value pairs expected, got " + kv.length + " arguments");
        StringBuilder sb = new StringBuilder("{");
        for (int i = 0; i < kv.length; i += 2) {
            if (i > 0) sb.append(',');
            str(sb, String.valueOf(kv[i]));
            sb.append(':');
            value(sb, kv[i + 1]);
        }
        return sb.append('}').toString();
    }

    // ------------------------------------------------------------ JSON output
    private static void value(StringBuilder sb, Object v) {
        if (v == null) sb.append("null");
        else if (v instanceof Integer || v instanceof Long || v instanceof Short || v instanceof Byte) sb.append(v);
        else if (v instanceof Double || v instanceof Float) {
            double d = ((Number) v).doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d)) str(sb, String.valueOf(d));
            else sb.append(d);
        }
        else if (v instanceof Boolean) sb.append(v);
        else if (v instanceof Character) str(sb, String.valueOf(v));
        else if (v instanceof String s) str(sb, s);
        else if (v instanceof int[] a) { sb.append('['); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); sb.append(a[i]); } sb.append(']'); }
        else if (v instanceof long[] a) { sb.append('['); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); sb.append(a[i]); } sb.append(']'); }
        else if (v instanceof double[] a) { sb.append('['); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); value(sb, a[i]); } sb.append(']'); }
        else if (v instanceof boolean[] a) { sb.append('['); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); sb.append(a[i]); } sb.append(']'); }
        else if (v instanceof char[] a) { sb.append('['); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); str(sb, String.valueOf(a[i])); } sb.append(']'); }
        else if (v instanceof Object[] a) { sb.append('['); for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(','); value(sb, a[i]); } sb.append(']'); }
        else if (v instanceof Collection<?> c && !(v instanceof Set<?>)) { sb.append('['); boolean first = true; for (Object x : c) { if (!first) sb.append(','); first = false; value(sb, x); } sb.append(']'); }
        else if (v instanceof Set<?> s) {
            sb.append("{\"$set\":[");
            boolean first = true;
            for (Object x : sorted(s)) { if (!first) sb.append(','); first = false; value(sb, x); }
            sb.append("]}");
        }
        else if (v instanceof Map<?, ?> m) {
            sb.append("{\"$map\":[");
            boolean first = true;
            for (Object k : sorted(m.keySet())) { if (!first) sb.append(','); first = false; sb.append('['); value(sb, k); sb.append(','); value(sb, m.get(k)); sb.append(']'); }
            sb.append("]}");
        }
        else throw new IllegalArgumentException("Steps: cannot record a value of type " + v.getClass().getName());
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static List<Object> sorted(Collection<?> c) {
        List<Object> list = new ArrayList<>(c);
        list.sort((a, b) -> ((Comparable) a).compareTo(b));
        return list;
    }

    private static void str(StringBuilder sb, String s) {
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20 || c > 0x7e) sb.append(String.format("\\u%04x", (int) c));   // ASCII-only output
                    else sb.append(c);
                }
            }
        }
        sb.append('"');
    }

    // ------------------------------------------------------------ input
    /**
     * Runs body once per input. With an argument, args[0] is one JSON input object. Otherwise
     * stdin holds a JSON object or a JSON array of input objects (what the verifier sends).
     * Output per input: "SAMPLE i", the STEP lines, then "END i" (or "ERROR i message").
     */
    public static void run(String[] args, Consumer<Input> body) throws Exception {
        String text = args.length > 0 ? args[0] : new String(System.in.readAllBytes(), StandardCharsets.UTF_8);
        Object parsed = new Parser(text).parse();
        List<?> inputs = parsed instanceof List<?> l ? l : List.of(parsed);
        for (int i = 0; i < inputs.size(); i++) {
            count = 0;
            seenAt.clear();
            System.out.println("SAMPLE " + i);
            try {
                if (!(inputs.get(i) instanceof Map<?, ?> m)) throw new IllegalArgumentException("each input must be a JSON object");
                body.accept(new Input(m));
                System.out.println("END " + i);
            } catch (Stop stop) {
                System.out.println("END " + i);
            } catch (RuntimeException e) {
                System.out.println("ERROR " + i + " " + e);
            }
        }
        System.out.flush();
    }

    /** One parsed input object with typed accessors. */
    public static final class Input {
        private final Map<?, ?> m;
        Input(Map<?, ?> m) { this.m = m; }

        public boolean has(String name) { return m.containsKey(name); }
        public Object raw(String name) { return m.get(name); }

        private Object need(String name) {
            if (!m.containsKey(name)) throw new IllegalArgumentException("input field \"" + name + "\" is missing");
            return m.get(name);
        }
        private static int toInt(Object v, String what) {
            if (!(v instanceof Long n) || n < Integer.MIN_VALUE || n > Integer.MAX_VALUE) throw new IllegalArgumentException(what + " must be an int");
            return (int) (long) n;
        }
        public int integer(String name) { return toInt(need(name), name); }
        public long longValue(String name) {
            if (!(need(name) instanceof Long n)) throw new IllegalArgumentException(name + " must be an integer");
            return n;
        }
        public double number(String name) {
            if (!(need(name) instanceof Number n)) throw new IllegalArgumentException(name + " must be a number");
            return n.doubleValue();
        }
        public boolean bool(String name) {
            if (!(need(name) instanceof Boolean b)) throw new IllegalArgumentException(name + " must be true or false");
            return b;
        }
        public String str(String name) {
            if (!(need(name) instanceof String s)) throw new IllegalArgumentException(name + " must be a string");
            return s;
        }
        public int[] ints(String name) {
            if (!(need(name) instanceof List<?> l)) throw new IllegalArgumentException(name + " must be an array of ints");
            int[] out = new int[l.size()];
            for (int i = 0; i < out.length; i++) out[i] = toInt(l.get(i), name + "[" + i + "]");
            return out;
        }
        public int[][] intRows(String name) {
            if (!(need(name) instanceof List<?> l)) throw new IllegalArgumentException(name + " must be an array of int arrays");
            int[][] out = new int[l.size()][];
            for (int i = 0; i < out.length; i++) {
                if (!(l.get(i) instanceof List<?> row)) throw new IllegalArgumentException(name + "[" + i + "] must be an array of ints");
                out[i] = new int[row.size()];
                for (int j = 0; j < row.size(); j++) out[i][j] = toInt(row.get(j), name + "[" + i + "][" + j + "]");
            }
            return out;
        }
        public String[] strings(String name) {
            if (!(need(name) instanceof List<?> l)) throw new IllegalArgumentException(name + " must be an array of strings");
            String[] out = new String[l.size()];
            for (int i = 0; i < out.length; i++) {
                if (!(l.get(i) instanceof String s)) throw new IllegalArgumentException(name + "[" + i + "] must be a string");
                out[i] = s;
            }
            return out;
        }
    }

    /** A small strict JSON parser: objects → LinkedHashMap, arrays → ArrayList, integers → Long, other numbers → Double. */
    private static final class Parser {
        private final String s;
        private int i;
        Parser(String s) { this.s = s; }

        Object parse() {
            Object v = value();
            ws();
            if (i != s.length()) throw error("unexpected text after the value");
            return v;
        }
        private RuntimeException error(String msg) { return new IllegalArgumentException("JSON input, character " + i + ": " + msg); }
        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        private Object value() {
            ws();
            if (i >= s.length()) throw error("value expected");
            char c = s.charAt(i);
            if (c == '{') return object();
            if (c == '[') return array();
            if (c == '"') return string();
            if (c == '-' || (c >= '0' && c <= '9')) return number();
            if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
            if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
            if (s.startsWith("null", i)) { i += 4; return null; }
            throw error("unexpected character '" + c + "'");
        }
        private Map<String, Object> object() {
            Map<String, Object> out = new LinkedHashMap<>();
            i++;
            ws();
            if (i < s.length() && s.charAt(i) == '}') { i++; return out; }
            while (true) {
                ws();
                if (i >= s.length() || s.charAt(i) != '"') throw error("a quoted key expected");
                String k = string();
                ws();
                if (i >= s.length() || s.charAt(i) != ':') throw error("':' expected");
                i++;
                out.put(k, value());
                ws();
                if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                if (i < s.length() && s.charAt(i) == '}') { i++; return out; }
                throw error("',' or '}' expected");
            }
        }
        private List<Object> array() {
            List<Object> out = new ArrayList<>();
            i++;
            ws();
            if (i < s.length() && s.charAt(i) == ']') { i++; return out; }
            while (true) {
                out.add(value());
                ws();
                if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                if (i < s.length() && s.charAt(i) == ']') { i++; return out; }
                throw error("',' or ']' expected");
            }
        }
        private String string() {
            StringBuilder sb = new StringBuilder();
            i++;
            while (i < s.length()) {
                char c = s.charAt(i++);
                if (c == '"') return sb.toString();
                if (c != '\\') { sb.append(c); continue; }
                if (i >= s.length()) break;
                char e = s.charAt(i++);
                switch (e) {
                    case 'n' -> sb.append('\n');
                    case 't' -> sb.append('\t');
                    case 'r' -> sb.append('\r');
                    case 'b' -> sb.append('\b');
                    case 'f' -> sb.append('\f');
                    case 'u' -> { sb.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
                    default -> sb.append(e);
                }
            }
            throw error("unterminated string");
        }
        private Object number() {
            int start = i;
            if (s.charAt(i) == '-') i++;
            while (i < s.length() && Character.isDigit(s.charAt(i))) i++;
            boolean integral = true;
            if (i < s.length() && s.charAt(i) == '.') { integral = false; i++; while (i < s.length() && Character.isDigit(s.charAt(i))) i++; }
            if (i < s.length() && (s.charAt(i) == 'e' || s.charAt(i) == 'E')) {
                integral = false;
                i++;
                if (i < s.length() && (s.charAt(i) == '+' || s.charAt(i) == '-')) i++;
                while (i < s.length() && Character.isDigit(s.charAt(i))) i++;
            }
            String t = s.substring(start, i);
            if (integral) {
                try { return Long.parseLong(t); } catch (NumberFormatException e) { return Double.parseDouble(t); }
            }
            return Double.parseDouble(t);
        }
    }
}
