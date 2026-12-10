package com.meucofrinho.auth;

import java.io.UnsupportedEncodingException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.util.StringUtils;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

/**
 * Envia o link de senha nova por SMTP (D-208). Serve para qualquer serviço de e-mail (Brevo, Resend, Gmail...):
 * trocar de serviço é trocar o servidor e a senha nas variáveis, sem mexer no código.
 */
class SmtpPasswordResetMailer implements PasswordResetMailer {

    private static final Logger log = LoggerFactory.getLogger(SmtpPasswordResetMailer.class);

    private static final String SUBJECT = "Cabe no Cartão: crie sua senha nova";

    private final JavaMailSender mailSender;
    private final String mailFrom;
    private final long linkMinutes;

    SmtpPasswordResetMailer(JavaMailSender mailSender, PasswordResetProperties properties) {
        // Com servidor configurado e sem remetente, a API nem sobe: melhor que descobrir no primeiro pedido.
        if (!StringUtils.hasText(properties.mailFrom())) {
            throw new IllegalStateException("Envio de e-mail configurado sem remetente: defina MAIL_FROM");
        }
        this.mailSender = mailSender;
        this.mailFrom = properties.mailFrom();
        this.linkMinutes = properties.tokenTtl().toMinutes();
    }

    @Override
    public boolean enabled() {
        return true;
    }

    /**
     * Em segundo plano (@Async): o pedido responde sem esperar o servidor de e-mail, e o tempo de resposta não
     * revela se o e-mail tem conta. Se o envio falhar, a pessoa pede de novo; o log não leva o endereço.
     */
    @Async
    @Override
    public void send(String email, String name, String link) {
        try {
            mailSender.send(message(email, name, link));
            log.info("E-mail de senha nova enviado");
        } catch (MailException | MessagingException | UnsupportedEncodingException ex) {
            log.warn("Falha ao enviar o e-mail de senha nova: {} ({})", ex.getClass().getSimpleName(),
                    NestedExceptionUtils.getMostSpecificCause(ex).getClass().getSimpleName());
        }
    }

    private MimeMessage message(String email, String name, String link)
            throws MessagingException, UnsupportedEncodingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
        helper.setFrom(mailFrom, "Cabe no Cartão");
        helper.setTo(email);
        helper.setSubject(SUBJECT);
        helper.setText("""
                Olá, %s!

                Recebemos um pedido para criar uma senha nova na sua conta do Cabe no Cartão. \
                Para criar, abra o link abaixo. Ele vale %d minutos e só pode ser usado uma vez.

                %s

                Ao salvar a senha nova, todos os aparelhos saem da conta: é só entrar de novo com ela.

                Se não foi você que pediu, ignore este e-mail. A sua senha continua a mesma.

                Cabe no Cartão
                """.formatted(name, linkMinutes, link));
        return message;
    }
}
