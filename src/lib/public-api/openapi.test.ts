import { describe, expect, it } from "vitest";
import { OPENAPI, OPENAPI_V2, apiOperations } from "./openapi";
import { API_ERRORS } from "./errors";
import { apiMethods } from "./boundary";
describe("complete shared OpenAPI contract", () => {
  it.each(["v1", "v2"] as const)("%s operations all have concrete response content and schemas", version => {
    const spec = version === "v1" ? OPENAPI : OPENAPI_V2;
    expect(Object.keys(spec.components.schemas).length).toBeGreaterThan(20);
    for (const operation of apiOperations(version)) {
      for (const response of Object.values(operation.responses)) {
        const content = response["content"] as Record<string, { schema?: unknown }>;
        expect(Object.keys(content).length).toBeGreaterThan(0);
        for (const media of Object.values(content)) expect(media.schema).toBeDefined();
      }
      const path = "/api/public" + operation.path.replace(/\{[^}]+\}/g, "digital-asset");
      expect(apiMethods(path)).toContain(operation.method);
    }
  });
  it("advertises every canonical error code", () => {
    for (const spec of [OPENAPI, OPENAPI_V2]) {
      const schema = spec.components.schemas["ErrorEnvelope"] as { properties: { error: { properties: { code: { enum: string[] } } } } };
      expect(schema.properties.error.properties.code.enum).toEqual(Object.keys(API_ERRORS));
    }
  });
  it("documentation operations include V2 mirrors, detail, context and key issuance", () => {
    const paths = apiOperations("v2").map(op => `${op.method} ${op.path}`);
    for (const path of ["GET /v2/signals/sync", "GET /v2/signals/articles/sync", "GET /v2/signals/context", "GET /v2/signals/{signalId}", "POST /v2/keys"]) expect(paths).toContain(path);
    expect(apiOperations("v1").some(op => op.path === "/v1/keys" && op.method === "POST")).toBe(true);
  });
});
