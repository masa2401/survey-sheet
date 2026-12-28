package com.surveysheet.service.pdf;

/** ページを開いて PDF にする描画役。描画できない場合は例外を投げる */
public interface PdfRenderer {

  byte[] render(String pageUrl);
}
