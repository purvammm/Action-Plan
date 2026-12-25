// STEP 6: the root script applies the SBOM plugin and the settings both projects share.
//   import org.cyclonedx.gradle.CyclonedxDirectTask   (first line of the file, once the plugin is applied)
//   plugins { alias(libs.plugins.cyclonedx) }
//   allprojects: group = "in.rasoirush", version = "0.1.0-SNAPSHOT"
//   subprojects:
//     plugins.withType<JavaPlugin> { a Java 25 toolchain, and useJUnitPlatform() for every Test task }
//     configurations.configureEach { resolutionStrategy.failOnVersionConflict() }
//     tasks.withType<CyclonedxDirectTask>().configureEach { includeConfigs = listOf("runtimeClasspath") }
