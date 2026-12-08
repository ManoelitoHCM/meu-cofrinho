package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.scheduling.annotation.Async;

class AsyncConfigTest {

    @Test
    void shouldRunAsyncMethodsOutsideTheCallerThread() {
        new ApplicationContextRunner()
                .withUserConfiguration(AsyncConfig.class)
                .withBean(Worker.class)
                .run(context -> {
                    Thread worker = context.getBean(Worker.class).currentThread().get(5, TimeUnit.SECONDS);
                    assertThat(worker).isNotSameAs(Thread.currentThread());
                });
    }

    static class Worker {

        @Async
        public CompletableFuture<Thread> currentThread() {
            return CompletableFuture.completedFuture(Thread.currentThread());
        }
    }
}
