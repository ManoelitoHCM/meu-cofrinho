package com.meucofrinho.category;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.shared.CsvFile;
import com.meucofrinho.shared.UserDataExporter;

/** categorias.csv da cópia dos dados (D-183). */
@Component
class CategoryExporter implements UserDataExporter {

    private final CategoryRepository categoryRepository;

    CategoryExporter(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @Override
    public List<CsvFile> export(UUID userId) {
        List<List<String>> rows = categoryRepository.findAllByUserIdOrderByName(userId).stream()
                .map(category -> List.of(CsvFile.text(category.getName()), CsvFile.text(category.getColor()),
                        CsvFile.yesNo(category.isSharedWithCouple())))
                .toList();
        return List.of(new CsvFile("categorias.csv", List.of("nome", "cor", "do casal"), rows));
    }
}
