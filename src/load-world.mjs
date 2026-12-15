import fs from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname;
export const loadWorld = () => JSON.parse(fs.readFileSync(ROOT + 'data/world-full.json', 'utf8'));
export const loadColors = () => JSON.parse(fs.readFileSync(ROOT + 'data/flag-colors.json', 'utf8'));
