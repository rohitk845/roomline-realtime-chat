package com.substring.chat.entities;

import java.util.List;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.*;

@Document("channels")
public record Room(@MongoId String id, @Indexed List<String> members) {}
