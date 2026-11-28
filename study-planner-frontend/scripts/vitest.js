// Starts Vitest from a working directory with an upper-case Windows drive letter.
//
// Why: some Windows shells (Git Bash, and terminals opened by VS Code) start Node in
// "c:\..." rather than "C:\...". Vitest then loads its own code under both spellings,
// ends up with two copies of itself, and every test file fails with
// "Vitest failed to find the current suite". Normalising the path before Vitest loads
// avoids that. On macOS and Linux the path is left unchanged.
import path from "node:path";
import { pathToFileURL } from "node:url";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
process.chdir(cwd);

// Vitest's own command-line entry point reads the arguments after this script's name.
await import(pathToFileURL(path.join(cwd, "node_modules", "vitest", "vitest.mjs")).href);
