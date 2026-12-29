-- Testteams (testmodus) zijn te herkennen en in één keer te verwijderen.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
