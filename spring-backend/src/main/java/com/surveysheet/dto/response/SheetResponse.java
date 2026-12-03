package com.surveysheet.dto.response;

import java.util.List;

import com.surveysheet.service.sheet.Answer;

public record SheetResponse(String userName, List<Answer.Group> groups) {
}
