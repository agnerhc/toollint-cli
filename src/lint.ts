export type Severity = "error" | "warning";

export interface Finding {
  path: string;
  message: string;
  severity: Severity;
}

type JsonObject = Record<string, unknown>;

const TOOL_KEYS = new Set(["name", "description", "parameters", "strict"]);
const COMPOSITION_KEYS = ["$ref", "oneOf", "anyOf", "allOf", "const", "enum"];

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function error(path: string, message: string): Finding {
  return { path, message, severity: "error" };
}

function warning(path: string, message: string): Finding {
  return { path, message, severity: "warning" };
}

function lintPropertySchema(schema: JsonObject, path: string): Finding[] {
  const findings: Finding[] = [];
  const typeValue = schema.type;
  const hasType = typeof typeValue === "string" || Array.isArray(typeValue);
  const hasComposition = COMPOSITION_KEYS.some((key) => key in schema);
  if (!hasType && !hasComposition) {
    findings.push(warning(path, "property has no type or composition"));
  }
  if (typeValue === "object") {
    findings.push(...lintObjectSchema(schema, path));
  }
  if (typeValue === "array" && isObject(schema.items)) {
    findings.push(...lintPropertySchema(schema.items, `${path}.items`));
  }
  return findings;
}

function lintObjectSchema(schema: JsonObject, path: string): Finding[] {
  const findings: Finding[] = [];
  const properties = schema.properties;
  if (!isObject(properties)) {
    findings.push(error(`${path}.properties`, "must be an object mapping field names to schemas"));
    return findings;
  }
  if (!("required" in schema)) {
    findings.push(warning(`${path}.required`, "is absent; every property is optional"));
  } else if (!Array.isArray(schema.required)) {
    findings.push(error(`${path}.required`, "must be an array of field names"));
  } else {
    const seen = new Set<string>();
    schema.required.forEach((item, index) => {
      const itemPath = `${path}.required[${index}]`;
      if (typeof item !== "string") {
        findings.push(error(itemPath, "must be a string"));
        return;
      }
      if (seen.has(item)) {
        findings.push(warning(itemPath, `duplicates required field "${item}"`));
      }
      seen.add(item);
      if (!Object.prototype.hasOwnProperty.call(properties, item)) {
        findings.push(error(itemPath, `required field "${item}" is missing from properties`));
      }
    });
  }
  for (const [key, value] of Object.entries(properties)) {
    const childPath = `${path}.properties.${key}`;
    if (!isObject(value)) {
      findings.push(error(childPath, "must be an object schema"));
      continue;
    }
    findings.push(...lintPropertySchema(value, childPath));
  }
  return findings;
}

function lintTool(value: unknown, path: string): Finding[] {
  if (!isObject(value)) {
    return [error(path, "tool entry must be an object")];
  }
  const findings: Finding[] = [];
  if (typeof value.name !== "string" || value.name.trim() === "") {
    findings.push(error(`${path}.name`, "must be a non-empty string"));
  }
  if ("description" in value && typeof value.description !== "string") {
    findings.push(warning(`${path}.description`, "should be a string when present"));
  }
  for (const key of Object.keys(value)) {
    if (!TOOL_KEYS.has(key)) {
      findings.push(warning(`${path}.${key}`, "unknown tool key"));
    }
  }
  if (!isObject(value.parameters)) {
    findings.push(error(`${path}.parameters`, "must be an object schema"));
    return findings;
  }
  if (value.parameters.type !== "object") {
    findings.push(warning(`${path}.parameters.type`, "should be object for tool calls"));
  }
  findings.push(...lintObjectSchema(value.parameters, `${path}.parameters`));
  return findings;
}

export function lintDocument(value: unknown): Finding[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => lintTool(item, `tools[${index}]`));
  }
  if (isObject(value) && Array.isArray(value.tools)) {
    return value.tools.flatMap((item, index) => lintTool(item, `tools[${index}]`));
  }
  if (isObject(value) && "name" in value && "parameters" in value) {
    return lintTool(value, "tool");
  }
  return [error("$", "expected a tool object, an array of tools, or an object with a tools array")];
}
