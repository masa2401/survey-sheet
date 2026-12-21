package com.surveysheet.dto.response;

import java.util.List;

import com.surveysheet.service.sheet.Answer;

public record PreviewSheetResponse(List<Answer.Group> groups) {
}
