rootProject.name = "rasoi-rules"

// One place for repositories: a project script that declares its own fails the build
dependencyResolutionManagement {
    repositoriesMode = RepositoriesMode.FAIL_ON_PROJECT_REPOS
    repositories {
        mavenCentral()
    }
}

// STEP 6: the projects of this multi-project build
include("order-rules", "order-cli")
