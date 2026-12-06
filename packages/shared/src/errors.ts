export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly extra?: Record<string, unknown>
  ) {
    super(code);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(code: string, extra?: Record<string, unknown>) {
    super(400, code, extra);
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = "Chua dang nhap", extra?: Record<string, unknown>) {
    super(401, code, extra);
  }
}

export class ForbiddenError extends AppError {
  constructor(code = "Khong co quyen", extra?: Record<string, unknown>) {
    super(403, code, extra);
  }
}

export class NotFoundError extends AppError {
  constructor(code = "Not found", extra?: Record<string, unknown>) {
    super(404, code, extra);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, extra?: Record<string, unknown>) {
    super(409, code, extra);
  }
}

export class RateLimitError extends AppError {
  constructor(code = "Qua nhieu lan, thu lai sau", extra?: Record<string, unknown>) {
    super(429, code, extra);
  }
}
