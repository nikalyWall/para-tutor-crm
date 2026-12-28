import { notFound } from "next/navigation";
import {
  documentTitles,
  type DocumentId,
  legalEdition,
} from "../../../lib/legal";
import { documents } from "../../../lib/documents";
import { Logo } from "../../../ui/Basics";
import "./legal.css";

type Props = { params: Promise<{ id: string }> };
function documentId(id: string): DocumentId {
  if (!Object.hasOwn(documents, id)) notFound();
  return id as DocumentId;
}
export async function generateMetadata({ params }: Props) {
  return { title: documentTitles[documentId((await params).id)] };
}
export default async function LegalPage({ params }: Props) {
  const id = documentId((await params).id);
  const doc = documents[id];
  return (
    <main className="work">
      <div className="legal-page">
        <header className="w-flex spread wrap">
          <Logo />
          <a className="w-link" href="/#pricing">
            Тарифы
          </a>
        </header>
        <article data-edition={legalEdition}>
          <p className="legal-edition">Демоверсия · 28 декабря 2026</p>
          <h1>{documentTitles[id]}</h1>
          <p className="legal-intro">{doc.intro}</p>
          <aside>
            Это пример для локального тестирования. Используйте вымышленные
            данные.
          </aside>
          {doc.sections.map(([title, text]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </section>
          ))}
        </article>
        <nav aria-label="Другие документы">
          {(Object.keys(documents) as DocumentId[])
            .filter((k) => k !== id)
            .map((k) => (
              <a key={k} href={"/legal/" + k} className="w-link">
                {documentTitles[k]}
              </a>
            ))}
        </nav>
      </div>
    </main>
  );
}
