import org.cyclonedx.gradle.CyclonedxDirectTask

// STEP 6: the root script applies the SBOM plugin and the settings both projects share
plugins {
    // cyclonedxDirectBom in every project, the aggregate cyclonedxBom here
    alias(libs.plugins.cyclonedx)
}

allprojects {
    group = "in.rasoirush"
    version = "0.1.0-SNAPSHOT"
}

subprojects {
    plugins.withType<JavaPlugin> {
        extensions.configure<JavaPluginExtension> {
            // compile and test with JDK 25, whatever JVM runs Gradle
            toolchain { languageVersion = JavaLanguageVersion.of(25) }
        }
        tasks.withType<Test>().configureEach { useJUnitPlatform() }
    }
    // Gradle's counterpart of dependencyConvergence: fail on any version conflict
    configurations.configureEach {
        resolutionStrategy.failOnVersionConflict()
    }
    // The SBOM lists what ships: the plugin's default also scans the test classpaths
    tasks.withType<CyclonedxDirectTask>().configureEach {
        includeConfigs = listOf("runtimeClasspath")
    }
}
