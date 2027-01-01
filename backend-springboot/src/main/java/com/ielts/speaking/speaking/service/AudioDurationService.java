package com.ielts.speaking.speaking.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

@Service
public class AudioDurationService {

    private final String ffprobePath;

    public AudioDurationService(@Value("${app.ffprobe.path:ffprobe}") String ffprobePath) {
        this.ffprobePath = resolveFfprobePath(ffprobePath);
    }

    /**
     * Resolves the ffprobe executable. If the configured value is the bare command
     * name, prefers a project-local {@code bin/ffprobe} when present so the backend
     * works without a system-wide FFmpeg installation.
     */
    private static String resolveFfprobePath(String configured) {
        if (configured != null && !configured.isBlank() && !"ffprobe".equals(configured)) {
            return configured;
        }
        Path projectLocal = Path.of("bin", "ffprobe");
        if (Files.isExecutable(projectLocal)) {
            return projectLocal.toAbsolutePath().toString();
        }
        Path parentLocal = Path.of("..", "bin", "ffprobe");
        if (Files.isExecutable(parentLocal)) {
            return parentLocal.toAbsolutePath().toString();
        }
        return "ffprobe";
    }

    public int getExactDurationSeconds(Path audioFilePath) {
        ProcessBuilder pb = new ProcessBuilder(
                ffprobePath,
                "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                audioFilePath.toAbsolutePath().toString()
        );

        try {
            Process process = pb.start();
            boolean finished = process.waitFor(10, TimeUnit.SECONDS);
            if (!finished) {
                process.destroyForcibly();
                throw new IllegalArgumentException("Audio file is invalid or processing timed out.");
            }

            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                String output = reader.readLine();
                if (output == null || output.isBlank()) {
                    throw new IllegalArgumentException("Could not read duration from the audio file.");
                }
                return (int) Math.ceil(Double.parseDouble(output.trim()));
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to inspect audio format with ffprobe", e);
        }
    }
}
