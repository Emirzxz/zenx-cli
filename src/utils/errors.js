export class ZenxError extends Error {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'ZenxError';
    this.status = options.status;
  }
}

export function friendlyError(error) {
  if (error?.name === 'AbortError') return 'Request timed out or was cancelled.';
  if (error?.status === 401 || error?.status === 403) return 'Authentication failed. Check BANSOS_API_KEY in your environment or local configuration.';
  if (error?.status === 429) return 'The provider rate limit was reached. Wait briefly and try again.';
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return 'Could not reach the AI provider. Check your network connection and try again.';
  return error?.message || 'An unexpected error occurred.';
}
