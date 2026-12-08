package com.meucofrinho.category;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "categories")
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String name;

    /** Cor em hexadecimal (#RRGGBB) para os gráficos do front. Opcional. */
    @Column(length = 7)
    private String color;

    /** Categoria dividida com o parceiro: o total do mês entra no acerto do casal (D-203). */
    @Column(nullable = false)
    private boolean sharedWithCouple;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected Category() {
    }

    Category(UUID userId, String name, String color) {
        this.userId = userId;
        update(name, color);
    }

    void update(String name, String color) {
        this.name = name.trim();
        this.color = color == null ? null : color.toUpperCase();
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getName() {
        return name;
    }

    public String getColor() {
        return color;
    }

    public boolean isSharedWithCouple() {
        return sharedWithCouple;
    }

    void setSharedWithCouple(boolean sharedWithCouple) {
        this.sharedWithCouple = sharedWithCouple;
    }
}
