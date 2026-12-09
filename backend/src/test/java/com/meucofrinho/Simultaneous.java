package com.meucofrinho;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.IntFunction;

import org.springframework.test.web.servlet.assertj.MvcTestResult;

/**
 * Faz várias chamadas ao mesmo tempo, como um atacante que tenta passar por uma conferência antes de ela
 * ser gravada (race condition, D-231).
 */
public final class Simultaneous {

    private Simultaneous() {
    }

    /** O status de cada chamada. O número da chamada (0, 1, 2...) chega na função. */
    public static List<Integer> statuses(int calls, IntFunction<MvcTestResult> call) throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        try (ExecutorService threads = Executors.newFixedThreadPool(calls)) {
            List<Future<Integer>> results = new ArrayList<>();
            for (int i = 0; i < calls; i++) {
                int number = i;
                results.add(threads.submit(() -> {
                    start.await();
                    return call.apply(number).getResponse().getStatus();
                }));
            }
            start.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> result : results) {
                statuses.add(result.get());
            }
            return statuses;
        }
    }
}
