package com.meucofrinho.auth;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

interface MfaSettingsRepository extends JpaRepository<MfaSettings, UUID> {
}
