package com.surveysheet;

import java.util.Objects;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SurveySheetApplication {

  public static void main(String[] args) {
    if (args.length > 0 && args[0].equals(ValidateCommand.NAME)) {
      System.exit(ValidateCommand.run(
          Objects.requireNonNullElse(System.getenv("SURVEY_DIR"), ""),
          Objects.requireNonNullElse(System.getenv("CONFIG_FILE"), ""),
          System.out,
          System.err));
    }
    SpringApplication.run(SurveySheetApplication.class, args);
  }

}
