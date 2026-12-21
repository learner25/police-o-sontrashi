// Handles shared between the React side of the Dhawa page and its engine: the renderer that the R3F
// <Canvas> creates, and the engine's per-frame callback once the chase has loaded.
export const host = { renderer: null, loop: null };
