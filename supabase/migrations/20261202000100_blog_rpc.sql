-- Bind each RPC schema to its own tables and private helper functions at install time.
do $install$
declare
  table_prefix text;
  rpc_schema text;
begin
  for table_prefix, rpc_schema in values ('blog_', 'api'), ('dev_blog_', 'dev_api') loop
    execute replace(replace($functions$
create function __rpc_schema__.categories() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(c) order by c.sort_order, c.slug), '[]') from blog.__table_prefix__categories c;
$$;

create function __rpc_schema__.save_category(p_id uuid, p_name text, p_position integer)
returns jsonb language plpgsql set search_path = '' as $$
declare
  group_id uuid;
  siblings uuid[];
begin
  select parent_id into group_id from blog.__table_prefix__categories where id = p_id;
  if not found then raise exception using errcode = 'P0002', message = 'category not found'; end if;
  perform id from blog.__table_prefix__categories where parent_id is not distinct from group_id order by id for update;
  if p_name is not null then
    update blog.__table_prefix__categories set name = btrim(p_name) where id = p_id;
  end if;
  if p_position is not null then
    select array_agg(id order by sort_order, id) into siblings
    from blog.__table_prefix__categories where parent_id is not distinct from group_id and id <> p_id;
    siblings := coalesce(siblings, '{}');
    if p_position < 1 or p_position > cardinality(siblings) + 1 then
      raise exception using errcode = '22023', message = 'invalid position';
    end if;
    siblings := siblings[1:p_position - 1] || p_id || siblings[p_position:];
    update blog.__table_prefix__categories c set sort_order = ordered.position
    from unnest(siblings) with ordinality as ordered(id, position) where c.id = ordered.id;
  end if;
  return (select jsonb_agg(to_jsonb(c) order by c.sort_order, c.slug)
    from blog.__table_prefix__categories c where c.parent_id is not distinct from group_id);
end;
$$;

create function __rpc_schema__.create_session(p_token_hash text)
returns uuid language plpgsql set search_path = '' as $$
declare result uuid;
begin
  delete from blog.__table_prefix__admin_sessions where expires_at <= now();
  insert into blog.__table_prefix__admin_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '2 hours') returning id into result;
  return result;
end;
$$;

create function __rpc_schema__.find_session(p_token_hash text)
returns uuid language sql stable set search_path = '' as $$
  select id from blog.__table_prefix__admin_sessions where token_hash = p_token_hash and expires_at > now();
$$;

create function __rpc_schema__.delete_session(p_token_hash text)
returns void language sql set search_path = '' as $$
  delete from blog.__table_prefix__admin_sessions where token_hash = p_token_hash;
$$;

create function blog.__table_prefix__comment_data(c blog.__table_prefix__comments)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'idx', c.number,
    'name', case when c.deleted_at is null then c.name else '' end,
    'content', case when c.deleted_at is null then c.content else '' end,
    'originUser', (select name from blog.__table_prefix__comments where id = c.reply_to_id and deleted_at is null),
    'view', c.deleted_at is null, 'date', c.created_at, 'updateDate', c.updated_at
  );
$$;

create function blog.__table_prefix__post_data(p blog.__table_prefix__posts, p_detail boolean, p_expand_replies boolean default false)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    '_id', p.id, 'idx', p.idx, 'title', p.title,
    'content', case when p_detail then p.content else p.summary end, 'author', p.author,
    'category', coalesce(parent.slug, c.slug), 'subCategory', case when parent.id is not null then c.slug else '' end,
    'categoryName', coalesce(parent.name, c.name), 'subCategoryName', case when parent.id is not null then c.name else '' end,
    'auth', p.is_private, 'fixed', p.is_fixed, 'complete', p.is_complete,
    'view', p.deleted_at is null, 'date', p.written_at, 'updateDate', p.updated_at,
    'images', coalesce((select jsonb_agg(jsonb_build_object('imgName', a.filename, 'registered', true) order by a.sort_order, a.id)
      from blog.__table_prefix__attachments a where a.post_id = p.id and a.kind = 'img' and a.deleted_at is null), '[]'),
    'files', coalesce((select jsonb_agg(jsonb_build_object('fileName', a.filename, 'fileOriginName', a.originalname, 'size', a.size, 'registered', true) order by a.sort_order, a.id)
      from blog.__table_prefix__attachments a where a.post_id = p.id and a.kind = 'file' and a.deleted_at is null), '[]'),
    'replyCount', (select count(*) from blog.__table_prefix__comments r where r.post_id = p.id and r.parent_id is null),
    'reply', case when p_detail or p_expand_replies then coalesce((
      select jsonb_agg(blog.__table_prefix__comment_data(r) || jsonb_build_object('slave', coalesce((
        select jsonb_agg(blog.__table_prefix__comment_data(child) order by child.number)
        from blog.__table_prefix__comments child where child.parent_id = r.id
      ), '[]')) order by r.number) from blog.__table_prefix__comments r where r.post_id = p.id and r.parent_id is null
    ), '[]') else '[]'::jsonb end
  )
  from blog.__table_prefix__categories c left join blog.__table_prefix__categories parent on parent.id = c.parent_id
  where c.id = p.category_id;
$$;

create function __rpc_schema__.posts_read(
  p_category text default null, p_sub text default null, p_idx bigint default null,
  p_keyword text default null, p_page integer default 1, p_admin boolean default false, p_edit boolean default false,
  p_expand_replies boolean default false
) returns jsonb language sql stable set search_path = '' as $$
  with matches as (
    select p.*
    from blog.__table_prefix__posts p
    join blog.__table_prefix__categories c on c.id = p.category_id
    left join blog.__table_prefix__categories parent on parent.id = c.parent_id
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
    'post', coalesce((select jsonb_agg(blog.__table_prefix__post_data(p, p_idx is not null, p_expand_replies) order by p.idx desc)
      from (select * from matches order by idx desc limit 10 offset ((greatest(p_page, 1)::bigint - 1) * 10)) p), '[]')
  );
$$;

create function __rpc_schema__.create_attachment(p_session uuid, p_filename text, p_originalname text, p_mimetype text, p_size integer, p_kind text)
returns void language sql set search_path = '' as $$
  insert into blog.__table_prefix__attachments(session_id, filename, originalname, mimetype, size, kind)
  values (p_session, p_filename, p_originalname, p_mimetype, p_size, p_kind);
$$;

create function __rpc_schema__.read_attachment(p_filename text, p_session uuid, p_temp boolean)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('filename', a.filename, 'originalname', a.originalname, 'mimetype', a.mimetype, 'kind', a.kind)
  from blog.__table_prefix__attachments a left join blog.__table_prefix__posts p on p.id = a.post_id
  where a.filename = p_filename and a.deleted_at is null and (
    (p_temp and a.post_id is null and a.session_id = p_session)
    or (not p_temp and p.id is not null and p.deleted_at is null and (not p.is_private or p_session is not null))
  );
$$;

create function __rpc_schema__.post_exists(p_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists(select from blog.__table_prefix__posts where id = p_id);
$$;

create function __rpc_schema__.save_post(p_id uuid, p_edit boolean, p_session uuid, p_blog_post jsonb, p_names text[])
returns jsonb language plpgsql set search_path = '' as $$
declare
  saved blog.__table_prefix__posts;
  selected_category uuid;
  requested_count integer := cardinality(p_names);
  updated_count integer;
begin
  if not p_edit then
    select * into saved from blog.__table_prefix__posts where id = p_id for update;
    if found and saved.deleted_at is null then return blog.__table_prefix__post_data(saved, true); end if;
    if found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  end if;

  select c.id into selected_category from blog.__table_prefix__categories c left join blog.__table_prefix__categories parent on parent.id = c.parent_id
  where (p_blog_post->>'categoryId' is not null and c.id = (p_blog_post->>'categoryId')::uuid)
    or (p_blog_post->>'categoryId' is null and coalesce(parent.slug, c.slug) = p_blog_post->>'category'
      and coalesce(case when parent.id is not null then c.slug end, '') = coalesce(p_blog_post->>'subCategory', ''));
  if selected_category is null or exists(select from blog.__table_prefix__categories where parent_id = selected_category) then
    raise exception using errcode = '22023', message = 'invalid category';
  end if;

  if p_edit then
    update blog.__table_prefix__posts set category_id = selected_category, title = p_blog_post->>'title', content = p_blog_post->>'content',
      summary = p_blog_post->>'summary', is_private = (p_blog_post->>'auth')::boolean,
      is_fixed = (p_blog_post->>'fixed')::boolean, is_complete = (p_blog_post->>'complete')::boolean,
      written_at = coalesce((p_blog_post->>'date')::timestamptz, written_at), updated_at = now()
    where id = p_id and deleted_at is null returning * into saved;
    if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  else
    insert into blog.__table_prefix__posts (id, category_id, title, content, summary, author, is_private, is_fixed, is_complete, written_at)
    values (p_id, selected_category, p_blog_post->>'title', p_blog_post->>'content', p_blog_post->>'summary',
      p_blog_post->>'author', (p_blog_post->>'auth')::boolean, (p_blog_post->>'fixed')::boolean,
      (p_blog_post->>'complete')::boolean, coalesce((p_blog_post->>'date')::timestamptz, now()))
    on conflict (id) do nothing returning * into saved;
    if not found then
      select * into saved from blog.__table_prefix__posts where id = p_id and deleted_at is null;
      if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
      return blog.__table_prefix__post_data(saved, true);
    end if;
  end if;
  update blog.__table_prefix__attachments a set post_id = p_id, session_id = null, sort_order = picks.position
  from unnest(p_names) with ordinality as picks(filename, position)
  where a.filename = picks.filename and a.deleted_at is null and (a.post_id = p_id or (a.post_id is null and a.session_id = p_session));
  get diagnostics updated_count = row_count;
  if updated_count <> requested_count then raise exception using errcode = '22023', message = 'invalid attachment'; end if;
  update blog.__table_prefix__attachments set deleted_at = now() where post_id = p_id and deleted_at is null and not (filename = any(p_names));
  return blog.__table_prefix__post_data(saved, true);
end;
$$;

create function __rpc_schema__.delete_post(p_id uuid)
returns jsonb language sql set search_path = '' as $$
  with removed as (update blog.__table_prefix__posts set deleted_at = now(), updated_at = now()
    where id = p_id and deleted_at is null returning *) select blog.__table_prefix__post_data(removed, true) from removed;
$$;

create function __rpc_schema__.write_comment(p_post uuid, p_admin boolean, p_parent integer, p_reply_to uuid,
  p_name text, p_content text, p_hash text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  parent_comment uuid;
  result blog.__table_prefix__comments;
begin
  perform id from blog.__table_prefix__posts where id = p_post and deleted_at is null and (p_admin or not is_private) for update;
  if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  if p_parent is not null then
    select id into parent_comment from blog.__table_prefix__comments where post_id = p_post and parent_id is null and number = p_parent;
    if parent_comment is null or not exists (
      select from blog.__table_prefix__comments where post_id = p_post and id = p_reply_to
        and (id = parent_comment or parent_id = parent_comment) and deleted_at is null
    ) then raise exception using errcode = '22023', message = 'invalid reply target'; end if;
  end if;
  insert into blog.__table_prefix__comments (post_id, parent_id, reply_to_id, number, name, content, password_hash)
  select p_post, parent_comment, p_reply_to, coalesce(max(number), 0) + 1, p_name, p_content, p_hash
  from blog.__table_prefix__comments where post_id = p_post and parent_id is not distinct from parent_comment
  returning * into result;
  return blog.__table_prefix__comment_data(result) || jsonb_build_object('parentIdx', p_parent);
end;
$$;

create function __rpc_schema__.comment_credential(p_post uuid, p_admin boolean, p_parent integer, p_child integer)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'hash', c.password_hash)
  from blog.__table_prefix__posts p join blog.__table_prefix__comments parent on parent.post_id = p.id and parent.parent_id is null and parent.number = p_parent
  join blog.__table_prefix__comments c on c.post_id = p.id and
    (case when p_child is null then c.id = parent.id else c.parent_id = parent.id and c.number = p_child end)
  where p.id = p_post and p.deleted_at is null and (p_admin or not p.is_private) and c.deleted_at is null;
$$;

create function __rpc_schema__.change_comment(p_id uuid, p_hash text, p_admin boolean, p_content text, p_delete boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare result blog.__table_prefix__comments;
begin
  perform p.id from blog.__table_prefix__posts p join blog.__table_prefix__comments c on c.post_id = p.id
  where c.id = p_id and p.deleted_at is null and (p_admin or not p.is_private) for update of p;
  if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  update blog.__table_prefix__comments set content = case when p_delete then content else p_content end,
    updated_at = now(), deleted_at = case when p_delete then now() end
  where id = p_id and password_hash = p_hash and deleted_at is null returning * into result;
  if not found then raise exception using errcode = 'P0002', message = 'comment not found'; end if;
  return blog.__table_prefix__comment_data(result);
end;
$$;
$functions$, '__table_prefix__', table_prefix), '__rpc_schema__', rpc_schema);
  end loop;
end;
$install$;

revoke all on all functions in schema api, dev_api, blog from public, anon, authenticated;
grant execute on all functions in schema api, dev_api, blog to service_role;
notify pgrst, 'reload schema';
