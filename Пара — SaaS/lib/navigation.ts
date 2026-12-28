export function bookingUrl(_demo: boolean, slug?: string, _page?: string) {
  return slug ? "/t/" + encodeURIComponent(slug) : "/studio";
}
