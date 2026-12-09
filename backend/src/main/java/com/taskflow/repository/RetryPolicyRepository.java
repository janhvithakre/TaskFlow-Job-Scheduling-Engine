package com.taskflow.repository;

import com.taskflow.model.RetryPolicy;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RetryPolicyRepository extends JpaRepository<RetryPolicy, String> {
    Optional<RetryPolicy> findByDefaultPolicyTrue();
    Optional<RetryPolicy> findByName(String name);
}
