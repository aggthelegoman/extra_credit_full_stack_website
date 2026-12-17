const knex = require("knex");

const useSsl = process.env.DB_SSL === "true";

const connection = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    }
  : {
      host: process.env.DB_HOST || "localhost",
      user: process.env.DB_USER || "postgres",
      password: process.env.DB_PASSWORD || "postgres",
      database: process.env.DB_NAME || "country_catalog",
      port: Number(process.env.DB_PORT) || 5432,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    };

const db = knex({
  client: "pg",
  connection,
});

module.exports = db;
