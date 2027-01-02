package com.ielts.speaking.learner.drill.service;

import com.ielts.speaking.learner.drill.dto.DrillOption;
import com.ielts.speaking.learner.drill.dto.DrillQuestion;
import com.ielts.speaking.learner.drill.dto.DrillMinimalPair;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Small, deterministic content bank for the first drill implementation. Generic drills are
 * generated from structured mistake evidence; this bank supplies the extra common contexts and
 * minimal pairs that cannot be derived from a single correction. It never calls an AI model.
 */
@Component
public class PracticeDrillBank {

    private static final Map<String, Pair> MINIMAL_PAIRS = Map.of(
            "think", new Pair("think", "sink", "/θɪŋk/", "/sɪŋk/"),
            "three", new Pair("three", "tree", "/θriː/", "/triː/"),
            "thank", new Pair("thank", "tank", "/θæŋk/", "/tæŋk/"),
            "thin", new Pair("thin", "sin", "/θɪn/", "/sɪn/"),
            "or", new Pair("or", "ore", "/ɔːr/", "/ɔːr/"),
            "breathe", new Pair("breathe", "breed", "/briːð/", "/briːd/"));

    private static final Map<String, String> WORD_FAMILY = Map.of(
            "think", "three",
            "three", "think",
            "thank", "think",
            "thin", "think");

    private static final Map<String, String> CHUNKS = Map.of(
            "think", "I think that",
            "three", "three more times",
            "thank", "thank you very",
            "thin", "a thin slice",
            "can", "I can do",
            "or", "this or that",
            "relax", "relax at home",
            "chance", "a chance to",
            "breathe", "breathe deeply");

    private static final Set<String> FINISHED_TIME = Set.of(
            "yesterday", "ago", "last week", "last weekend", "last night", "last year", "last month");

    public Optional<DrillMinimalPair> minimalPair(String word) {
        Pair pair = MINIMAL_PAIRS.get(normalize(word));
        if (pair == null) return Optional.empty();
        return Optional.of(new DrillMinimalPair(
                pair.target(), pair.distractor(), pair.targetIpa(), pair.distractorIpa()));
    }

    public Optional<String> nextPronunciationWord(String word) {
        String next = WORD_FAMILY.get(normalize(word));
        return next == null ? Optional.empty() : Optional.of(next);
    }

    public Optional<String> chunk(String word) {
        return Optional.ofNullable(CHUNKS.get(normalize(word)));
    }

    public Optional<List<DrillQuestion>> grammarQuestions(Mistake mistake, String set) {
        Map<String, Object> evidence = mistake.getEvidence() == null ? Map.of() : mistake.getEvidence();
        String original = text(evidence.get("original_sentence"));
        String corrected = text(evidence.get("corrected_sentence"));
        if (original == null || corrected == null) return Optional.empty();
        String lowerOriginal = original.toLowerCase(Locale.ROOT);
        String lowerCorrected = corrected.toLowerCase(Locale.ROOT);
        boolean hasPerfectAuxiliary = lowerOriginal.matches(".*\\b(have|has)\\b.*")
                && !lowerCorrected.matches(".*\\b(have|has)\\b.*");
        boolean hasFinishedTime = FINISHED_TIME.stream().anyMatch(lowerOriginal::contains);
        if (!hasPerfectAuxiliary || !hasFinishedTime) return Optional.empty();
        return Optional.of("B".equals(set) ? pastSimpleSetB() : pastSimpleSetA());
    }

    public Optional<List<DrillQuestion>> vocabularyQuestions(Mistake mistake, String set) {
        Map<String, Object> evidence = mistake.getEvidence() == null ? Map.of() : mistake.getEvidence();
        String originalPhrase = text(evidence.get("original"));
        String suggested = text(evidence.get("suggested"));
        if (originalPhrase == null || suggested == null) return Optional.empty();
        if (!normalize(originalPhrase).contains("very interesting")
                || !normalize(suggested).contains("rewarding")) {
            return Optional.empty();
        }
        String originalSentence = text(evidence.get("original_sentence"));
        if (originalSentence == null) {
            originalSentence = "I think that working is very interesting because I can learn many new things.";
        }
        String explanation = text(evidence.get("explanation"));
        if (explanation == null) {
            explanation = "“Really rewarding” nói lên giá trị và cảm giác đáng giá; “very interesting” còn chung chung.";
        }
        return Optional.of("B".equals(set)
                ? rewardingSetB(originalSentence, originalPhrase, explanation)
                : rewardingSetA(originalSentence, originalPhrase, explanation));
    }

    private static List<DrillQuestion> pastSimpleSetA() {
        return List.of(
                question("a-q1", "minimal_contrast", "Câu nào đúng với ngữ cảnh?", null, null,
                        "a",
                        "Dùng quá khứ đơn với “last weekend” vì đây là mốc thời gian đã kết thúc.",
                        option("a", "I visited my grandmother last weekend."),
                        option("b", "I have visited my grandmother last weekend.")),
                question("a-q2", "fill_blank", "Chọn đáp án đúng.", "My sister ____ a new job last week.", null,
                        "a",
                        "“Last week” là thời điểm đã kết thúc; dùng quá khứ đơn “got”.",
                        option("a", "got"), option("b", "has got"), option("c", "have got")),
                question("a-q3", "fill_blank", "Chọn đáp án đúng.", "We ____ my aunt last weekend.", null,
                        "a",
                        "Cùng cấu trúc: quá khứ đơn “visited”, không dùng hiện tại hoàn thành.",
                        option("a", "visited"), option("b", "have visited"), option("c", "has visited")));
    }

    private static List<DrillQuestion> pastSimpleSetB() {
        return List.of(
                question("b-q1", "minimal_contrast", "Câu nào sai với ngữ cảnh?", null, null,
                        "a",
                        "Câu a sai vì dùng hiện tại hoàn thành với mốc “last weekend”. Câu đúng là “I visited…”.",
                        option("a", "I have visited my grandmother last weekend."),
                        option("b", "I visited my grandmother last weekend.")),
                question("b-q2", "fill_blank", "Chọn đáp án đúng.", "Last weekend, I ____ my grandmother.", null,
                        "a",
                        "“Last weekend” cần quá khứ đơn “visited”.",
                        option("a", "visited"), option("b", "have visited"), option("c", "has visited")),
                question("b-q3", "fill_blank", "Chọn đáp án đúng.", "They ____ to Da Nang last summer.", null,
                        "a",
                        "Hành động đã xảy ra trong quá khứ; dùng “went”, không dùng “have gone”.",
                        option("a", "went"), option("b", "have gone"), option("c", "has gone")));
    }

    private static List<DrillQuestion> rewardingSetA(
            String originalSentence, String originalPhrase, String explanation) {
        return List.of(
                question("v-a-q1", "sentence_upgrade", "Cụm nào diễn đạt tự nhiên và chính xác hơn?",
                        originalSentence, originalPhrase, "a",
                        explanation,
                        option("a", "really rewarding"), option("b", "very interesting"),
                        option("c", "very funny"), option("d", "really boring")),
                question("v-a-q2", "sentence_upgrade", "Chọn cụm phù hợp cho câu mới.",
                        "Teaching children can be ____ because you can see them grow.", null,
                        "a",
                        "“Really rewarding” diễn tả công việc mang lại cảm giác đáng giá, bổ ích.",
                        option("a", "really rewarding"), option("b", "very interesting"),
                        option("c", "very funny"), option("d", "really boring")),
                question("v-a-q3", "sentence_upgrade", "Chọn cụm phù hợp cho câu mới.",
                        "Volunteering at the local shelter is ____ because you can help others.", null,
                        "a",
                        "Cụm cần dùng lại là “really rewarding” — đáng giá, mang lại ý nghĩa.",
                        option("a", "really rewarding"), option("b", "very interesting"),
                        option("c", "very funny"), option("d", "really boring")));
    }

    private static List<DrillQuestion> rewardingSetB(
            String originalSentence, String originalPhrase, String explanation) {
        return List.of(
                question("v-b-q1", "sentence_upgrade", "Chọn cụm phù hợp cho câu mới.",
                        "Learning a new language can be ____ when you see your progress.", null,
                        "a",
                        "“Really rewarding” nhấn mạnh cảm giác đáng giá khi thấy mình tiến bộ.",
                        option("a", "really rewarding"), option("b", "very interesting"),
                        option("c", "very funny"), option("d", "really boring")),
                question("v-b-q2", "sentence_upgrade", "Chọn cụm phù hợp cho câu mới.",
                        "Helping my parents with housework is ____ because I can make their day easier.", null,
                        "a",
                        "Cụm này nói về giá trị của việc giúp đỡ người khác.",
                        option("a", "really rewarding"), option("b", "very interesting"),
                        option("c", "very funny"), option("d", "really boring")),
                question("v-b-q3", "sentence_upgrade", "Cụm nào thay thế tự nhiên hơn?",
                        originalSentence, originalPhrase, "a",
                        explanation,
                        option("a", "really rewarding"), option("b", "very interesting"),
                        option("c", "very funny"), option("d", "really boring")));
    }

    private static DrillQuestion question(
            String id,
            String kind,
            String prompt,
            String context,
            String highlight,
            String correctId,
            String explanation,
            DrillOption... options
    ) {
        return new DrillQuestion(id, kind, prompt, context, highlight, List.of(options), correctId, explanation);
    }

    private static DrillOption option(String id, String text) {
        return new DrillOption(id, text);
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private static String text(Object value) {
        return value instanceof String string && !string.isBlank() ? string.trim() : null;
    }

    private record Pair(String target, String distractor, String targetIpa, String distractorIpa) {
    }
}
