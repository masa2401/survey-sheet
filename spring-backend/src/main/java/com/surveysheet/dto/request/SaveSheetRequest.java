package com.surveysheet.dto.request;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** 名前の文字数の上限は起動時の設定で決まるため、SheetService で確かめる */
public record SaveSheetRequest(
    @NotNull UUID idempotencyKey,
    @NotBlank String version,
    @NotBlank String userName,
    @NotNull @Size(max = 10) List<@NotNull @Valid GroupRequest> groups) {
}
