    // ---------------------------------------------------------------------------------
    // Harness core: JSON parsing, argument conversion, canonical output, comparison,
    // time limits and the RESULT line. You do not need to read or change this part.
    // ---------------------------------------------------------------------------------

    // ---- a tiny JSON reader (numbers become Long or Double) ----
    static final class Json {
        final String s; int i;
        Json(String s) { this.s = s; }
        static Object parse(String s) { Json j = new Json(s); Object v = j.value(); j.ws(); if (j.i != s.length()) throw new IllegalArgumentException("Trailing data in test JSON at " + j.i); return v; }
        void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        Object value() {
            ws();
            if (i >= s.length()) throw new IllegalArgumentException("Unexpected end of test JSON");
            char c = s.charAt(i);
            if (c == '[') { i++; List<Object> out = new ArrayList<>(); ws(); if (s.charAt(i) == ']') { i++; return out; }
                while (true) { out.add(value()); ws(); char d = s.charAt(i++); if (d == ']') return out; if (d != ',') throw new IllegalArgumentException("Expected , or ] at " + (i - 1)); } }
            if (c == '{') { i++; Map<String, Object> out = new LinkedHashMap<>(); ws(); if (s.charAt(i) == '}') { i++; return out; }
                while (true) { ws(); String k = (String) value(); ws(); if (s.charAt(i++) != ':') throw new IllegalArgumentException("Expected : at " + (i - 1)); out.put(k, value()); ws(); char d = s.charAt(i++); if (d == '}') return out; if (d != ',') throw new IllegalArgumentException("Expected , or } at " + (i - 1)); } }
            if (c == '"') { i++; StringBuilder b = new StringBuilder();
                while (true) { char d = s.charAt(i++); if (d == '"') return b.toString();
                    if (d == '\\') { char e = s.charAt(i++);
                        switch (e) { case 'n' -> b.append('\n'); case 't' -> b.append('\t'); case 'r' -> b.append('\r'); case 'b' -> b.append('\b'); case 'f' -> b.append('\f');
                            case 'u' -> { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; } default -> b.append(e); }
                    } else b.append(d); } }
            if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
            if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
            if (s.startsWith("null", i)) { i += 4; return null; }
            int st = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
            String num = s.substring(st, i);
            if (num.isEmpty()) throw new IllegalArgumentException("Unexpected character '" + c + "' in test JSON at " + st);
            if (num.contains(".") || num.contains("e") || num.contains("E")) return Double.parseDouble(num);
            try { return Long.parseLong(num); } catch (NumberFormatException ex) { return Double.parseDouble(num); }
        }
    }

    // ---- converting JSON values into the parameter types your method declares ----
    static Object conv(Object v, Type t) throws Exception {
        if (v == null) return null;
        if (t instanceof Class<?> c) {
            if (!(v instanceof List) && !(v instanceof Long) && !(v instanceof Double) && c.isInstance(v)) return v; // already typed
            if (c.isArray() && c.isInstance(v)) return v;
            if (c == int.class || c == Integer.class) return ((Number) v).intValue();
            if (c == long.class || c == Long.class) return ((Number) v).longValue();
            if (c == double.class || c == Double.class) return ((Number) v).doubleValue();
            if (c == float.class || c == Float.class) return ((Number) v).floatValue();
            if (c == short.class || c == Short.class) return ((Number) v).shortValue();
            if (c == byte.class || c == Byte.class) return ((Number) v).byteValue();
            if (c == boolean.class || c == Boolean.class) return (Boolean) v;
            if (c == char.class || c == Character.class) return v instanceof String s ? s.charAt(0) : (char) ((Number) v).intValue();
            if (c == String.class) return String.valueOf(v);
            if (c == Object.class) return v;
            if (c.getSimpleName().equals("ListNode")) return buildList(c, (List<?>) v);
            if (c.getSimpleName().equals("TreeNode")) return buildTree(c, (List<?>) v);
            if (c.isArray()) {
                Class<?> ct = c.getComponentType();
                if (ct == char.class && v instanceof String s) return s.toCharArray();
                List<?> list = (List<?>) v;
                Object arr = Array.newInstance(ct, list.size());
                for (int k = 0; k < list.size(); k++) Array.set(arr, k, conv(list.get(k), ct));
                return arr;
            }
            if (List.class.isAssignableFrom(c) || c == Collection.class || c == Iterable.class) return new ArrayList<>((List<?>) v);
            return v;
        }
        if (t instanceof ParameterizedType pt) {
            Class<?> raw = (Class<?>) pt.getRawType();
            Type[] ta = pt.getActualTypeArguments();
            if (v instanceof Collection<?> && !(v instanceof List<?> l0 && !l0.isEmpty() && (l0.get(0) instanceof Long || l0.get(0) instanceof Double || l0.get(0) instanceof List))) {
                if (raw.isInstance(v)) return v; // already typed, e.g. List<int[]> from a generator
            }
            if (Collection.class.isAssignableFrom(raw) || raw == Iterable.class) {
                Collection<Object> out = Set.class.isAssignableFrom(raw) ? new LinkedHashSet<>() : new ArrayList<>();
                for (Object x : (Collection<?>) v) out.add(conv(x, ta[0]));
                return out;
            }
            if (Map.class.isAssignableFrom(raw)) {
                Map<Object, Object> out = new LinkedHashMap<>();
                for (Map.Entry<?, ?> e : ((Map<?, ?>) v).entrySet()) out.put(conv(e.getKey(), ta[0]), conv(e.getValue(), ta[1]));
                return out;
            }
            return v;
        }
        if (t instanceof GenericArrayType gat) {
            List<?> list = (List<?>) v;
            Type ct = gat.getGenericComponentType();
            Class<?> rawC = ct instanceof ParameterizedType p ? (Class<?>) p.getRawType() : Object.class;
            Object arr = Array.newInstance(rawC, list.size());
            for (int k = 0; k < list.size(); k++) Array.set(arr, k, conv(list.get(k), ct));
            return arr;
        }
        return v;
    }

    static Object buildList(Class<?> c, List<?> vals) throws Exception {
        Object head = null, tail = null;
        Field next = c.getDeclaredField("next"); next.setAccessible(true);
        Constructor<?> k = c.getDeclaredConstructor(int.class); k.setAccessible(true);
        for (Object x : vals) {
            Object node = k.newInstance(((Number) x).intValue());
            if (head == null) head = node; else next.set(tail, node);
            tail = node;
        }
        return head;
    }

    static Object buildTree(Class<?> c, List<?> vals) throws Exception {
        if (vals.isEmpty() || vals.get(0) == null) return null;
        Field left = c.getDeclaredField("left"), right = c.getDeclaredField("right");
        left.setAccessible(true); right.setAccessible(true);
        Constructor<?> k = c.getDeclaredConstructor(int.class); k.setAccessible(true);
        Object root = k.newInstance(((Number) vals.get(0)).intValue());
        ArrayDeque<Object> q = new ArrayDeque<>(); q.add(root);
        int idx = 1;
        while (!q.isEmpty() && idx < vals.size()) {
            Object node = q.poll();
            if (idx < vals.size()) { Object x = vals.get(idx++); if (x != null) { Object ch = k.newInstance(((Number) x).intValue()); left.set(node, ch); q.add(ch); } }
            if (idx < vals.size()) { Object x = vals.get(idx++); if (x != null) { Object ch = k.newInstance(((Number) x).intValue()); right.set(node, ch); q.add(ch); } }
        }
        return root;
    }

    // ---- canonical text for any value, so that two answers can be compared ----
    static String canon(Object o) {
        StringBuilder b = new StringBuilder();
        canon(o, b, new IdentityHashMap<>());
        return b.toString();
    }

    static void canon(Object o, StringBuilder b, IdentityHashMap<Object, Boolean> seen) {
        if (b.length() > 5_000_000) { b.append("…"); return; }
        if (o == null) { b.append("null"); return; }
        if (o instanceof String s) { quote(s, b); return; }
        if (o instanceof Character ch) { quote(String.valueOf(ch), b); return; }
        if (o instanceof Double || o instanceof Float) { b.append(numText(((Number) o).doubleValue())); return; }
        if (o instanceof Number || o instanceof Boolean) { b.append(o); return; }
        if (o.getClass().isArray()) {
            int n = Array.getLength(o); b.append('[');
            for (int k = 0; k < n; k++) { if (k > 0) b.append(','); canon(Array.get(o, k), b, seen); }
            b.append(']'); return;
        }
        if (o instanceof Map<?, ?> m) {
            List<String> parts = new ArrayList<>();
            for (Map.Entry<?, ?> e : m.entrySet()) parts.add(canon(e.getKey()) + ":" + canon(e.getValue()));
            Collections.sort(parts);
            b.append('{').append(String.join(",", parts)).append('}'); return;
        }
        if (o instanceof Set<?> set && !(o instanceof SortedSet)) {
            List<String> parts = new ArrayList<>(); for (Object x : set) parts.add(canon(x)); Collections.sort(parts);
            b.append('[').append(String.join(",", parts)).append(']'); return;
        }
        if (o instanceof Iterable<?> it) {
            b.append('['); boolean first = true;
            for (Object x : it) { if (!first) b.append(','); first = false; canon(x, b, seen); }
            b.append(']'); return;
        }
        String cn = o.getClass().getSimpleName();
        try {
            if (cn.equals("ListNode")) {
                Field val = o.getClass().getDeclaredField("val"), next = o.getClass().getDeclaredField("next");
                val.setAccessible(true); next.setAccessible(true);
                b.append('['); Object cur = o; int count = 0; IdentityHashMap<Object, Boolean> onList = new IdentityHashMap<>();
                while (cur != null) {
                    if (onList.put(cur, Boolean.TRUE) != null) { b.append(",\"<cycle>\""); break; }
                    if (count++ > 0) b.append(',');
                    b.append(val.get(cur)); cur = next.get(cur);
                    if (count > 2_000_000) { b.append(",\"…\""); break; }
                }
                b.append(']'); return;
            }
            if (cn.equals("TreeNode")) {
                Field val = o.getClass().getDeclaredField("val"), left = o.getClass().getDeclaredField("left"), right = o.getClass().getDeclaredField("right");
                val.setAccessible(true); left.setAccessible(true); right.setAccessible(true);
                List<String> out = new ArrayList<>(); ArrayDeque<Object> q = new ArrayDeque<>(); List<Object> level = new ArrayList<>(); level.add(o);
                IdentityHashMap<Object, Boolean> onTree = new IdentityHashMap<>();
                while (!level.isEmpty()) {
                    List<Object> nextLevel = new ArrayList<>();
                    for (Object node : level) {
                        if (node == null) { out.add("null"); continue; }
                        if (onTree.put(node, Boolean.TRUE) != null) { out.add("\"<cycle>\""); continue; }
                        out.add(String.valueOf(val.get(node)));
                        nextLevel.add(left.get(node)); nextLevel.add(right.get(node));
                    }
                    boolean any = false; for (Object x : nextLevel) if (x != null) { any = true; break; }
                    level = any ? nextLevel : new ArrayList<>();
                }
                while (!out.isEmpty() && out.get(out.size() - 1).equals("null")) out.remove(out.size() - 1);
                b.append('[').append(String.join(",", out)).append(']'); return;
            }
        } catch (ReflectiveOperationException e) { b.append(quote(o.toString())); return; }
        quote(o.toString(), b);
    }

    static String numText(double d) {
        if (Double.isNaN(d) || Double.isInfinite(d)) return "\"" + d + "\"";
        if (d == Math.rint(d) && Math.abs(d) < 1e15) return Long.toString((long) d);
        return Double.toString(d);
    }

    static String quote(String s) { StringBuilder b = new StringBuilder(); quote(s, b); return b.toString(); }

    static void quote(String s, StringBuilder b) {
        b.append('"');
        for (int k = 0; k < s.length(); k++) {
            char c = s.charAt(k);
            switch (c) { case '"' -> b.append("\\\""); case '\\' -> b.append("\\\\"); case '\n' -> b.append("\\n"); case '\t' -> b.append("\\t"); case '\r' -> b.append("\\r");
                default -> { if (c < 0x20) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } }
        }
        b.append('"');
    }

    // ---- normalising for order-insensitive comparison ----
    static Object normalise(Object parsed, String mode) {
        if (!(parsed instanceof List<?> top)) return parsed;
        List<Object> out = new ArrayList<>();
        for (Object x : top) {
            if (mode.equals("unordered-deep") && x instanceof List<?> inner) {
                List<Object> in = new ArrayList<>(inner);
                in.sort(Comparator.comparing(__HARNESS__::canon));
                out.add(in);
            } else out.add(x);
        }
        out.sort(Comparator.comparing(__HARNESS__::canon));
        return out;
    }

    static boolean sameValue(Object a, Object b, double tol) {
        if (a == null || b == null) return a == b;
        if (a instanceof Number x && b instanceof Number y) {
            double p = x.doubleValue(), q = y.doubleValue();
            return Math.abs(p - q) <= tol * Math.max(1.0, Math.max(Math.abs(p), Math.abs(q)));
        }
        if (a instanceof List<?> x && b instanceof List<?> y) {
            if (x.size() != y.size()) return false;
            for (int k = 0; k < x.size(); k++) if (!sameValue(x.get(k), y.get(k), tol)) return false;
            return true;
        }
        return a.equals(b);
    }

    /** Compares an actual answer with the expected JSON value using the problem's comparison mode. */
    static boolean matches(Object actual, Object expectedParsed, String mode, double tol) {
        Object act = Json.parse(canon(actual));
        Object exp = expectedParsed;
        if (mode.equals("unordered") || mode.equals("unordered-deep")) { act = normalise(act, mode); exp = normalise(exp, mode); }
        if (mode.equals("float")) return sameValue(act, exp, tol);
        return canon(act).equals(canon(exp));
    }

    // ---- deep copies, so that a method that changes its input cannot change what we print ----
    static Object deepCopy(Object o) {
        if (o == null) return null;
        if (o.getClass().isArray()) {
            int n = Array.getLength(o);
            Object c = Array.newInstance(o.getClass().getComponentType(), n);
            for (int k = 0; k < n; k++) Array.set(c, k, deepCopy(Array.get(o, k)));
            return c;
        }
        if (o instanceof List<?> l) { List<Object> c = new ArrayList<>(); for (Object x : l) c.add(deepCopy(x)); return c; }
        if (o instanceof Set<?> s) { Set<Object> c = new LinkedHashSet<>(); for (Object x : s) c.add(deepCopy(x)); return c; }
        if (o instanceof Map<?, ?> m) { Map<Object, Object> c = new LinkedHashMap<>(); for (Map.Entry<?, ?> e : m.entrySet()) c.put(deepCopy(e.getKey()), deepCopy(e.getValue())); return c; }
        String cn = o.getClass().getSimpleName();
        try {
            if (cn.equals("ListNode")) return buildList(o.getClass(), (List<?>) Json.parse(canon(o)));
            if (cn.equals("TreeNode")) return buildTree(o.getClass(), (List<?>) Json.parse(canon(o)));
        } catch (Exception e) { return o; }
        return o;
    }

    // ---- running one call with a time limit, on a thread with a large stack ----
    static final class Outcome { Object value; Throwable error; boolean timedOut; long nanos; }

    static Outcome runLimited(Callable<Object> task, long limitMs) {
        Outcome out = new Outcome();
        final Object[] box = new Object[2];
        final boolean[] done = new boolean[1];
        Thread th = new Thread(null, () -> {
            long t0 = System.nanoTime();
            try { box[0] = task.call(); } catch (Throwable e) { box[1] = e; }
            out.nanos = System.nanoTime() - t0; done[0] = true;
        }, "solution", 1L << 26);
        th.setDaemon(true);
        long start = System.nanoTime();
        th.start();
        try { th.join(limitMs); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        if (th.isAlive()) { out.timedOut = true; out.nanos = System.nanoTime() - start; return out; }
        out.value = box[0];
        Throwable e = (Throwable) box[1];
        while (e instanceof InvocationTargetException ite && ite.getCause() != null) e = ite.getCause();
        out.error = e;
        return out;
    }

    static Method findMethod(Class<?> c, String name, int argc) {
        for (Method m : c.getDeclaredMethods()) if (m.getName().equals(name) && (argc < 0 || m.getParameterCount() == argc)) { m.setAccessible(true); return m; }
        for (Method m : c.getMethods()) if (m.getName().equals(name) && (argc < 0 || m.getParameterCount() == argc)) { m.setAccessible(true); return m; }
        return null;
    }

    static Constructor<?> findConstructor(Class<?> c, int argc) {
        for (Constructor<?> k : c.getDeclaredConstructors()) if (k.getParameterCount() == argc) { k.setAccessible(true); return k; }
        return null;
    }

    static Object[] convertArgs(Executable ex, List<?> raw) throws Exception {
        Type[] types = ex.getGenericParameterTypes();
        if (types.length != raw.size()) throw new IllegalArgumentException("The test supplies " + raw.size() + " arguments but " + ex.getName() + " takes " + types.length);
        Object[] out = new Object[types.length];
        for (int k = 0; k < types.length; k++) out[k] = conv(raw.get(k), types[k]);
        return out;
    }

    static String describeError(Throwable e) {
        String where = "";
        for (StackTraceElement el : e.getStackTrace()) {
            String cls = el.getClassName();
            if (!cls.startsWith("java.") && !cls.startsWith("jdk.") && !cls.startsWith("sun.") && !cls.equals(__HARNESS__.class.getName()) && !cls.startsWith(__HARNESS__.class.getName() + "$")) { where = " at " + cls + "." + el.getMethodName() + " (line " + el.getLineNumber() + ")"; break; }
        }
        return e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage() : "") + where;
    }

    static String clip(String s, int max) { return s.length() <= max ? s : s.substring(0, max) + " … (" + s.length() + " characters)"; }

    // ---- helpers for hooks (drive, check, adapt, post) and generators ----
    // Test inputs reach hooks as JSON values: numbers are Long or Double, arrays are List<Object>.
    // These helpers also accept arrays made by a generator, so one hook serves both.
    static int asInt(Object o) { return ((Number) o).intValue(); }
    static long asLong(Object o) { return ((Number) o).longValue(); }
    static double asDouble(Object o) { return ((Number) o).doubleValue(); }
    static String asStr(Object o) { return o == null ? null : String.valueOf(o); }
    static int[] ints(Object o) {
        if (o instanceof int[] x) return x;
        List<?> l = (List<?>) o; int[] a = new int[l.size()];
        for (int k = 0; k < a.length; k++) a[k] = ((Number) l.get(k)).intValue();
        return a;
    }
    static long[] longs(Object o) {
        if (o instanceof long[] x) return x;
        List<?> l = (List<?>) o; long[] a = new long[l.size()];
        for (int k = 0; k < a.length; k++) a[k] = ((Number) l.get(k)).longValue();
        return a;
    }
    static int[][] ints2(Object o) {
        if (o instanceof int[][] x) return x;
        List<?> l = (List<?>) o; int[][] a = new int[l.size()][];
        for (int k = 0; k < a.length; k++) a[k] = ints(l.get(k));
        return a;
    }
    static char[][] chars2(Object o) {
        if (o instanceof char[][] x) return x;
        List<?> l = (List<?>) o; char[][] a = new char[l.size()][];
        for (int k = 0; k < a.length; k++) {
            Object row = l.get(k);
            if (row instanceof String s) { a[k] = s.toCharArray(); continue; }
            List<?> r = (List<?>) row; a[k] = new char[r.size()];
            for (int j = 0; j < r.size(); j++) a[k][j] = String.valueOf(r.get(j)).charAt(0);
        }
        return a;
    }
    static List<String> strs(Object o) {
        if (o instanceof String[] x) return Arrays.asList(x);
        List<String> out = new ArrayList<>(); for (Object x : (List<?>) o) out.add(String.valueOf(x)); return out;
    }
    /** Any Java value (array, list, ListNode, TreeNode, ...) as a JSON value, for checkers. */
    static Object json(Object value) { return Json.parse(canon(value)); }
    static Object convSafe(Object v, Type t) { try { return conv(v, t); } catch (Exception e) { throw new IllegalArgumentException(e); } }

    // ---- the RESULT line: problem, suite version, score, one digit per test and a check code ----
    static String checkCode(String problem, String suite, String pattern) {
        String text = "dsa-mastery|" + problem + "|" + suite + "|" + pattern;
        int h = 0x811c9dc5;
        for (int k = 0; k < text.length(); k++) { h ^= text.charAt(k); h *= 0x01000193; }
        String code = Integer.toUnsignedString(h, 36);
        while (code.length() < 7) code = "0" + code;
        return code;
    }

    static String hash64(String text) {
        int h1 = 0x811c9dc5, h2 = 0x12345678;
        for (int k = 0; k < text.length(); k++) { char c = text.charAt(k); h1 ^= c; h1 *= 0x01000193; h2 = 31 * h2 + c; }
        return String.format("%08x%08x", h1, h2);
    }
