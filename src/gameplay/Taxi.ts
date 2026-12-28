/** Rides with the green taxis. The real tariff is not used: prices and the time a ride takes are a guess that suits the game. */
const START = 2, PER_KM = 4, AVERAGE = 10;

/** Euros for this many metres by road. */
export const fareFor = (metres: number): number => Math.max(3, Math.round(START + (metres / 1000) * PER_KM));

/** Hours of the game a ride takes: a second of ours is a minute there, as for everybody else in the streets. */
export const hoursFor = (metres: number): number => metres / AVERAGE / 60;
