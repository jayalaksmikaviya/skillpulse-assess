package com.skillpulse.assess.security;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Lightweight, zero-dependency HS256 JWT service built with standard JDK crypto.
 */
@Service
public class JwtService {
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Base64.Encoder B64_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_DEC = Base64.getUrlDecoder();

    private final byte[] secretBytes;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs
    ) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationMs = expirationMs;
    }

    public String generateToken(Long userId, String email, String role, String fullName) {
        try {
            long nowSec = System.currentTimeMillis() / 1000;
            long expSec = (System.currentTimeMillis() + expirationMs) / 1000;

            String header = B64_ENC.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sub", email);
            payload.put("uid", userId);
            payload.put("role", role);
            payload.put("name", fullName);
            payload.put("iat", nowSec);
            payload.put("exp", expSec);

            String body = B64_ENC.encodeToString(MAPPER.writeValueAsBytes(payload));
            String sig = sign(header + "." + body);
            return header + "." + body + "." + sig;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate JWT", e);
        }
    }

    public Map<String, Object> parseAndValidate(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;
            String expectedSig = sign(parts[0] + "." + parts[1]);
            if (!MessageDigest.isEqual(expectedSig.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
                return null;
            }
            byte[] decoded = B64_DEC.decode(parts[1]);
            Map<String, Object> claims = MAPPER.readValue(decoded, new TypeReference<>() {});
            Object expObj = claims.get("exp");
            if (expObj instanceof Number exp && exp.longValue() < (System.currentTimeMillis() / 1000)) {
                return null;
            }
            return claims;
        } catch (Exception e) {
            return null;
        }
    }

    private String sign(String content) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
        return B64_ENC.encodeToString(mac.doFinal(content.getBytes(StandardCharsets.UTF_8)));
    }
}
