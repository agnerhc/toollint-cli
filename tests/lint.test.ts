import test from "node:test";
import assert from "node:assert/strict";
import { lintDocument } from "../src/lint.ts";

test("accepts a valid DNS tool schema", () => {
  const findings = lintDocument([
    {
      name: "dns_record_create",
      parameters: {
        type: "object",
        properties: {
          zone: { type: "string" },
          name: { type: "string" },
          type: { type: "string", enum: ["A", "AAAA", "CNAME", "TXT"] },
        },
        required: ["zone", "name", "type"],
      },
    },
  ]);
  assert.deepEqual(findings, []);
});

test("reports a required field absent from properties", () => {
  const findings = lintDocument({
    name: "dns_record_update",
    parameters: {
      type: "object",
      properties: {
        record_id: { type: "string" },
        name: { type: "string" },
      },
      required: ["record_id", "zone"],
    },
  });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "error");
  assert.match(findings[0].message, /zone/);
});

test("warns when required is absent", () => {
  const findings = lintDocument({
    name: "dns_zone_lookup",
    parameters: {
      type: "object",
      properties: { zone: { type: "string" } },
    },
  });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "warning");
  assert.match(findings[0].path, /required/);
});

test("warns on duplicate required names", () => {
  const findings = lintDocument({
    name: "dns_record_delete",
    parameters: {
      type: "object",
      properties: { record_id: { type: "string" } },
      required: ["record_id", "record_id"],
    },
  });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "warning");
  assert.match(findings[0].message, /duplicates/);
});

test("rejects unknown document shapes", () => {
  const findings = lintDocument({ tools: "not-an-array" });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "error");
  assert.equal(findings[0].path, "$");
});
