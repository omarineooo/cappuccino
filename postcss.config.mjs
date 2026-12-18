// Tailwind for the Webpack bundler.
// Webpack is used because Windows Smart App Control blocks the native SWC
// binary that Turbopack needs (see PROGRESS.md). Turbopack keeps its own loader
// in next.config.ts, so both bundlers work.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
