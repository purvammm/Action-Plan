import java.util.*;

// The smallest crew that has every required skill. Skills are bits, so a person's skills are one int
// and "covered so far" is a mask. best[mask] = the size of the smallest crew whose combined skills
// are exactly mask. Adding a person never removes a bit, so increasing masks is a valid order.
public class CrewSkills {
    public static void main(String[] args) {
        String[] skills = {"driving", "signalling", "first aid", "catering", "ticketing", "announcements"};
        String[] people = {"Asha", "Bilal", "Chitra"};
        int[][] has = {{0, 1, 2, 3}, {0, 1, 4}, {2, 3, 5}};
        int m = skills.length, full = (1 << m) - 1;
        int[] mine = new int[people.length];
        for (int p = 0; p < people.length; p++) for (int s : has[p]) mine[p] |= 1 << s;

        int[] best = new int[1 << m], prev = new int[1 << m], who = new int[1 << m];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;                                             // no skills: the empty crew
        for (int mask = 0; mask <= full; mask++) {               // masks only grow when someone joins
            if (best[mask] == Integer.MAX_VALUE) continue;
            for (int p = 0; p < people.length; p++) {
                int nm = mask | mine[p];
                if (nm != mask && best[mask] + 1 < best[nm]) { best[nm] = best[mask] + 1; prev[nm] = mask; who[nm] = p; }
            }
        }
        List<String> crew = new ArrayList<>();
        for (int mask = full; mask != 0; mask = prev[mask]) crew.add(0, people[who[mask]]);
        System.out.println("smallest crew: " + crew);

        List<String> greedy = new ArrayList<>();                 // the tempting rule: most new skills first
        int got = 0;
        while (got != full) {
            int pick = 0;
            for (int p = 1; p < people.length; p++) if (Integer.bitCount(mine[p] & ~got) > Integer.bitCount(mine[pick] & ~got)) pick = p;
            greedy.add(people[pick]);
            got |= mine[pick];
        }
        System.out.println("most new skills first: " + greedy);
    }
}
