import { defineConfig } from 'vite';
import { omrPlugin } from './tools/omr-plugin.js';

export default defineConfig({
  base: './', // works both locally and under GitHub Pages subpaths
  plugins: [omrPlugin()], // local PDF/image sheet music → MusicXML (Audiveris)
});
