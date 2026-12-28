import type { ReactNode } from "react";
import { documentTitles, type DocumentId } from "../lib/legal";
import "./documents.css";

export function DocLink({
  id,
  children,
}: {
  id: DocumentId;
  children?: ReactNode;
}) {
  return (
    <a
      className="doc-link"
      href={"/legal/" + id}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children || documentTitles[id]}
    </a>
  );
}
export function Documents() {
  return (
    <span className="doc-links">
      <DocLink id="terms" />
      <DocLink id="privacy" />
    </span>
  );
}

export function Agreements() {
  return (
    <div className="doc-checks">
      <label className="w-check">
        <input type="checkbox" name="terms" required autoComplete="off" />
        <span>
          Принимаю <DocLink id="terms">пользовательское соглашение</DocLink>
        </span>
      </label>
      <label className="w-check">
        <input type="checkbox" name="processing" required autoComplete="off" />
        <span>
          Даю{" "}
          <DocLink id="registration">
            согласие на обработку персональных данных
          </DocLink>
        </span>
      </label>
    </div>
  );
}
