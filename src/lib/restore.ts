import { useStore } from "../store";

/**
 * Replaces everything in Kanso with the contents of a backup file. Importing can't be undone, so
 * it asks first and checks the file before touching anything (the store validates it and leaves
 * the current data alone if it is not a valid backup).
 */
export async function restoreFromFile(file: File): Promise<boolean> {
  const ok = confirm(
    `Replace everything in Kanso with the contents of “${file.name}”?\n\nThis cannot be undone. If you are not sure, press Cancel and use Export to save a backup of what you have now first.`,
  );
  if (!ok) return false;
  try {
    await useStore.getState().importJson(await file.text());
    useStore.getState().notify("Backup restored.");
    return true;
  } catch {
    alert("That file isn't a valid Kanso backup, so nothing was changed.");
    return false;
  }
}
