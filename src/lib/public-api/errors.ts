/** One documented vocabulary shared by auth, REST handlers and OpenAPI. */
export const API_ERRORS = {
  missing_api_key: "Send your key in x-api-key or Authorization: Bearer. Get one free at https://canton.w3ai.io/api-docs#get-key",
  invalid_api_key: "This key is unknown or revoked.",
  not_found: "The requested API resource was not found.",
  method_not_allowed: "This HTTP method is not supported for this API resource.",
  bad_request: "Invalid request parameters or body.",
  bad_format: "Choose data.md, data.json or data.rss.",
  bad_period: "period must be one of 7d, 30d, 90d, 365d.",
  bad_since: "since must be an ISO-8601 timestamp.",
  rate_limited_minute: "Rate limit reached. Slow down and retry.",
  rate_limited_day: "Daily rate limit reached. Retry later.",
  too_many_keys: "Too many keys requested from this network today. Try again tomorrow.",
  unavailable: "API key verification is temporarily unavailable.",
  upstream_error: "The upstream dataset is temporarily unavailable.",
  dataset_unavailable: "A selected dataset could not be read. Retry or select fewer datasets; no partial file was returned.",
  server_error: "The API could not complete this request.",
} as const;
export type ApiErrorCode = keyof typeof API_ERRORS;
