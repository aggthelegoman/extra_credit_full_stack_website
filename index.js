require("dotenv").config();

const express = require("express");
const path = require("path");
const session = require("express-session");
const db = require("./db/knex");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "change-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 8, // 8 hours
    },
  })
);

// Make auth state available to all views
app.use((req, res, next) => {
  res.locals.loggedIn = !!req.session.loggedIn;
  res.locals.username = req.session.username || "";
  next();
});

function requireLogin(req, res, next) {
  if (req.session.loggedIn) return next();
  return res.redirect("/?error=" + encodeURIComponent("Please log in to continue."));
}

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function validateCountryInput(body) {
  const errors = [];
  const country_name = clean(body.country_name);
  const popular_site = clean(body.popular_site);
  const capital = clean(body.capital);
  const populationRaw = clean(String(body.population ?? ""));
  const visitedRaw = clean(body.visited).toUpperCase();

  if (!country_name) errors.push("Country name is required.");
  if (country_name.length > 30) errors.push("Country name must be 30 characters or fewer.");

  if (!popular_site) errors.push("Popular site is required.");
  if (popular_site.length > 50) errors.push("Popular site must be 50 characters or fewer.");

  if (!capital) errors.push("Capital is required.");
  if (capital.length > 30) errors.push("Capital must be 30 characters or fewer.");

  if (populationRaw === "") {
    errors.push("Population is required.");
  } else if (!/^\d+$/.test(populationRaw)) {
    errors.push("Population must be a whole number greater than or equal to 0.");
  }

  const population = /^\d+$/.test(populationRaw) ? Number(populationRaw) : NaN;
  if (Number.isFinite(population) && (!Number.isInteger(population) || population < 0)) {
    errors.push("Population must be a whole number greater than or equal to 0.");
  }

  let visited = null;
  if (visitedRaw === "" || visitedRaw === "N" || visitedRaw === "Y") {
    visited = visitedRaw === "" ? null : visitedRaw;
  } else {
    errors.push("Visited must be Y, N, or left blank.");
  }

  return {
    errors,
    data: {
      country_name,
      popular_site,
      capital,
      population,
      visited,
    },
  };
}

async function ensureCountryTable() {
  const exists = await db.schema.hasTable("country");
  if (!exists) {
    await db.schema.createTable("country", (table) => {
      table.specificType("country_id", "INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY");
      table.string("country_name", 30).notNullable();
      table.string("popular_site", 50).notNullable();
      table.string("capital", 30).notNullable();
      table.integer("population").notNullable();
      table.string("visited", 1).nullable();
      table.check("?? >= 0", ["population"]);
      table.check("?? IN ('Y', 'N') OR ?? IS NULL", ["visited", "visited"]);
    });
    // Seed a couple of example rows so the table isn't empty on first run
    await db("country").insert([
      { country_name: "Japan", popular_site: "Mount Fuji", capital: "Tokyo", population: 124000000, visited: "N" },
      { country_name: "France", popular_site: "Eiffel Tower", capital: "Paris", population: 68000000, visited: "Y" },
      { country_name: "Brazil", popular_site: "Christ the Redeemer", capital: "Brasilia", population: 215000000, visited: "N" },
    ]);
    console.log("Created 'country' table and inserted sample data.");
  }
}

// ---------- Routes ----------

app.get("/", (req, res) => {
  res.render("index", {
    error: req.query.error || null,
    message: req.query.message || null,
  });
});

app.post("/login", (req, res) => {
  const username = clean(req.body.username);
  const password = typeof req.body.password === "string" ? req.body.password : "";

  const expectedUser = process.env.APP_USERNAME || "admin";
  const expectedPass = process.env.APP_PASSWORD || "password123";

  if (!username || !password) {
    return res.redirect("/?error=" + encodeURIComponent("Username and password are required."));
  }

  if (username === expectedUser && password === expectedPass) {
    req.session.loggedIn = true;
    req.session.username = username;
    return res.redirect("/?message=" + encodeURIComponent("Login successful. You can now maintain records."));
  }

  return res.redirect("/?error=" + encodeURIComponent("Invalid username or password."));
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.redirect("/?message=" + encodeURIComponent("You have been logged out."));
  });
});

// List countries (protected)
app.get("/countries", requireLogin, async (req, res) => {
  try {
    const countries = await db("country").select("*").orderBy("country_id", "asc");
    res.render("countries", {
      countries,
      error: req.query.error || null,
      message: req.query.message || null,
    });
  } catch (err) {
    console.error("Error loading countries:", err);
    res.status(500).render("error", { message: "Unable to load countries. Please try again later." });
  }
});

// Add country form
app.get("/countries/add", requireLogin, (req, res) => {
  res.render("country-form", {
    mode: "add",
    country: { country_name: "", popular_site: "", capital: "", population: "", visited: "" },
    errors: [],
  });
});

app.post("/countries/add", requireLogin, async (req, res) => {
  const { errors, data } = validateCountryInput(req.body);
  if (errors.length > 0) {
    return res.status(400).render("country-form", {
      mode: "add",
      country: { ...req.body },
      errors,
    });
  }

  try {
    await db("country").insert(data);
    res.redirect("/countries?message=" + encodeURIComponent("Country added successfully."));
  } catch (err) {
    console.error("Error adding country:", err);
    res.status(500).render("country-form", {
      mode: "add",
      country: { ...req.body },
      errors: ["Unable to save the country. Please try again."],
    });
  }
});

// Edit country form
app.get("/countries/edit/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.redirect("/countries?error=" + encodeURIComponent("Invalid country ID."));
  }

  try {
    const country = await db("country").where({ country_id: id }).first();
    if (!country) {
      return res.redirect("/countries?error=" + encodeURIComponent("Country not found."));
    }
    res.render("country-form", { mode: "edit", country, errors: [] });
  } catch (err) {
    console.error("Error loading country:", err);
    res.status(500).render("error", { message: "Unable to load the country record." });
  }
});

app.post("/countries/edit/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.redirect("/countries?error=" + encodeURIComponent("Invalid country ID."));
  }

  const { errors, data } = validateCountryInput(req.body);
  if (errors.length > 0) {
    return res.status(400).render("country-form", {
      mode: "edit",
      country: { ...req.body, country_id: id },
      errors,
    });
  }

  try {
    const updated = await db("country").where({ country_id: id }).update(data);
    if (updated === 0) {
      return res.redirect("/countries?error=" + encodeURIComponent("Country not found."));
    }
    res.redirect("/countries?message=" + encodeURIComponent("Country updated successfully."));
  } catch (err) {
    console.error("Error updating country:", err);
    res.status(500).render("country-form", {
      mode: "edit",
      country: { ...req.body, country_id: id },
      errors: ["Unable to update the country. Please try again."],
    });
  }
});

// Delete country (POST for safety) - confirmation handled on client
app.post("/countries/delete/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.redirect("/countries?error=" + encodeURIComponent("Invalid country ID."));
  }

  try {
    await db("country").where({ country_id: id }).del();
    res.redirect("/countries?message=" + encodeURIComponent("Country deleted."));
  } catch (err) {
    console.error("Error deleting country:", err);
    res.redirect("/countries?error=" + encodeURIComponent("Unable to delete the country."));
  }
});

// Map page for a country (protected)
app.get("/countries/map/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.redirect("/countries?error=" + encodeURIComponent("Invalid country ID."));
  }

  try {
    const country = await db("country").where({ country_id: id }).first();
    if (!country) {
      return res.redirect("/countries?error=" + encodeURIComponent("Country not found."));
    }
    res.render("map", { country });
  } catch (err) {
    console.error("Error loading map:", err);
    res.status(500).render("error", { message: "Unable to load the map for this country." });
  }
});

// Fallback: protect any unknown /countries/* paths from leaking behavior
app.use("/countries", requireLogin, (req, res) => {
  res.redirect("/countries");
});

// 404
app.use((req, res) => {
  res.status(404).render("error", { message: "Page not found." });
});

// Error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).render("error", { message: "Something went wrong. Please try again." });
});

async function start() {
  const maxRetries = 30;
  const delayMs = 3000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await ensureCountryTable();
      app.listen(PORT, () => {
        console.log(`Country Catalog server listening on port ${PORT}`);
      });
      return;
    } catch (err) {
      console.error(`Startup attempt ${attempt}/${maxRetries} failed: ${err.message}`);
      if (attempt === maxRetries) {
        console.error("Could not connect to the database after multiple attempts. Exiting.");
        console.error(err);
        process.exit(1);
      }
      console.log(`Retrying in ${delayMs / 1000} seconds...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

start();
