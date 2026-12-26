# Roomline demo deployment

Use a single Docker web service on Render Free and a dedicated MongoDB Atlas Free cluster. The React production build is packaged in the Spring Boot JAR. The application uses the same host for HTTP and WebSocket traffic. Keep one instance because the broker and rate counters are in memory.

## Build and configure

1. After review, publish the deployment files without the draft README link. Use the repository root and Dockerfile. Keep automatic deploys off during review. Choose the free instance only and stop if a paid plan is required.
2. Set the health check to /index.html. This checks the static client, so test the database separately. Record the assigned HTTPS origin, without a trailing slash.
3. On Atlas, allow only the service's outbound IP ranges. Give a dedicated database user readWrite access to roomline only. Never allow the entire internet. Use the Atlas SRV connection string with /roomline before the query string. Encode reserved characters in credentials.
4. Set MONGODB_URI, APP_ORIGIN (the exact public HTTPS origin) and JWT_SECRET in Render's private environment settings. Generate JWT_SECRET from 32 random bytes encoded as standard base64. Never put secrets in Git, logs, screenshots or frontend variables. Render supplies PORT. The image sets BIND_ADDRESS and activates the demo profile.
5. Deploy and check the startup logs and memory use. If capacity or free hours run out, pause the demo. Do not upgrade automatically.

## Acceptance checks

Open the assigned address over HTTPS. Use two fresh browser sessions with fictional accounts. Create a room, join it, send messages both ways over WSS and confirm they persist after signing in again. Verify the API rejects unauthenticated history requests. Only then insert the verified HTTPS URL into both README drafts. Check both links before publishing them.

## Limits

The free instance can sleep after 15 idle minutes and take about a minute to wake. Data persists on Atlas. The demo profile shares 300 API and handshake requests per minute across all visitors, including a 24-request authentication ceiling. A separate shared budget allows 240 inbound STOMP commands per minute in all profiles, excluding heartbeats and disconnects. These limits can interrupt sessions under load. They are basic safeguards for a small demonstration. Monitor usage and storage. Rooms are joinable by name and there is no automatic data expiry.

[Render free service limits](https://render.com/docs/free) · [Atlas free clusters](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/)
