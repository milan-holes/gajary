/** Names people give their character. Free of the page, because the online server uses it as well. */
export const NAME_MAX = 20;

/** One line, single spaces, not too long for the screen. */
export const tidyName = (s: string): string => [...s.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, NAME_MAX).join('').trim();

/** What one player writes to another: one line, and no addresses of web pages, behind which anything may wait. */
export const tidyText = (s: string, max: number): string => [...s.replace(/[\p{C}\s]+/gu, ' ').replace(/(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|sk|cz|eu|io|ru|info|xyz|gg|me|ly)\b\S*/giu, '[…]').trim()].slice(0, max).join('').trim();
