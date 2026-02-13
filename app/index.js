require("dotenv").config();
const express = require("express");
const routes = require("./routes");

const app = express();

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use(routes);

const PORT = process.env.API_PORT || 8080;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
