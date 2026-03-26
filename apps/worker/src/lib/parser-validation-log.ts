import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

type ParserValidationLevel = "info" | "warn" | "error";

interface ParserValidationEvent {
  job: string;
  source: string;
  level: ParserValidationLevel;
  message: string;
  details?: Record<string, unknown>;
}

const resolveLogPath = () => {
  const dir = process.env.PARSER_LOG_DIR ?? path.join(process.cwd(), "logs");
  return {
    dir,
    file: path.join(dir, "parser-validation.log"),
  };
};

export const writeParserValidationLog = async (event: ParserValidationEvent) => {
  const { dir, file } = resolveLogPath();
  await mkdir(dir, { recursive: true });

  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    ...event,
  });

  await appendFile(file, `${line}\n`, "utf8");
};
