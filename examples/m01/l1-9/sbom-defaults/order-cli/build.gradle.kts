dependencies {
    "implementation"(project(":order-rules"))
    // an old pin, as in the Maven example: Gradle resolves to the HIGHEST version
    "implementation"("org.apache.commons:commons-lang3:3.12.0")
}
