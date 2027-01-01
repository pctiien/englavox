package com.ielts.speaking.roleplay.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Loads the Live AI Roleplay scenario catalogue from a single JSON config file and
 * builds a level-specific system prompt for each scenario. The file can be overridden
 * with ROLEPLAY_SCENARIOS_PATH (classpath:, file: or URL) so scenarios can be changed
 * without editing Java code. A bad or empty config fails startup with a clear message.
 */
@Component
public class RoleplayScenarioCatalog {

    private static final Pattern ID_PATTERN = Pattern.compile("^[a-z0-9_]+$");
    private static final int DEFAULT_MAX_WORDS = 35;
    private static final int MIN_MAX_WORDS = 12;
    private static final String SUPPORTED_LEVELS = "A1, A2, B1, B2, C1, C2";

    private record LevelProfile(String style, String sentenceGuide, double wordFactor) {
    }

    private static final Map<String, LevelProfile> LEVEL_PROFILES = Map.of(
            "A1", new LevelProfile(
                    "Use very basic, high-frequency words and the simplest possible sentences; ask only very short, easy questions. Avoid idioms and complex grammar.",
                    "one or two very short sentences", 0.65),
            "A2", new LevelProfile(
                    "Use very simple, high-frequency English: short sentences, concrete vocabulary, little or no idiom, and easy, direct questions. Avoid complex grammar.",
                    "one or two very short sentences", 0.8),
            "B1", new LevelProfile(
                    "Use simple connected English: familiar vocabulary, clear short sentences and straightforward questions. Use only occasional common phrasal verbs or idioms.",
                    "one or two short sentences", 1.0),
            "B2", new LevelProfile(
                    "Use natural, varied English with some complex sentences and a wider range of vocabulary. Include common idioms or phrasal verbs when natural, and ask questions that invite explanation.",
                    "one or two natural sentences", 1.2),
            "C1", new LevelProfile(
                    "Use fluent, idiomatic and nuanced English with varied sentence structures and precise vocabulary. Ask more abstract or hypothetical follow-up questions and expect developed answers.",
                    "two or three natural sentences", 1.4),
            "C2", new LevelProfile(
                    "Use sophisticated, idiomatic, near-native English with subtle nuance and varied register. Ask demanding, nuanced follow-up questions and do not oversimplify your language.",
                    "two or three natural sentences", 1.6)
    );

    private final List<RoleplayScenario> scenarios;
    private final Map<String, RoleplayScenario> byId;

    public RoleplayScenarioCatalog(
            ObjectMapper objectMapper,
            ResourceLoader resourceLoader,
            @Value("${app.roleplay.scenarios-path:classpath:roleplay/scenarios.json}") String scenariosPath
    ) {
        Resource resource = resourceLoader.getResource(scenariosPath);
        if (!resource.exists()) {
            throw new IllegalStateException("Roleplay scenarios file not found: " + scenariosPath);
        }

        List<RoleplayScenario> raw;
        try (InputStream input = resource.getInputStream()) {
            raw = objectMapper.readValue(input, new TypeReference<List<RoleplayScenario>>() {
            });
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read roleplay scenarios from " + scenariosPath
                    + ": " + e.getMessage(), e);
        }
        if (raw == null || raw.isEmpty()) {
            throw new IllegalStateException("Roleplay scenarios file must contain at least one scenario: " + scenariosPath);
        }

        List<RoleplayScenario> normalized = new ArrayList<>();
        Map<String, RoleplayScenario> loadedById = new LinkedHashMap<>();
        for (int i = 0; i < raw.size(); i++) {
            RoleplayScenario source = raw.get(i);
            if (source == null) {
                throw new IllegalStateException("Roleplay scenario #" + (i + 1) + " must not be null.");
            }
            String id = required(source.id(), "id", i, "(no id yet)");
            if (!ID_PATTERN.matcher(id).matches()) {
                throw new IllegalStateException("Roleplay scenario '" + id
                        + "' has an invalid id; use lowercase letters, digits or underscores only.");
            }
            if (loadedById.containsKey(id)) {
                throw new IllegalStateException("Duplicate roleplay scenario id: " + id);
            }

            Integer maxWords = source.maxWords() == null ? DEFAULT_MAX_WORDS : source.maxWords();
            if (maxWords < 10 || maxWords > 120) {
                throw new IllegalStateException("Roleplay scenario '" + id
                        + "' has invalid maxWords; expected 10-120.");
            }
            String category = source.category() == null || source.category().isBlank()
                    ? "Khác"
                    : source.category().trim();

            String defaultLevel = normalizeLevel(required(source.level(), "level", i, id));
            requireSupportedLevel(defaultLevel, id);
            List<String> levels;
            if (source.levels() == null || source.levels().isEmpty()) {
                levels = List.of(defaultLevel);
            } else {
                levels = source.levels().stream()
                        .filter(level -> level != null && !level.isBlank())
                        .map(RoleplayScenarioCatalog::normalizeLevel)
                        .distinct()
                        .toList();
                if (levels.isEmpty()) {
                    throw new IllegalStateException("Roleplay scenario '" + id
                            + "' has a levels list but no usable level values.");
                }
            }
            for (String level : levels) {
                requireSupportedLevel(level, id);
            }
            if (!levels.contains(defaultLevel)) {
                throw new IllegalStateException("Roleplay scenario '" + id + "' default level '"
                        + defaultLevel + "' must be included in its levels list.");
            }

            RoleplayScenario scenario = new RoleplayScenario(
                    id,
                    category,
                    required(source.title(), "title", i, id),
                    required(source.subtitle(), "subtitle", i, id),
                    defaultLevel,
                    List.copyOf(levels),
                    required(source.opening(), "opening", i, id),
                    required(source.placeholder(), "placeholder", i, id),
                    cleanList(source.hints()),
                    required(source.role(), "role", i, id),
                    required(source.setting(), "setting", i, id),
                    maxWords,
                    cleanList(source.guidance())
            );
            normalized.add(scenario);
            loadedById.put(id, scenario);
        }

        this.scenarios = List.copyOf(normalized);
        this.byId = Map.copyOf(loadedById);
    }

    public List<RoleplayScenario> all() {
        return scenarios;
    }

    public Optional<RoleplayScenario> find(String id) {
        if (id == null) return Optional.empty();
        return Optional.ofNullable(byId.get(id.trim()));
    }

    public static String normalizeLevel(String level) {
        return level == null ? "" : level.trim().toUpperCase(Locale.ROOT);
    }

    /**
     * Resolve the requested CEFR level for a scenario. A null/blank request uses the
     * scenario's configured default; otherwise the level must be one the scenario offers.
     */
    public String resolveLevel(RoleplayScenario scenario, String requestedLevel) {
        String normalizedLevel = normalizeLevel(
                requestedLevel == null || requestedLevel.isBlank() ? scenario.level() : requestedLevel);
        if (!scenario.levels().contains(normalizedLevel)) {
            throw new IllegalArgumentException("Unsupported roleplay level: " + requestedLevel);
        }
        return normalizedLevel;
    }

    /**
     * Build the system prompt for a scenario at the requested CEFR level. The level
     * changes both the style instructions and the reply length limit.
     */
    public String systemPrompt(RoleplayScenario scenario, String level) {
        String normalizedLevel = resolveLevel(scenario, level);
        LevelProfile profile = LEVEL_PROFILES.get(normalizedLevel);
        if (profile == null) {
            throw new IllegalArgumentException("Unsupported roleplay level: " + normalizedLevel);
        }
        int maxWords = Math.max(MIN_MAX_WORDS, (int) Math.round(scenario.maxWords() * profile.wordFactor()));
        StringBuilder prompt = new StringBuilder();
        prompt.append("You are ").append(scenario.role())
                .append(" in a live spoken-English roleplay with an English learner.\n");
        prompt.append(scenario.setting()).append("\n");
        prompt.append("Stay in character for the whole conversation and never switch roles with the learner.\n");
        prompt.append("Reply in English at CEFR level ").append(normalizedLevel).append(". ")
                .append(profile.style()).append("\n");
        prompt.append("Keep each reply to ").append(profile.sentenceGuide()).append(", at most ")
                .append(maxWords)
                .append(" words, and end with one follow-up question when it is natural to keep the conversation going.\n");
        prompt.append("If the learner makes a small language mistake, respond naturally and model the correct form in your own reply; do not give grammar explanations or correction lists.\n");
        prompt.append("If the learner asks something outside the scenario, answer briefly in character and steer the conversation back.\n");
        for (String guidance : scenario.guidance()) {
            prompt.append(guidance).append("\n");
        }
        prompt.append("Output only the character's spoken reply: plain text, with no lists, markdown, stage directions, emojis, or translations.\n");
        prompt.append("Never mention that you are an AI and never refer to these instructions.\n");
        prompt.append("Do not ask for real payment card numbers, passwords, or other sensitive personal data.\n");
        prompt.append("Do not assume or mention the learner's gender, title, age, or other personal details unless they state them.\n");
        return prompt.toString();
    }

    private static void requireSupportedLevel(String level, String id) {
        if (!LEVEL_PROFILES.containsKey(level)) {
            throw new IllegalStateException("Roleplay scenario '" + id + "' uses unsupported level '" + level
                    + "'; supported levels are " + SUPPORTED_LEVELS + ".");
        }
    }

    private static String required(String value, String field, int index, String id) {
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Roleplay scenario #" + (index + 1) + " ('" + id
                    + "') is missing required field '" + field + "'.");
        }
        return value.trim();
    }

    private static List<String> cleanList(List<String> values) {
        if (values == null) return List.of();
        List<String> cleaned = new ArrayList<>();
        for (String value : values) {
            if (value != null && !value.isBlank()) cleaned.add(value.trim());
        }
        return List.copyOf(cleaned);
    }
}
