package com.substring.chat.controllers;

import com.substring.chat.entities.Message;
import com.substring.chat.services.ChatService;
import java.security.Principal;
import org.springframework.messaging.handler.annotation.*;
import org.springframework.stereotype.Controller;

@Controller
public class ChatController {
    private final ChatService chat;
    public ChatController(ChatService chat) { this.chat = chat; }
    public record MessageRequest(String content) {}

    @MessageMapping("/sendMessage/{roomId}")
    @SendTo("/topic/room/{roomId}")
    public Message sendMessage(@DestinationVariable String roomId, MessageRequest request, Principal user) {
        return chat.save(roomId, user.getName(), request.content());
    }
}
