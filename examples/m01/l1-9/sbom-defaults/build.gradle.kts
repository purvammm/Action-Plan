plugins {
    alias(libs.plugins.cyclonedx)   // no task configuration: the plugin's defaults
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
}
