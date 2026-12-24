// A Java 25 compact source file: no class, an instance main and IO.println. JDK 25 runs it with
// "java Java25Compact.java"; JDK 21 rejects it, which is why the course labels these "local only".
// (java-sequenced)
void main() {
    IO.println("compact source file, instance main, IO.println: " + java.util.List.of(1, 2, 3).getLast());
}
