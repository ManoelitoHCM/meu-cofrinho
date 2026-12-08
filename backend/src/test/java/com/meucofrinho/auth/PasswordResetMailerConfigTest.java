package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * Quem entrega o link de senha nova (D-206, D-208): no perfil dev, o log; fora dele, o SMTP quando há servidor
 * configurado (spring.mail.host cria o JavaMailSender) e, sem servidor, ninguém: a rota responde 503.
 */
class PasswordResetMailerConfigTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(PasswordResetMailerConfig.class, AsyncOn.class)
            .withBean(PasswordResetProperties.class,
                    () -> new PasswordResetProperties("https://site", Duration.ofMinutes(30), "nao-responda@teste.com"));

    @Test
    void shouldKeepTheEmailOffWithoutAnSmtpServer() {
        runner.withPropertyValues("spring.profiles.active=prod")
                .run(context -> assertThat(context.getBean(PasswordResetMailer.class).enabled()).isFalse());
    }

    @Test
    void shouldSendByEmailInTheBackgroundWithAnSmtpServer() {
        RecordingMailSender sender = new RecordingMailSender();

        runner.withPropertyValues("spring.profiles.active=prod")
                .withBean(JavaMailSender.class, () -> sender)
                .run(context -> {
                    PasswordResetMailer mailer = context.getBean(PasswordResetMailer.class);
                    assertThat(mailer.enabled()).isTrue();

                    mailer.send("ana@teste.com", "Ana", "https://site/redefinir-senha?token=abc");

                    assertThat(sender.delivered.await(5, TimeUnit.SECONDS)).isTrue();
                    assertThat(sender.sent).hasSize(1);
                    // Fora da thread da requisição: o pedido responde sem esperar o servidor de e-mail, e o tempo
                    // de resposta não revela se o e-mail tem conta.
                    assertThat(sender.sendingThread).isNotSameAs(Thread.currentThread());
                });
    }

    @Test
    void shouldOnlyLogTheLinkInDevEvenWithAnSmtpServer() {
        RecordingMailSender sender = new RecordingMailSender();

        runner.withPropertyValues("spring.profiles.active=dev")
                .withBean(JavaMailSender.class, () -> sender)
                .run(context -> assertThat(context.getBean(PasswordResetMailer.class))
                        .isInstanceOf(DevPasswordResetMailer.class));
    }

    /** O app liga o @Async no AsyncConfig (shared); aqui o contexto é só o da configuração testada. */
    @Configuration(proxyBeanMethods = false)
    @EnableAsync
    static class AsyncOn {
    }
}
