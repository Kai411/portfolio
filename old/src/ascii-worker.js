// Plays the ASCII scenes away from the page. See createPlayer in ascii.js.
import { createPlayer } from './ascii.js';

const play = createPlayer();
self.onmessage = (e) => play(e.data);
