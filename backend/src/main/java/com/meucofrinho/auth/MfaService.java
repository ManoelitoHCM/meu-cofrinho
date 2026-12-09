package com.meucofrinho.auth;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.OptionalLong;
import java.util.UUID;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.auth.MfaDtos.MfaEnableResponse;
import com.meucofrinho.auth.MfaDtos.MfaSetupResponse;
import com.meucofrinho.auth.MfaDtos.MfaStatusResponse;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.Hashes;
import com.meucofrinho.user.UserService;

/**
 * Verificação em duas etapas (MFA) com app autenticador. Opcional, cada pessoa liga a sua.
 *
 * Ativação em dois passos: setup gera o segredo (ainda desligado) e enable liga, mas só depois
 * de a pessoa provar com um código que o app ficou configurado. Sem isso, um QR code mal lido
 * trancaria a pessoa fora da própria conta.
 *
 * O setup pede a senha: sem ela, quem roubasse um access token ligaria o MFA com o app dele e
 * trancaria a dona fora da conta (D-173). Ligar e desligar encerram as outras sessões (D-174).
 */
@Service
class MfaService {

    private static final Logger log = LoggerFactory.getLogger(MfaService.class);

    static final int RECOVERY_CODE_COUNT = 10;
    /** 160 bits, o tamanho recomendado pela RFC 4226 para o segredo do HMAC-SHA1. */
    private static final int SECRET_BYTES = 20;
    /** Aceita também o código anterior e o seguinte: tolera o relógio do celular até 30 s fora. */
    private static final int ALLOWED_DRIFT_STEPS = 1;
    private static final Pattern TOTP_CODE = Pattern.compile("\\d{" + Totp.DIGITS + "}");
    /** Sem i, l, o, 0 e 1, que se confundem na hora de digitar. */
    private static final String RECOVERY_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final int RECOVERY_GROUPS = 3;
    private static final int RECOVERY_GROUP_LENGTH = 4;

    private final MfaSettingsRepository settingsRepository;
    private final MfaRecoveryCodeRepository recoveryCodeRepository;
    private final MfaSecretEncryptor encryptor;
    private final MfaProperties properties;
    private final UserService userService;
    private final PasswordConfirmation passwordConfirmation;
    private final Sessions sessions;
    private final Clock clock;
    private final SecureRandom secureRandom = new SecureRandom();

    MfaService(MfaSettingsRepository settingsRepository, MfaRecoveryCodeRepository recoveryCodeRepository,
            MfaSecretEncryptor encryptor, MfaProperties properties, UserService userService,
            PasswordConfirmation passwordConfirmation, Sessions sessions, Clock clock) {
        this.settingsRepository = settingsRepository;
        this.recoveryCodeRepository = recoveryCodeRepository;
        this.encryptor = encryptor;
        this.properties = properties;
        this.userService = userService;
        this.passwordConfirmation = passwordConfirmation;
        this.sessions = sessions;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    MfaStatusResponse status(UUID userId) {
        boolean enabled = isEnabled(userId);
        long codesLeft = enabled ? recoveryCodeRepository.countByUserIdAndUsedAtIsNull(userId) : 0;
        return new MfaStatusResponse(enabled, (int) codesLeft);
    }

    @Transactional(readOnly = true)
    boolean isEnabled(UUID userId) {
        return settingsRepository.findById(userId).map(MfaSettings::isEnabled).orElse(false);
    }

    /**
     * Confere a senha e gera um segredo novo. Chamar de novo antes de confirmar troca o segredo
     * (o QR antigo deixa de valer).
     */
    @Transactional
    MfaSetupResponse setup(UUID userId, String password) {
        passwordConfirmation.confirm(userId, password);
        MfaSettings settings = settingsRepository.findById(userId).orElse(null);
        if (settings != null && settings.isEnabled()) {
            throw new ConflictException("A verificação em duas etapas já está ativada.");
        }

        byte[] secret = new byte[SECRET_BYTES];
        secureRandom.nextBytes(secret);
        String encrypted = encryptor.encrypt(secret);
        if (settings == null) {
            settingsRepository.save(new MfaSettings(userId, encrypted));
        } else {
            settings.replaceSecret(encrypted);
        }

        String base32Secret = Totp.base32(secret);
        String email = userService.getById(userId).getEmail();
        return new MfaSetupResponse(base32Secret, otpauthUri(email, base32Secret));
    }

    /**
     * Confere o primeiro código, liga o MFA, encerra as outras sessões e devolve os códigos de
     * recuperação (só desta vez).
     */
    @Transactional
    MfaEnableResponse enable(UUID userId, String code, String currentSessionId) {
        MfaSettings settings = settingsRepository.findById(userId)
                .filter(current -> !current.isEnabled())
                .orElseThrow(() -> new BusinessRuleException("Não há ativação em andamento. Comece de novo."));

        OptionalLong step = matchingStep(settings, code);
        if (step.isEmpty() || !settings.markStepUsed(step.getAsLong())) {
            throw new BusinessRuleException(
                    "Código inválido. Confira se o horário do celular está automático e tente de novo.");
        }

        settings.enable(clock.instant());
        List<String> recoveryCodes = replaceRecoveryCodes(userId);
        sessions.endOthers(userId, currentSessionId);
        log.info("MFA ativado para o usuário {}", userId);
        return new MfaEnableResponse(recoveryCodes);
    }

    @Transactional
    void disable(UUID userId, String password, String currentSessionId) {
        passwordConfirmation.confirm(userId, password);
        recoveryCodeRepository.deleteAllByUserId(userId);
        settingsRepository.deleteById(userId);
        sessions.endOthers(userId, currentSessionId);
        log.info("MFA desativado para o usuário {}", userId);
    }

    /** Segundo passo do login: aceita o código de 6 dígitos do app ou um código de recuperação. */
    @Transactional
    boolean verifyLoginCode(UUID userId, String code) {
        MfaSettings settings = settingsRepository.findById(userId).filter(MfaSettings::isEnabled).orElse(null);
        if (settings == null || code == null) {
            return false;
        }
        String typed = code.strip();
        if (!TOTP_CODE.matcher(typed).matches()) {
            return useRecoveryCode(userId, typed);
        }
        // O banco decide quem usou primeiro: dois logins simultâneos com o mesmo código não passam (D-231).
        OptionalLong step = matchingStep(settings, typed);
        return step.isPresent() && settingsRepository.markStepUsed(userId, step.getAsLong()) == 1;
    }

    /** O passo de tempo em que este código vale, se valer em algum dos aceitos. */
    private OptionalLong matchingStep(MfaSettings settings, String code) {
        byte[] secret = encryptor.decrypt(settings.getSecretEncrypted());
        long currentStep = Totp.stepAt(clock.instant());
        for (long step = currentStep - ALLOWED_DRIFT_STEPS; step <= currentStep + ALLOWED_DRIFT_STEPS; step++) {
            // isEqual compara em tempo constante: o tempo de resposta não revela quantos dígitos bateram.
            if (MessageDigest.isEqual(Totp.code(secret, step).getBytes(StandardCharsets.US_ASCII),
                    code.getBytes(StandardCharsets.US_ASCII))) {
                return OptionalLong.of(step);
            }
        }
        return OptionalLong.empty();
    }

    private boolean useRecoveryCode(UUID userId, String code) {
        String hash = Hashes.sha256Hex(normalizeRecoveryCode(code));
        if (recoveryCodeRepository.markUsed(userId, hash, clock.instant()) == 0) {
            return false;
        }
        log.info("Código de recuperação do MFA usado pelo usuário {}", userId);
        return true;
    }

    private List<String> replaceRecoveryCodes(UUID userId) {
        recoveryCodeRepository.deleteAllByUserId(userId);
        List<String> codes = new ArrayList<>();
        for (int i = 0; i < RECOVERY_CODE_COUNT; i++) {
            String code = newRecoveryCode();
            recoveryCodeRepository.save(new MfaRecoveryCode(userId, Hashes.sha256Hex(normalizeRecoveryCode(code))));
            codes.add(code);
        }
        return codes;
    }

    /** 12 caracteres em 3 grupos (ex.: k7m2-pq9x-4hdn): cerca de 59 bits, impossível de adivinhar. */
    private String newRecoveryCode() {
        StringBuilder code = new StringBuilder();
        for (int group = 0; group < RECOVERY_GROUPS; group++) {
            if (group > 0) {
                code.append('-');
            }
            for (int i = 0; i < RECOVERY_GROUP_LENGTH; i++) {
                code.append(RECOVERY_ALPHABET.charAt(secureRandom.nextInt(RECOVERY_ALPHABET.length())));
            }
        }
        return code.toString();
    }

    /** Aceita o código com ou sem hífens, em maiúsculas ou minúsculas. */
    private static String normalizeRecoveryCode(String code) {
        return code.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    /** Formato da "Key Uri" dos apps autenticadores: otpauth://totp/Emissor:conta?secret=...&issuer=... */
    private String otpauthUri(String email, String base32Secret) {
        String issuer = encode(properties.issuer());
        return "otpauth://totp/" + issuer + ":" + encode(email)
                + "?secret=" + base32Secret
                + "&issuer=" + issuer
                + "&algorithm=SHA1&digits=" + Totp.DIGITS + "&period=" + Totp.PERIOD_SECONDS;
    }

    /** URLEncoder é feito para formulários e troca espaço por "+"; na URI o certo é "%20". */
    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
