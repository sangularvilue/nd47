// Pictures in half and quarter size (the 512 folders). Phones always; computers at 'low', set in main.js before anything loads. Only file names and sizes go by it, never shaders.
export const SMALL = { on: false };
export const small = (lite) => !!lite || SMALL.on;
