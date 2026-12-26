FROM node:24-bookworm-slim AS client
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS server
WORKDIR /app
COPY backend/ ./
COPY --from=client /ui/dist/ src/main/resources/static/
# Shared build networks can hit Maven Central download limits.
RUN printf '%s' '<settings><mirrors><mirror><id>google-central</id><mirrorOf>central</mirrorOf><url>https://maven-central.storage-download.googleapis.com/maven2/</url></mirror></mirrors></settings>' > /tmp/central.xml \
    && (mvn -B -ntp -s /tmp/central.xml package || mvn -B -ntp -U package)

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=server /app/target/chat-app-backend-*.jar roomline.jar
ENV BIND_ADDRESS=0.0.0.0 SPRING_PROFILES_ACTIVE=demo
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-Xmx220m","-Xss512k","-XX:ActiveProcessorCount=2","-jar","roomline.jar"]
