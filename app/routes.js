const express = require("express");
const { randomUUID } = require("crypto");
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
const queue = require("./queue");

const router = express.Router();

router.post("/exports/csv", async (req, res) => {
  const exportId = randomUUID();

  const {
    country_code,
    subscription_tier,
    min_ltv,
    columns,
    delimiter,
    quoteChar
  } = req.query;

  await queue.hSet(exportId, {
    status: "pending",
    processedRows: 0,
    totalRows: 0,
    percentage: 0,
    country_code: country_code || "",
    subscription_tier: subscription_tier || "",
    min_ltv: min_ltv || "",
    columns: columns || "",
    delimiter: delimiter || ",",
    quoteChar: quoteChar || '"',
    createdAt: new Date().toISOString()
  });

  await queue.rPush("export_jobs", exportId);

  res.status(202).json({
    exportId,
    status: "pending"
  });
});

router.get("/exports/:id/status", async (req, res) => {
  const exportId = req.params.id;
  const data = await queue.hGetAll(exportId);

  if (!data || Object.keys(data).length === 0) {
    return res.status(404).json({ error: "Export not found" });
  }

  const totalRows = parseInt(data.totalRows || 0);
  const processedRows = parseInt(data.processedRows || 0);
  const percentage = totalRows
    ? ((processedRows / totalRows) * 100).toFixed(2)
    : 0;

  res.json({
    exportId,
    status: data.status,
    progress: {
      totalRows,
      processedRows,
      percentage: parseFloat(percentage)
    },
    error: data.error || null,
    createdAt: data.createdAt,
    completedAt: data.completedAt || null
  });
});
router.get("/exports/:id/download", async (req, res) => {
  const exportId = req.params.id;
  const data = await queue.hGetAll(exportId);

  if (!data || data.status !== "completed") {
    return res.status(425).json({ error: "Export not completed yet" });
  }

  const filePath = path.join("/app/exports", `export_${exportId}.csv`);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File not found" });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="export_${exportId}.csv"`
  );
  res.setHeader("Accept-Ranges", "bytes");

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (start >= fileSize || end >= fileSize) {
      res.status(416).send("Requested Range Not Satisfiable");
      return;
    }

    const chunkSize = end - start + 1;

    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
    res.setHeader("Content-Length", chunkSize);

    const stream = fs.createReadStream(filePath, { start, end });
    stream.pipe(res);
  } else {
    res.setHeader("Content-Length", fileSize);
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }
});


router.delete("/exports/:id", async (req, res) => {
  const exportId = req.params.id;
  const filePath = `/app/exports/export_${exportId}.csv`;

  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  await queue.del(exportId);

  res.sendStatus(204);
});

router.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

module.exports = router;
