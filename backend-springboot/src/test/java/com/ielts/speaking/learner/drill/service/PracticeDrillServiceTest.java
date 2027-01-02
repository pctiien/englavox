package com.ielts.speaking.learner.drill.service;

import com.ielts.speaking.learner.drill.dto.DrillOption;
import com.ielts.speaking.learner.drill.dto.DrillQuestion;
import com.ielts.speaking.learner.drill.dto.PracticeDrillResponse;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import com.ielts.speaking.learner.mistake.service.HistoricalResultSource;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

class PracticeDrillServiceTest {

    private static final UUID USER = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID SUBMISSION = UUID.fromString("10000000-0000-4000-8000-000000000001");

    private MistakeRepository mistakeRepository;
    private HistoricalResultSource resultSource;
    private PracticeDrillService service;

    @BeforeEach
    void setUp() {
        mistakeRepository = Mockito.mock(MistakeRepository.class);
        resultSource = Mockito.mock(HistoricalResultSource.class);
        service = new PracticeDrillService(mistakeRepository, resultSource, new PracticeDrillBank());
    }

    @Test
    void pronunciationSetAExtractsTheChunkFromTheSourceTranscript() {
        Mistake mistake = mistake(MistakeType.PRONUNCIATION, Map.of(
                "word", "think", "ipa", "/θɪŋk/", "score", 42, "issue", "Bạn đọc thành /sɪŋk/."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        Map<String, Object> result = Map.of("acoustic_details", Map.of(
                "transcript", "In my free time, I usually read books and I think I go for a walk in the park."));
        when(resultSource.findCompletedResult(USER, SUBMISSION)).thenReturn(Optional.of(
                new HistoricalResultSource.HistoricalResult(
                        SUBMISSION, USER, "Part 1", "What do you do?", result, Instant.now())));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "a");

        assertTrue(response.available());
        assertEquals("pronunciation", response.type());
        assertEquals("A", response.set());
        assertEquals("think", response.pronunciation().word());
        assertEquals("I think I", response.pronunciation().chunk());
        assertEquals("sink", response.pronunciation().minimal_pair().distractor());
        assertEquals("B", response.next_set());
        assertEquals(42.0, response.pronunciation().score());
        assertTrue(response.questions().isEmpty());
    }

    @Test
    void pronunciationSetBUsesAnotherWordFromTheSoundFamilyWithoutInventingAScore() {
        Mistake mistake = mistake(MistakeType.PRONUNCIATION, Map.of(
                "word", "think", "ipa", "/θɪŋk/", "score", 42));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "B");

        assertEquals("three", response.pronunciation().word());
        assertEquals("think", response.pronunciation().original_word());
        assertEquals("three more times", response.pronunciation().chunk());
        assertNull(response.pronunciation().score());
        assertEquals("A", response.next_set());
    }

    @Test
    void pronunciationUsesTheBankChunkWhenTheSourceTranscriptIsUnavailable() {
        Mistake mistake = mistake(MistakeType.PRONUNCIATION, Map.of("word", "think"));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), null);

        assertEquals("I think that", response.pronunciation().chunk());
    }

    @Test
    void pronunciationSetBIsUnavailableWhenThereIsNoOtherWordInTheBank() {
        Mistake mistake = mistake(MistakeType.PRONUNCIATION, Map.of("word", "relax"));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "B");

        assertFalse(response.available());
        assertEquals("Chưa có từ khác cùng âm trong ngân hàng cho lỗi này.", response.unavailable_reason());
        assertNull(response.next_set());
    }

    @Test
    void grammarBankProvidesDifferentMockupSetsWithThreeQuestions() {
        Mistake mistake = mistake(MistakeType.GRAMMAR, Map.of(
                "original_sentence", "I have visited my grandmother last weekend.",
                "corrected_sentence", "I visited my grandmother last weekend.",
                "explanation", "Dùng quá khứ đơn với “last weekend”."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse setA = service.get(USER, mistake.getId(), "A");
        PracticeDrillResponse setB = service.get(USER, mistake.getId(), "B");

        assertEquals(3, setA.questions().size());
        assertEquals("A", setA.set());
        assertEquals("B", setA.next_set());
        assertEquals("a-q1", setA.questions().get(0).id());
        assertEquals("a", setA.questions().get(0).correct_option_id());
        assertEquals("I visited my grandmother last weekend.", optionText(setA.questions().get(0), "a"));
        assertEquals("My sister ____ a new job last week.", setA.questions().get(1).context());
        assertEquals("b-q1", setB.questions().get(0).id());
        assertEquals("Câu nào sai với ngữ cảnh?", setB.questions().get(0).prompt());
        assertFalse(setA.questions().equals(setB.questions()));
        assertNull(setA.pronunciation());
    }

    @Test
    void grammarFallbackBuildsErrorSurgeryFromStructuredEvidence() {
        Mistake mistake = mistake(MistakeType.GRAMMAR, Map.of(
                "original_sentence", "She go to school every day.",
                "corrected_sentence", "She goes to school every day.",
                "explanation", "Chủ ngữ “She” cần động từ số ít “goes”."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse setA = service.get(USER, mistake.getId(), "A");
        PracticeDrillResponse setB = service.get(USER, mistake.getId(), "B");

        assertEquals(3, setA.questions().size());
        DrillQuestion surgeryA = setA.questions().get(1);
        assertEquals("error_surgery", surgeryA.kind());
        assertEquals("Phần nào trong câu gốc cần thay đổi?", surgeryA.prompt());
        assertEquals("She go to school every day.", surgeryA.context());
        assertEquals("go", optionText(surgeryA, surgeryA.correct_option_id()));
        assertEquals("go", surgeryA.highlight());
        DrillQuestion surgeryB = setB.questions().get(1);
        assertEquals("Chọn cách sửa đúng cho câu gốc.", surgeryB.prompt());
        assertEquals("goes", optionText(surgeryB, surgeryB.correct_option_id()));
        assertEquals("go", optionText(surgeryB, "b"));
    }

    @Test
    void grammarFallbackHandlesAnInsertedArticleAndDoesNotInventMissingEvidence() {
        Mistake inserted = mistake(MistakeType.GRAMMAR, Map.of(
                "original_sentence", "I bought new car.",
                "corrected_sentence", "I bought a new car."));
        when(mistakeRepository.findByIdAndUserId(inserted.getId(), USER)).thenReturn(Optional.of(inserted));

        PracticeDrillResponse response = service.get(USER, inserted.getId(), "A");
        DrillQuestion surgery = response.questions().get(1);
        assertEquals("Phần nào trong câu gốc cần thay đổi?", surgery.prompt());
        assertEquals("new", optionText(surgery, surgery.correct_option_id()));

        Mistake missing = mistake(MistakeType.GRAMMAR, Map.of("original_sentence", "Only one sentence."));
        when(mistakeRepository.findByIdAndUserId(missing.getId(), USER)).thenReturn(Optional.of(missing));
        PracticeDrillResponse unavailable = service.get(USER, missing.getId(), "A");
        assertFalse(unavailable.available());
        assertTrue(unavailable.questions().isEmpty());
    }

    @Test
    void vocabularyBankSuppliesANewContextAndTheMockupPhrasePair() {
        Mistake mistake = mistake(MistakeType.VOCABULARY, Map.of(
                "original", "very interesting",
                "suggested", "really rewarding",
                "explanation", "Rewarding nói lên giá trị của công việc."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse setA = service.get(USER, mistake.getId(), "A");
        PracticeDrillResponse setB = service.get(USER, mistake.getId(), "B");

        assertEquals(3, setA.questions().size());
        assertEquals("sentence_upgrade", setA.questions().get(0).kind());
        assertEquals("very interesting", setA.questions().get(0).highlight());
        assertEquals("really rewarding", optionText(setA.questions().get(0), "a"));
        assertEquals("Teaching children can be ____ because you can see them grow.",
                setA.questions().get(1).context());
        assertEquals("Learning a new language can be ____ when you see your progress.",
                setB.questions().get(0).context());
        assertEquals("a", setB.questions().get(0).correct_option_id());
    }

    @Test
    void vocabularyFallbackUsesFreeRecallOnTheLearnersSentence() {
        Mistake mistake = mistake(MistakeType.VOCABULARY, Map.of(
                "original", "very good",
                "suggested", "excellent",
                "explanation", "“Excellent” mạnh hơn “very good”.",
                "original_sentence", "This is a very good answer."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse setA = service.get(USER, mistake.getId(), "A");
        PracticeDrillResponse setB = service.get(USER, mistake.getId(), "B");

        assertEquals(1, setA.questions().size());
        DrillQuestion recall = setA.questions().get(0);
        assertEquals("free_recall", recall.kind());
        assertEquals("This is a ____ answer.", recall.context());
        assertEquals("excellent", recall.answer());
        assertEquals("very good", recall.highlight());
        assertTrue(recall.options().isEmpty());
        assertNull(recall.correct_option_id());
        assertFalse(setA.questions().equals(setB.questions()));
    }

    @Test
    void vocabularyFallbackWithoutASentenceDoesNotInventAContext() {
        Mistake mistake = mistake(MistakeType.VOCABULARY, Map.of(
                "original", "very good",
                "suggested", "excellent"));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "A");

        assertFalse(response.available());
        assertTrue(response.questions().isEmpty());
    }

    @Test
    void vocabularyFallbackUsesTheLearnersTranscriptWhenTheSentenceIsNotStored() {
        Mistake mistake = mistake(MistakeType.VOCABULARY, Map.of(
                "original", "set the challenge constraints",
                "suggested", "set the creative boundaries",
                "explanation", "“Creative boundaries” is more natural in this context."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        Map<String, Object> result = Map.of("acoustic_details", Map.of(
                "transcript", "Do you like music? I write songs that set the challenge constraints for myself. "
                        + "That helps me stay creative."));
        when(resultSource.findCompletedResult(USER, SUBMISSION)).thenReturn(Optional.of(
                new HistoricalResultSource.HistoricalResult(
                        SUBMISSION, USER, "Part 1", "Do you like music?", result, Instant.now())));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "A");

        assertTrue(response.available());
        assertEquals("vocabulary", response.type());
        assertEquals(1, response.questions().size());
        DrillQuestion recall = response.questions().get(0);
        assertEquals("free_recall", recall.kind());
        assertEquals("I write songs that ____ for myself.", recall.context());
        assertEquals("set the creative boundaries", recall.answer());
        assertEquals("set the challenge constraints", recall.highlight());
    }

    @Test
    void vocabularyFallbackDoesNotInventAContextFromAnUnrelatedTranscript() {
        Mistake mistake = mistake(MistakeType.VOCABULARY, Map.of(
                "original", "set the challenge constraints",
                "suggested", "set the creative boundaries"));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        Map<String, Object> result = Map.of("acoustic_details", Map.of(
                "transcript", "I enjoy pop music and I listen to it every day."));
        when(resultSource.findCompletedResult(USER, SUBMISSION)).thenReturn(Optional.of(
                new HistoricalResultSource.HistoricalResult(
                        SUBMISSION, USER, "Part 1", "Do you like music?", result, Instant.now())));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "A");

        assertFalse(response.available());
        assertTrue(response.questions().isEmpty());
    }

    @Test
    void vocabularyFallbackShortensALongContextAroundTheOriginalPhrase() {
        Mistake mistake = mistake(MistakeType.VOCABULARY, Map.of(
                "original", "earn money",
                "suggested", "earn a living / earn an income",
                "explanation", "Use a more natural phrase when talking about earning a living.",
                "original_sentence", "I like my life now very much because I can earn money and money to pay "
                        + "for maintenance for my life and also give my money to help my family members."));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "A");

        assertTrue(response.available());
        assertEquals("free_recall", response.questions().get(0).kind());
        assertEquals("… very much because I can ____ and money to pay for maintenance …",
                response.questions().get(0).context());
        assertEquals("earn money", response.questions().get(0).highlight());
        assertEquals("earn a living / earn an income", response.questions().get(0).answer());
    }

    @Test
    void pronunciationExposesLongShadowingFromTheSampleAnswer() {
        Mistake mistake = mistake(MistakeType.PRONUNCIATION, Map.of("word", "hope", "ipa", "/həʊp/"));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        Map<String, Object> result = Map.of(
                "acoustic_details", Map.of("transcript", "I hope in the near future I can have a job like this."),
                "grading", Map.of("sample_answer", Map.of(
                        "content", "I hope to work in a bank and help people plan their savings for the future. I also want to support my family and travel when I have time.")));
        when(resultSource.findCompletedResult(USER, SUBMISSION)).thenReturn(Optional.of(
                new HistoricalResultSource.HistoricalResult(
                        SUBMISSION, USER, "Part 1", "What is your job?", result, Instant.now())));

        PracticeDrillResponse response = service.get(USER, mistake.getId(), "A");

        assertEquals("sample_answer", response.pronunciation().long_shadowing().source());
        assertTrue(response.pronunciation().long_shadowing().text().contains("I hope to work"));
    }

    @Test
    void ownerScopingAndInvalidSetAreRejected() {
        UUID missing = UUID.randomUUID();
        when(mistakeRepository.findByIdAndUserId(missing, USER)).thenReturn(Optional.empty());
        ResponseStatusException notFound = assertThrows(ResponseStatusException.class,
                () -> service.get(USER, missing, "A"));
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());

        UUID mistakeId = UUID.randomUUID();
        ResponseStatusException invalid = assertThrows(ResponseStatusException.class,
                () -> service.get(USER, mistakeId, "C"));
        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatusCode());
    }

    private static Mistake mistake(MistakeType type, Map<String, Object> evidence) {
        Mistake mistake = new Mistake();
        mistake.setId(UUID.randomUUID());
        mistake.setUserId(USER);
        mistake.setType(type);
        mistake.setNormalizedKey(type.name().toLowerCase() + ":" + mistake.getId());
        mistake.setTitle("Luyện lỗi");
        mistake.setExplanation("Giải thích lỗi.");
        mistake.setSourceSubmissionId(SUBMISSION);
        mistake.setSourceQuestion("What do you do in your free time?");
        mistake.setSourcePart("Part 1");
        mistake.setEvidence(new LinkedHashMap<>(evidence));
        mistake.setOccurrences(1);
        mistake.setFirstSeenAt(Instant.now());
        mistake.setLastSeenAt(Instant.now());
        mistake.setCreatedAt(Instant.now());
        mistake.setUpdatedAt(Instant.now());
        return mistake;
    }

    private static String optionText(DrillQuestion question, String optionId) {
        return question.options().stream()
                .filter(option -> option.id().equals(optionId))
                .map(DrillOption::text)
                .findFirst()
                .orElse(null);
    }
}
