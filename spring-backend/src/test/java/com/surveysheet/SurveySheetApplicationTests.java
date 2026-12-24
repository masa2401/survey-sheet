package com.surveysheet;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest(properties = { "survey.dir=../surveys/skill-sheet", "app.config-file=../config.json",
    "app.public-url=http://localhost:5173", "app.gotenberg-url=http://gotenberg:3000" })
@Import(TestcontainersConfiguration.class)
class SurveySheetApplicationTests {

  @Test
  void contextLoads() {
  }

}
