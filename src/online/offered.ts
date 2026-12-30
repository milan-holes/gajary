import { SERVER } from './server';

/**
 * Is playing with others offered? Off by the user's wish (2026-12-25) until there is a server: `VITE_SERVER_URL` or `VITE_ONLINE=on` brings it back, for `npm run dev` as
 * well as for a build. The browser tests swap this module to go on testing the online part.
 */
export const ONLINE: boolean = SERVER.online;
