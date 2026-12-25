plugins {
    `java-library`
}

// STEP 7: test libraries only; the jar needs nothing but the JDK.
// testImplementation: the JUnit BOM as a platform, junit-jupiter and assertj-core; testRuntimeOnly: the launcher
dependencies {
}
