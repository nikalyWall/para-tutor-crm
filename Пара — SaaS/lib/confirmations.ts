import { type DB, ok } from "./db";
import { legalEdition, type DocumentId } from "./legal";

export function requireConfirmation(
  edition: unknown,
  checked: unknown,
  message: string,
) {
  ok(checked === true, message, 400);
  ok(
    edition === legalEdition,
    "Документ обновился. Обновите страницу и прочитайте новую редакцию.",
    409,
  );
}

// The action and its confirmation share a transaction. The log has no form
// contents, email addresses, IPs or passwords.
export async function recordConfirmation(
  db: DB,
  teacher: string,
  document: Exclude<DocumentId, "privacy">,
  options: { revision?: number; lesson?: string; withdrawn?: boolean } = {},
) {
  await db.rows(
    `insert into demo_confirmations(teacher,document,edition,action,revision,lesson)
     values ($1,$2,$3,$4,$5,$6)`,
    [
      teacher,
      document,
      legalEdition,
      options.withdrawn ? "withdrawn" : "accepted",
      options.revision ?? null,
      options.lesson ?? null,
    ],
  );
}
