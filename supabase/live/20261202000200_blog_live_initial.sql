-- Initialize live from the table and RPC definitions in supabase/migrations.
begin;

do $shared_schema$
begin
  if to_regnamespace('blog') is null then
    create schema blog;
    grant usage on schema blog to service_role;
  elsif not has_schema_privilege('service_role', 'blog', 'USAGE') then
    raise exception 'The existing blog schema requires service_role USAGE before live initialization';
  end if;
end;
$shared_schema$;

create schema api;

revoke all on schema api from public, anon, authenticated;
grant usage on schema api to service_role;

create table blog.blog_categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references blog.blog_categories,
  slug text not null check (slug ~ '^[A-Za-z-]+$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  sort_order integer not null check (sort_order > 0),
  unique nulls not distinct (parent_id, slug),
  check (parent_id is distinct from id)
);

create table blog.blog_posts (
  id uuid primary key default gen_random_uuid(),
  idx bigint generated always as identity unique,
  category_id uuid not null references blog.blog_categories,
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

create table blog.blog_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references blog.blog_posts,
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
  foreign key (post_id, parent_id) references blog.blog_comments(post_id, id),
  foreign key (post_id, reply_to_id) references blog.blog_comments(post_id, id),
  check ((parent_id is null) = (reply_to_id is null))
);

create table blog.blog_admin_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table blog.blog_attachments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references blog.blog_posts,
  session_id uuid references blog.blog_admin_sessions on delete set null,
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

create index blog_attachments_post_idx on blog.blog_attachments(post_id);
create index blog_admin_sessions_expiry_idx on blog.blog_admin_sessions(expires_at);
create index blog_posts_category_idx on blog.blog_posts(category_id, idx desc);

insert into blog.blog_categories (slug, name, sort_order) values
  ('skydown', 'skydown', 1), ('time-line', 'time-line', 2),
  ('front-end', 'front-end', 3), ('back-end', 'back-end', 4), ('develop', 'develop', 5);

insert into blog.blog_categories (parent_id, slug, name, sort_order)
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
join blog.blog_categories parent on parent.slug = child.parent_slug and parent.parent_id is null;

revoke all on table
  blog.blog_categories,
  blog.blog_posts,
  blog.blog_comments,
  blog.blog_attachments,
  blog.blog_admin_sessions
from public, anon, authenticated;

grant select, insert, update, delete on table
  blog.blog_categories,
  blog.blog_posts,
  blog.blog_comments,
  blog.blog_attachments,
  blog.blog_admin_sessions
to service_role;

revoke all on sequence blog.blog_posts_idx_seq from public, anon, authenticated;
grant usage on sequence blog.blog_posts_idx_seq to service_role;

create function api.categories() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(c) order by c.sort_order, c.slug), '[]') from blog.blog_categories c;
$$;

create function api.save_category(p_id uuid, p_name text, p_position integer)
returns jsonb language plpgsql set search_path = '' as $$
declare
  group_id uuid;
  siblings uuid[];
begin
  select parent_id into group_id from blog.blog_categories where id = p_id;
  if not found then raise exception using errcode = 'P0002', message = 'category not found'; end if;
  perform id from blog.blog_categories where parent_id is not distinct from group_id order by id for update;
  if p_name is not null then
    update blog.blog_categories set name = btrim(p_name) where id = p_id;
  end if;
  if p_position is not null then
    select array_agg(id order by sort_order, id) into siblings
    from blog.blog_categories where parent_id is not distinct from group_id and id <> p_id;
    siblings := coalesce(siblings, '{}');
    if p_position < 1 or p_position > cardinality(siblings) + 1 then
      raise exception using errcode = '22023', message = 'invalid position';
    end if;
    siblings := siblings[1:p_position - 1] || p_id || siblings[p_position:];
    update blog.blog_categories c set sort_order = ordered.position
    from unnest(siblings) with ordinality as ordered(id, position) where c.id = ordered.id;
  end if;
  return (select jsonb_agg(to_jsonb(c) order by c.sort_order, c.slug)
    from blog.blog_categories c where c.parent_id is not distinct from group_id);
end;
$$;

create function api.create_session(p_token_hash text)
returns uuid language plpgsql set search_path = '' as $$
declare result uuid;
begin
  delete from blog.blog_admin_sessions where expires_at <= now();
  insert into blog.blog_admin_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '2 hours') returning id into result;
  return result;
end;
$$;

create function api.find_session(p_token_hash text)
returns uuid language sql stable set search_path = '' as $$
  select id from blog.blog_admin_sessions where token_hash = p_token_hash and expires_at > now();
$$;

create function api.delete_session(p_token_hash text)
returns void language sql set search_path = '' as $$
  delete from blog.blog_admin_sessions where token_hash = p_token_hash;
$$;

create function blog.blog_comment_data(c blog.blog_comments)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'idx', c.number,
    'name', case when c.deleted_at is null then c.name else '' end,
    'content', case when c.deleted_at is null then c.content else '' end,
    'originUser', (select name from blog.blog_comments where id = c.reply_to_id and deleted_at is null),
    'view', c.deleted_at is null, 'date', c.created_at, 'updateDate', c.updated_at
  );
$$;

create function blog.blog_post_data(p blog.blog_posts, p_detail boolean, p_expand_replies boolean default false)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    '_id', p.id, 'idx', p.idx, 'title', p.title,
    'content', case when p_detail then p.content else p.summary end, 'author', p.author,
    'category', coalesce(parent.slug, c.slug), 'subCategory', case when parent.id is not null then c.slug else '' end,
    'categoryName', coalesce(parent.name, c.name), 'subCategoryName', case when parent.id is not null then c.name else '' end,
    'auth', p.is_private, 'fixed', p.is_fixed, 'complete', p.is_complete,
    'view', p.deleted_at is null, 'date', p.written_at, 'updateDate', p.updated_at,
    'images', coalesce((select jsonb_agg(jsonb_build_object('imgName', a.filename, 'registered', true) order by a.sort_order, a.id)
      from blog.blog_attachments a where a.post_id = p.id and a.kind = 'img' and a.deleted_at is null), '[]'),
    'files', coalesce((select jsonb_agg(jsonb_build_object('fileName', a.filename, 'fileOriginName', a.originalname, 'size', a.size, 'registered', true) order by a.sort_order, a.id)
      from blog.blog_attachments a where a.post_id = p.id and a.kind = 'file' and a.deleted_at is null), '[]'),
    'replyCount', (select count(*) from blog.blog_comments r where r.post_id = p.id and r.parent_id is null),
    'reply', case when p_detail or p_expand_replies then coalesce((
      select jsonb_agg(blog.blog_comment_data(r) || jsonb_build_object('slave', coalesce((
        select jsonb_agg(blog.blog_comment_data(child) order by child.number)
        from blog.blog_comments child where child.parent_id = r.id
      ), '[]')) order by r.number) from blog.blog_comments r where r.post_id = p.id and r.parent_id is null
    ), '[]') else '[]'::jsonb end
  )
  from blog.blog_categories c left join blog.blog_categories parent on parent.id = c.parent_id
  where c.id = p.category_id;
$$;

create function api.posts_read(
  p_category text default null, p_sub text default null, p_idx bigint default null,
  p_keyword text default null, p_page integer default 1, p_admin boolean default false, p_edit boolean default false,
  p_expand_replies boolean default false
) returns jsonb language sql stable set search_path = '' as $$
  with matches as (
    select p.*
    from blog.blog_posts p
    join blog.blog_categories c on c.id = p.category_id
    left join blog.blog_categories parent on parent.id = c.parent_id
    where p.deleted_at is null and (p_admin or not p.is_private)
      and (not p_edit or p_admin)
      and (p_idx is null or p.idx = p_idx)
      and (p_category is null or coalesce(parent.slug, c.slug) = p_category)
      and (p_sub is null or (parent.id is not null and c.slug = p_sub))
      and (p_keyword is null or
        case when p_keyword = 'complete' then not p.is_complete
          else strpos(lower(p.title), lower(p_keyword)) > 0 or strpos(lower(p.content), lower(p_keyword)) > 0 end)
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'post', coalesce((select jsonb_agg(blog.blog_post_data(p, p_idx is not null, p_expand_replies) order by p.idx desc)
      from (select * from matches order by idx desc limit 10 offset ((greatest(p_page, 1)::bigint - 1) * 10)) p), '[]')
  );
$$;

create function api.create_attachment(p_session uuid, p_filename text, p_originalname text, p_mimetype text, p_size integer, p_kind text)
returns void language sql set search_path = '' as $$
  insert into blog.blog_attachments(session_id, filename, originalname, mimetype, size, kind)
  values (p_session, p_filename, p_originalname, p_mimetype, p_size, p_kind);
$$;

create function api.read_attachment(p_filename text, p_session uuid, p_temp boolean)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('filename', a.filename, 'originalname', a.originalname, 'mimetype', a.mimetype, 'kind', a.kind)
  from blog.blog_attachments a left join blog.blog_posts p on p.id = a.post_id
  where a.filename = p_filename and a.deleted_at is null and (
    (p_temp and a.post_id is null and a.session_id = p_session)
    or (not p_temp and p.id is not null and p.deleted_at is null and (not p.is_private or p_session is not null))
  );
$$;

create function api.post_exists(p_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists(select from blog.blog_posts where id = p_id);
$$;

create function api.save_post(p_id uuid, p_edit boolean, p_session uuid, p_blog_post jsonb, p_names text[])
returns jsonb language plpgsql set search_path = '' as $$
declare
  saved blog.blog_posts;
  selected_category uuid;
  requested_count integer := cardinality(p_names);
  updated_count integer;
begin
  if not p_edit then
    select * into saved from blog.blog_posts where id = p_id for update;
    if found and saved.deleted_at is null then return blog.blog_post_data(saved, true); end if;
    if found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  end if;

  select c.id into selected_category from blog.blog_categories c left join blog.blog_categories parent on parent.id = c.parent_id
  where (p_blog_post->>'categoryId' is not null and c.id = (p_blog_post->>'categoryId')::uuid)
    or (p_blog_post->>'categoryId' is null and coalesce(parent.slug, c.slug) = p_blog_post->>'category'
      and coalesce(case when parent.id is not null then c.slug end, '') = coalesce(p_blog_post->>'subCategory', ''));
  if selected_category is null or exists(select from blog.blog_categories where parent_id = selected_category) then
    raise exception using errcode = '22023', message = 'invalid category';
  end if;

  if p_edit then
    update blog.blog_posts set category_id = selected_category, title = p_blog_post->>'title', content = p_blog_post->>'content',
      summary = p_blog_post->>'summary', is_private = (p_blog_post->>'auth')::boolean,
      is_fixed = (p_blog_post->>'fixed')::boolean, is_complete = (p_blog_post->>'complete')::boolean,
      written_at = coalesce((p_blog_post->>'date')::timestamptz, written_at), updated_at = now()
    where id = p_id and deleted_at is null returning * into saved;
    if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  else
    insert into blog.blog_posts (id, category_id, title, content, summary, author, is_private, is_fixed, is_complete, written_at)
    values (p_id, selected_category, p_blog_post->>'title', p_blog_post->>'content', p_blog_post->>'summary',
      p_blog_post->>'author', (p_blog_post->>'auth')::boolean, (p_blog_post->>'fixed')::boolean,
      (p_blog_post->>'complete')::boolean, coalesce((p_blog_post->>'date')::timestamptz, now()))
    on conflict (id) do nothing returning * into saved;
    if not found then
      select * into saved from blog.blog_posts where id = p_id and deleted_at is null;
      if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
      return blog.blog_post_data(saved, true);
    end if;
  end if;
  update blog.blog_attachments a set post_id = p_id, session_id = null, sort_order = picks.position
  from unnest(p_names) with ordinality as picks(filename, position)
  where a.filename = picks.filename and a.deleted_at is null and (a.post_id = p_id or (a.post_id is null and a.session_id = p_session));
  get diagnostics updated_count = row_count;
  if updated_count <> requested_count then raise exception using errcode = '22023', message = 'invalid attachment'; end if;
  update blog.blog_attachments set deleted_at = now() where post_id = p_id and deleted_at is null and not (filename = any(p_names));
  return blog.blog_post_data(saved, true);
end;
$$;

create function api.delete_post(p_id uuid)
returns jsonb language sql set search_path = '' as $$
  with removed as (update blog.blog_posts set deleted_at = now(), updated_at = now()
    where id = p_id and deleted_at is null returning *) select blog.blog_post_data(removed, true) from removed;
$$;

create function api.write_comment(p_post uuid, p_admin boolean, p_parent integer, p_reply_to uuid,
  p_name text, p_content text, p_hash text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  parent_comment uuid;
  result blog.blog_comments;
begin
  perform id from blog.blog_posts where id = p_post and deleted_at is null and (p_admin or not is_private) for update;
  if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  if p_parent is not null then
    select id into parent_comment from blog.blog_comments where post_id = p_post and parent_id is null and number = p_parent;
    if parent_comment is null or not exists (
      select from blog.blog_comments where post_id = p_post and id = p_reply_to
        and (id = parent_comment or parent_id = parent_comment) and deleted_at is null
    ) then raise exception using errcode = '22023', message = 'invalid reply target'; end if;
  end if;
  insert into blog.blog_comments (post_id, parent_id, reply_to_id, number, name, content, password_hash)
  select p_post, parent_comment, p_reply_to, coalesce(max(number), 0) + 1, p_name, p_content, p_hash
  from blog.blog_comments where post_id = p_post and parent_id is not distinct from parent_comment
  returning * into result;
  return blog.blog_comment_data(result) || jsonb_build_object('parentIdx', p_parent);
end;
$$;

create function api.comment_credential(p_post uuid, p_admin boolean, p_parent integer, p_child integer)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'hash', c.password_hash)
  from blog.blog_posts p join blog.blog_comments parent on parent.post_id = p.id and parent.parent_id is null and parent.number = p_parent
  join blog.blog_comments c on c.post_id = p.id and
    (case when p_child is null then c.id = parent.id else c.parent_id = parent.id and c.number = p_child end)
  where p.id = p_post and p.deleted_at is null and (p_admin or not p.is_private) and c.deleted_at is null;
$$;

create function api.change_comment(p_id uuid, p_hash text, p_admin boolean, p_content text, p_delete boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare result blog.blog_comments;
begin
  perform p.id from blog.blog_posts p join blog.blog_comments c on c.post_id = p.id
  where c.id = p_id and p.deleted_at is null and (p_admin or not p.is_private) for update of p;
  if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  update blog.blog_comments set content = case when p_delete then content else p_content end,
    updated_at = now(), deleted_at = case when p_delete then now() end
  where id = p_id and password_hash = p_hash and deleted_at is null returning * into result;
  if not found then raise exception using errcode = 'P0002', message = 'comment not found'; end if;
  return blog.blog_comment_data(result);
end;
$$;

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on function
  blog.blog_comment_data(blog.blog_comments),
  blog.blog_post_data(blog.blog_posts, boolean, boolean)
from public, anon, authenticated;

grant execute on all functions in schema api to service_role;
grant execute on function
  blog.blog_comment_data(blog.blog_comments),
  blog.blog_post_data(blog.blog_posts, boolean, boolean)
to service_role;

notify pgrst, 'reload schema';
commit;
