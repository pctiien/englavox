package com.ielts.speaking.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.DefaultResourceLoader;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RoleplayScenarioCatalogTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private RoleplayScenarioCatalog catalog() {
        return new RoleplayScenarioCatalog(
                objectMapper, new DefaultResourceLoader(), "classpath:roleplay/scenarios.json");
    }

    @Test
    void loadsEveryConfiguredScenarioAndBuildsItsPrompt() {
        RoleplayScenarioCatalog catalog = catalog();

        assertEquals(12, catalog.all().size());
        assertEquals(12, catalog.all().stream().map(RoleplayScenario::id).distinct().count());
        for (RoleplayScenario scenario : catalog.all()) {
            assertFalse(scenario.id().isBlank());
            assertFalse(scenario.category().isBlank());
            assertFalse(scenario.title().isBlank());
            assertFalse(scenario.level().isBlank());
            assertFalse(scenario.hints().isEmpty());
            assertTrue(scenario.maxWords() >= 10);
            String prompt = catalog.systemPrompt(scenario);
            assertTrue(prompt.contains(scenario.role()));
            assertTrue(prompt.contains("at most " + scenario.maxWords() + " words"));
            assertTrue(prompt.contains("Never mention that you are an AI"));
        }
        assertTrue(catalog.find("hotel_checkin").isPresent());
        assertTrue(catalog.find("airport_checkin").isPresent());
        assertTrue(catalog.find("not_a_scenario").isEmpty());
    }

    @Test
    void rejectsDuplicateIds() throws Exception {
        List<Map<String, Object>> scenarios = readConfig();
        scenarios.add(scenarios.get(0));
        Path temp = writeTemp(scenarios);
        try {
            IllegalStateException exception = assertThrows(IllegalStateException.class,
                    () -> new RoleplayScenarioCatalog(
                            objectMapper, new DefaultResourceLoader(), "file:" + temp.toAbsolutePath()));
            assertTrue(exception.getMessage().contains("Duplicate roleplay scenario id"));
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    @Test
    void rejectsMissingRequiredPromptFields() throws Exception {
        List<Map<String, Object>> scenarios = readConfig();
        scenarios.get(0).put("role", " ");
        Path temp = writeTemp(scenarios);
        try {
            IllegalStateException exception = assertThrows(IllegalStateException.class,
                    () -> new RoleplayScenarioCatalog(
                            objectMapper, new DefaultResourceLoader(), "file:" + temp.toAbsolutePath()));
            assertTrue(exception.getMessage().contains("missing required field 'role'"));
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    private List<Map<String, Object>> readConfig() throws Exception {
        try (InputStream input = getClass().getResourceAsStream("/roleplay/scenarios.json")) {
            return objectMapper.readValue(input, new TypeReference<List<Map<String, Object>>>() {
            });
        }
    }

    private Path writeTemp(List<Map<String, Object>> scenarios) throws Exception {
        Path temp = Files.createTempFile("roleplay-scenarios-", ".json");
        objectMapper.writeValue(temp.toFile(), scenarios);
        return temp;
    }
}
