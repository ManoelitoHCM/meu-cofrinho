package com.meucofrinho.couple;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.couple.CoupleQueries.Partner;
import com.meucofrinho.couple.CoupleResponse.CoupleMonth;
import com.meucofrinho.invoice.CommitmentQueries;
import com.meucofrinho.invoice.CommitmentQueries.MonthlyCommitment;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.ConflictException;
import com.meucofrinho.shared.MoneyUtils;
import com.meucofrinho.shared.TooManyRequestsException;
import com.meucofrinho.user.UserService;

/**
 * Regras do casal. Toda leitura parte do vínculo de quem está logado: o parceiro nunca vem de um
 * parâmetro da requisição, e o total dele só é lido quando ele compartilha (D-168, D-169).
 */
@Service
class CoupleService {

    private static final Logger log = LoggerFactory.getLogger(CoupleService.class);

    static final Duration INVITE_VALIDITY = Duration.ofHours(24);

    /** O mesmo aviso para código errado, vencido ou já usado: não ajuda quem tenta adivinhar. */
    private static final String INVALID_CODE = "Código inválido ou vencido. Peça um novo para a outra pessoa.";

    /** O vínculo de quem está logado (mine) e o lado do parceiro (theirs). */
    record Pair(CoupleLink mine, CoupleLink theirs) {

        UUID userId() {
            return mine.getUserId();
        }

        UUID partnerId() {
            return mine.getPartnerId();
        }

        /** Dividir pela renda só vale quando os dois aceitaram (D-204). */
        boolean bothShareIncome() {
            return mine.isShareIncomeRatio() && theirs.isShareIncomeRatio();
        }
    }

    private final CoupleLinkRepository links;
    private final CoupleInviteRepository invites;
    private final CommitmentQueries commitments;
    private final UserService users;
    private final JoinAttemptLimiter limiter;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    CoupleService(CoupleLinkRepository links, CoupleInviteRepository invites, CommitmentQueries commitments,
            UserService users, JoinAttemptLimiter limiter, Clock clock) {
        this.links = links;
        this.invites = invites;
        this.commitments = commitments;
        this.users = users;
        this.limiter = limiter;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    CoupleResponse get(UUID userId) {
        Optional<Pair> pair = pairOf(userId);
        if (pair.isPresent()) {
            return linkedResponse(pair.get());
        }
        Instant inviteExpiresAt = invites.findById(userId)
                .filter(invite -> invite.isValidAt(clock.instant()))
                .map(CoupleInvite::getExpiresAt)
                .orElse(null);
        return CoupleResponse.unlinked(inviteExpiresAt);
    }

    /** Gera um código novo; o anterior, se havia, deixa de valer. */
    @Transactional
    CoupleInviteResponse createInvite(UUID userId) {
        requireNotLinked(userId);
        String code = InviteCode.generate(random);
        Instant expiresAt = clock.instant().plus(INVITE_VALIDITY);
        Optional<CoupleInvite> existing = invites.findById(userId);
        if (existing.isPresent()) {
            existing.get().renew(InviteCode.hash(code), expiresAt);
        } else {
            invites.save(new CoupleInvite(userId, InviteCode.hash(code), expiresAt));
        }
        return new CoupleInviteResponse(InviteCode.format(code), expiresAt);
    }

    @Transactional
    void cancelInvite(UUID userId) {
        invites.deleteById(userId);
    }

    /** Quem recebeu o código entra no casal de quem o gerou. */
    @Transactional
    CoupleResponse join(UUID userId, String rawCode) {
        if (limiter.isBlocked(userId)) {
            log.warn("Usuário {} bloqueado por tentativas de código de convite", userId);
            throw new TooManyRequestsException("Muitas tentativas com código errado. Tente de novo em 15 minutos.");
        }
        requireNotLinked(userId);

        String code = InviteCode.normalize(rawCode);
        Optional<CoupleInvite> found = code == null ? Optional.empty() : invites.findByCodeHash(InviteCode.hash(code));
        CoupleInvite invite = found.filter(candidate -> candidate.isValidAt(clock.instant()))
                .orElseThrow(() -> invalidCode(userId));
        UUID partnerId = invite.getUserId();
        if (partnerId.equals(userId)) {
            throw new BusinessRuleException("Esse código é seu. Envie para a outra pessoa digitar no app dela.");
        }
        if (links.existsById(partnerId)) {
            // Não deveria acontecer (vincular apaga os convites), mas não se entra num casal que já existe.
            throw invalidCode(userId);
        }

        CoupleLink mine = new CoupleLink(userId, partnerId);
        CoupleLink theirs = new CoupleLink(partnerId, userId);
        links.saveAll(List.of(mine, theirs));
        invites.deleteById(partnerId);
        invites.deleteById(userId);
        limiter.reset(userId);
        log.info("Casal vinculado: usuários {} e {}", partnerId, userId);
        return linkedResponse(new Pair(mine, theirs));
    }

    @Transactional
    CoupleResponse updateSharing(UUID userId, boolean share) {
        Pair pair = requirePair(userId);
        pair.mine().setShareMonthlyTotal(share);
        log.info("Usuário {} {} o total do mês", userId, share ? "passou a compartilhar" : "parou de compartilhar");
        return linkedResponse(pair);
    }

    /** Aceitar dividir pela renda vale para o acerto e para as metas de viagem, e só com os dois (D-204). */
    @Transactional
    CoupleResponse updateIncomeSplit(UUID userId, boolean share) {
        Pair pair = requirePair(userId);
        pair.mine().setShareIncomeRatio(share);
        log.info("Usuário {} {} dividir pela renda", userId, share ? "aceitou" : "deixou de aceitar");
        return linkedResponse(pair);
    }

    /** Qualquer um dos dois desfaz, e o acesso acaba na hora para os dois. Sem vínculo, nada a fazer. */
    @Transactional
    void unlink(UUID userId) {
        links.findById(userId).ifPresent(link -> {
            links.deletePair(userId, link.getPartnerId());
            log.info("Casal desfeito pelo usuário {}", userId);
        });
    }

    /** Para os outros módulos (CoupleQueries): o id e o nome do parceiro, nunca o e-mail. */
    @Transactional(readOnly = true)
    Optional<Partner> partnerOf(UUID userId) {
        return pairOf(userId).map(pair -> {
            UUID partnerId = pair.mine().getPartnerId();
            return new Partner(partnerId, users.getById(partnerId).getName());
        });
    }

    /** O vínculo de quem está logado e o lado do parceiro, que precisa apontar de volta. */
    Optional<Pair> pairOf(UUID userId) {
        return links.findById(userId).flatMap(mine -> links.findById(mine.getPartnerId())
                .filter(theirs -> theirs.getPartnerId().equals(userId))
                .map(theirs -> new Pair(mine, theirs)));
    }

    Pair requirePair(UUID userId) {
        return pairOf(userId).orElseThrow(() -> new ConflictException("Você não está vinculado a ninguém."));
    }

    private CoupleResponse linkedResponse(Pair pair) {
        UUID partnerId = pair.mine().getPartnerId();
        boolean partnerShares = pair.theirs().isShareMonthlyTotal();
        MonthlyCommitment mine = thisMonth(pair.mine().getUserId());
        // A escolha é do parceiro e vale na hora: sem compartilhar, o total dele nem é calculado.
        BigDecimal partnerTotal = partnerShares ? thisMonth(partnerId).total() : null;
        BigDecimal coupleTotal = partnerTotal == null ? null : MoneyUtils.normalize(mine.total().add(partnerTotal));
        CoupleMonth month = new CoupleMonth(mine.month().toString(), mine.total(), partnerTotal, coupleTotal);
        return CoupleResponse.linked(users.getById(partnerId).getName(), pair.mine().isShareMonthlyTotal(),
                partnerShares, pair.mine().isShareIncomeRatio(), pair.theirs().isShareIncomeRatio(), month);
    }

    private MonthlyCommitment thisMonth(UUID userId) {
        return commitments.byMonth(userId, 1).getFirst();
    }

    private void requireNotLinked(UUID userId) {
        if (links.existsById(userId)) {
            throw new ConflictException("Você já está vinculado a alguém. Desfaça o vínculo atual antes.");
        }
    }

    private BusinessRuleException invalidCode(UUID userId) {
        limiter.recordFailure(userId);
        return new BusinessRuleException(INVALID_CODE);
    }
}
