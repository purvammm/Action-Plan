// Lesson 2.3 · Strings never change; StringBuilder does. toCharArray and substring make copies.
public class StringBasics {
    public static void main(String[] args) {
        String city = "pune";
        city.toUpperCase();                          // the result is thrown away
        System.out.println("after city.toUpperCase():        " + city);
        city = city.toUpperCase();                   // keep the new String
        System.out.println("after city = city.toUpperCase(): " + city);

        // == compares references. Literals are shared, strings built at run time are not.
        String half = "PU";
        String built = half + "NE";
        System.out.println("\"PUNE\" == city: " + ("PUNE" == city) + ", built == city: " + (built == city)
                + ", built.equals(city): " + built.equals(city));

        // toCharArray returns a new array; changing it leaves the String alone.
        char[] letters = city.toCharArray();
        letters[0] = 'T';
        System.out.println("letters: " + new String(letters) + ", city: " + city);

        // StringBuilder edits one buffer in place.
        StringBuilder sb = new StringBuilder("SURAT");
        sb.reverse();
        System.out.println("reverse:      " + sb);
        sb.setCharAt(0, 't');
        System.out.println("setCharAt:    " + sb);
        sb.insert(0, '[').append(']');
        System.out.println("insert, append: " + sb);
        sb.deleteCharAt(1);
        System.out.println("deleteCharAt: " + sb + " (length " + sb.length() + ")");
        sb.setLength(0);
        System.out.println("setLength(0): \"" + sb + "\"");

        // substring(begin, end) copies the characters begin .. end - 1 into a new String.
        String route = "Ahmedabad-Vadodara";
        System.out.println(route.substring(0, 9) + " | " + route.substring(10) + " | charAt(9) = " + route.charAt(9)
                + " | indexOf(\"Vad\") = " + route.indexOf("Vad"));
    }
}
