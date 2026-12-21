package com.surveysheet.dto.response;

/** status は ready・generating・failed のどれか */
public record PdfStatusResponse(String status) {
}
