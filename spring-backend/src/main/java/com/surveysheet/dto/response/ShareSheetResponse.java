package com.surveysheet.dto.response;

import java.util.UUID;

public record ShareSheetResponse(UUID id, String shareUrl) {
}
