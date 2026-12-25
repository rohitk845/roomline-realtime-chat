package com.substring.chat.entities;

import java.time.Instant;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("messages")
@CompoundIndex(name = "room_history", def = "{'roomId': 1, '_id': -1}")
public record Message(@Id String id, String roomId, String sender, String content, Instant timeStamp) {}
