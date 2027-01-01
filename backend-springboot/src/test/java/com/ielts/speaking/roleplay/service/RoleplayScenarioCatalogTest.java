package com.ielts.speaking.roleplay.service;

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
import static org.junit.jupiter.api.Assertions.assertNotEquals;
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
            assertFalse(scenario.levels().isEmpty());
            assertTrue(scenario.levels().contains(scenario.level()));
            assertEquals(scenario.levels().size(), scenario.levels().stream().distinct().count());
            assertFalse(scenario.hints().isEmpty());
            assertTrue(scenario.maxWords() >= 10);
            for (String level : scenario.levels()) {
                String prompt = catalog.systemPrompt(scenario, level);
                assertTrue(prompt.contains(scenario.role()));
                assertTrue(prompt.contains("Reply in English at CEFR level " + level + "."));
                assertTrue(prompt.contains("Never mention that you are an AI"));
            }
            String defaultPrompt = catalog.systemPrompt(scenario, null);
            assertTrue(defaultPrompt.contains("Reply in English at CEFR level " + scenario.level() + "."));
            assertTrue(defaultPrompt.matches("(?s).*at most \\d+ words.*"));
        }
        assertTrue(catalog.find("hotel_checkin").isPresent());
        assertTrue(catalog.find("airport_checkin").isPresent());
        assertTrue(catalog.find("not_a_scenario").isEmpty());
    }

    @Test
    void levelChoiceChangesStyleGuidanceAndWordLimit() {
        RoleplayScenarioCatalog catalog = catalog();
        RoleplayScenario scenario = catalog.find("job_interview").orElseThrow();

        String a2 = catalog.systemPrompt(scenario, "A2");
        String b1 = catalog.systemPrompt(scenario, "B1");
        String b2 = catalog.systemPrompt(scenario, "B2");
        String c1 = catalog.systemPrompt(scenario, "C1");
        String c2 = catalog.systemPrompt(scenario, "C2");

        assertTrue(a2.contains("Use very simple, high-frequency English"));
        assertTrue(a2.contains("Keep each reply to one or two very short sentences, at most 32 words"));
        assertTrue(b1.contains("Use simple connected English"));
        assertTrue(b1.contains("Keep each reply to one or two short sentences, at most 40 words"));
        assertTrue(b2.contains("Use natural, varied English"));
        assertTrue(b2.contains("Keep each reply to one or two natural sentences, at most 48 words"));
        assertTrue(c1.contains("Use fluent, idiomatic and nuanced English"));
        assertTrue(c1.contains("Keep each reply to two or three natural sentences, at most 56 words"));
        assertTrue(c2.contains("Use sophisticated, idiomatic, near-native English"));
        assertTrue(c2.contains("Keep each reply to two or three natural sentences, at most 64 words"));
        assertEquals(5, List.of(a2, b1, b2, c1, c2).stream().distinct().count());
        assertNotEquals(a2, c2);
    }

    @Test
    void omittedLevelUsesTheDefaultAndLevelInputIsNormalized() {
        RoleplayScenarioCatalog catalog = catalog();
        RoleplayScenario scenario = catalog.find("restaurant").orElseThrow();

        assertEquals(catalog.systemPrompt(scenario, scenario.level()), catalog.systemPrompt(scenario, null));
        assertEquals(catalog.systemPrompt(scenario, "C1"), catalog.systemPrompt(scenario, " c1 "));
        assertTrue(catalog.systemPrompt(scenario, "   ").contains("Reply in English at CEFR level A2."));
        assertEquals("C1", catalog.resolveLevel(scenario, " c1 "));
        assertThrows(IllegalArgumentException.class, () -> catalog.resolveLevel(scenario, "Z9"));
    }

    @Test
    void levelsListIsOptionalAndFallsBackToTheDefaultLevel() throws Exception {
        List<Map<String, Object>> scenarios = readConfig();
        scenarios.get(0).remove("levels");
        Path temp = writeTemp(scenarios);
        try {
            RoleplayScenario first = new RoleplayScenarioCatalog(
                    objectMapper, new DefaultResourceLoader(), "file:" + temp.toAbsolutePath()).all().get(0);
            assertEquals(List.of(first.level()), first.levels());
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    @Test
    void rejectsAConfiguredLevelThatHasNoPromptProfile() throws Exception {
        List<Map<String, Object>> scenarios = readConfig();
        scenarios.get(0).put("levels", List.of("A2", "D1"));
        Path temp = writeTemp(scenarios);
        try {
            IllegalStateException exception = assertThrows(IllegalStateException.class,
                    () -> new RoleplayScenarioCatalog(
                            objectMapper, new DefaultResourceLoader(), "file:" + temp.toAbsolutePath()));
            assertTrue(exception.getMessage().contains("unsupported level 'D1'"));
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    @Test
    void rejectsADefaultLevelMissingFromTheLevelsList() throws Exception {
        List<Map<String, Object>> scenarios = readConfig();
        scenarios.get(0).put("levels", List.of("A2", "C1"));
        Path temp = writeTemp(scenarios);
        try {
            IllegalStateException exception = assertThrows(IllegalStateException.class,
                    () -> new RoleplayScenarioCatalog(
                            objectMapper, new DefaultResourceLoader(), "file:" + temp.toAbsolutePath()));
            assertTrue(exception.getMessage().contains("must be included in its levels list"));
        } finally {
            Files.deleteIfExists(temp);
        }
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
