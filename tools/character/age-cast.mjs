// Art direction for a separate cast study. Adult values are visual controls,
// not ages in years. Preserve the original audition for matched comparisons.
import { readFileSync, writeFileSync } from 'node:fs';
import { changeStage, validate } from '../../src/character/recipe.mjs';
const dir = new URL('../../assets/character/', import.meta.url);
const cast = JSON.parse(readFileSync(new URL('audition.json', dir))).map(validate);
const byName = Object.fromEntries(cast.map(r => [r.name, r]));
const age = (name, maturity, edits = {}) => validate({ ...byName[name], maturity, ...edits });
const youth = (name, years) => changeStage(byName[name], 'Age ' + years);
const actors = [
  youth('Reed', 5), youth('Mina', 9), youth('Amara', 13),
  age('Celia', 0), age('Niko', 0.07), age('Ellis', 0.24), age('Lane', 0.41),
  age('Tomas', 0.6), age('Imani', 0.83, { gray: 66, age: 78 }), age('Soren', 1),
];
writeFileSync(new URL('ages.json', dir), JSON.stringify(actors, null, 2) + '\n');
