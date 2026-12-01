-- The size of each value, kept beside it, so the per-account quota is a sum
-- over a handful of integers instead of re-serialising the whole account on
-- every write. Same measure as before (the JSONB text form): the limit does
-- not move. The app sets it on every upsert.
ALTER TABLE kv_store ADD COLUMN bytes INTEGER NOT NULL DEFAULT 0;
UPDATE kv_store SET bytes = octet_length(value::text);
