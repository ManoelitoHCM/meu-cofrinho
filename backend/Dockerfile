# syntax=docker/dockerfile:1
# Imagem da API em produção, em duas fases: compila com Maven e roda só com o JRE
# (imagem final menor e sem código-fonte nem Maven dentro).

FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
# Os testes rodam no CI (precisam do Docker para o Testcontainers); aqui só empacota.
# O cache do ~/.m2 evita baixar todas as dependências a cada deploy.
RUN --mount=type=cache,target=/root/.m2 mvn -q -B package -DskipTests
# Separa o jar em pastas (o app em app/app.jar, as dependências em app/lib/): o CDS (abaixo) precisa delas fora do jar.
RUN java -Djarmode=tools -jar target/meu-cofrinho-backend-*.jar extract --destination app --application-filename app.jar

FROM eclipse-temurin:25-jre
# Não roda como root dentro do contêiner.
RUN useradd --system --no-create-home app
WORKDIR /app
# As dependências mudam pouco: numa camada própria, o deploy só reenvia o que mudou.
COPY --from=build /build/app/lib app/lib
COPY --from=build /build/app/app.jar app/app.jar

# CDS (Class Data Sharing, D-184): a API dorme sem uso e cada subida carrega milhares de classes.
# Treino: sobe a aplicação uma vez, só até o contexto ficar pronto (spring.context.exit=onRefresh),
#    e grava num arquivo as classes que ela carregou. No build não há banco: o Flyway e a checagem
#    do Hibernate ficam desligados, e as chaves são aleatórias e morrem aqui.
RUN JWT_SECRET=$(head -c 32 /dev/urandom | base64)     MFA_ENCRYPTION_KEY=$(head -c 32 /dev/urandom | base64)     DATABASE_URL=jdbc:postgresql://localhost:5432/cds DATABASE_USERNAME=cds DATABASE_PASSWORD=cds     FLYWAY_USERNAME=cds FLYWAY_PASSWORD=cds CORS_ALLOWED_ORIGINS=https://cds.invalid     SPRING_PROFILES_ACTIVE=prod     java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh         -Dspring.flyway.enabled=false -Dspring.jpa.hibernate.ddl-auto=none         -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false         -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect         -jar app/app.jar

USER app
# A imagem é de produção: sem a variável, sobe como prod (e para se faltar JWT_SECRET e as outras),
# nunca como dev, que usaria as chaves públicas do repositório (D-176).
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080
# Na subida de verdade, as classes vêm prontas do arquivo. Se ele não servir (outro Java), a JVM avisa e segue sem.
ENTRYPOINT ["java", "-XX:SharedArchiveFile=app.jsa", "-jar", "app/app.jar"]
