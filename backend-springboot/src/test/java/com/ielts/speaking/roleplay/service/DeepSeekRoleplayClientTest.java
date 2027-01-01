package com.ielts.speaking.roleplay.service;

import com.ielts.speaking.roleplay.dto.RoleplayMessageDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class DeepSeekRoleplayClientTest {

    private static final String ENDPOINT = "https://api.deepseek.com/chat/completions";

    private MockRestServiceServer server;
    private DeepSeekRoleplayClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        client = new DeepSeekRoleplayClient(
                "test-api-key", ENDPOINT, "deepseek-chat", builder.build(), 0.7, 160);
    }

    @Test
    void postsSystemAndConversationMessagesAndReturnsContent() {
        server.expect(requestTo(ENDPOINT))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-api-key"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.model").value("deepseek-chat"))
                .andExpect(jsonPath("$.stream").value(false))
                .andExpect(jsonPath("$.max_tokens").value(160))
                .andExpect(jsonPath("$.messages[0].role").value("system"))
                .andExpect(jsonPath("$.messages[0].content").value("You are a tester."))
                .andExpect(jsonPath("$.messages[1].role").value("assistant"))
                .andExpect(jsonPath("$.messages[1].content").value("Good evening!"))
                .andExpect(jsonPath("$.messages[2].role").value("user"))
                .andExpect(jsonPath("$.messages[2].content").value("Hello."))
                .andRespond(withSuccess(
                        "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"  Certainly. May I help you?  \"}}]}",
                        MediaType.APPLICATION_JSON));

        String reply = client.generateReply("You are a tester.", List.of(
                new RoleplayMessageDto("assistant", "Good evening!"),
                new RoleplayMessageDto("user", "Hello.")
        ));

        assertEquals("Certainly. May I help you?", reply);
        server.verify();
    }

    @Test
    void failsFastWithoutAnApiKey() {
        DeepSeekRoleplayClient noKey = new DeepSeekRoleplayClient(
                " ", ENDPOINT, "deepseek-chat", RestClient.create(), 0.7, 160);
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> noKey.generateReply("system", List.of(new RoleplayMessageDto("user", "Hello."))));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatusCode());
    }

    @Test
    void mapsProviderErrorsToBadGateway() {
        server.expect(requestTo(ENDPOINT)).andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> client.generateReply("system", List.of(new RoleplayMessageDto("user", "Hello."))));
        assertEquals(HttpStatus.BAD_GATEWAY, exception.getStatusCode());
        server.verify();
    }

    @Test
    void rejectsEmptyProviderContent() {
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess(
                "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"   \"}}]}",
                MediaType.APPLICATION_JSON));
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> client.generateReply("system", List.of(new RoleplayMessageDto("user", "Hello."))));
        assertEquals(HttpStatus.BAD_GATEWAY, exception.getStatusCode());
        server.verify();
    }

    @Test
    void rejectsAResponseWithoutChoices() {
        server.expect(requestTo(ENDPOINT))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> client.generateReply("system", List.of(new RoleplayMessageDto("user", "Hello."))));
        assertEquals(HttpStatus.BAD_GATEWAY, exception.getStatusCode());
        server.verify();
    }
}
