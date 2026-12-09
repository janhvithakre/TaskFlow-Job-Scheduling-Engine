package com.taskflow.engine;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BackoffCalculatorTest {

    private final BackoffCalculator calculator = new BackoffCalculator();

    @Test
    void computesExponentialBackoffProgressionAndRespectsMaxCap() {
        assertThat(calculator.calculateDelayMs(1, 1000L, 2.0, 10000L)).isEqualTo(1000L);
        assertThat(calculator.calculateDelayMs(2, 1000L, 2.0, 10000L)).isEqualTo(2000L);
        assertThat(calculator.calculateDelayMs(3, 1000L, 2.0, 10000L)).isEqualTo(4000L);
        assertThat(calculator.calculateDelayMs(4, 1000L, 2.0, 10000L)).isEqualTo(8000L);
        assertThat(calculator.calculateDelayMs(5, 1000L, 2.0, 10000L)).isEqualTo(10000L);
    }

    @Test
    void rejectsNonPositiveAttemptOrDelayParameters() {
        assertThatThrownBy(() -> calculator.calculateDelayMs(0, 1000L, 2.0, 5000L))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> calculator.calculateDelayMs(1, 0L, 2.0, 5000L))
            .isInstanceOf(IllegalArgumentException.class);
    }
}
