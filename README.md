# Roomline

A room-based chat application with a Java 21 backend and a responsive React client. Create an account, share a room name and exchange messages across browser sessions. MongoDB retains membership and conversation history.

**[Open the live demo](https://roomline-rohitk845.onrender.com)** · [Try a two-person chat](#try-a-two-person-chat)

The free server may take about a minute to wake up. Use a unique test password and fictional messages. Anyone who joins a room can read its history.

![Roomline desktop conversation](docs/desktop.png)

[Sign-in screen](docs/login.png) · [Mobile conversation](docs/mobile.png) · [Authentication and API guide](docs/API.md) · [Review notes](docs/CHANGES.md)

[Deployment guide and demo limits](docs/DEPLOY.md)

## Run locally on Windows

Install JDK 21, Node.js 24 with npm, and MongoDB Community Server. Run the following commands from the extracted project folder. The first build downloads Maven and npm dependencies.

1. Start MongoDB locally. If it is already running on port 27017, skip this step. Otherwise use a separate terminal.

```powershell
New-Item -ItemType Directory -Force data
mongod --dbpath ./data --bind_ip 127.0.0.1 --port 27017
```

2. Start the API in a second PowerShell terminal. The helper generates a random signing key for the process when JWT_SECRET is unset. Restarting with a new key invalidates earlier tokens.

```powershell
cd backend
.\start-local.ps1
```

If local script execution is restricted, generate the key for this terminal and run the wrapper directly.

```powershell
$env:JWT_SECRET = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64'))"
.\mvnw.cmd spring-boot:run
```

On macOS or Linux, from backend, use `JWT_SECRET="$(openssl rand -base64 32)" sh mvnw spring-boot:run`.

3. Start the client in a separate terminal.

```powershell
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies the API and WebSocket to the server. Use this exact browser origin with the default settings. Stop each process with Ctrl+C.

## Try a two-person chat

1. Create an account in a normal window. Choose **Add a room** and create a room named **study-group**.
2. In a private window, create a second account. Choose **Add a room → Join** and enter the same name.
3. Send a message from each window. Enter sends, Shift+Enter inserts a new line. Sign out and back in to check history.
4. After 30 messages, use **Earlier messages** to fetch previous pages.

Rooms are open to registered users who know the name. Anyone who joins can read the full history. Do not use the demo for confidential discussions.

## Tests

From backend, run `.\mvnw.cmd test` for signing key, JWT validation and password hashing tests. No database is needed for those tests.

From frontend, run `npm run build`. For an integration run, use a disposable MongoDB database on the backend (set MONGODB_URI before starting the server). Run `node test/integration.mjs` with the backend running. This creates two test accounts and a room. Set PORT in both terminals if the API uses a nondefault port.

For the optional UI check, start both servers, install Playwright Core with `npm install --no-save playwright-core` inside frontend, and run `node test/browser.mjs`. Set CHROME_PATH if Chrome is installed elsewhere. The script creates two accounts, exchanges messages and writes screenshots to test-output. It leaves the test data in the configured database.

## Configuration

| Variable | Default or requirement |
| --- | --- |
| JWT_SECRET | Required base64 encoding of at least 32 random bytes. Server only. |
| MONGODB_URI | mongodb://127.0.0.1:27017/roomline |
| APP_ORIGIN | http://localhost:5173 |
| PORT | 8080 for Spring Boot |
| BIND_ADDRESS | 127.0.0.1 |
| BACKEND_URL | http://127.0.0.1:8080 for Vite's proxy |

Keep credentials in the server process environment. The app does not automatically read .env files. Never put the signing key or database URI in frontend code.

## Scope

The project uses a single Spring application and the in-process STOMP broker. The demo includes shared request limits. Use HTTPS/WSS, a restricted database account, monitoring and managed secrets. Add invitations if restricted rooms are needed. No refresh token, immediate server-side logout revocation, end-to-end encryption or guaranteed offline delivery is implemented.
