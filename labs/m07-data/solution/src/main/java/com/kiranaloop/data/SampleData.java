package com.kiranaloop.data;

import com.kiranaloop.data.KlOrders.Line;
import com.kiranaloop.data.KlOrders.Order;
import com.kiranaloop.data.KlOrders.Product;
import com.kiranaloop.data.KlOrders.Store;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Random;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

/**
 * The lab's sample data: exactly 10,000 kl-orders items, the same on every run (a fixed random seed).
 * 50 stores in Pune, Hyderabad and Bengaluru, each with one PROFILE item, 40 stock items and 159 orders placed
 * between 1 and 23 December 2026: 50 + 2,000 + 7,950 = 10,000. Sharma Kirana Stores (ST-PUN-0042) keeps the values
 * of lesson 7.7: atta 34 bags (reorder at 12), ghee 2 tins (6), rice 40 bags (8), toor dal 3 packets (15), and the
 * orders ORD-2026-000151, ORD-2026-000163 and ORD-2026-000187. Generated orders are numbered ORD-2026-100001 onwards
 * in the order they were placed.
 */
public final class SampleData {
  public static final String STORE = "ST-PUN-0042";
  public static final int STORES = 50;
  public static final int STOCK_PER_STORE = 40;
  public static final int ORDERS_PER_STORE = 159;
  public static final int DAYS = 23;
  public static final int ITEMS = STORES * (1 + STOCK_PER_STORE + ORDERS_PER_STORE);
  private static final long SEED = 20261223L;

  public static final List<Product> PRODUCTS = List.of(
      new Product("PR-ATTA-5KG", "Whole wheat atta, 5 kg", "bag", 265, 12),
      new Product("PR-RICE-10KG", "Sona masoori rice, 10 kg", "bag", 650, 8),
      new Product("PR-TOOR-1KG", "Toor dal, 1 kg", "packet", 165, 15),
      new Product("PR-GHEE-500ML", "Ghee, 500 ml", "tin", 280, 6),
      new Product("PR-OIL-1L", "Sunflower oil, 1 litre", "pouch", 155, 20),
      new Product("PR-SUGAR-1KG", "Sugar, 1 kg", "packet", 50, 20),
      new Product("PR-SALT-1KG", "Iodised salt, 1 kg", "packet", 28, 15),
      new Product("PR-TEA-250G", "Assam tea, 250 g", "packet", 125, 10),
      new Product("PR-MOONG-1KG", "Moong dal, 1 kg", "packet", 140, 10),
      new Product("PR-CHANA-1KG", "Chana dal, 1 kg", "packet", 110, 10),
      new Product("PR-URAD-1KG", "Urad dal, 1 kg", "packet", 150, 8),
      new Product("PR-MASOOR-1KG", "Masoor dal, 1 kg", "packet", 120, 8),
      new Product("PR-BESAN-1KG", "Besan, 1 kg", "packet", 105, 6),
      new Product("PR-RAVA-1KG", "Bombay rava, 1 kg", "packet", 60, 8),
      new Product("PR-POHA-1KG", "Poha, 1 kg", "packet", 70, 10),
      new Product("PR-JAGGERY-1KG", "Jaggery, 1 kg", "block", 85, 6),
      new Product("PR-HALDI-200G", "Turmeric powder, 200 g", "packet", 60, 8),
      new Product("PR-CHILLI-200G", "Red chilli powder, 200 g", "packet", 75, 8),
      new Product("PR-DHANIA-200G", "Coriander powder, 200 g", "packet", 55, 6),
      new Product("PR-JEERA-100G", "Cumin seeds, 100 g", "packet", 65, 6),
      new Product("PR-RAI-100G", "Mustard seeds, 100 g", "packet", 25, 5),
      new Product("PR-HING-50G", "Asafoetida, 50 g", "box", 90, 5),
      new Product("PR-MAIDA-1KG", "Maida, 1 kg", "packet", 55, 6),
      new Product("PR-SABUDANA-500G", "Sabudana, 500 g", "packet", 70, 5),
      new Product("PR-PEANUT-1KG", "Groundnuts, 1 kg", "packet", 160, 6),
      new Product("PR-COCONUTOIL-500ML", "Coconut oil, 500 ml", "bottle", 140, 6),
      new Product("PR-MUSTARDOIL-1L", "Mustard oil, 1 litre", "bottle", 185, 6),
      new Product("PR-BISCUIT-200G", "Glucose biscuits, 200 g", "pack", 30, 20),
      new Product("PR-NOODLES-280G", "Instant noodles, 280 g", "pack", 56, 15),
      new Product("PR-SOAP-100G", "Bath soap, 100 g", "bar", 40, 15),
      new Product("PR-DETERGENT-1KG", "Detergent powder, 1 kg", "packet", 120, 10),
      new Product("PR-TOOTHPASTE-150G", "Toothpaste, 150 g", "tube", 95, 10),
      new Product("PR-SHAMPOO-180ML", "Shampoo, 180 ml", "bottle", 150, 6),
      new Product("PR-COFFEE-200G", "Filter coffee, 200 g", "packet", 180, 6),
      new Product("PR-MILKPOWDER-500G", "Milk powder, 500 g", "packet", 240, 5),
      new Product("PR-VERMICELLI-400G", "Vermicelli, 400 g", "packet", 45, 8),
      new Product("PR-PICKLE-500G", "Mango pickle, 500 g", "jar", 130, 5),
      new Product("PR-PAPAD-200G", "Urad papad, 200 g", "packet", 60, 6),
      new Product("PR-DATES-500G", "Dates, 500 g", "box", 160, 4),
      new Product("PR-CASHEW-250G", "Cashews, 250 g", "packet", 290, 4));

  private static final String[] SURNAMES = {"Patil", "Kulkarni", "Deshmukh", "Joshi", "Shinde", "Pawar", "Jadhav",
      "Reddy", "Rao", "Naidu", "Goud", "Varma", "Gowda", "Shetty", "Hegde", "Iyer", "Naik", "Kamath", "Agarwal", "Jain"};
  private static final String[] FIRST = {"Sunita", "Rahul", "Meena", "Vikram", "Lakshmi", "Suresh", "Kavita",
      "Ramesh", "Priya", "Arjun", "Sneha", "Mahesh", "Asha", "Kiran", "Deepa", "Ravi"};
  private static final String[] KINDS = {"Kirana Stores", "General Stores", "Provision Stores", "Traders", "Super Bazaar"};
  private static final String[][] AREAS = {
      {"Kothrud", "Baner", "Aundh", "Hadapsar", "Wakad", "Viman Nagar", "Karve Nagar", "Shivaji Nagar", "Kharadi", "Hinjewadi"},
      {"Ameerpet", "Kukatpally", "Gachibowli", "Madhapur", "Begumpet", "Secunderabad", "Dilsukhnagar", "Kondapur"},
      {"Jayanagar", "Indiranagar", "Koramangala", "Malleshwaram", "Whitefield", "HSR Layout", "Rajajinagar", "Basavanagudi"}};

  private final List<Store> stores = new ArrayList<>();
  private final List<Order> orders = new ArrayList<>();
  private final List<Map<String, AttributeValue>> items = new ArrayList<>();

  /** Generates the whole data set (about 4 MB of items) in memory. */
  public SampleData() {
    Random random = new Random(SEED);
    makeStores(random);
    for (Store st : stores) {
      items.add(KlOrders.storeProfile(st));
    }
    for (Store st : stores) {
      for (Product p : PRODUCTS) {
        items.add(KlOrders.stock(st.id(), p, stockQty(st.id(), p, random)));
      }
    }
    makeOrders(random);
    for (Order o : orders) {
      items.add(KlOrders.order(o));
    }
  }

  public List<Store> stores() {
    return stores;
  }

  public List<Order> orders() {
    return orders;
  }

  public List<Map<String, AttributeValue>> items() {
    return items;
  }

  public static Product product(String id) {
    return PRODUCTS.stream().filter(p -> p.id().equals(id)).findFirst()
        .orElseThrow(() -> new IllegalArgumentException("unknown product " + id));
  }

  private void makeStores(Random random) {
    String[] cities = {"Pune", "Hyderabad", "Bengaluru"};
    String[] codes = {"PUN", "HYD", "BLR"};
    int[] first = {31, 1, 1};
    int[] count = {20, 15, 15};
    for (int c = 0; c < cities.length; c++) {
      for (int i = 0; i < count[c]; i++) {
        String id = String.format("ST-%s-%04d", codes[c], first[c] + i);
        String surname = SURNAMES[random.nextInt(SURNAMES.length)];
        String owner = FIRST[random.nextInt(FIRST.length)] + " " + surname;
        String name = surname + " " + KINDS[random.nextInt(KINDS.length)];
        String area = AREAS[c][i % AREAS[c].length];
        String plan = random.nextInt(3) == 0 ? "plus" : "basic";
        if (id.equals(STORE)) {   // Sharma Kirana Stores, as in lessons 7.7 and 7.8
          name = "Sharma Kirana Stores";
          owner = "Anil Sharma";
          area = "Kothrud";
          plan = "plus";
        }
        stores.add(new Store(id, name, owner, area, cities[c], plan));
      }
    }
  }

  private static int stockQty(String storeId, Product p, Random random) {
    int qty = random.nextInt(61);   // 0 to 60
    if (storeId.equals(STORE)) {
      return switch (p.id()) {
        case "PR-ATTA-5KG" -> 34;
        case "PR-GHEE-500ML" -> 2;
        case "PR-RICE-10KG" -> 40;
        case "PR-TOOR-1KG" -> 3;
        default -> qty;
      };
    }
    return qty;
  }

  /** One order slot before it has an ID. */
  private record Slot(String storeId, int day, int secondOfDay, String canonical) {}

  private void makeOrders(Random random) {
    List<Slot> slots = new ArrayList<>();
    for (Store st : stores) {
      boolean[] canonicalDone = new boolean[DAYS + 1];
      for (int k = 0; k < ORDERS_PER_STORE; k++) {
        int day = 1 + k * DAYS / ORDERS_PER_STORE;            // 6 or 7 orders a day, 1 to 23 December
        int second = 8 * 3600 + random.nextInt(13 * 3600 + 1800);   // placed between 08:00 and 21:30 IST
        String canonical = null;
        if (st.id().equals(STORE) && day >= 21 && !canonicalDone[day]) {
          canonical = switch (day) {
            case 21 -> "ORD-2026-000151";
            case 22 -> "ORD-2026-000163";
            default -> "ORD-2026-000187";
          };
          canonicalDone[day] = true;
        }
        slots.add(new Slot(st.id(), day, second, canonical));
      }
    }
    slots.sort(Comparator.comparingInt(Slot::day).thenComparingInt(Slot::secondOfDay).thenComparing(Slot::storeId));
    int next = 100001;
    for (Slot sl : slots) {
      String date = String.format("2026-12-%02d", sl.day());
      if (sl.canonical() != null) {
        orders.add(canonicalOrder(sl.canonical(), date));
        continue;
      }
      String id = String.format("ORD-2026-%06d", next++);
      String placedAt = String.format("%sT%02d:%02d:%02d+05:30", date, sl.secondOfDay() / 3600,
          sl.secondOfDay() / 60 % 60, sl.secondOfDay() % 60);
      orders.add(new Order(id, sl.storeId(), date, placedAt, status(sl.day(), random), lines(random)));
    }
  }

  private static String status(int day, Random random) {
    int r = random.nextInt(100);
    if (day <= 20) {
      return r < 2 ? "CANCELLED" : "DELIVERED";
    }
    if (day == 21) {
      return "DELIVERED";
    }
    if (day == 22) {
      return r < 60 ? "OUT_FOR_DELIVERY" : "DELIVERED";
    }
    return r < 50 ? "PLACED" : "PACKED";
  }

  private static List<Line> lines(Random random) {
    int n = 1 + random.nextInt(5);
    List<Line> lines = new ArrayList<>();
    List<Integer> used = new ArrayList<>();
    while (lines.size() < n) {
      int i = random.nextInt(PRODUCTS.size());
      if (used.contains(i)) {
        continue;
      }
      used.add(i);
      Product p = PRODUCTS.get(i);
      lines.add(new Line(p.id(), 1 + random.nextInt(12), p.priceInr()));
    }
    return lines;
  }

  /** The three orders of Sharma Kirana Stores that lessons 7.7 and 7.8 use, with lines that add up to their totals. */
  private static Order canonicalOrder(String id, String date) {
    return switch (id) {
      case "ORD-2026-000151" -> new Order(id, STORE, date, date + "T09:31:27+05:30", "DELIVERED",
          List.of(line("PR-ATTA-5KG", 8), line("PR-TEA-250G", 8)));                              // ₹3,120
      case "ORD-2026-000163" -> new Order(id, STORE, date, date + "T11:05:44+05:30", "OUT_FOR_DELIVERY",
          List.of(line("PR-RICE-10KG", 2), line("PR-OIL-1L", 5), line("PR-SUGAR-1KG", 4)));      // ₹2,275
      default -> new Order(id, STORE, date, date + "T18:42:10+05:30", "PLACED",
          List.of(line("PR-ATTA-5KG", 10), line("PR-TOOR-1KG", 10), line("PR-GHEE-500ML", 2)));  // ₹4,860
    };
  }

  private static Line line(String productId, int qty) {
    return new Line(productId, qty, product(productId).priceInr());
  }
}
