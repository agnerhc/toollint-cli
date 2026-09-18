# toollint-cli

Lints JSON Schema documents used as tool-calling contracts. The focus is DNS record management tools, where a schema may list a field in `required` while omitting it from `properties`. The CLI is intentionally small and uses Node built-ins only.

## Motivation

A tool schema is a contract between the model and the caller. If `required` and `properties` disagree, the failure often appears later as an invalid tool call. This linter treats schemas as data and reports structural inconsistencies before runtime.

## Behavior

- Accepts one or more files, directories expanded by the shell, or HTTP(S) URLs.
- Checks that each tool has a non-empty `name` and an object `parameters` schema.
- Verifies every name in `parameters.required` exists in `parameters.properties`.
- Reports duplicate required names and non-string required entries.
- Walks nested object properties and array `items` schemas.
- Warns when an object schema has no `required` array or a property lacks a type.
- Exits 0 when clean, 1 when errors are found, and 2 for usage or IO errors.
- `--json` emits machine-readable findings.

## Usage

```sh
node --experimental-strip-types src/cli.ts examples/dns-tools.json
```

Expected output for the bundled example:

```text
examples/dns-tools.json: tools[1].parameters.required[1]: error: required field "zone" is missing from properties
1 error(s), 0 warning(s)
```

## Edge Cases

- Missing `required` is accepted, but it produces a warning because every field is optional.
- Empty `properties` objects are flagged by the same required-field check.
- URL loading accepts only HTTP(S), uses a 10 second timeout, and caps bodies at 1 MiB.
- JSON comments and trailing commas are rejected by the standard parser.

## Tests

```sh
node --test --experimental-strip-types tests/lint.test.ts
```

This is a shape linter, not a full JSON Schema validator. It does not resolve remote `$ref` values. License: MIT.
