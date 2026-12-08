package com.surveysheet.exception;

import java.net.URI;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import lombok.extern.slf4j.Slf4j;

/** フロントが動きを変えるエラーには type を付ける。それ以外は about:blank のまま */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {
  private static final URI VERSION_MISMATCH = URI.create("/problems/version-mismatch");
  private static final URI IDEMPOTENCY_KEY_CONFLICT = URI.create("/problems/idempotency-key-conflict");
  private static final URI SHEET_EXPIRED = URI.create("/problems/sheet-expired");
  private static final URI SHEET_NOT_FOUND = URI.create("/problems/sheet-not-found");
  private static final URI PDF_NOT_READY = URI.create("/problems/pdf-not-ready");
  private static final URI RATE_LIMITED = URI.create("/problems/rate-limited");

  @ExceptionHandler(VersionMismatchException.class)
  public ResponseEntity<ProblemDetail> handleVersionMismatch(VersionMismatchException e) {
    return problem(HttpStatus.CONFLICT, VERSION_MISMATCH, e.getMessage());
  }

  @ExceptionHandler(IdempotencyKeyConflictException.class)
  public ResponseEntity<ProblemDetail> handleIdempotencyKeyConflict(IdempotencyKeyConflictException e) {
    return problem(HttpStatus.UNPROCESSABLE_CONTENT, IDEMPOTENCY_KEY_CONFLICT, e.getMessage());
  }

  @ExceptionHandler(SheetExpiredException.class)
  public ResponseEntity<ProblemDetail> handleExpired(SheetExpiredException e) {
    ResponseEntity<ProblemDetail> response = problem(HttpStatus.GONE, SHEET_EXPIRED, e.getMessage());
    response.getBody().setProperty("expiryDays", e.getExpiryDays());
    return response;
  }

  @ExceptionHandler(SheetNotFoundException.class)
  public ResponseEntity<ProblemDetail> handleNotFound(SheetNotFoundException e) {
    return problem(HttpStatus.NOT_FOUND, SHEET_NOT_FOUND, e.getMessage());
  }

  @ExceptionHandler(PdfNotReadyException.class)
  public ResponseEntity<ProblemDetail> handlePdfNotReady(PdfNotReadyException e) {
    return problem(HttpStatus.NOT_FOUND, PDF_NOT_READY, e.getMessage());
  }

  @ExceptionHandler(TooManyRequestsException.class)
  public ResponseEntity<ProblemDetail> handleTooManyRequests(TooManyRequestsException e) {
    ProblemDetail body = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
    body.setType(RATE_LIMITED);
    body.setProperty("retryAfterSeconds", e.getRetryAfterSeconds());
    return ResponseEntity
        .status(HttpStatus.TOO_MANY_REQUESTS)
        .header("Retry-After", String.valueOf(e.getRetryAfterSeconds()))
        .body(body);
  }

  @ExceptionHandler(InvalidRequestException.class)
  public ResponseEntity<ProblemDetail> handleInvalidRequest(InvalidRequestException e) {
    return problem(HttpStatus.BAD_REQUEST, null, e.getMessage());
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ProblemDetail> handleValidation(MethodArgumentNotValidException e) {
    String message = e.getBindingResult()
        .getFieldErrors()
        .stream()
        .map(err -> err.getField() + ": " + err.getDefaultMessage())
        .collect(Collectors.joining(", "));
    return problem(HttpStatus.BAD_REQUEST, null, message);
  }

  // シートの ID が UUID の形でない場合（共有 URL が途中で切れたときなど）も、シートが無いものとして扱う
  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  public ResponseEntity<ProblemDetail> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
    if (e.getParameter().hasParameterAnnotation(PathVariable.class)) {
      return problem(HttpStatus.NOT_FOUND, SHEET_NOT_FOUND, "シートが見つかりません（" + e.getValue() + "）。");
    }
    return problem(HttpStatus.BAD_REQUEST, null, "リクエストのパラメータが不正です。");
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  public ResponseEntity<ProblemDetail> handleNotReadable(HttpMessageNotReadableException e) {
    for (Throwable cause = e; cause != null; cause = cause.getCause()) {
      if (cause instanceof RequestTooLargeException tooLarge) {
        return problem(HttpStatus.CONTENT_TOO_LARGE, null, tooLarge.getMessage());
      }
    }
    return problem(HttpStatus.BAD_REQUEST, null, "リクエストの形式が不正です。");
  }

  @ExceptionHandler(Exception.class)
  public ResponseEntity<ProblemDetail> handleUnexpected(Exception e) {
    // 存在しないパス（404）や未対応のメソッド（405）など、Spring MVC が定義済みのエラーは
    // 例外自身が持つステータスで返す。ここで500にすると、クライアント側の誤りがサーバーエラーとして記録される
    if (e instanceof ErrorResponse errorResponse) {
      return ResponseEntity.status(errorResponse.getStatusCode())
          .headers(errorResponse.getHeaders())
          .body(errorResponse.getBody());
    }
    log.error("予期しないエラーが発生しました", e);
    return problem(HttpStatus.INTERNAL_SERVER_ERROR, null, "サーバー内部でエラーが発生しました。");
  }

  private static ResponseEntity<ProblemDetail> problem(HttpStatus status, URI type, String detail) {
    ProblemDetail body = ProblemDetail.forStatusAndDetail(status, detail);
    if (type != null) {
      body.setType(type);
    }
    return ResponseEntity.status(status).body(body);
  }
}
