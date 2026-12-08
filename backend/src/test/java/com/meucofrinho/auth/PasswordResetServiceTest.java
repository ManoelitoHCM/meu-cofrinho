package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.Clock;
import java.time.Duration;

import org.junit.jupiter.api.Test;

import com.meucofrinho.user.UserService;

class PasswordResetServiceTest {

    @Test
    void shouldRefuseWithoutAnEmailServiceAndWithoutLookingUpTheAccount() {
        UserService users = mock(UserService.class);
        PasswordResetService service = new PasswordResetService(mock(PasswordResetTokenRepository.class),
                new DisabledPasswordResetMailer(), users, mock(Sessions.class), mock(LoginAttemptLimiter.class),
                new PasswordResetProperties("https://site", Duration.ofMinutes(30), ""), Clock.systemUTC());

        assertThatThrownBy(() -> service.request("ana@teste.com"))
                .isInstanceOf(PasswordResetUnavailableException.class);
        verifyNoInteractions(users);
    }
}
