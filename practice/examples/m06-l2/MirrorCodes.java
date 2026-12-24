// Rail Saathi's ticket printer adds a "mirror code" badge when a booking reference reads the
// same in both directions, ignoring dashes, spaces and case. A second check allows one typo.
public class MirrorCodes {

    // Opposite ends that skip characters which are not letters or digits.
    static boolean isMirror(String s) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            if (!Character.isLetterOrDigit(s.charAt(i))) { i++; continue; }
            if (!Character.isLetterOrDigit(s.charAt(j))) { j--; continue; }
            if (Character.toLowerCase(s.charAt(i)) != Character.toLowerCase(s.charAt(j))) return false;
            i++;
            j--;
        }
        return true;
    }

    // At most one deletion: at the first mismatch, the deleted character is s[i] or s[j].
    static boolean mirrorAfterOneDeletion(String s) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            if (s.charAt(i) != s.charAt(j)) return isRange(s, i + 1, j) || isRange(s, i, j - 1);
            i++;
            j--;
        }
        return true;
    }

    static boolean isRange(String s, int i, int j) {
        while (i < j) if (s.charAt(i++) != s.charAt(j--)) return false;
        return true;
    }

    public static void main(String[] args) {
        for (String code : new String[]{"KT-7-tk", "Step on no pets", "RS-12-SR", ""})
            System.out.println("isMirror(\"" + code + "\") = " + isMirror(code));
        for (String code : new String[]{"radkar", "abcab", "deified"})
            System.out.println("mirrorAfterOneDeletion(\"" + code + "\") = " + mirrorAfterOneDeletion(code));
    }
}
