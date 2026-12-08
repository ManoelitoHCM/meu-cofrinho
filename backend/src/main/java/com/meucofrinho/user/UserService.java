package com.meucofrinho.user;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.ResourceNotFoundException;

/** API pública do módulo user. */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    /**
     * Hash de uma senha qualquer, usado quando o e-mail não existe. Assim o login
     * demora o mesmo tempo com e-mail certo ou errado, e ninguém descobre quais
     * e-mails estão cadastrados medindo o tempo de resposta.
     */
    private final String dummyPasswordHash;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.dummyPasswordHash = passwordEncoder.encode("timing-attack-protection");
    }

    @Transactional
    public User register(String name, String email, String rawPassword) {
        String normalizedEmail = normalizeEmail(email);
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException("E-mail já cadastrado.");
        }

        User user = new User(name.trim(), normalizedEmail, passwordEncoder.encode(rawPassword));
        try {
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            // Dois cadastros simultâneos com o mesmo e-mail: o índice único do banco barra o segundo.
            throw new ConflictException("E-mail já cadastrado.");
        }
    }

    /** Devolve o usuário se e-mail e senha conferem; vazio em qualquer outro caso, sem dizer qual falhou. */
    @Transactional(readOnly = true)
    public Optional<User> authenticate(String email, String rawPassword) {
        Optional<User> user = userRepository.findByEmail(normalizeEmail(email));
        String hash = user.map(User::getPasswordHash).orElse(dummyPasswordHash);
        boolean matches = passwordEncoder.matches(rawPassword, hash);
        return matches ? user : Optional.empty();
    }

    @Transactional(readOnly = true)
    public User getById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
    }

    /** Confere a senha de quem já está logado (ex.: antes de excluir a conta). */
    @Transactional(readOnly = true)
    public boolean checkPassword(UUID id, String rawPassword) {
        return passwordEncoder.matches(rawPassword, getById(id).getPasswordHash());
    }

    /** Sem save(): a entidade está gerenciada pelo JPA e a mudança vai para o banco no commit. */
    @Transactional
    public User changeName(UUID id, String name) {
        User user = getById(id);
        user.rename(name.trim());
        return user;
    }

    /**
     * Troca o e-mail de login. Quem chama confere a senha antes (módulo auth).
     * O flush faz o índice único do banco barrar aqui dois pedidos simultâneos com o mesmo e-mail.
     */
    @Transactional
    public User changeEmail(UUID id, String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = getById(id);
        if (normalizedEmail.equals(user.getEmail())) {
            return user;
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException("E-mail já cadastrado.");
        }
        user.changeEmail(normalizedEmail);
        try {
            userRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("E-mail já cadastrado.");
        }
        return user;
    }

    /** Para a recuperação de senha (módulo auth): o usuário do e-mail, se existir. */
    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(normalizeEmail(email));
    }

    /** Grava o hash da senha nova. Quem chama confere a senha atual antes (módulo auth). */
    @Transactional
    public void changePassword(UUID id, String rawPassword) {
        getById(id).changePasswordHash(passwordEncoder.encode(rawPassword));
    }

    /**
     * Apaga o usuário. O banco apaga junto tudo o que é dele: as tabelas que apontam para users
     * têm ON DELETE CASCADE. Os outros módulos não precisam ser avisados.
     */
    @Transactional
    public void delete(UUID id) {
        userRepository.deleteById(id);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
