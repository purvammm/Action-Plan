// Wrong version w4 of RS04: Comparing every pair (generated from the reference by tools/run-java.mjs)
class Solution {
    public long countReturnPairs(String[][] journeys) {
        long pairs = 0;
        for (int i = 0; i < journeys.length; i++)
            for (int j = i + 1; j < journeys.length; j++)
                if (journeys[j][0].equals(journeys[i][1]) && journeys[j][1].equals(journeys[i][0])) pairs++;
        return pairs;
    }
}
