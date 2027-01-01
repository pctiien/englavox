package com.ielts.speaking.shared.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.BucketAlreadyOwnedByYouException;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;

import java.net.URI;

@Configuration
public class S3Config {

    @Value("${app.s3.endpoint-url}")
    private String endpointUrl;

    @Value("${app.s3.access-key}")
    private String accessKey;

    @Value("${app.s3.secret-key}")
    private String secretKey;

    @Value("${app.s3.region}")
    private String region;

    @Value("${app.s3.bucket-name}")
    private String bucketName;

    @Bean
    public S3Client s3Client() {
        return S3Client.builder()
                .endpointOverride(URI.create(endpointUrl))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey, secretKey)))
                .region(Region.of(region))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(true)
                        .build())
                .build();
    }

    /**
     * Ensures the audio bucket exists when the application starts, so the stack
     * works without a separate mc client container (the official minio/mc image
     * is no longer published on Docker Hub).
     */
    @Bean
    public ApplicationRunner s3BucketInitializer(S3Client s3Client) {
        return args -> {
            Logger log = LoggerFactory.getLogger(S3Config.class);
            try {
                s3Client.headBucket(b -> b.bucket(bucketName));
            } catch (NoSuchBucketException e) {
                log.info("Creating S3 bucket '{}' on startup.", bucketName);
                try {
                    s3Client.createBucket(CreateBucketRequest.builder().bucket(bucketName).build());
                } catch (BucketAlreadyOwnedByYouException | software.amazon.awssdk.services.s3.model.BucketAlreadyExistsException ignored) {
                    log.debug("Bucket '{}' already exists.", bucketName);
                }
            } catch (Exception e) {
                log.warn("Could not verify/create S3 bucket '{}': {}", bucketName, e.getMessage());
            }
        };
    }
}
