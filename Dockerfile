FROM node:24-bookworm-slim AS client
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM eclipse-temurin:21-jdk AS server
WORKDIR /app
COPY backend/ ./
COPY --from=client /ui/dist/ src/main/resources/static/
RUN sh mvnw -B package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=server /app/target/chat-app-backend-*.jar roomline.jar
ENV BIND_ADDRESS=0.0.0.0 SPRING_PROFILES_ACTIVE=demo
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-Xmx220m","-Xss512k","-XX:ActiveProcessorCount=2","-jar","roomline.jar"]
