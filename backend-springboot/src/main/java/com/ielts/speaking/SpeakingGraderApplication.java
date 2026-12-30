package com.ielts.speaking;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SpeakingGraderApplication {

    public static void main(String[] args) {
        SpringApplication.run(SpeakingGraderApplication.class, args);
    }
}
