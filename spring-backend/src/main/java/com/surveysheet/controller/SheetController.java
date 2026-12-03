package com.surveysheet.controller;

import java.util.Collections;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.surveysheet.dto.request.PreviewSheetRequest;
import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.dto.response.PreviewSheetResponse;
import com.surveysheet.dto.response.ShareSheetResponse;
import com.surveysheet.dto.response.SheetResponse;
import com.surveysheet.entity.Sheet;
import com.surveysheet.service.PublicUrl;
import com.surveysheet.service.SheetService;
import com.surveysheet.service.TrustedProxies;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/sheets")
@RequiredArgsConstructor
public class SheetController {
  private final SheetService sheetService;
  private final TrustedProxies trustedProxies;
  private final PublicUrl publicUrl;

  @PostMapping("/preview")
  public PreviewSheetResponse preview(@RequestBody @Valid PreviewSheetRequest request) {
    return new PreviewSheetResponse(sheetService.assemble(request.version(), request.groups()).groups());
  }

  @PostMapping("/share")
  public ShareSheetResponse share(@RequestBody @Valid SaveSheetRequest request, HttpServletRequest http) {
    Sheet sheet = sheetService.save(request, clientAddress(http));
    return new ShareSheetResponse(sheet.getId(), publicUrl.share(sheet.getId()));
  }

  @GetMapping("/{id}")
  public SheetResponse find(@PathVariable UUID id) {
    Sheet sheet = sheetService.findActiveSheet(id);
    return new SheetResponse(sheet.getUserName(), sheet.getAnswer().groups());
  }

  private String clientAddress(HttpServletRequest http) {
    return trustedProxies.clientAddress(http.getRemoteAddr(),
        Collections.list(http.getHeaders("X-Forwarded-For")));
  }
}
