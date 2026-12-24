public class StationHashes {
    public static void main(String[] args) {
        // hashCode, the spread hash h ^ (h >>> 16), and the bucket in tables of 4 and 8 buckets.
        for (String code : new String[]{"PUN", "AGR", "SUR", "AHM"}) {
            int h = code.hashCode(), hash = h ^ (h >>> 16);
            System.out.println(code + " " + h + " " + hash + " " + (hash & 3) + " " + (hash & 7));
        }
        int h = 65537;                                   // Integer.hashCode() is the value itself
        System.out.println("65537 without spread: " + (h & 15) + ", with spread: " + ((h ^ (h >>> 16)) & 15));
        System.out.println("\"Aa\" and \"BB\": " + "Aa".hashCode() + " " + "BB".hashCode());
    }
}
