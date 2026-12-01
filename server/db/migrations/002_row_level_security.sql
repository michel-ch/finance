-- Second barrier between accounts. The data routes switch to this restricted
-- role for the length of one transaction and pin the account in app.user_id
-- (asUser in src/db.js); the policies below then hide every other account's
-- rows even from a statement that forgot its WHERE clause. The login role
-- keeps full access for signup, login and migrations.

DO $$ BEGIN
    CREATE ROLE finch_rls NOLOGIN;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
-- A non-superuser login role must be a member to SET ROLE to it.
DO $$ BEGIN
    EXECUTE format('GRANT finch_rls TO %I', current_user);
EXCEPTION WHEN OTHERS THEN NULL;   -- a superuser needs no membership
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON kv_store TO finch_rls;
-- Only what a data write needs from users: bump and read the revision.
-- No password hash, no email, no auth_attempts.
GRANT SELECT (id, data_rev), UPDATE (data_rev) ON users TO finch_rls;

ALTER TABLE kv_store ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- NULLIF: once set in a session, the setting reads '' (not NULL) afterwards.
-- No account pinned means no rows.
CREATE POLICY own_rows ON kv_store TO finch_rls
    USING (user_id = NULLIF(current_setting('app.user_id', true), '')::uuid);
CREATE POLICY own_row ON users TO finch_rls
    USING (id = NULLIF(current_setting('app.user_id', true), '')::uuid);
