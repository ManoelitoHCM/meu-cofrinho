package com.meucofrinho.auth;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.mail.javamail.JavaMailSender;

/**
 * Quem entrega o link de senha nova (D-206, D-208):
 * - perfil dev: o log (DevPasswordResetMailer), mesmo com servidor de e-mail configurado;
 * - fora dele, com servidor SMTP (SPRING_MAIL_HOST): o e-mail (SmtpPasswordResetMailer);
 * - fora dele, sem servidor: ninguém (DisabledPasswordResetMailer), e a rota responde 503.
 * O Spring Boot só cria o JavaMailSender quando spring.mail.host está definido.
 */
@Configuration(proxyBeanMethods = false)
class PasswordResetMailerConfig {

    @Bean
    @Profile("dev")
    PasswordResetMailer devPasswordResetMailer() {
        return new DevPasswordResetMailer();
    }

    @Bean
    @Profile("!dev")
    PasswordResetMailer passwordResetMailer(ObjectProvider<JavaMailSender> mailSender,
            PasswordResetProperties properties) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            return new DisabledPasswordResetMailer();
        }
        return new SmtpPasswordResetMailer(sender, properties);
    }
}
