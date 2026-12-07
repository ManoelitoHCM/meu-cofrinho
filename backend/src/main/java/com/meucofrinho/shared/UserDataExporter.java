package com.meucofrinho.shared;

import java.util.List;
import java.util.UUID;

/**
 * Uma parte da cópia dos dados da pessoa (LGPD, art. 18, D-183). Cada módulo exporta só o que é dele,
 * com os próprios repositórios; o módulo auth junta todas as partes num ZIP. Assim nenhum módulo
 * precisa ler as tabelas dos outros.
 *
 * Módulo novo que guarda dados da pessoa? Crie um @Component que implementa esta interface.
 */
public interface UserDataExporter {

    List<CsvFile> export(UUID userId);
}
