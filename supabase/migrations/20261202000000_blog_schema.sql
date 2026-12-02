create schema blog;
create schema api;
create schema dev_api;

revoke all on schema blog, api, dev_api from public, anon, authenticated;
grant usage on schema blog, api, dev_api to service_role;

-- Install the same table layout, foreign keys and category seeds for both environments.
do $install$
declare
  table_prefix text;
begin
  foreach table_prefix in array array['blog_', 'dev_blog_'] loop
    execute replace($tables$
create table blog.__table_prefix__categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references blog.__table_prefix__categories,
  slug text not null check (slug ~ '^[A-Za-z-]+$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  sort_order integer not null check (sort_order > 0),
  unique nulls not distinct (parent_id, slug),
  check (parent_id is distinct from id)
);

create table blog.__table_prefix__posts (
  id uuid primary key default gen_random_uuid(),
  idx bigint generated always as identity unique,
  category_id uuid not null references blog.__table_prefix__categories,
  title text not null check (length(btrim(title)) between 1 and 300),
  content text not null check (length(btrim(content)) > 0),
  summary text not null,
  author text not null,
  is_private boolean not null default false,
  is_fixed boolean not null default false,
  is_complete boolean not null default false,
  written_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table blog.__table_prefix__comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references blog.__table_prefix__posts,
  parent_id uuid,
  reply_to_id uuid,
  number integer not null check (number > 0),
  name text not null,
  content text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz,
  unique (post_id, id),
  unique nulls not distinct (post_id, parent_id, number),
  foreign key (post_id, parent_id) references blog.__table_prefix__comments(post_id, id),
  foreign key (post_id, reply_to_id) references blog.__table_prefix__comments(post_id, id),
  check ((parent_id is null) = (reply_to_id is null))
);

create table blog.__table_prefix__admin_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table blog.__table_prefix__attachments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references blog.__table_prefix__posts,
  session_id uuid references blog.__table_prefix__admin_sessions on delete set null,
  filename text not null unique,
  originalname text not null,
  mimetype text not null,
  size integer not null check (size between 1 and 10485760),
  kind text not null check (kind in ('img', 'file')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (post_id is null or session_id is null)
);

create index __table_prefix__attachments_post_idx on blog.__table_prefix__attachments(post_id);
create index __table_prefix__admin_sessions_expiry_idx on blog.__table_prefix__admin_sessions(expires_at);
create index __table_prefix__posts_category_idx on blog.__table_prefix__posts(category_id, idx desc);

insert into blog.__table_prefix__categories (slug, name, sort_order) values
  ('skydown', 'skydown', 1), ('time-line', 'time-line', 2),
  ('front-end', 'front-end', 3), ('back-end', 'back-end', 4), ('develop', 'develop', 5);

insert into blog.__table_prefix__categories (parent_id, slug, name, sort_order)
select parent.id, child.slug, child.name, child.position
from (values
  ('front-end', 'html', 'html', 1), ('front-end', 'css', 'css', 2),
  ('front-end', 'javascript', 'javascript', 3), ('front-end', 'Vuejs', 'Vue.js', 4),
  ('front-end', 'jenkins', 'jenkins', 5), ('front-end', 'webpack', 'webpack/gulp', 6),
  ('front-end', 'etc', 'etc', 7), ('back-end', 'IIS', 'IIS', 1),
  ('back-end', 'Apache', 'Apache', 2), ('back-end', 'Nodejs', 'Node.js', 3),
  ('back-end', 'PHP', 'PHP', 4), ('back-end', 'MySQL', 'MySQL', 5),
  ('back-end', 'MongoDB', 'MongoDB', 6), ('back-end', 'Electron', 'Electron', 7),
  ('back-end', 'Security', 'Security', 8), ('back-end', 'Network', 'Network', 9),
  ('back-end', 'etc', 'etc', 10)
) as child(parent_slug, slug, name, position)
join blog.__table_prefix__categories parent on parent.slug = child.parent_slug and parent.parent_id is null;
$tables$, '__table_prefix__', table_prefix);
  end loop;
end;
$install$;

revoke all on all tables in schema blog from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema blog to service_role;
grant usage on all sequences in schema blog to service_role;
