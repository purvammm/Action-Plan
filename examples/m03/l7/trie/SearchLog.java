import java.util.*;
import java.util.function.BiConsumer;

// A seeded day of SangamEats searches in Bengaluru: what people look for (most popular first) and how they
// really type it: Hinglish spellings, Hindi in Devanagari, slips of the finger, and a little junk.
final class SearchLog {
    static final int SEARCHES = 2_000_000;
    static final Set<String> VEG = new HashSet<>();

    static String[] phrases() {
        var out = new LinkedHashSet<String>();
        String[] vegDishes = { "masala dosa", "paneer butter masala", "idli vada", "filter coffee", "veg thali", "paneer tikka",
                "pav bhaji", "dal makhani", "chole bhature", "bisi bele bath", "gobi manchurian", "pani puri", "rava idli",
                "palak paneer", "ice cream", "mango lassi", "margherita pizza", "pizza combo", "veg burger", "gulab jamun" };
        String[] meatDishes = { "biryani", "chicken biryani", "butter chicken", "chicken 65", "mutton biryani", "tandoori chicken",
                "fish curry", "egg curry", "ghee roast chicken", "chicken shawarma", "prawn masala", "chicken burger" };
        var head = new ArrayList<>(List.of(meatDishes[0], meatDishes[1], vegDishes[0], vegDishes[1]));
        for (int i = 2; i < vegDishes.length; i++) {               // alternate the two lists after the top four
            if (i < meatDishes.length) head.add(meatDishes[i]);
            head.add(vegDishes[i]);
        }
        out.addAll(head);
        VEG.addAll(List.of(vegDishes));
        for (String dish : List.of("biryani", "fried rice", "noodles", "momos", "roll", "manchurian", "curry", "kebab"))
            for (String p : List.of("chicken", "veg", "mutton", "paneer", "egg", "mushroom", "prawn", "fish"))
                add(out, p + " " + dish, List.of("veg", "paneer", "mushroom").contains(p));
        for (String c : List.of("hyderabadi biryani", "donne biryani", "ambur biryani", "south indian", "north indian", "chinese",
                "andhra", "chettinad", "kerala", "mughlai", "street food", "desserts", "sangam cafe"))
            add(out, c, Set.of("south indian", "desserts", "sangam cafe").contains(c));
        for (String a : List.of("sri", "new", "hotel", "royal", "namma", "shree"))         // 1,200 restaurant names
            for (String b : List.of("kaveri", "deccan", "nandi", "hampi", "coorg", "malnad", "karavali", "tunga", "cubbon", "hoysala",
                    "chalukya", "sahyadri", "vijaya", "brindavan", "shanthi", "ganga", "mysore", "kanva", "anjana", "lalbagh"))
                for (String c : List.of("tiffins", "darshini", "sweets", "bhavan", "chats", "mess", "kitchen", "biryani house", "grill", "cafe"))
                    add(out, a + " " + b + " " + c, List.of("tiffins", "darshini", "sweets", "bhavan", "chats").contains(c));
        for (String d : head)
            for (String area : List.of("indiranagar", "koramangala", "jayanagar", "whitefield", "hsr layout", "malleshwaram",
                    "hebbal", "jp nagar", "basavanagudi", "marathahalli", "electronic city", "frazer town"))
                add(out, d + " near " + area, VEG.contains(d));
        return out.toArray(String[]::new);
    }

    private static void add(Set<String> out, String phrase, boolean veg) { out.add(phrase); if (veg) VEG.add(phrase); }

    // Calls sink(typed, phrase index) for every search: Zipf popularity (s = 1) over the phrases, then the junk (phrase -1).
    static void forEachSearch(String[] all, Random rnd, BiConsumer<String, Integer> sink) {
        double[] cum = new double[all.length];
        for (int i = 0; i < all.length; i++) cum[i] = (i == 0 ? 0 : cum[i - 1]) + 1.0 / (i + 1);
        Map<String, String> hindi = Map.of("biryani", "बिरयानी", "paneer tikka", "पनीर टिक्का", "masala dosa", "मसाला डोसा");
        for (int s = 0; s < SEARCHES; s++) {
            int i = Arrays.binarySearch(cum, rnd.nextDouble() * cum[all.length - 1]);
            i = i < 0 ? -i - 1 : i;
            String typed = all[i];
            double r = rnd.nextDouble();
            if (typed.contains("biryani") && r < 0.12) typed = typed.replace("biryani", "biriyani");
            else if (typed.contains("biryani") && r < 0.16) typed = typed.replace("biryani", "briyani");
            else if (typed.contains("paneer") && r < 0.10) typed = typed.replace("paneer", "panner");
            else if (hindi.containsKey(typed) && r < 0.13) typed = hindi.get(typed);
            else if (r > 0.99) { int cut = rnd.nextInt(typed.length()); typed = typed.substring(0, cut) + typed.substring(cut + 1); }
            sink.accept(typed, i);
        }
        for (var junk : new TreeMap<>(Map.of("9876543210", 40, "kavya@sangam.example", 25, "free biryani hack", 300, "biryani scam", 120)).entrySet())
            for (int n = 0; n < junk.getValue(); n++) sink.accept(junk.getKey(), -1);
    }
}
