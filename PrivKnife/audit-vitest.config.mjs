export default {
  test: {
    // PDF.js and other browser libraries keep module state across imports.
    isolate: true,
    maxWorkers: Number(process.env.VITEST_MAX_WORKERS ?? 3),
    coverage: {
      reportOnFailure: true,
      reporter: ['json-summary', 'text-summary'],
    },
  },
};
