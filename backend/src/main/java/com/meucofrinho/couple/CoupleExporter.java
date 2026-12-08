package com.meucofrinho.couple;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;
import com.meucofrinho.user.UserService;

/** casal.csv da cópia dos dados (D-183): só o vínculo e o que a pessoa escolheu mostrar. */
@Component
class CoupleExporter implements UserDataExporter {

    private final CoupleLinkRepository linkRepository;
    private final UserService users;

    CoupleExporter(CoupleLinkRepository linkRepository, UserService users) {
        this.linkRepository = linkRepository;
        this.users = users;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        List<List<String>> rows = linkRepository.findById(userId)
                .map(link -> List.of(List.of(
                        CsvFile.text(users.getById(link.getPartnerId()).getName()),
                        CsvFile.dateTime(link.getCreatedAt()),
                        CsvFile.yesNo(link.isShareMonthlyTotal()),
                        CsvFile.yesNo(link.isShareIncomeRatio()))))
                .orElse(List.of());
        return List.of(new CsvFile("casal.csv",
                List.of("com quem", "desde", "mostro meu total do mês", "aceito dividir pela renda"), rows));
    }
}
