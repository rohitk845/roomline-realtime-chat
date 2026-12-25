package com.substring.chat.config;

import com.substring.chat.services.ChatService;
import java.time.Instant;
import org.springframework.web.socket.messaging.StompSubProtocolErrorHandler;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.config.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    private final ChatService chat;
    private final JwtDecoder decoder;
    private final String origin;
    private final Map<String, Instant> expiry = new ConcurrentHashMap<>();
    private static final Pattern TOPIC = Pattern.compile("/topic/room/(" + ChatService.NAME + ")");
    private static final Pattern SEND = Pattern.compile("/app/sendMessage/(" + ChatService.NAME + ")");

    public WebSocketConfig(ChatService chat, JwtDecoder decoder, @Value("${roomline.origin}") String origin) {
        this.chat = chat;
        this.decoder = decoder;
        this.origin = origin;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/chat").setAllowedOrigins(origin);
        registry.setErrorHandler(new StompSubProtocolErrorHandler() {
            @Override
            public Message<byte[]> handleClientMessageProcessingError(Message<byte[]> message, Throwable error) {
                var headers = StompHeaderAccessor.create(StompCommand.ERROR);
                headers.setMessage("Request rejected");
                return MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders());
            }
        });
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry broker) {
        broker.enableSimpleBroker("/topic");
        broker.setApplicationDestinationPrefixes("/app");
        broker.setPreservePublishOrder(true);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        // A single inbound worker orders subscriptions and sends for this one-server demo.
        registration.taskExecutor().corePoolSize(1).maxPoolSize(1).queueCapacity(500);
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> msg, MessageChannel channel) {
                var h = MessageHeaderAccessor.getAccessor(msg, StompHeaderAccessor.class);
                if (h == null) throw denied();
                var command = h.getCommand();
                if (command == StompCommand.DISCONNECT || h.getMessageType() == SimpMessageType.HEARTBEAT)
                    return msg;
                if (command == StompCommand.CONNECT || command == StompCommand.STOMP) {
                    String auth = h.getFirstNativeHeader("Authorization");
                    h.removeNativeHeader("Authorization");
                    if (auth == null || !auth.startsWith("Bearer ")) throw denied();
                    var jwt = decoder.decode(auth.substring(7));
                    if (expiry.putIfAbsent(h.getSessionId(), jwt.getExpiresAt()) != null) throw denied();
                    h.setUser(new JwtAuthenticationToken(jwt, java.util.List.of(), jwt.getSubject()));
                    return msg;
                }
                if (!active(h.getSessionId()) || h.getUser() == null) throw denied();
                if (command == StompCommand.UNSUBSCRIBE) return msg;
                if (command != StompCommand.SUBSCRIBE && command != StompCommand.SEND) throw denied();
                if (h.getDestination() == null || h.getFirstNativeHeader("selector") != null) throw denied();
                var route = (command == StompCommand.SUBSCRIBE ? TOPIC : SEND).matcher(h.getDestination());
                if (!route.matches()) throw denied();
                chat.requireMember(route.group(1), h.getUser().getName());
                return msg;
            }
        });
    }

    private static AccessDeniedException denied() { return new AccessDeniedException("Access denied"); }

    private boolean active(String id) {
        Instant end = id == null ? null : expiry.get(id);
        return end != null && Instant.now().isBefore(end);
    }

    @Override
    public void configureClientOutboundChannel(ChannelRegistration registration) {
        // An idle subscriber must stop receiving messages when its JWT expires.
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> msg, MessageChannel channel) {
                var headers = msg.getHeaders();
                if (SimpMessageHeaderAccessor.getMessageType(headers) == SimpMessageType.MESSAGE
                        && !active(SimpMessageHeaderAccessor.getSessionId(headers))) return null;
                return msg;
            }
        });
    }

    @EventListener
    public void disconnected(SessionDisconnectEvent event) { expiry.remove(event.getSessionId()); }
}
