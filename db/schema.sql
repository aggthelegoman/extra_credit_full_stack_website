-- Country Catalog database schema
-- PostgreSQL

-- Create the database (run this separately if needed):
-- CREATE DATABASE country_catalog;

-- Country table (matches project requirements)
CREATE TABLE IF NOT EXISTS country (
    country_id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    country_name VARCHAR(30)  NOT NULL,
    popular_site VARCHAR(50)  NOT NULL,
    capital      VARCHAR(30)  NOT NULL,
    population   INTEGER      NOT NULL CHECK (population >= 0),
    visited      VARCHAR(1)   NULL CHECK (visited IN ('Y', 'N'))
);

-- Optional sample data
INSERT INTO country (country_name, popular_site, capital, population, visited) VALUES
('Japan',  'Mount Fuji',           'Tokyo',     124000000, 'N'),
('France', 'Eiffel Tower',         'Paris',      68000000, 'Y'),
('Brazil', 'Christ the Redeemer',  'Brasilia',  215000000, 'N');
