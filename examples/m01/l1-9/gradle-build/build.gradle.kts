plugins {
    alias(libs.plugins.cyclonedx)
}

subprojects {
    apply(plugin = "java")
    repositories { mavenCentral() }
    extensions.configure<JavaPluginExtension> {
        toolchain { languageVersion = JavaLanguageVersion.of(25) }
    }
    tasks.withType<Test>().configureEach { useJUnitPlatform() }
}
