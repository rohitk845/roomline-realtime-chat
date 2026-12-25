package com.substring.chat.services;

import com.substring.chat.entities.*;
import java.time.Instant;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.data.mongodb.core.query.Criteria.where;
import static org.springframework.data.mongodb.core.query.Query.query;

@Service
public class ChatService {
    private final MongoTemplate db;
    public ChatService(MongoTemplate db) { this.db = db; }

    public static final String NAME = "[a-z0-9][a-z0-9_-]{1,31}";

    public List<String> rooms(String user) {
        return db.find(query(where("members").is(user)), Room.class).stream().map(Room::id).sorted().toList();
    }

    public void enter(String id, String user, boolean create) {
        if (id == null || !id.matches(NAME)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if (create) {
            try {
                db.insert(new Room(id, List.of(user)));
            } catch (DuplicateKeyException e) {
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            }
        } else if (db.updateFirst(query(where("id").is(id)), new Update().addToSet("members", user),
                Room.class).getMatchedCount() == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    public void requireMember(String id, String user) {
        if (!db.exists(query(where("id").is(id).and("members").is(user)), Room.class))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    public List<Message> history(String id, String user, String before, int size) {
        requireMember(id, user);
        if (size < 1 || size > 50 || (before != null && !ObjectId.isValid(before)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        var filter = where("roomId").is(id);
        if (before != null) filter.and("_id").lt(new ObjectId(before));
        return db.find(query(filter).with(Sort.by(Sort.Direction.DESC, "_id")).limit(size), Message.class);
    }

    public Message save(String id, String sender, String content) {
        requireMember(id, sender);
        if (content == null || content.isBlank() || content.length() > 2000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return db.insert(new Message(null, id, sender, content.strip(), Instant.now()));
    }
}
