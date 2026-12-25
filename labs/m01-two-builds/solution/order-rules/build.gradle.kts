plugins {
    `java-library`
}

// STEP 7: test libraries only; the jar needs nothing but the JDK
dependencies {
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.assertj.core)
    testRuntimeOnly(libs.junit.platform.launcher)
}
