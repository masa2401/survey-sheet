package com.surveysheet.dto.request;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PreviewSheetRequest(
    @NotBlank String version,
    @NotNull @Size(max = 10) List<@NotNull @Valid GroupRequest> groups) {
}
