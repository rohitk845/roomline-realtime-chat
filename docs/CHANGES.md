# Review before publication

| Uploaded version | Local revision |
| --- | --- |
| Java 21, Spring Boot 4.1.1, MongoDB, STOMP | Kept the framework, base package, entry point, Maven wrapper and room route names. Added Spring Security and the OAuth2 resource server JWT libraries. |
| MessageRequest accepted a sender | Authenticated identity supplies the sender. Clients send content only. |
| Room document held all messages | New accounts, channels and messages collections. Atomic membership updates and separate message inserts. |
| In-memory page slicing | Cursor-based MongoDB history queries. |
| SockJS with a fixed port 3000 origin | Native STOMP over WebSocket with a configurable origin and a Vite proxy. |
| React starter counter and placeholder routes | Single-page account, room and chat screens. Plain responsive CSS replaces the unused Tailwind and routing setup. |
| No meaningful security coverage | JUnit tests, local REST/STOMP integration suite and optional two-browser test. |

## Compatibility

This is a new local source tree built from the two provided ZIPs. Both archives are unchanged. The earlier rooms collection is left untouched. Its embedded messages are not migrated. Use a fresh database for this revision. The JSON room creation body, cursor pagination and native socket transport require the updated client.

## Checks performed

- Spring Boot packaging and the Vite production build completed locally.
- Three JUnit security tests passed, including expired JWT, wrong issuer and wrong key cases.
- The integration suite passed against a dedicated MongoDB instance. It checked registration, login, duplicate names, membership, missing credentials, invalid tokens, direct broker publishing, sender identity and pagination.
- Two isolated Chrome sessions exchanged messages concurrently at desktop and mobile viewport sizes. Each signed back in and retrieved all three messages. Screenshots show generated test accounts.
- No public deployment, load testing, independent security audit or migration of existing data was performed.
