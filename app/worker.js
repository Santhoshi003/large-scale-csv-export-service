const queue = require("./queue");
const exportCSV = require("./exporter");

async function startWorker() {
  console.log("Background worker started");

  while (true) {
    try {
      // Wait for next export job
      const job = await queue.blPop("export_jobs", 0);
      const exportId = job.element;

      console.log("Worker picked job:", exportId);

      await queue.hSet(exportId, {
        status: "processing",
        startedAt: new Date().toISOString()
      });

      await exportCSV(exportId);

    } catch (err) {
      console.error("Worker error:", err);
    }
  }
}

startWorker();
