package com.substring.chat.config;

import static org.junit.jupiter.api.Assertions.*;
import java.time.Instant;
import java.util.Base64;
import java.security.SecureRandom;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;

class SecurityConfigTest {
    private final SecurityConfig security = new SecurityConfig();

    private String secret() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }

    @Test
    void rejectsShortSigningKey() {
        assertThrows(IllegalArgumentException.class, () -> security.key("AAAA"));
    }

    @Test
    void checksExpiryIssuerAndSigningKey() {
        var key = security.key(secret());
        var encoder = security.encoder(key);
        var decoder = security.decoder(key);
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var now = Instant.now();
        var claims = JwtClaimsSet.builder().subject("tester").issuer(SecurityConfig.ISSUER)
            .issuedAt(now.minusSeconds(120)).expiresAt(now.plusSeconds(60));
        var valid = encoder.encode(JwtEncoderParameters.from(header, claims.build())).getTokenValue();
        assertEquals("tester", decoder.decode(valid).getSubject());
        var other = security.decoder(security.key(secret()));
        assertThrows(JwtException.class, () -> other.decode(valid));
        var expired = encoder.encode(JwtEncoderParameters.from(header,
            claims.expiresAt(now.minusSeconds(30)).build())).getTokenValue();
        assertThrows(JwtException.class, () -> decoder.decode(expired));
        var wrongIssuer = encoder.encode(JwtEncoderParameters.from(header,
            claims.expiresAt(now.plusSeconds(60)).issuer("other").build())).getTokenValue();
        assertThrows(JwtException.class, () -> decoder.decode(wrongIssuer));
    }

    @Test
    void passwordStorageUsesSaltedHashes() {
        var encoder = security.passwords();
        String password = secret();
        String first = encoder.encode(password);
        assertNotEquals(password, first);
        assertNotEquals(first, encoder.encode(password));
        assertTrue(encoder.matches(password, first));
        assertFalse(encoder.matches(secret(), first));
    }
}
