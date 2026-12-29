/** What the button for "use" does at the moment, and what the others change to. */
export type Icon =
  | 'pizza' | 'bin' | 'target' | 'hand' | 'car' | 'motorbike' | 'bicycle' | 'scooter' | 'bus' | 'tractor' | 'exit' | 'rod' | 'hook' | 'reel' | 'gate' | 'bell' | 'beer' | 'ride' | 'ball' | 'pass' | 'longPass' | 'tackle' | 'party' | 'dog' | 'wake'
  | 'heart' | 'egg' | 'maypole' | 'tear' | 'muscle' | 'climb' | 'whip' | 'coaster' | 'tank' | 'shell' | 'pumpkin' | 'sweet' | 'rocket' | 'boat' | 'flag' | 'dance' | 'talk' | 'basket' | 'enter' | 'key' | 'tv' | 'skate' | 'puck' | 'cards' | 'chess' | 'duel' | 'pig' | 'pot' | 'hose' | 'flower' | 'ring' | 'vote' | 'water';

/**
 * Button of the on-screen gamepad, drawn on a 24 × 24 grid in the style of the others, which the hint repeats in front of its words; `sign` stands in the hint for whoever plays
 * with the keyboard. Kept side by side so that button and hint always show the same thing.
 */
export const ICONS: Record<Icon, { sign: string; draw: string }> = {
  pizza: { sign: '🍕', draw: '<path d="M12 21 3.500 6.500c5-3.500 12-3.500 17 0zM5 9c4.500-2.500 9.500-2.500 14 0"/><circle cx="10" cy="12" r="1.200"/><circle cx="14" cy="11.500" r="1.200"/><circle cx="12" cy="15.500" r="1.200"/>' },
  bin: { sign: '🗑️', draw: '<path d="M5 7h14M9 7V4.500h6V7M6.500 7l1 14h9l1-14M10 10.500v7M14 10.500v7"/>' },
  pig: { sign: '🐖', draw: '<path d="M4 12c0-3 3-5 8-5 2 0 3.500.300 5 1l2.500-1.500V9.500l1.500 2v3h-2l-1.500 2V19h-2.500v-2h-6v2H6.500v-3C5 15 4 14 4 12zM4 12c-1.500 0-2-1-1.500-2.500"/><path d="M16.500 11h.01"/>' },
  pot: { sign: '🍲', draw: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2.500 10h19M13 10l5.500-7"/><path d="M8 3c-1 1.300 1 2 0 3.500M11.500 2.500c-1 1.300 1 2 0 3.500"/>' },
  hose: { sign: '🚒', draw: '<circle cx="8.500" cy="14" r="5.500"/><circle cx="8.500" cy="14" r="2.200"/><path d="M8.500 8.500H16M16 6.500v4l4-.800V7.300zM21.500 8.500h1"/>' },
  water: { sign: '💦', draw: '<path d="M12 3c3.500 4.500 5.500 7.300 5.500 10.500a5.500 5.500 0 0 1-11 0C6.500 10.300 8.500 7.500 12 3z"/><path d="M9.500 14a2.700 2.700 0 0 0 2.500 2.700"/>' },
  flower: { sign: '💐', draw: '<circle cx="12" cy="7.500" r="2"/><path d="M12 5.500a2.500 2.500 0 1 0-2-1.500M14 7a2.500 2.500 0 1 0 1.500-2M13 9.500a2.500 2.500 0 1 0 2.500 1M11 9.500a2.500 2.500 0 1 1-2.500 1M10 7a2.500 2.500 0 1 1-1-2.300M12 10v11M12 17c-2.500 0-4-1-4.500-3M12 18.500c2.500 0 4-1 4.500-3"/>' },
  ring: { sign: '💍', draw: '<circle cx="12" cy="15" r="6"/><path d="m12 9-3.500-3.500L10 3h4l1.500 2.500z"/>' },
  vote: { sign: '🗳️', draw: '<path d="M3 13h18v8H3zM6 13l1.500-3M18 13l-1.500-3M8.500 13 8 4l7.500-1 1 10M9.500 8.500l1.800 1.500 3-3.500"/>' },
  cards: { sign: '🃏', draw: '<rect x="8" y="3" width="11" height="16" rx="1.500" transform="rotate(10 13 11)"/><path d="M8 6 4.500 7a1.500 1.500 0 0 0-1 1.800l3 10.500a1.500 1.500 0 0 0 1.900 1L13 19M14 8c-3 2.500-3 4-1.500 5.500S16 13 15.500 11 14.500 9 14 8z"/>' },
  chess: { sign: '♟️', draw: '<path d="M6 21h12v-2.500H6zM8 18.500c1-3 2-4 2-6.500h4c0 2.500 1 3.500 2 6.500M8.500 12h7"/><circle cx="12" cy="7.500" r="3.500"/>' },
  duel: { sign: '🥊', draw: '<path d="M7 19h8v-3c2.500-1 4-3 4-6 0-4-2.500-6-7-6-4 0-6.500 2-6.500 5.500V14c0 1 .5 2 1.500 2.500zM7 16.500h8M5.500 10.500c3 0 5 .5 6.500 2.500M7 19v2h8v-2"/>' },
  skate: { sign: '⛸️', draw: '<path d="M6 3v9c0 1 .5 1.500 1.500 1.700l7 1.300c2 .5 3 1.500 3 3H4V3zM4 18v2.500M15 18v2.500M2 21h17c1.500 0 2.500-.800 2.500-2M9 6h2M9 9h2"/>' },
  puck: { sign: '🏒', draw: '<path d="M14 3 9 17c-.4 1.200-1.200 2-2.500 2H3v2.500h5c1.800 0 3-1 3.600-2.700L17 4z"/><ellipse cx="17.500" cy="18" rx="3.500" ry="1.500"/><path d="M14 18v2c0 .9 1.500 1.500 3.500 1.500S21 20.900 21 20v-2"/>' },
  key: { sign: '🔑', draw: '<circle cx="8" cy="8" r="4.5"/><path d="m11.2 11.2 9 9M16 16l3-3M13.5 13.5l2.5-2.5"/>' },
  target: { sign: '🎯', draw: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>' },
  tv: { sign: '📺', draw: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M8 2l4 4 4-4"/>' },
  hand: { sign: '✋', draw: '<path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0v1.5a1.5 1.5 0 0 1 3 0V9a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-3.500a1.5 1.5 0 0 1 2.5-1.500zM10 6.500V11M13 6.500V11M16 8V11"/>' },
  car: { sign: '🚗', draw: '<path d="M3 16v-3.500l2.5-1 2-4.500h8.500l3 4.5 2 1V16h-2.500M8.5 16h7M3 16h1.500M8 11.500h9"/><circle cx="6.5" cy="16.5" r="2"/><circle cx="17.5" cy="16.5" r="2"/>' },
  motorbike: { sign: '🏍️', draw: '<circle cx="5.5" cy="16" r="3"/><circle cx="18.5" cy="16" r="3"/><path d="M5.5 16 9 11h6l3.5 5M15 11l-1.5-4H16M9 11 6 9.500M10 16h4l1-5"/>' },
  bicycle: { sign: '🚲', draw: '<circle cx="5.5" cy="16" r="3.5"/><circle cx="18.5" cy="16" r="3.5"/><path d="M5.5 16 9 9h6l3.5 7M9 9l3 7h-6.500M12 16l3-7-1-2.500h2.500M7.5 7.500h3"/>' },
  scooter: { sign: '🛴', draw: '<circle cx="5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/><path d="M7 18.500h7.500c0-2.5 1-3.5 2.5-4L15 4h-3"/>' },
  bus: { sign: '🚌', draw: '<rect x="4" y="4" width="16" height="13.5" rx="2"/><path d="M4 12h16M12 4v8M7.5 15h.010M16.5 15h.010M6.5 17.500V20M17.5 17.500V20"/>' },
  tractor: { sign: '🚜', draw: '<circle cx="7.5" cy="15.5" r="4.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M6 11V4.500h6.500L14 11h6v4M12 16.500h4M17 11V6.5"/>' },
  exit: { sign: '🚪', draw: '<path d="M13 21H5V3h8v4M13 17v4M9.5 12H21M17.5 8.5 21 12l-3.5 3.5"/>' },
  rod: { sign: '🎣', draw: '<path d="M3 21 17 4c2-1.5 3.5 0 3.5 2v8"/><path d="M20.5 14v2.500a2 2 0 0 1-4 0"/><circle cx="8" cy="17.5" r="2"/>' },
  hook: { sign: '❗', draw: '<path d="M14 3v12a4 4 0 0 1-8 0v-2.500L8.5 15"/><circle cx="14" cy="3.5" r="1"/><path d="M19 6v7M19 16.500v.010"/>' },
  reel: { sign: '🎣', draw: '<circle cx="11" cy="12" r="6.5"/><circle cx="11" cy="12" r="2"/><path d="M11 12l6.5 5.500h3M4.5 3h13"/>' },
  gate: { sign: '🔓', draw: '<path d="M3 21V6M21 21V6M3 9l8 2v7l-8 1M21 9l-8 2v7l8 1M7 10v8.500M17 10v8.5"/>' },
  bell: { sign: '🔔', draw: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0M12 3v2"/>' },
  beer: { sign: '🍺', draw: '<path d="M6 9v11h9V9M15 11h2.500a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H15M9 12v5M12 12v5M5.5 9a2.5 2.5 0 0 1 2-4 3.5 3.5 0 0 1 6-.500A2.5 2.5 0 0 1 15.5 9z"/>' },
  ride: { sign: '🎡', draw: '<path d="M3 9 12 3l9 6zM12 9v11M7 20h10M5 9v5M19 9v5M8.5 9v3M15.5 9v3"/><circle cx="5" cy="15" r="1"/><circle cx="19" cy="15" r="1"/>' },
  ball: { sign: '⚽', draw: '<circle cx="12" cy="12" r="9"/><path d="m12 8 3.8 2.8-1.5 4.400H9.700l-1.5-4.400zM12 8V3.500M15.8 10.800l4.5-1.500M14.3 15.200l2.8 4M9.7 15.200l-2.8 4M8.2 10.8 3.7 9.3"/>' },
  longPass: { sign: '⚽', draw: '<circle cx="4.5" cy="18" r="2.5"/><path d="M6.500 14C9 6 15 4 20 11M20 5.500V11h-5.500"/>' },
  tackle: { sign: '🦵', draw: '<circle cx="5" cy="9" r="2"/><path d="M6.500 12 10 16l5-1 6 3M10 16l2 3.500M7 13l-3 3M2 21h13"/><circle cx="20" cy="12.500" r="1.800"/>' },
  party: { sign: '🎉', draw: '<circle cx="12" cy="6" r="2.200"/><path d="M12 9v6M12 10.500 6 4M12 10.500 18 4M12 15l-3 6M12 15l3 6"/>' },
  pass: { sign: '⚽', draw: '<circle cx="6.5" cy="16" r="3.5"/><path d="M11 13 20 5M14 5h6v6"/>' },
  dog: { sign: '🐕', draw: '<ellipse cx="6" cy="11" rx="1.6" ry="2.2"/><ellipse cx="10" cy="6.5" rx="1.6" ry="2.3"/><ellipse cx="14.5" cy="6.5" rx="1.6" ry="2.3"/><ellipse cx="18.5" cy="11" rx="1.6" ry="2.2"/><path d="M12.2 11.500c-2.5 0-5 3.3-5 5.7 0 3 3 2 5 2s5 1 5-2c0-2.4-2.5-5.7-5-5.700z"/>' },
  wake: { sign: '😴', draw: '<path d="M4 13h6l-6 7h6M13 4h7l-7 8h7"/>' },
  heart: { sign: '❤️', draw: '<path d="M12 20.5 4 12.500a5 5 0 0 1 8-6 5 5 0 0 1 8 6z"/>' },
  egg: { sign: '🥚', draw: '<path d="M12 3c3.5 0 7 6 7 10.500a7 7 0 0 1-14 0C5 9 8.5 3 12 3zM5.5 11l3 2 3.5-2 3.5 2 3-2M6 16.500h12"/>' },
  maypole: { sign: '🌲', draw: '<path d="M12 21V10M12 2 7.5 10h9zM12 12c-3 1-4 3-5 6M12 12c3 1 4 3 5 6M8 21h8"/>' },
  tear: { sign: '😢', draw: '<circle cx="12" cy="12" r="9"/><path d="M8.5 9.500h.010M15.5 9.500h.010M8.5 17a4.5 4.5 0 0 1 7 0M16 12c1 1.5 1.5 2 1.5 2.800a1.4 1.4 0 0 1-2.8 0c0-.800.5-1.3 1.3-2.800z"/>' },
  muscle: { sign: '💪', draw: '<path d="M4 19c0-6 1-11 3-15l4 1-.500 3-2-.500V12c2-2 5-2.5 7-1 3 .500 5 3 5 5.5 0 3-3 4-6 4-4 0-7-.500-10.5-1.500z"/>' },
  whip: { sign: '🎋', draw: '<path d="M4 21 10 13M10 13c1-4 4-7 9-9M10 13c4-1 7-4 9-9M12 9.500l2.500 2M15 6.500l2 2M19 4l2-1M19 4l1 2.500"/>' },
  coaster: { sign: '🎢', draw: '<path d="M2 19c3 0 3-12 7-12s3 9 7 9 3-6 6-6M5 21v-6M9 21V7M13 21v-7M18 21v-5M22 21V10"/><path d="M7 4.500h4"/>' },
  tank: { sign: '🪖', draw: '<path d="M5 14h14l2 2.500L19 20H5l-2-3.500zM7 14v-4h8v4M15 11.500h7M9 10V8h3v2"/><path d="M7.500 17h.010M12 17h.010M16.500 17h.010"/>' },
  shell: { sign: '💥', draw: '<path d="M4 16 13 7c2-2 5-2.500 7-2.500 0 2-.5 5-2.500 7l-9 9zM7.500 12.500l4.500 4.500M3 21l2.500-2.500"/>' },
  pumpkin: { sign: '🎃', draw: '<path d="M12 7c-3-2-8-.5-8 5.500S8 20.500 12 19.500c4 1 8-1 8-7S15 5 12 7zM12 7c0-2 .5-3 2-4M7.500 12h2.500l-1.200-2zM14 12h2.500l-1.200-2zM8 15.500l1.500 1 1.500-1 1 1 1-1 1.500 1 1.500-1"/>' },
  sweet: { sign: '🍬', draw: '<circle cx="12" cy="12" r="4.500"/><path d="M8.500 9 4 7l.5 4L8 13.500M15.500 15l4.500 2-.5-4L16 10.500M10 9.500c2 1 3 3 3.500 6"/>' },
  rocket: { sign: '🎆', draw: '<path d="M12 13v8M12 3v3M5 6l2 2M19 6l-2 2M3 12h3M18 12h3M6.500 17 8 15.500M17.500 17 16 15.500"/><circle cx="12" cy="10" r="2"/>' },
  boat: { sign: '🚤', draw: '<path d="M3 13h18l-3 5H6zM7 13l2-4h5l2 4M4 21c1.500 0 1.500-1 3-1s1.500 1 3 1 1.500-1 3-1 1.500 1 3 1 1.500-1 3-1"/>' },
  flag: { sign: '🏁', draw: '<path d="M5 21V4h14v9H5M5 8.500h14M9.700 4v9M14.300 4v9"/>' },
  dance: { sign: '💃', draw: '<circle cx="13" cy="4.5" r="2"/><path d="M13 7l-1 6-4 3v5M12 13l4 3 1 5M12.500 8 8 10 5 6M13 8l4 1.500 2.500-4"/>' },
  talk: { sign: '💬', draw: '<path d="M4 5h16v11h-8l-5 4v-4H4zM8 10.500h.010M12 10.500h.010M16 10.500h.010"/>' },
  basket: { sign: '🛒', draw: '<path d="M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9 13v4M12 13v4M15 13v4"/>' },
  enter: { sign: '🚪', draw: '<path d="M11 3h8v18h-8M11 17v4M11 3v4M3 12h11M10.5 8.5 14 12l-3.5 3.5"/>' },
  climb: { sign: '🧗', draw: '<path d="M3 21v-9h9v9M3 16.500h9M7.5 12v4.500M6 21v-4.500M12 21h9M8 8c1-4 8-5 10 1v6M15.5 12.5 18 15l2.5-2.5"/>' },
};

/** The hint and the button for the same thing: sign and picture come from `use`, the words from `text`. */
export interface Hint {
  use: Icon;
  text: string;
}
