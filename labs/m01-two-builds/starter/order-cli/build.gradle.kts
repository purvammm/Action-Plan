plugins {
    application
}

// STEP 7: implementation: project(":order-rules"), the Jackson BOM as a platform and jackson-databind;
// then the same test libraries as order-rules
dependencies {
}

application {
    mainClass = "in.rasoirush.cli.Main"
}
