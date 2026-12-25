/**
 * Playing with others is switched off for now, by the user's wish (2026-12-25). `VITE_ONLINE=on` brings it back, for `npm run dev` as well as for a
 * build. The browser tests swap this module to go on testing the online part.
 */
export const ONLINE: boolean = import.meta.env.VITE_ONLINE === 'on';
