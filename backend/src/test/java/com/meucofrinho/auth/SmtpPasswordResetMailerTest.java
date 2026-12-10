package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import jakarta.mail.Message.RecipientType;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;

@ExtendWith(OutputCaptureExtension.class)
class SmtpPasswordResetMailerTest {

    private static final String LINK = "https://site/redefinir-senha?token=abc";

    @Test
    void shouldSendTheLinkToThePersonFromTheAppAddress() throws Exception {
        RecordingMailSender sender = new RecordingMailSender();

        mailer(sender, "nao-responda@meucofrinho.app").send("ana@teste.com", "Ana", LINK);

        assertThat(sender.sent).hasSize(1);
        MimeMessage message = sender.sent.getFirst();
        InternetAddress from = (InternetAddress) message.getFrom()[0];
        assertThat(from.getAddress()).isEqualTo("nao-responda@meucofrinho.app");
        assertThat(from.getPersonal()).isEqualTo("Cabe no Cartão");
        assertThat(message.getRecipients(RecipientType.TO)).extracting(Object::toString).containsExactly("ana@teste.com");
        assertThat(message.getSubject()).isEqualTo("Cabe no Cartão: crie sua senha nova");
        assertThat((String) message.getContent())
                .startsWith("Olá, Ana!")
                .contains(LINK)
                .contains("vale 30 minutos");
    }

    @Test
    void shouldNotFailNorLogTheAddressWhenTheServerRefuses(CapturedOutput output) {
        RecordingMailSender refusing = new RecordingMailSender("550 caixa inexistente: ana@teste.com");

        assertThatNoException().isThrownBy(
                () -> mailer(refusing, "nao-responda@meucofrinho.app").send("ana@teste.com", "Ana", LINK));
        assertThat(output.getOut()).contains("Falha ao enviar o e-mail de senha nova").doesNotContain("ana@teste.com");
    }

    @Test
    void shouldRefuseToStartWithoutTheSenderAddress() {
        assertThatThrownBy(() -> mailer(new RecordingMailSender(), ""))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MAIL_FROM");
    }

    private static SmtpPasswordResetMailer mailer(RecordingMailSender sender, String mailFrom) {
        return new SmtpPasswordResetMailer(sender,
                new PasswordResetProperties("https://site", Duration.ofMinutes(30), mailFrom));
    }
}
