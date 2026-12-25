/** Names people give their character. Free of the page, because the online server uses it as well. */
export const NAME_MAX = 20;

/** One line, single spaces, not too long for the screen. */
export const tidyName = (s: string): string => [...s.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, NAME_MAX).join('').trim();
