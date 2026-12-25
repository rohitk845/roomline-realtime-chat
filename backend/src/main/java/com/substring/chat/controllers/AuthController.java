package com.substring.chat.controllers;

import com.substring.chat.config.SecurityConfig;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.mapping.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    @Document("accounts")
    record Account(@MongoId String id, String hash) {}
    public record Credentials(String username, String password) {}
    public record Session(String username, String token, long expiresAt) {}
    private final MongoTemplate db;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder encoder;
    private final String dummy;

    public AuthController(MongoTemplate db, BCryptPasswordEncoder passwords, JwtEncoder encoder) {
        this.db = db;
        this.passwords = passwords;
        this.encoder = encoder;
        this.dummy = passwords.encode(UUID.randomUUID().toString());
    }

    private String validate(Credentials request) {
        String name = request.username() == null ? "" : request.username().trim().toLowerCase(Locale.ROOT);
        String password = request.password();
        if (!name.matches("[a-z0-9_]{3,24}") || password == null || password.isBlank()
                || password.length() < 10 || password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return name;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Session register(@RequestBody Credentials request) {
        String name = validate(request);
        try {
            db.insert(new Account(name, passwords.encode(request.password())));
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return issue(name);
    }

    @PostMapping("/login")
    public Session login(@RequestBody Credentials request) {
        String name = validate(request);
        Account account = db.findById(name, Account.class);
        if (!passwords.matches(request.password(), account == null ? dummy : account.hash()) || account == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return issue(name);
    }

    private Session issue(String name) {
        Instant now = Instant.now();
        Instant expiry = now.plusSeconds(1800);
        var claims = JwtClaimsSet.builder().issuer(SecurityConfig.ISSUER).subject(name)
            .issuedAt(now).expiresAt(expiry).id(UUID.randomUUID().toString()).build();
        var headers = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = encoder.encode(JwtEncoderParameters.from(headers, claims)).getTokenValue();
        return new Session(name, token, expiry.getEpochSecond() * 1000);
    }
}
