dependencies {
    // "implementation": on the compile and runtime classpath, not leaked to consumers' compile classpath
    "implementation"(libs.commons.lang3)
    "testImplementation"(platform(libs.junit.bom))
    "testImplementation"(libs.junit.jupiter)
    "testRuntimeOnly"(libs.junit.launcher)
}
