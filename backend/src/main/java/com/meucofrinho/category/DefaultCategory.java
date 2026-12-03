package com.meucofrinho.category;

/**
 * Categorias sugeridas no cadastro. A pessoa marca as que quer usar e elas viram categorias
 * comuns dela (dá para renomear ou excluir depois). As cores vêm da paleta fixa do front.
 */
public enum DefaultCategory {

    SUPERMARKET("Supermercado", "#1F8A5B"),
    FOOD_DELIVERY("Alimentação (app)", "#E8892B"),
    RESTAURANT("Restaurante", "#E0533D"),
    FUEL("Gasolina", "#D9B023"),
    RIDE_HAILING("Transporte (app)", "#6B7280"),
    PHONE("Celular", "#7B4FD1"),
    INTERNET("Internet", "#2E7DD7"),
    ELECTRICITY("Energia elétrica", "#D9B023"),
    WATER("Água", "#17A2B8"),
    RENT("Aluguel", "#795548"),
    CONDO_FEE("Condomínio", "#6B7280"),
    PROPERTY_TAX("IPTU", "#795548"),
    VEHICLE_TAX("IPVA", "#E0533D"),
    // Dívidas: lançadas como conta fixa com mês de fim (ex.: empréstimo em 24x).
    LOAN("Empréstimo", "#6B7280"),
    FINANCING("Financiamento", "#2E7DD7"),
    PHARMACY("Farmácia", "#D1478A"),
    HEALTH("Saúde", "#17A2B8"),
    EDUCATION("Educação", "#2E7DD7"),
    STREAMING("Streaming", "#7B4FD1"),
    LEISURE("Lazer", "#E8892B"),
    CLOTHING("Vestuário", "#D1478A"),
    PETS("Pets", "#795548"),
    TRAVEL("Viagem", "#17A2B8");

    private final String displayName;
    private final String color;

    DefaultCategory(String displayName, String color) {
        this.displayName = displayName;
        this.color = color;
    }

    public String displayName() {
        return displayName;
    }

    public String color() {
        return color;
    }
}
