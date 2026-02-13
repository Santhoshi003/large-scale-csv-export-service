# 🚀 Large-Scale CSV Export Service

##  Project Overview

This project implements a **scalable CSV export system** capable of streaming **10 million database rows** efficiently using:

* Asynchronous I/O
* PostgreSQL cursors
* Streaming with backpressure handling
* Background job processing
* Redis-based job state tracking
* Resumable downloads (HTTP Range)
* On-the-fly GZIP compression
* Docker containerization with 150MB memory limit

The architecture mirrors real-world export systems used in SaaS, analytics, and e-commerce platforms.

---

# 🏗 System Architecture

### Services (Docker Compose)

* **app** – Express API server
* **worker** – Background export processor
* **db** – PostgreSQL 15 (auto-seeded with 10M rows)
* **redis** – Job queue and metadata store

### Export Flow

1. Client initiates export
2. Job metadata stored in Redis
3. Worker consumes job
4. PostgreSQL cursor streams rows in chunks (1000 rows)
5. CSV written incrementally with backpressure handling
6. Client polls status
7. Client downloads file (supports Range & GZIP)

---

# 📁 Project Structure

```
large-scale-csv-export-service/
│
├── app/
│   ├── index.js
│   ├── routes.js
│   ├── exporter.js
│   ├── worker.js
│   ├── db.js
│   └── queue.js
│
├── seeds/
│   └── init.sql
│
├── exports/
│
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── package.json
└── README.md
```

---

# ⚙️ Setup Instructions

### 1️⃣ Clone Repository

```
git clone <repository-url>
cd large-scale-csv-export-service
```

### 2️⃣ Create Environment File

```
cp .env.example .env
```

### 3️⃣ Start All Services

```
docker-compose up --build
```

All services should become healthy within 3 minutes.

---

# 🗄 Database Seeding

On first startup, PostgreSQL automatically:

* Creates `users` table
* Inserts **10,000,000 rows**
* Creates required indexes

### Verify

```
docker exec -it large-scale-csv-export-service-db-1 psql -U exporter -d exports_db
SELECT COUNT(*) FROM users;
```

Expected output:

```
10000000
```

---

# 🌐 API Endpoints

## ➤ Start Export

```
POST /exports/csv
```

Optional query parameters:

* `country_code`
* `subscription_tier`
* `min_ltv`
* `columns`
* `delimiter`
* `quoteChar`

Response:

```json
{
  "exportId": "uuid",
  "status": "pending"
}
```

---

## ➤ Check Status

```
GET /exports/{exportId}/status
```

Returns:

```json
{
  "exportId": "uuid",
  "status": "processing | completed | failed",
  "progress": {
    "totalRows": 10000000,
    "processedRows": 5000000,
    "percentage": 50
  },
  "error": null,
  "createdAt": "ISO timestamp",
  "completedAt": null
}
```

---

## ➤ Download Export

```
GET /exports/{exportId}/download
```

Features:

* Streams file efficiently
* Supports HTTP Range (206 Partial Content)
* Supports GZIP compression
* Proper content headers

---

## ➤ Cancel Export

```
DELETE /exports/{exportId}
```

* Stops processing
* Deletes partial file
* Returns 204

---

## ➤ Health Check

```
GET /health
```

Response:

```json
{ "status": "ok" }
```

API remains responsive during large exports.

---

# 🔥 Key Features

✔ Handles 10 million rows
✔ Cursor-based streaming
✔ Backpressure-safe writing
✔ Background worker processing
✔ Redis job queue
✔ Column selection
✔ Custom delimiter & quote
✔ Range-based resumable downloads
✔ GZIP compression
✔ Concurrent export support
✔ 150MB memory limit enforcement

---

# 🔒 Environment Variables

Defined in `.env.example`:

```
API_PORT=8080
DB_HOST=db
DB_PORT=5432
DB_USER=exporter
DB_PASSWORD=secret
DB_NAME=exports_db
DATABASE_URL=postgresql://exporter:secret@db:5432/exports_db
REDIS_HOST=redis
REDIS_PORT=6379
EXPORT_STORAGE_PATH=/app/exports
```

---

#  Conclusion

This project demonstrates a **production-grade, memory-efficient, asynchronous CSV export service** capable of handling millions of records reliably and concurrently.

It follows best practices in:

* Large dataset streaming
* Background job management
* Backpressure handling
* Containerized deployment
