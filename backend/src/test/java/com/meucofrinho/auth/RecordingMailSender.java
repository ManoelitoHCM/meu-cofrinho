package com.meucofrinho.auth;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;

import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import jakarta.mail.internet.MimeMessage;

/**
 * Servidor SMTP de mentira para os testes: monta a mensagem como o Spring de verdade, mas guarda em vez de
 * enviar. Com failWith, simula o servidor recusando o envio.
 */
class RecordingMailSender extends JavaMailSenderImpl {

    final List<MimeMessage> sent = new CopyOnWriteArrayList<>();
    final CountDownLatch delivered = new CountDownLatch(1);
    volatile Thread sendingThread;
    private final String failWith;

    RecordingMailSender() {
        this(null);
    }

    RecordingMailSender(String failWith) {
        this.failWith = failWith;
    }

    @Override
    protected void doSend(MimeMessage[] mimeMessages, Object[] originalMessages) {
        sendingThread = Thread.currentThread();
        if (failWith != null) {
            throw new MailSendException(failWith);
        }
        sent.addAll(List.of(mimeMessages));
        delivered.countDown();
    }
}
