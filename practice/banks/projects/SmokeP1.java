// SmokeP1 · the fallback check of labs/projects/p1 for machines where Maven cannot download
// JUnit: the same kind of randomised comparison as DynamicArrayRandomTest, without JUnit.
// verify.mjs compiles it together with the starter's DynamicArray:
//   javac --release 21 -d out labs/projects/p1/src/main/java/dsajava/array/DynamicArray.java SmokeP1.java
//   java -cp out SmokeP1
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Random;
import java.util.function.Supplier;

import dsajava.array.DynamicArray;

public class SmokeP1 {

    static Object outcome(Supplier<?> call) {
        try {
            return call.get();
        } catch (IndexOutOfBoundsException e) {
            return "throws IndexOutOfBoundsException";
        }
    }

    public static void main(String[] args) {
        for (long seed : new long[] {1, 2027, 31_415}) {
            Random rnd = new Random(seed);
            DynamicArray<Integer> mine = new DynamicArray<>();
            List<Integer> ref = new ArrayList<>();
            int resizes = 0;
            for (int op = 1; op <= 100_000; op++) {
                boolean growing = (op / 4_000) % 2 == 0;
                int roll = rnd.nextInt(100), n = ref.size(), before = mine.capacity();
                Integer v = rnd.nextInt(50) == 0 ? null : 1_000 + rnd.nextInt(100);   // outside the Integer cache
                int i = n == 0 ? 0 : rnd.nextInt(n);
                Object e, a;
                if (roll < (growing ? 45 : 15)) { ref.add(v); mine.add(v); e = a = null; }
                else if (roll < (growing ? 55 : 20)) { int k = rnd.nextInt(n + 1); ref.add(k, v); mine.add(k, v); e = a = null; }
                else if (roll < (growing ? 65 : 90)) { e = outcome(() -> ref.remove(i)); a = outcome(() -> mine.remove(i)); }
                else if (roll < (growing ? 80 : 95)) { e = outcome(() -> ref.get(i)); a = outcome(() -> mine.get(i)); }
                else if (roll < (growing ? 90 : 97)) { e = outcome(() -> ref.set(i, v)); a = outcome(() -> mine.set(i, v)); }
                else { e = ref.indexOf(v); a = mine.indexOf(v); }
                if (!Objects.equals(e, a) || ref.size() != mine.size()
                        || !(mine.capacity() == DynamicArray.MIN_CAPACITY || 4 * mine.size() > mine.capacity())) {
                    System.out.println("FAILED seed " + seed + ", operation " + op + ": expected " + e + ", got " + a);
                    System.exit(1);
                }
                if (mine.capacity() != before) resizes++;
                if (op % 1_000 == 0 && !ref.toString().equals(mine.toString())) {
                    System.out.println("FAILED seed " + seed + ", operation " + op + ": the elements differ");
                    System.exit(1);
                }
            }
            System.out.println("ok seed " + seed + ": 100,000 operations agree with ArrayList, " + resizes + " resizes");
        }
    }
}
