plugins {
    application
}

// STEP 7: the library, Jackson through its BOM (a platform), and the test libraries
dependencies {
    implementation(project(":order-rules"))
    implementation(platform(libs.jackson.bom))
    implementation(libs.jackson.databind)
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.assertj.core)
    testRuntimeOnly(libs.junit.platform.launcher)
}

application {
    mainClass = "in.rasoirush.cli.Main"
}
