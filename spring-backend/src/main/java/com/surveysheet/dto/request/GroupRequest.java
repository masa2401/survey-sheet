package com.surveysheet.dto.request;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** 回答のうち、1つのグループの分。件数の上限は、定義のスキーマの上限に合わせる */
public record GroupRequest(
    @NotBlank String id,
    @NotNull @Size(max = 30) List<@NotNull @Valid Question> questions) {

  public record Question(
      @NotNull Integer id,
      @NotNull @Size(max = 20) List<@NotNull @Valid Item> items) {
  }

  public record Item(
      @NotNull Integer id,
      @NotNull @Min(1) @Max(5) Integer value) {
  }
}
