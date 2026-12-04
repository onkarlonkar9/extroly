// ESM wrapper to dynamically import the compiled CommonJS NestJS app
import('./dist/main.js').catch((err) => {
  console.error('[start] Failed to start application:', err);
  process.exit(1);
});
