package com.substring.chat.config;

import java.time.Duration;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import jakarta.servlet.http.*;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import java.io.IOException;

// Shared per process so arbitrary client identifiers cannot grow an in-memory map.
final class DemoBudget {
    private final int maximum;
    private int used;
    private long start = System.nanoTime();
    DemoBudget(int maximum) { this.maximum = maximum; }
    synchronized boolean allow() {
        long now = System.nanoTime();
        if (now - start >= Duration.ofMinutes(1).toNanos()) {
            used = 0;
            start = now;
        }
        if (used >= maximum) return false;
        used++;
        return true;
    }
}

@Component
@Profile("demo")
class DemoFilter extends OncePerRequestFilter {
    private final DemoBudget auth = new DemoBudget(24);
    private final DemoBudget api = new DemoBudget(300);
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        String path = request.getServletPath();
        if ((path.startsWith("/api/") || path.equals("/chat")) &&
                (!api.allow() || (path.startsWith("/api/v1/auth/") && !auth.allow()))) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            return;
        }
        chain.doFilter(request, response);
    }
}
