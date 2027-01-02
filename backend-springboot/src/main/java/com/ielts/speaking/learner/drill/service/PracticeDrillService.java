package com.ielts.speaking.learner.drill.service;

import com.ielts.speaking.learner.drill.dto.DrillLongShadowing;
import com.ielts.speaking.learner.drill.dto.DrillMinimalPair;
import com.ielts.speaking.learner.drill.dto.DrillOption;
import com.ielts.speaking.learner.drill.dto.DrillPronunciation;
import com.ielts.speaking.learner.drill.dto.DrillQuestion;
import com.ielts.speaking.learner.drill.dto.PracticeDrillResponse;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import com.ielts.speaking.learner.mistake.service.HistoricalResultSource;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Builds deterministic, owner-scoped practice drills from normalized mistake evidence. The
 * service never calls an AI model, never writes a grade or SRS state and never consumes quota.
 */
@Service
public class PracticeDrillService {

    private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9']+");
    private static final int MAX_EXCERPT = 420;

    private final MistakeRepository mistakeRepository;
    private final HistoricalResultSource resultSource;
    private final PracticeDrillBank bank;

    public PracticeDrillService(
            MistakeRepository mistakeRepository,
            HistoricalResultSource resultSource,
            PracticeDrillBank bank
    ) {
        this.mistakeRepository = mistakeRepository;
        this.resultSource = resultSource;
        this.bank = bank;
    }

    @Transactional(readOnly = true)
    public PracticeDrillResponse get(UUID userId, UUID mistakeId, String setRaw) {
        String set = normalizeSet(setRaw);
        Mistake mistake = mistakeRepository.findByIdAndUserId(mistakeId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mistake not found."));
        if (mistake.getType() == null) {
            return unavailable(mistake, set, "Chưa xác định được loại lỗi để tạo bài luyện.");
        }
        return switch (mistake.getType()) {
            case PRONUNCIATION -> pronunciation(userId, mistake, set);
            case GRAMMAR -> grammar(mistake, set);
            case VOCABULARY -> vocabulary(userId, mistake, set);
        };
    }

    private PracticeDrillResponse pronunciation(UUID userId, Mistake mistake, String set) {
        Map<String, Object> evidence = evidence(mistake);
        String originalWord = text(evidence.get("word"));
        if (originalWord == null) {
            return unavailable(mistake, set, "Chưa có từ phát âm để luyện.");
        }

        String targetWord = originalWord;
        if ("B".equals(set)) {
            Optional<String> next = bank.nextPronunciationWord(originalWord);
            if (next.isEmpty()) {
                return unavailable(mistake, set, "Chưa có từ khác cùng âm trong ngân hàng cho lỗi này.");
            }
            targetWord = next.get();
        }

        final String resolvedWord = targetWord;
        Optional<HistoricalResultSource.HistoricalResult> source = mistake.getSourceSubmissionId() == null
                ? Optional.empty()
                : resultSource.findCompletedResult(userId, mistake.getSourceSubmissionId());
        String transcript = source.map(result -> transcript(result.result())).orElse(null);
        DrillLongShadowing longShadowing = source
                .map(result -> longShadowing(result.result(), transcript))
                .orElse(null);
        String chunk;
        if ("A".equals(set)) {
            chunk = extractChunk(transcript, resolvedWord)
                    .or(() -> bank.chunk(resolvedWord))
                    .orElse(null);
        } else {
            chunk = bank.chunk(resolvedWord)
                    .or(() -> extractChunk(transcript, resolvedWord))
                    .orElse(null);
        }
        DrillMinimalPair minimalPair = bank.minimalPair(targetWord).orElse(null);
        String ipa = minimalPair != null
                ? minimalPair.target_ipa()
                : "A".equals(set) ? text(evidence.get("ipa")) : null;
        Double score = "A".equals(set) ? number(evidence.get("score")) : null;
        String issue = "A".equals(set)
                ? firstText(text(evidence.get("issue")), text(evidence.get("acoustic_detail")))
                : "Từ khác cùng âm trong ngân hàng — luyện chuyển âm sang từ mới.";

        String nextSet = "A".equals(set)
                ? (bank.nextPronunciationWord(originalWord).isPresent() ? "B" : null)
                : "A";
        DrillPronunciation pronunciation = new DrillPronunciation(
                originalWord,
                targetWord,
                ipa,
                score,
                issue,
                minimalPair,
                chunk,
                truncate(transcript),
                longShadowing);
        return new PracticeDrillResponse(
                mistake.getId(),
                "pronunciation",
                set,
                mistake.getTitle(),
                mistake.getExplanation(),
                mistake.getSourceSubmissionId(),
                mistake.getSourceQuestion(),
                mistake.getSourcePart(),
                occurrences(mistake),
                true,
                null,
                pronunciation,
                List.of(),
                nextSet);
    }

    private PracticeDrillResponse grammar(Mistake mistake, String set) {
        Map<String, Object> evidence = evidence(mistake);
        String original = text(evidence.get("original_sentence"));
        String corrected = text(evidence.get("corrected_sentence"));
        if (original == null || corrected == null) {
            return unavailable(mistake, set, "Chưa đủ dữ liệu để tạo bài luyện ngữ pháp.");
        }
        String explanation = text(evidence.get("explanation"));
        List<DrillQuestion> questions = bank.grammarQuestions(mistake, set)
                .orElseGet(() -> fallbackGrammarQuestions(original, corrected, explanation, set));
        if (questions.isEmpty()) {
            return unavailable(mistake, set, "Câu ngữ pháp này chưa đủ khác biệt để tạo bài luyện.");
        }
        return available(mistake, set, "grammar", questions, "A".equals(set) ? "B" : "A", null);
    }

    private PracticeDrillResponse vocabulary(UUID userId, Mistake mistake, String set) {
        Map<String, Object> evidence = evidence(mistake);
        String originalPhrase = text(evidence.get("original"));
        String suggested = text(evidence.get("suggested"));
        if (originalPhrase == null || suggested == null) {
            return unavailable(mistake, set, "Chưa đủ dữ liệu để tạo bài luyện từ vựng.");
        }
        String explanation = text(evidence.get("explanation"));
        String originalSentence = text(evidence.get("original_sentence"));
        if (originalSentence == null && mistake.getSourceSubmissionId() != null) {
            originalSentence = resultSource.findCompletedResult(userId, mistake.getSourceSubmissionId())
                    .map(result -> sentenceWithPhrase(transcript(result.result()), originalPhrase))
                    .orElse(null);
        }
        final String contextSentence = originalSentence;
        List<DrillQuestion> questions = bank.vocabularyQuestions(mistake, set)
                .orElseGet(() -> fallbackVocabularyQuestions(
                        originalPhrase, suggested, explanation, contextSentence, set));
        if (questions.isEmpty()) {
            return unavailable(mistake, set, "Chưa tạo được bài luyện từ vựng cho lỗi này.");
        }
        return available(mistake, set, "vocabulary", questions, "A".equals(set) ? "B" : "A", null);
    }

    private List<DrillQuestion> fallbackGrammarQuestions(
            String original,
            String corrected,
            String explanation,
            String set
    ) {
        List<String> originalTokens = tokens(original);
        List<String> correctedTokens = tokens(corrected);
        if (originalTokens.isEmpty() || correctedTokens.isEmpty()
                || join(originalTokens).equalsIgnoreCase(join(correctedTokens))) {
            return List.of();
        }
        Diff diff = diff(originalTokens, correctedTokens);
        List<DrillQuestion> questions = new ArrayList<>();
        if ("A".equals(set)) {
            questions.add(question(
                    "q1",
                    "minimal_contrast",
                    "Câu nào đúng?",
                    null,
                    null,
                    List.of(option("a", corrected), option("b", original)),
                    "a",
                    explanation(corrected, original, explanation)));
            questions.add(errorSurgeryQuestion(original, diff, set));
            questions.add(question(
                    "q3",
                    "rewrite",
                    "Chọn bản viết lại đúng nhất.",
                    original,
                    null,
                    List.of(option("a", corrected), option("b", original)),
                    "a",
                    "Bản đúng là: " + corrected));
        } else {
            questions.add(question(
                    "q1",
                    "minimal_contrast",
                    "Câu nào sai?",
                    null,
                    null,
                    List.of(option("a", original), option("b", corrected)),
                    "a",
                    "Câu sai là: " + original + (explanation == null ? "" : " " + explanation)));
            questions.add(errorSurgeryQuestion(original, diff, set));
            questions.add(question(
                    "q3",
                    "rewrite",
                    "Chọn bản viết lại đúng nhất.",
                    original,
                    null,
                    List.of(option("a", original), option("b", corrected)),
                    "b",
                    "Bản đúng là: " + corrected));
        }
        return questions;
    }

    private DrillQuestion errorSurgeryQuestion(String original, Diff diff, String set) {
        String originalFragment = diff.originalFragment();
        String correctedFragment = diff.correctedFragment();
        boolean missingPart = originalFragment.isBlank();
        String correctText = missingPart ? correctedFragment : originalFragment;
        List<String> distractors = distractors(diff.originalTokens(), originalFragment);
        if ("A".equals(set)) {
            String prompt = missingPart
                    ? "Câu gốc còn thiếu phần nào?"
                    : "Phần nào trong câu gốc cần thay đổi?";
            List<DrillOption> options = new ArrayList<>();
            options.add(option("a", correctText));
            for (int index = 0; index < Math.min(2, distractors.size()); index++) {
                options.add(option(String.valueOf((char) ('b' + index)), distractors.get(index)));
            }
            return question(
                    "q2",
                    "error_surgery",
                    prompt,
                    original,
                    missingPart ? null : originalFragment,
                    options,
                    "a",
                    replacementExplanation(originalFragment, correctedFragment));
        }
        String replacement = correctedFragment.isBlank()
                ? "Bỏ “" + originalFragment + "”"
                : correctedFragment;
        String wrong = missingPart ? "Không cần thêm" : originalFragment;
        List<DrillOption> options = new ArrayList<>();
        options.add(option("a", replacement));
        options.add(option("b", wrong));
        if (!distractors.isEmpty() && !distractors.get(0).equalsIgnoreCase(wrong)) {
            options.add(option("c", distractors.get(0)));
        }
        return question(
                "q2",
                "error_surgery",
                missingPart ? "Chọn phần còn thiếu cho câu gốc." : "Chọn cách sửa đúng cho câu gốc.",
                original,
                missingPart ? null : originalFragment,
                options,
                "a",
                replacementExplanation(originalFragment, correctedFragment));
    }

    private List<DrillQuestion> fallbackVocabularyQuestions(
            String originalPhrase,
            String suggested,
            String explanation,
            String originalSentence,
            String set
    ) {
        if (originalPhrase.equalsIgnoreCase(suggested)) return List.of();
        if (originalSentence == null || originalSentence.isBlank()) return List.of();
        String reason = firstText(explanation,
                "“" + suggested + "” diễn đạt tự nhiên và chính xác hơn “" + originalPhrase + "” trong ngữ cảnh này.");
        String context = blankOut(shortContextAroundPhrase(originalSentence, originalPhrase), originalPhrase);
        String prompt = "A".equals(set)
                ? "Viết cụm tự nhiên hơn cho câu gốc."
                : "Nhớ lại cụm bạn muốn dùng và điền vào chỗ trống.";
        DrillQuestion recall = new DrillQuestion(
                "q1",
                "free_recall",
                prompt,
                context,
                originalPhrase,
                List.of(),
                null,
                reason,
                suggested,
                "Viết cụm bạn muốn dùng…");
        return List.of(recall);
    }

    private static String blankOut(String sentence, String phrase) {
        if (phrase == null || phrase.isBlank()) return sentence;
        return sentence.replaceFirst(
                "(?i)" + Pattern.quote(phrase.trim()),
                "____");
    }

    private static int wordCount(String text) {
        return tokens(text).size();
    }

    private static String limitWords(String text, int maxWords) {
        List<String> words = tokens(text);
        if (words.size() <= maxWords) return text.trim();
        return String.join(" ", words.subList(0, maxWords)) + "…";
    }

    private static String sampleAnswer(Map<String, Object> result) {
        if (result == null) return null;
        Object grading = result.get("grading");
        if (!(grading instanceof Map<?, ?> gradingMap)) return null;
        Object sample = gradingMap.get("sample_answer");
        if (!(sample instanceof Map<?, ?> sampleMap)) return null;
        Object content = sampleMap.get("content");
        return content instanceof String string && !string.isBlank() ? string.trim() : null;
    }

    private static DrillLongShadowing longShadowing(Map<String, Object> result, String transcript) {
        String sample = sampleAnswer(result);
        if (sample != null && wordCount(sample) >= 18) {
            return new DrillLongShadowing(limitWords(sample, 38), "sample_answer");
        }
        if (transcript != null && wordCount(transcript) >= 5) {
            return new DrillLongShadowing(limitWords(transcript, 34), "source_transcript");
        }
        return null;
    }

    private static DrillQuestion question(
            String id,
            String kind,
            String prompt,
            String context,
            String highlight,
            List<DrillOption> options,
            String correctId,
            String explanation
    ) {
        return new DrillQuestion(id, kind, prompt, context, highlight, options, correctId, explanation);
    }

    private static DrillOption option(String id, String text) {
        return new DrillOption(id, text);
    }

    private static String explanation(String corrected, String original, String explanation) {
        String text = "Câu đúng là: " + corrected;
        if (original != null && !original.equals(corrected)) {
            text += " Câu gốc “" + original + "” cần được sửa.";
        }
        return explanation == null ? text : text + " " + explanation;
    }

    private static String replacementExplanation(String originalFragment, String correctedFragment) {
        if (originalFragment.isBlank()) {
            return "Cần thêm “" + correctedFragment + "” vào câu gốc.";
        }
        if (correctedFragment.isBlank()) {
            return "Bỏ “" + originalFragment + "” khỏi câu gốc.";
        }
        return "Sửa “" + originalFragment + "” thành “" + correctedFragment + "”.";
    }

    private static List<String> distractors(List<String> tokens, String fragment) {
        LinkedHashSet<String> seen = new LinkedHashSet<>();
        for (String token : tokens) {
            if (!token.equalsIgnoreCase(fragment) && seen.stream().noneMatch(token::equalsIgnoreCase)) {
                seen.add(token);
            }
            if (seen.size() >= 2) break;
        }
        return new ArrayList<>(seen);
    }

    private static List<String> tokens(String text) {
        List<String> out = new ArrayList<>();
        Matcher matcher = TOKEN.matcher(text == null ? "" : text);
        while (matcher.find()) out.add(matcher.group());
        return out;
    }

    private static Diff diff(List<String> original, List<String> corrected) {
        int prefix = 0;
        while (prefix < original.size() && prefix < corrected.size()
                && original.get(prefix).equalsIgnoreCase(corrected.get(prefix))) {
            prefix++;
        }
        int suffix = 0;
        while (suffix < original.size() - prefix && suffix < corrected.size() - prefix
                && original.get(original.size() - 1 - suffix)
                .equalsIgnoreCase(corrected.get(corrected.size() - 1 - suffix))) {
            suffix++;
        }
        int originalStart = prefix;
        int originalEnd = original.size() - suffix;
        int correctedStart = prefix;
        int correctedEnd = corrected.size() - suffix;
        if ((originalStart == originalEnd || correctedStart == correctedEnd) && suffix > 0) {
            originalEnd++;
            correctedEnd++;
        }
        return new Diff(
                original,
                corrected,
                originalStart,
                Math.min(originalEnd, original.size()),
                correctedStart,
                Math.min(correctedEnd, corrected.size()));
    }

    private static String join(List<String> tokens) {
        return String.join(" ", tokens);
    }

    private static String firstText(String first, String second) {
        return first != null && !first.isBlank() ? first : second;
    }

    private static String truncate(String text) {
        if (text == null) return null;
        String clean = text.trim();
        if (clean.length() <= MAX_EXCERPT) return clean;
        return clean.substring(0, MAX_EXCERPT).trim() + "…";
    }

    private static Optional<String> extractChunk(String transcript, String targetWord) {
        if (transcript == null || transcript.isBlank() || targetWord == null) return Optional.empty();
        List<String> words = tokens(transcript);
        int target = -1;
        for (int i = 0; i < words.size(); i++) {
            if (words.get(i).equalsIgnoreCase(targetWord)) {
                target = i;
                break;
            }
        }
        if (target < 0) return Optional.empty();
        int start = Math.max(0, target - 1);
        int end = Math.min(words.size(), start + 3);
        if (end - start < 3 && start > 0) start = Math.max(0, end - 3);
        return Optional.of(String.join(" ", words.subList(start, end)));
    }

    private static String sentenceWithPhrase(String transcript, String phrase) {
        if (transcript == null || transcript.isBlank() || phrase == null || phrase.isBlank()) {
            return null;
        }
        String clean = transcript.replaceAll("\\s+", " ").trim();
        String target = phrase.trim().toLowerCase(Locale.ROOT);
        for (String sentence : clean.split("(?<=[.!?])\\s+")) {
            if (sentence.toLowerCase(Locale.ROOT).contains(target)) {
                return sentence.trim();
            }
        }
        return null;
    }

    private static String shortContextAroundPhrase(String sentence, String phrase) {
        if (sentence == null || sentence.isBlank()) return sentence;
        String clean = sentence.replaceAll("\\s+", " ").trim();
        if (wordCount(clean) <= 16) return clean;
        if (phrase == null || phrase.isBlank()) return limitWords(clean, 16);
        String lower = clean.toLowerCase(Locale.ROOT);
        String target = phrase.trim().toLowerCase(Locale.ROOT);
        int index = lower.indexOf(target);
        if (index < 0) return limitWords(clean, 16);
        String prefix = clean.substring(0, index).trim();
        String suffix = clean.substring(index + phrase.length()).trim();
        String phraseText = clean.substring(index, index + phrase.length());
        List<String> before = splitWords(prefix);
        List<String> after = splitWords(suffix);
        int start = Math.max(0, before.size() - 5);
        int end = Math.min(after.size(), 6);
        StringBuilder result = new StringBuilder();
        if (start > 0) result.append("… ");
        if (start < before.size()) {
            result.append(String.join(" ", before.subList(start, before.size()))).append(' ');
        }
        result.append(phraseText);
        if (end > 0) {
            result.append(' ').append(String.join(" ", after.subList(0, end)));
        }
        if (end < after.size()) result.append(" …");
        return result.toString().replaceAll("\\s+", " ").trim();
    }

    private static List<String> splitWords(String text) {
        if (text == null || text.isBlank()) return List.of();
        return List.of(text.trim().split("\\s+"));
    }

    private String sourceTranscript(UUID userId, UUID submissionId) {
        if (submissionId == null) return null;
        return resultSource.findCompletedResult(userId, submissionId)
                .map(result -> transcript(result.result()))
                .orElse(null);
    }

    private static String transcript(Map<String, Object> result) {
        if (result == null) return null;
        Object acoustic = result.get("acoustic_details");
        if (!(acoustic instanceof Map<?, ?> acousticMap)) return null;
        Object transcript = acousticMap.get("transcript");
        return transcript instanceof String string && !string.isBlank() ? string.trim() : null;
    }

    private static Map<String, Object> evidence(Mistake mistake) {
        return mistake.getEvidence() == null ? Map.of() : mistake.getEvidence();
    }

    private static String text(Object value) {
        if (value instanceof String string && !string.isBlank()) return string.trim();
        return null;
    }

    private static Double number(Object value) {
        if (value instanceof Number number) return number.doubleValue();
        if (value instanceof String string) {
            try {
                return Double.parseDouble(string);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static int occurrences(Mistake mistake) {
        return mistake.getOccurrences() == null ? 1 : mistake.getOccurrences();
    }

    private static String normalizeSet(String raw) {
        if (raw == null || raw.isBlank()) return "A";
        String value = raw.trim().toUpperCase(Locale.ROOT);
        if (!"A".equals(value) && !"B".equals(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "set must be A or B.");
        }
        return value;
    }

    private static PracticeDrillResponse available(
            Mistake mistake,
            String set,
            String type,
            List<DrillQuestion> questions,
            String nextSet,
            DrillPronunciation pronunciation
    ) {
        return new PracticeDrillResponse(
                mistake.getId(),
                type,
                set,
                mistake.getTitle(),
                mistake.getExplanation(),
                mistake.getSourceSubmissionId(),
                mistake.getSourceQuestion(),
                mistake.getSourcePart(),
                occurrences(mistake),
                true,
                null,
                pronunciation,
                questions,
                nextSet);
    }

    private static PracticeDrillResponse unavailable(Mistake mistake, String set, String reason) {
        String type = mistake.getType() == null ? null : mistake.getType().name().toLowerCase(Locale.ROOT);
        return new PracticeDrillResponse(
                mistake.getId(),
                type,
                set,
                mistake.getTitle(),
                mistake.getExplanation(),
                mistake.getSourceSubmissionId(),
                mistake.getSourceQuestion(),
                mistake.getSourcePart(),
                occurrences(mistake),
                false,
                reason,
                null,
                List.of(),
                null);
    }

    private record Diff(
            List<String> originalTokens,
            List<String> correctedTokens,
            int originalStart,
            int originalEnd,
            int correctedStart,
            int correctedEnd
    ) {
        String originalFragment() {
            return String.join(" ", originalTokens.subList(originalStart, originalEnd));
        }

        String correctedFragment() {
            return String.join(" ", correctedTokens.subList(correctedStart, correctedEnd));
        }
    }
}
