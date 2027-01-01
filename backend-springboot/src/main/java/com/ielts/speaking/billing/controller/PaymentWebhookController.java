package com.ielts.speaking.billing.controller;

import com.ielts.speaking.billing.security.PayOsSignatureVerifier;
import com.ielts.speaking.billing.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Tag(name = "Webhooks", description = "SePay and PayOS payment webhook receivers")
@RestController
@RequestMapping("/api/v1/webhooks")
public class PaymentWebhookController {

    private static final Pattern TRANSFER_NOTE_PATTERN = Pattern.compile("IELTS(\\d+)");

    private final PaymentService paymentService;
    private final PayOsSignatureVerifier payOsSignatureVerifier;
    private final String sepayApiKey;

    public PaymentWebhookController(
            PaymentService paymentService,
            PayOsSignatureVerifier payOsSignatureVerifier,
            @Value("${app.sepay.api-key}") String sepayApiKey
    ) {
        this.paymentService = paymentService;
        this.payOsSignatureVerifier = payOsSignatureVerifier;
        this.sepayApiKey = sepayApiKey;
    }

    @Operation(summary = "SePay payment webhook",
            description = "Authenticated via Authorization: Apikey <key>. Parses the transfer note "
                    + "IELTS<orderCode> and fulfills the order idempotently.")
    @SecurityRequirements
    @PostMapping("/sepay")
    public ResponseEntity<Map<String, Object>> handleSepayWebhook(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody Map<String, Object> payload
    ) {
        String expected = "Apikey " + sepayApiKey;
        if (sepayApiKey == null || sepayApiKey.isBlank() || authorization == null
                || !expected.equals(authorization.trim())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid SePay API key.");
        }

        String content = String.valueOf(payload.getOrDefault("content", ""));
        Matcher matcher = TRANSFER_NOTE_PATTERN.matcher(content);
        if (!matcher.find()) {
            return ResponseEntity.ok(Map.of("status", "ignored"));
        }
        long orderCode = Long.parseLong(matcher.group(1));
        long paidAmount = toLong(payload.get("transferAmount"));
        String txId = stringOrEmpty(payload.getOrDefault("id", payload.getOrDefault("referenceCode", "")));
        if (txId.isBlank()) {
            txId = "sepay:" + orderCode;
        }

        boolean fulfilled = paymentService.fulfillOrder(orderCode, paidAmount, txId);
        return ResponseEntity.ok(Map.of("status", fulfilled ? "fulfilled" : "ignored"));
    }

    @Operation(summary = "PayOS payment webhook",
            description = "Verifies the HMAC-SHA256 signature over alphabetically sorted data keys, "
                    + "then fulfills the order idempotently.")
    @SecurityRequirements
    @PostMapping("/payos")
    public ResponseEntity<Map<String, Object>> handlePayOsWebhook(
            @RequestBody Map<String, Object> payload
    ) {
        Object dataObj = payload.get("data");
        if (!(dataObj instanceof Map<?, ?> rawData)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing PayOS data payload.");
        }
        String signature = payload.get("signature") == null ? null : payload.get("signature").toString();

        @SuppressWarnings("unchecked")
        Map<String, Object> data = (Map<String, Object>) rawData;
        if (!payOsSignatureVerifier.verify(data, signature)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid PayOS signature.");
        }

        Object code = data.get("code");
        if (code != null && !"00".equals(code.toString())) {
            return ResponseEntity.ok(Map.of("status", "ignored"));
        }

        long orderCode = toLong(data.get("orderCode"));
        long paidAmount = toLong(data.get("amount"));
        String txId = stringOrEmpty(data.get("reference"));
        if (txId.isBlank()) {
            txId = "payos:" + orderCode;
        }

        boolean fulfilled = paymentService.fulfillOrder(orderCode, paidAmount, txId);
        return ResponseEntity.ok(Map.of("status", fulfilled ? "fulfilled" : "ignored"));
    }

    private static String stringOrEmpty(Object value) {
        return value == null ? "" : value.toString();
    }

    private static long toLong(Object value) {
        if (value == null) {
            return 0L;
        }
        if (value instanceof Number number) {
            return number.longValue();
        }
        try {
            return Long.parseLong(value.toString().trim());
        } catch (NumberFormatException e) {
            return 0L;
        }
    }
}
