package com.kiranaloop.cdk;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;
import software.amazon.awscdk.BundlingOptions;
import software.amazon.awscdk.ILocalBundling;

/**
 * Builds a Java function during cdk synth on this machine, without Docker: runs mvn package in the function's Maven
 * project, then copies target/classes to the root of the asset and target/lib to lib/, the layout Lambda loads.
 * Returns false when Maven is not installed, so that the CDK falls back to the Docker bundling image.
 * Unit tests skip bundling (context aws:cdk:bundling-stacks = []), so mvn test never starts a nested build.
 */
final class MavenBundling implements ILocalBundling {
    private final Path project;

    MavenBundling(final String projectDir) {
        this.project = Path.of(projectDir).toAbsolutePath().normalize();
    }

    @Override
    public Boolean tryBundle(final String outputDir, final BundlingOptions options) {
        Process mvn;
        try {
            mvn = new ProcessBuilder("mvn", "-q", "-B", "-DskipTests", "-f", project.resolve("pom.xml").toString(), "package")
                    .inheritIO().start();
        } catch (IOException notInstalled) {
            return false;
        }
        try {
            if (mvn.waitFor() != 0) {
                throw new IllegalStateException("mvn package failed in " + project + " (run it there to see why)");
            }
            Path out = Path.of(outputDir);
            copyTree(project.resolve("target/classes"), out);
            copyTree(project.resolve("target/lib"), out.resolve("lib"));
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while building " + project, e);
        }
    }

    private static void copyTree(final Path from, final Path to) {
        try (Stream<Path> files = Files.walk(from)) {
            for (Path source : files.sorted().toList()) {
                Path target = to.resolve(from.relativize(source).toString());
                if (Files.isDirectory(source)) {
                    Files.createDirectories(target);
                } else {
                    Files.copy(source, target);
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException("could not copy " + from + " to " + to, e);
        }
    }
}
