-- Sign in with Google (worker/auth.ts): a user can be linked to one Google account, by Google's ID for it (the "sub"
-- in Google's sign-in token, which never changes). Their Google email goes in users.email, and their name from Google
-- here, for the account menu. A user without a google_sub is a guest.
ALTER TABLE users ADD COLUMN google_sub TEXT;
ALTER TABLE users ADD COLUMN account_name TEXT;
CREATE UNIQUE INDEX users_by_google_sub ON users(google_sub);
