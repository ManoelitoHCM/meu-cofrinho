package com.meucofrinho.user;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** perfil.csv da cópia dos dados (D-183). O hash da senha nunca sai. */
@Component
class ProfileExporter implements UserDataExporter {

    private final UserService userService;

    ProfileExporter(UserService userService) {
        this.userService = userService;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        User user = userService.getById(userId);
        return List.of(new CsvFile("perfil.csv",
                List.of("nome", "e-mail", "conta criada em"),
                List.of(List.of(CsvFile.text(user.getName()), CsvFile.text(user.getEmail()),
                        CsvFile.dateTime(user.getCreatedAt())))));
    }
}
