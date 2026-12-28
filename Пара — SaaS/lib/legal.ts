// Increment on any change to the demo documents. Never carry demo
// confirmations over to the eventual live service.
export const legalEdition = "demo-2026-12-28.2";
export const documentTitles = {
  terms: "Пользовательское соглашение",
  privacy: "Политика обработки персональных данных",
  registration: "Согласие на обработку персональных данных",
  booking: "Согласие на обработку данных для записи на урок",
  publication: "Согласие на распространение персональных данных",
} as const;
export type DocumentId = keyof typeof documentTitles;
