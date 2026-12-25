-- The store's role names, created here in every environment so they exist
-- before the first request: app/shared/access.ts names them.

insert into auth.roles (name) values ('owner'), ('staff') on conflict (name) do nothing;
