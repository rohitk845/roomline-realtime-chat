package com.substring.chat.controllers;

import com.substring.chat.services.ChatService;
import com.substring.chat.entities.Message;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/rooms")
public class RoomController {
    public record RoomName(String roomId) {}
    private final ChatService chat;
    public RoomController(ChatService chat) { this.chat = chat; }

    @GetMapping
    public List<String> list(Principal user) { return chat.rooms(user.getName()); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomName create(@RequestBody RoomName room, Principal user) {
        chat.enter(room.roomId(), user.getName(), true);
        return room;
    }

    @PostMapping("/{roomId}")
    public RoomName join(@PathVariable String roomId, Principal user) {
        chat.enter(roomId, user.getName(), false);
        return new RoomName(roomId);
    }

    @GetMapping("/{roomId}/messages")
    public List<Message> history(@PathVariable String roomId, Principal user,
            @RequestParam(required=false) String before, @RequestParam(defaultValue="30") int size) {
        return chat.history(roomId, user.getName(), before, size);
    }
}
