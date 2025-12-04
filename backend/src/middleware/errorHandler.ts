import { Request, Response, NextFunction } from 'express';

/**
 * Error types for better error handling
 */
export class ValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class AIServiceError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'AIServiceError';
  }
}

export class EmailServiceError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'EmailServiceError';
  }
}

export class DatabaseError extends Error {
  statusCode = 500;
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}

/**
 * Global error handling middleware
 * Catches and formats all errors with appropriate HTTP status codes
 */
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Log error with context
  console.error('Error occurred:', {
    name: error.name,
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query,
  });

  // Determine status code
  let statusCode = 500;
  let errorType = 'InternalServerError';

  if ('statusCode' in error && typeof error.statusCode === 'number') {
    statusCode = error.statusCode;
    errorType = error.name;
  } else {
    // Infer status code from error message patterns
    const message = error.message.toLowerCase();

    if (
      message.includes('not found') ||
      message.includes('does not exist')
    ) {
      statusCode = 404;
      errorType = 'NotFoundError';
    } else if (
      message.includes('invalid') ||
      message.includes('required') ||
      message.includes('validation') ||
      message.includes('must be')
    ) {
      statusCode = 400;
      errorType = 'ValidationError';
    } else if (
      message.includes('unauthorized') ||
      message.includes('forbidden')
    ) {
      statusCode = 403;
      errorType = 'AuthorizationError';
    } else if (
      message.includes('timeout') ||
      message.includes('timed out')
    ) {
      statusCode = 504;
      errorType = 'TimeoutError';
    } else if (
      message.includes('openai') ||
      message.includes('ai service') ||
      message.includes('parsing failed')
    ) {
      statusCode = 503;
      errorType = 'AIServiceError';
    } else if (
      message.includes('email') ||
      message.includes('smtp') ||
      message.includes('imap')
    ) {
      statusCode = 503;
      errorType = 'EmailServiceError';
    } else if (
      message.includes('database') ||
      message.includes('constraint') ||
      message.includes('foreign key') ||
      message.includes('unique')
    ) {
      statusCode = 500;
      errorType = 'DatabaseError';
    }
  }

  // Format error response
  const errorResponse: any = {
    error: {
      type: errorType,
      message: error.message,
    },
  };

  // Include stack trace in development mode
  if (process.env.NODE_ENV === 'development') {
    errorResponse.error.stack = error.stack;
  }

  // Send error response
  res.status(statusCode).json(errorResponse);
};

/**
 * 404 handler for undefined routes
 */
export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    error: {
      type: 'NotFoundError',
      message: `Route not found: ${req.method} ${req.path}`,
    },
  });
};
