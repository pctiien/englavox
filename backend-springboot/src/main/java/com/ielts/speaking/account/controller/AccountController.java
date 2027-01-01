package com.ielts.speaking.account.controller;

import com.ielts.speaking.account.dto.AccountResponse;
import com.ielts.speaking.account.service.AccountService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@Tag(name = "Account", description = "Authenticated account profile and quota")
@RestController
@RequestMapping("/api/v1")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @Operation(summary = "Get my account",
            description = "Returns profile, plan/trial/credits and today's quota for the authenticated user.")
    @GetMapping("/me")
    public ResponseEntity<AccountResponse> getMe(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(accountService.getAccount(userId));
    }
}
