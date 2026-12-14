import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export class ResumeProcessingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeProcessingError";
  }
}

export async function processResumeBuffer(buffer: Buffer) {
  const directory = await mkdtemp(path.join(tmpdir(), "careertwin-resume-"));
  const inputPath = path.join(directory, "resume.pdf");
  try {
    await writeFile(inputPath, buffer);
    const pythonBin = process.env.PYTHON_BIN || (process.platform === "win32" ? "python" : "python3");
    const { stdout } = await execFileAsync(pythonBin, ["backend/worker.py", inputPath], {
      cwd: process.cwd(),
      maxBuffer: 8 * 1024 * 1024,
      timeout: 120_000,
    });
    const result = JSON.parse(stdout.trim()) as { error?: string; extracted_text?: string; structured_data?: Record<string, unknown> };
    if (result.error || !result.extracted_text || !result.structured_data) throw new ResumeProcessingError(result.error ?? "No usable text was extracted from this resume.");
    return { extractedText: result.extracted_text, structuredData: result.structured_data };
  } catch (error) {
    if (error instanceof ResumeProcessingError) throw error;
    const stdout = typeof error === "object" && error && "stdout" in error ? String(error.stdout) : "";
    try {
      const parsed = JSON.parse(stdout.trim()) as { error?: string };
      if (parsed.error) throw new ResumeProcessingError(parsed.error);
    } catch (parseError) {
      if (parseError instanceof ResumeProcessingError) throw parseError;
    }
    throw new ResumeProcessingError("Resume processing is temporarily unavailable. Please try again with a text-readable PDF.");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function readPrivateResumeBytes(storageKey: string) {
  const localPath = path.resolve(process.cwd(), "data", "storage", storageKey);
  try {
    return await readFile(localPath);
  } catch {
    const signedUrl = await import("./storage").then(({ storageGetSignedUrl }) => storageGetSignedUrl(storageKey));
    const response = await fetch(signedUrl);
    if (!response.ok) throw new ResumeProcessingError("The uploaded resume could not be retrieved for processing.");
    return Buffer.from(await response.arrayBuffer());
  }
}
