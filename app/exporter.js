const fs = require("fs");
const { stringify } = require("csv-stringify");
const db = require("./db");
const queue = require("./queue");

module.exports = async function exportCSV(exportId) {
  const client = await db.connect();
  const filePath = `/app/exports/export_${exportId}.csv`;

  const output = fs.createWriteStream(filePath);

  let processed = 0;
  let totalRows = 0;

  try {
    const jobData = await queue.hGetAll(exportId);

    const delimiter = jobData.delimiter || ",";
    const quoteChar = jobData.quoteChar || '"';

    let conditions = [];
    let values = [];
    let index = 1;

    if (jobData.country_code) {
      conditions.push(`country_code = $${index++}`);
      values.push(jobData.country_code);
    }

    if (jobData.subscription_tier) {
      conditions.push(`subscription_tier = $${index++}`);
      values.push(jobData.subscription_tier);
    }

    if (jobData.min_ltv) {
      conditions.push(`lifetime_value >= $${index++}`);
      values.push(jobData.min_ltv);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const allowedColumns = [
      "id",
      "name",
      "email",
      "signup_date",
      "country_code",
      "subscription_tier",
      "lifetime_value"
    ];

    let selectedColumns = allowedColumns;

    if (jobData.columns) {
      const requested = jobData.columns.split(",").map(c => c.trim());
      selectedColumns = requested.filter(col =>
        allowedColumns.includes(col)
      );

      if (selectedColumns.length === 0) {
        selectedColumns = allowedColumns;
      }
    }

    const columnList = selectedColumns.join(",");

    const countResult = await client.query(
      `SELECT COUNT(*) FROM users ${whereClause}`,
      values
    );

    totalRows = parseInt(countResult.rows[0].count);

    await queue.hSet(exportId, {
      status: "processing",
      totalRows: totalRows,
      processedRows: 0,
      percentage: 0
    });

    const csv = stringify({
      header: true,
      columns: selectedColumns,
      delimiter: delimiter,
      quote: quoteChar
    });

    csv.pipe(output);

    await client.query("BEGIN");

    await client.query(
      `DECLARE user_cursor CURSOR FOR SELECT ${columnList} FROM users ${whereClause}`,
      values
    );

    while (true) {
      const res = await client.query("FETCH 1000 FROM user_cursor");
      if (res.rows.length === 0) break;

      for (const row of res.rows) {
        if (!csv.write(row)) {
          await new Promise(resolve => csv.once("drain", resolve));
        }
      }

      processed += res.rows.length;

      const percentage = totalRows
        ? ((processed / totalRows) * 100).toFixed(2)
        : 0;

      await queue.hSet(exportId, {
        status: "processing",
        processedRows: processed,
        percentage: percentage
      });
    }

    await client.query("CLOSE user_cursor");
    await client.query("COMMIT");

    csv.end();
    await new Promise(resolve => output.on("finish", resolve));

    await queue.hSet(exportId, {
      status: "completed",
      completedAt: new Date().toISOString(),
      processedRows: totalRows,
      percentage: 100
    });

  } catch (err) {
    console.error("Export error:", err);

    await queue.hSet(exportId, {
      status: "failed",
      error: err.message
    });

    await client.query("ROLLBACK");

  } finally {
    client.release();
  }
};
