import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export function createStorage(directory: string) {
  return {
    async read(name: string): Promise<unknown | null> {
      try {
        return JSON.parse(
          await readFile(join(directory, name + ".json"), "utf8"),
        );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async write(name: string, value: unknown) {
      // Serialize immediately so simulation mutations cannot change an in-flight save.
      const json = JSON.stringify(value);
      await mkdir(directory, { recursive: true });
      const target = join(directory, name + ".json");
      const temporary = target + "." + randomUUID() + ".tmp";
      await writeFile(temporary, json, "utf8");
      await rename(temporary, target);
    },
  };
}
