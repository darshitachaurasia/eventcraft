import type { ErrorRequestHandler } from "express";
import { AppError } from "../errors/app-error.ts";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    if (error.code === "UNAUTHENTICATED") res.set("WWW-Authenticate", "Bearer");
    res
      .status(error.status)
      .json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error instanceof URIError && "status" in error && error.status === 400) {
    res.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid URL encoding." },
    });
    return;
  }

  const type =
    error instanceof Error && "type" in error ? error.type : undefined;
  if (type === "entity.parse.failed") {
    res.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid JSON body." },
    });
    return;
  }
  if (type === "charset.unsupported") {
    res.status(415).json({
      error: {
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "The JSON character encoding is not supported.",
      },
    });
    return;
  }
  if (type === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "BODY_TOO_LARGE",
        message: "Request body is too large.",
      },
    });
    return;
  }

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    },
  });
};
