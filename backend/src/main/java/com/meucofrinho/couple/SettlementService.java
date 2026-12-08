package com.meucofrinho.couple;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.category.CategoryService;
import com.meucofrinho.couple.CoupleService.Pair;
import com.meucofrinho.couple.SettlementCalculator.Split;
import com.meucofrinho.couple.SettlementResponse.SettlementCategory;
import com.meucofrinho.invoice.MonthQueries;
import com.meucofrinho.invoice.MonthQueries.CategoryMonth;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.DateBounds;
import com.meucofrinho.shared.MoneyUtils;
import com.meucofrinho.shared.MonthlyIncome;
import com.meucofrinho.user.UserService;

/**
 * Acerto de contas do casal (D-203) e a divisão pela renda (D-204). O que cada um pagou é o total do
 * mês nas categorias que ele mesmo marcou como "do casal", com a regra de mês da projeção: as faturas
 * que fecham no mês e as contas fora do cartão.
 */
@Service
class SettlementService {

    private final CoupleService couples;
    private final CategoryService categories;
    private final MonthQueries months;
    private final MonthlyIncome incomes;
    private final UserService users;
    private final Clock clock;

    SettlementService(CoupleService couples, CategoryService categories, MonthQueries months, MonthlyIncome incomes,
            UserService users, Clock clock) {
        this.couples = couples;
        this.categories = categories;
        this.months = months;
        this.incomes = incomes;
        this.users = users;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    SettlementResponse settlement(UUID userId, YearMonth requested) {
        YearMonth month = requested == null ? YearMonth.now(clock) : requested;
        DateBounds.requireValid(month, "Mês inválido.");
        if (month.isAfter(YearMonth.now(clock))) {
            throw new BusinessRuleException("O acerto é de um mês que já começou.");
        }
        Pair pair = couples.requirePair(userId);
        UUID partnerId = pair.partnerId();

        List<SettlementCategory> mine = paidIn(userId, month);
        BigDecimal myPaid = sum(mine);
        // O do parceiro é lido só no total: as categorias dele não saem daqui.
        List<SettlementCategory> theirs = paidIn(partnerId, month);
        boolean partnerChose = !theirs.isEmpty();
        BigDecimal partnerPaid = partnerChose ? sum(theirs) : null;

        boolean agreed = pair.bothShareIncome();
        Optional<BigDecimal> incomeShare = agreed ? shareOf(pair, month) : Optional.empty();

        BigDecimal mySharePercent = null;
        Split split = null;
        if (!mine.isEmpty() && partnerChose) {
            BigDecimal myShare = incomeShare.orElse(SettlementCalculator.HALF);
            mySharePercent = SettlementCalculator.percent(myShare);
            split = SettlementCalculator.split(userId, myPaid, partnerId, partnerPaid, myShare);
        }

        return new SettlementResponse(
                month.toString(),
                users.getById(partnerId).getName(),
                !mine.isEmpty(),
                partnerChose,
                myPaid,
                mine,
                partnerPaid,
                agreed,
                incomeShare.isPresent(),
                mySharePercent,
                split == null ? null : split.myPart(),
                split == null ? null : split.partnerPart(),
                split == null ? null : split.balance());
    }

    /**
     * A fração da renda de quem pergunta no mês, para as metas de viagem do casal (CoupleQueries). Vazio sem
     * vínculo, sem o aceite dos dois ou sem renda de um deles: aí a divisão é meio a meio.
     */
    @Transactional(readOnly = true)
    Optional<BigDecimal> incomeShareOf(UUID userId, YearMonth month) {
        return couples.pairOf(userId)
                .filter(Pair::bothShareIncome)
                .flatMap(pair -> shareOf(pair, month));
    }

    private Optional<BigDecimal> shareOf(Pair pair, YearMonth month) {
        return SettlementCalculator.incomeShare(pair.userId(), incomes.netIncome(pair.userId(), month),
                pair.partnerId(), incomes.netIncome(pair.partnerId(), month));
    }

    /** As categorias "do casal" da pessoa, com o total do mês (zero se nada caiu nela), da maior para a menor. */
    private List<SettlementCategory> paidIn(UUID userId, YearMonth month) {
        Map<UUID, String> chosen = categories.coupleCategories(userId);
        if (chosen.isEmpty()) {
            return List.of();
        }
        Map<UUID, BigDecimal> totals = months.categories(userId, month).stream()
                .filter(category -> category.categoryId() != null)
                .collect(Collectors.toMap(CategoryMonth::categoryId, CategoryMonth::total));
        return chosen.entrySet().stream()
                .map(entry -> new SettlementCategory(entry.getKey(), entry.getValue(),
                        MoneyUtils.normalize(totals.getOrDefault(entry.getKey(), BigDecimal.ZERO))))
                .sorted(Comparator.comparing(SettlementCategory::total).reversed()
                        .thenComparing(SettlementCategory::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private static BigDecimal sum(List<SettlementCategory> paid) {
        return MoneyUtils.normalize(paid.stream()
                .map(SettlementCategory::total)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
