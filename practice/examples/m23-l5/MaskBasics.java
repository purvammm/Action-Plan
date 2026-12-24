import java.util.*;

// Sets of up to 31 items as the bits of an int: bit c set means item c is in the set.
public class MaskBasics {
    public static void main(String[] args) {
        int mask = 13;
        List<Integer> in = new ArrayList<>();
        for (int c = 0; c < 4; c++) if ((mask & (1 << c)) != 0) in.add(c);
        System.out.println("mask 13 = " + Integer.toBinaryString(mask) + " holds cities " + in);
        int n = 4;
        System.out.println("1 << n - 1 = " + (1 << n - 1) + ", (1 << n) - 1 = " + ((1 << n) - 1) + " for n = 4");
        List<Integer> subs = new ArrayList<>();
        for (int s = mask; s > 0; s = (s - 1) & mask) subs.add(s);   // every non-empty submask, largest first
        System.out.println("submasks of 13: " + subs);
        System.out.println("bitCount(13) = " + Integer.bitCount(13) + ", lowest city = " + Integer.numberOfTrailingZeros(13)
            + ", 13 without city 2 = " + (13 & ~(1 << 2)));
    }
}
