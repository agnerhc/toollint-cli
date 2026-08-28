import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { lintDocument, type Finding } from "./lint.ts";
import { fetchJson } from "./fetch.ts";

interface Options {
  json: boolean;
  strict: boolean;
  help: boolean;
  targets: string[];
}

function parseArgs(argv: string[]): Options {
  const options: Options = { json: false, strict: false, help: false, targets: [] };
  for (const arg of argv) {
    if (arg === "--json") {
      options.json = true;
    } else if (arg === "--strict") {
      options.strict = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      options.targets.push(arg);
    }
  }
  return options;
}

async function loadTarget(target: string): Promise<unknown> {
  if (target.startsWith("http://") || target.startsWith("https://")) {
    return fetchJson(target);
  }
  const text = await readFile(resolve(target), "utf8");
  return JSON.parse(text) as unknown;
}

function printText(source: string, finding: Finding): void {
  console.log(`${source}: ${finding.path}: ${finding.severity}: ${finding.message}`);
}

async function main(argv: string[]): Promise<number> {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (options.help) {
    console.log("usage: toollint [--json] [--strict] <file-or-url>...");
    return 0;
  }
  if (options.targets.length === 0) {
    console.error("usage: toollint [--json] [--strict] <file-or-url>...");
    return 2;
  }
  const all: Array<{ source: string; finding: Finding }> = [];
  for (const target of options.targets) {
    try {
      const document = await loadTarget(target);
      for (const finding of lintDocument(document)) {
        all.push({ source: target, finding });
      }
    } catch (error) {
      console.error(`${target}: ${error instanceof Error ? error.message : String(error)}`);
      return 2;
    }
  }
  if (options.json) {
    console.log(JSON.stringify(all, null, 2));
  } else {
    for (const entry of all) {
      printText(entry.source, entry.finding);
    }
    const errors = all.filter((entry) => entry.finding.severity === "error").length;
    const warnings = all.length - errors;
    console.log(`${errors} error(s), ${warnings} warning(s)`);
  }
  const hasErrors = all.some((entry) => entry.finding.severity === "error");
  const hasWarnings = all.some((entry) => entry.finding.severity === "warning");
  return hasErrors || (options.strict && hasWarnings) ? 1 : 0;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  });
