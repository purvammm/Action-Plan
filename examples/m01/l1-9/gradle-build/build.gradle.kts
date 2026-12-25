import org.cyclonedx.gradle.CyclonedxDirectTask

plugins {
    alias(libs.plugins.cyclonedx)   // cyclonedxDirectBom in every project, cyclonedxBom (aggregate) here
}

allprojects {
    group = "in.rasoirush"
    version = "0.1.0-SNAPSHOT"
}

subprojects {
    apply(plugin = "java")
    repositories { mavenCentral() }
    extensions.configure<JavaPluginExtension> {
        toolchain { languageVersion = JavaLanguageVersion.of(25) }
    }
    tasks.withType<Test>().configureEach { useJUnitPlatform() }
    // The SBOM lists what ships. The plugin's default scans every resolvable configuration.
    tasks.named<CyclonedxDirectTask>("cyclonedxDirectBom") {
        includeConfigs = listOf("runtimeClasspath")
    }
}
