package com.taskflow.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.test.context.support.WithAnonymousUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
@WithMockUser(username = "integration-admin", roles = "ADMIN")
class JobControllerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @Test
    @WithAnonymousUser
    void rejectsUnauthenticatedMutatingRequestAndAllowsPublicHealthRead() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/jobs")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "Unauthorized Job",
                      "jobType": "REPORT_GENERATION",
                      "priority": "LOW"
                    }
                    """))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void healthMetricsAndWorkersEndpointsRespondWithStructuredJson() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.maxWorkers").isNumber());

        mockMvc.perform(get("/api/metrics"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalJobs").isNumber())
            .andExpect(jsonPath("$.maxWorkerThreads").isNumber());

        mockMvc.perform(get("/api/workers"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());
    }

    @Test
    void rejectsInvalidJobInputWithStructured400ValidationResponse() throws Exception {
        String invalidPayload = """
            {
              "name": "A",
              "jobType": "REPORT_GENERATION",
              "priority": "HIGH",
              "maxRetries": 99
            }
            """;

        mockMvc.perform(post("/api/jobs")
                .contentType(MediaType.APPLICATION_JSON)
                .content(invalidPayload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"))
            .andExpect(jsonPath("$.validationErrors.name").exists())
            .andExpect(jsonPath("$.validationErrors.maxRetries").exists());
    }

    @Test
    void createsScheduledJobCancelsItAndReturns404ForMissingId() throws Exception {
        String futureIso = Instant.now().plusSeconds(300).toString();
        String payload = """
            {
              "name": "Scheduled Integration Verification",
              "description": "Tests creation, lookup, cancellation, and retry via REST.",
              "jobType": "FILE_VALIDATION",
              "priority": "HIGH",
              "scheduledAt": "%s",
              "maxRetries": 2,
              "retryDelayMs": 1000,
              "timeoutMs": 10000
            }
            """.formatted(futureIso);

        MvcResult created = mockMvc.perform(post("/api/jobs")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("SCHEDULED"))
            .andReturn();

        JsonNode node = objectMapper.readTree(created.getResponse().getContentAsString());
        String jobId = node.get("id").asText();

        mockMvc.perform(get("/api/jobs/" + jobId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Scheduled Integration Verification"));

        mockMvc.perform(post("/api/jobs/" + jobId + "/cancel"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));

        mockMvc.perform(get("/api/jobs/" + jobId + "/executions"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());

        mockMvc.perform(get("/api/jobs/non-existent-id"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.error").value("JOB_NOT_FOUND"));
    }

    @Test
    void demoSeedEndpointCreatesDeterministicScenarioJobs() throws Exception {
        mockMvc.perform(post("/api/demo/seed")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"scenario":"ecommerce-orders"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.length()").value(5));
    }

    @Test
    void dispatchesImmediatelyCreatedJobOnlyAfterPersistenceAndListsExecutions() throws Exception {
        String payload = """
            {
              "name": "Commit Before Dispatch Check",
              "jobType": "SYSTEM_HEALTH_CHECK",
              "priority": "CRITICAL",
              "maxRetries": 0,
              "timeoutMs": 5000
            }
            """;

        MvcResult created = mockMvc.perform(post("/api/jobs")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("QUEUED"))
            .andReturn();

        JsonNode node = objectMapper.readTree(created.getResponse().getContentAsString());
        String jobId = node.get("id").asText();
        assertThat(jobId).hasSize(36);

        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(8);
        String finalStatus = "QUEUED";
        while (System.nanoTime() < deadline && !"COMPLETED".equals(finalStatus)) {
            MvcResult result = mockMvc.perform(get("/api/jobs/" + jobId))
                .andExpect(status().isOk())
                .andReturn();
            finalStatus = objectMapper.readTree(result.getResponse().getContentAsString())
                .get("status").asText();
            if (!"COMPLETED".equals(finalStatus)) {
                Thread.sleep(100L);
            }
        }
        assertThat(finalStatus).isEqualTo("COMPLETED");

        mockMvc.perform(get("/api/jobs/" + jobId + "/executions"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].status").value("SUCCESS"));
        mockMvc.perform(get("/api/executions?size=10"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[0].jobId").value(jobId));
    }

    @Test
    void rejectsNamesThatBecomeTooShortAfterTrimming() throws Exception {
        mockMvc.perform(post("/api/jobs")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "  a ",
                      "jobType": "REPORT_GENERATION",
                      "priority": "LOW"
                    }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").value("INVALID_ARGUMENT"));
    }
}
