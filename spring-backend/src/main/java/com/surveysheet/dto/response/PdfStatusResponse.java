package com.surveysheet.dto.response;

/** status は ready・generating・failed のいずれか */
public record PdfStatusResponse(String status) {
}
