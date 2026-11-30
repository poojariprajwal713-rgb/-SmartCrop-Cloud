require("dotenv").config();

const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete("sslmode");

const pool = new Pool({
    connectionString: url.toString(),
    ssl: {
        ca: fs.readFileSync(
            path.join(__dirname, "supabase-ca.crt"),
            "utf8"
        ),
        rejectUnauthorized: true
    },
    max: 5,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000
});

module.exports = pool;