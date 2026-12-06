# syntax=docker/dockerfile:1
# Imagem da API em produção, em duas fases: compila com Maven e roda só com o JRE
# (imagem final menor e sem código-fonte nem Maven dentro).

FROM maven:3.10.0-eclipse-temurin-27 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
# Os testes rodam no CI (precisam do Docker para o Testcontainers); aqui só empacota.
# O cache do ~/.m2 evita baixar todas as dependências a cada deploy.
RUN --mount=type=cache,target=/root/.m2 mvn -q -B package -DskipTests

FROM eclipse-temurin:21-jre
# Não roda como root dentro do contêiner.
RUN useradd --system --no-create-home app
WORKDIR /app
COPY --from=build /build/target/meu-cofrinho-backend-*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
