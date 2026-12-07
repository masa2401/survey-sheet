package com.surveysheet.dto.response;

import java.util.UUID;

public record DownloadSheetResponse(UUID id, String downloadUrl) {
}
