type ApiLogPayload = Record<string, unknown>;

function redactBody(body: unknown): unknown {
  if (!body || typeof body !== 'object') {
    return body;
  }
  const record = {...(body as Record<string, unknown>)};
  if ('password' in record) {
    record.password = '***';
  }
  return record;
}

export function logApiRequest(_payload: ApiLogPayload): void {}

export function logApiResponse(_payload: ApiLogPayload): void {}

export function logApiError(_payload: ApiLogPayload): void {}

export function safeRequestBody(body: unknown): unknown {
  return redactBody(body);
}
