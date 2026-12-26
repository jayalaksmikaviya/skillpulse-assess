# ============================================================================
# SkillPulse Assess — Multi-Stage Production Dockerfile
# Bundles the Frontend (HTML/CSS/JS) directly inside the Spring Boot 3 JAR
# so ONE HTTPS service serves both the Staff/Student UI and REST/WebSocket APIs.
# ============================================================================

# Stage 1: Build Spring Boot JAR with embedded frontend static assets
FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /build

# Copy Maven descriptor first to leverage layer caching
COPY backend/pom.xml backend/pom.xml
RUN mvn -f backend/pom.xml -B -q dependency:go-offline || true

# Copy backend source code
COPY backend/src backend/src

# Bundle root frontend files into Spring Boot's static resources folder
RUN mkdir -p backend/src/main/resources/static
COPY index.html styles.css data.js api.js store.js charts.js views-trainer.js views-student.js app.js backend/src/main/resources/static/

# Package executable JAR
RUN mvn -f backend/pom.xml -B -DskipTests clean package

# Stage 2: Minimal Java 17 Runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# Run as non-root user for container security
RUN addgroup -S skillpulse && adduser -S skillpulse -G skillpulse \
    && mkdir -p /app/data && chown -R skillpulse:skillpulse /app

COPY --from=builder /build/backend/target/student-assessment-backend-1.0.0.jar /app/app.jar

USER skillpulse

ENV PORT=8080
ENV JAVA_OPTS="-Xms128m -Xmx512m"
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://localhost:${PORT}/api/departments" > /dev/null || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
