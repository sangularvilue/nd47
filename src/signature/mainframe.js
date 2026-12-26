// The Main Building's own frame: a east, b south, from the middle of its front. Kept apart from mainroof.js so that tools can use it without three.js.
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241);
export const toHero = (x, y) => [(x - 19.4) * CS + (y + 28.5) * SN, (x - 19.4) * SN - (y + 28.5) * CS]; // campus plan to a, b
export const FRAME = (a, b) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS];                      // and back
