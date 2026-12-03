package com.meucofrinho;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/**
 * Cada pacote direto em com.meucofrinho (shared, user, card...) é um módulo.
 * O verify() falha se um módulo usar algo de dentro de um subpacote de outro
 * ou se houver dependência circular entre módulos. É a "cerca" da arquitetura.
 */
class ModularityTest {

    @Test
    void shouldRespectModuleBoundaries() {
        ApplicationModules modules = ApplicationModules.of(MeuCofrinhoApplication.class);
        modules.forEach(System.out::println);
        modules.verify();
    }
}
