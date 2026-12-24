// Must NOT compile: an array of a generic type cannot be created. (java-generic-arrays)
import java.util.*;

public class GenericArray {
    public static void main(String[] args) {
        List<Integer>[] adj = new List<Integer>[3];
        System.out.println(adj.length);
    }
}
