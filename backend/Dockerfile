# Stage 1: Java Build
FROM eclipse-temurin:21-jdk AS build

WORKDIR /app

COPY . .

RUN chmod +x gradlew

RUN ./gradlew :backend:bootJar --no-daemon


# Stage 2: Runtime
FROM eclipse-temurin:21-jre

WORKDIR /app

# Python 실행 환경 설치
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    && rm -rf /var/lib/apt/lists/*

# Linux Python 가상환경 생성
RUN python3 -m venv /opt/venv

# Python 의존성 설치
COPY pipeline/requirements.txt /tmp/requirements.txt

RUN /opt/venv/bin/pip install --no-cache-dir \
    -r /tmp/requirements.txt

# Spring Boot JAR 복사
COPY --from=build /app/backend/build/libs/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]