import { t } from "./i18n";
import { api } from "./api";
import { ask } from "./ask";

/** A film folder that lost its film.json (a copy that stopped part way) still has its own backups: offer to put the missing records back. True when they were. */
export async function offerRecovery(path: string): Promise<boolean> {
  const found = await api.recoverFilm(path, false).catch(() => null);
  if (!found?.available) return false;
  const when = found.at ? new Date(found.at * 1000).toLocaleString() : "an earlier time";
  const n = found.files ?? 0;
  const yes = await ask(
    `Put this film back from its backup?\n\nThis film's main file is missing, perhaps from a copy that stopped part way. Its backup from ${when} can put back ${n} missing file${n === 1 ? "" : "s"}.\n\n`
    + "Nothing that is in the folder now is overwritten, and no picture, video or sound is touched. Changes made after that backup may not be included. Anything that was waiting to be sent is not sent.",
    { ok: t("Put it back") });
  if (!yes) return false;
  await api.recoverFilm(path, true);
  return true;
}
