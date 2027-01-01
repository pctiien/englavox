package com.ielts.speaking.shared.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    private static final String BEARER_SCHEME = "bearerAuth";

    @Bean
    public OpenAPI ieltsSpeakingOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("IELTS Speaking AI API")
                        .version("1.0.0")
                        .description("""
                                REST API for the IELTS Speaking Automated Grading Platform.

                                Authentication: obtain a 15-minute access token via `POST /api/v1/auth/google`
                                and send it as `Authorization: Bearer <token>`. The 14-day refresh token is
                                delivered as an HttpOnly cookie scoped to `/api/v1/auth`.

                                Internal worker callbacks must send the `X-Internal-Api-Key` header.
                                Payment webhooks are authenticated by SePay's `Authorization: Apikey` header
                                or a PayOS HMAC-SHA256 signature.
                                """)
                        .contact(new Contact().name("IELTS Speaking AI Team")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER_SCHEME))
                .components(new Components().addSecuritySchemes(BEARER_SCHEME,
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Access token returned by POST /api/v1/auth/google")));
    }
}
