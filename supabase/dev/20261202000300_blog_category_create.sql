begin;

create function dev_api.create_category(p_parent uuid, p_name text, p_slug text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  created blog.dev_blog_categories;
begin
  if p_slug is null or p_slug !~ '^[A-Za-z-]{1,80}$'
    or (p_parent is null and lower(p_slug) in ('admin', 'api', 'login', 'logincheck', 'modify', 'search', 'temp', 'upload', 'write')) then
    raise exception using errcode = '22023', message = 'invalid category address';
  end if;
  if p_parent is not null and not exists (
    select from blog.dev_blog_categories where id = p_parent and parent_id is null
  ) then
    raise exception using errcode = '22023', message = 'parent must be a top-level category';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('dev_api.categories:' || coalesce(p_parent::text, ''), 0));
  insert into blog.dev_blog_categories (parent_id, slug, name, sort_order)
  select p_parent, p_slug, btrim(p_name), coalesce(max(sort_order), 0) + 1
  from blog.dev_blog_categories where parent_id is not distinct from p_parent
  returning * into created;
  return jsonb_build_array(to_jsonb(created));
end;
$$;

create or replace function dev_api.save_category(p_id uuid, p_name text, p_position integer)
returns jsonb language plpgsql set search_path = '' as $$
declare
  group_id uuid;
  siblings uuid[];
begin
  select parent_id into group_id from blog.dev_blog_categories where id = p_id;
  if not found then raise exception using errcode = 'P0002', message = 'category not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dev_api.categories:' || coalesce(group_id::text, ''), 0));
  if p_name is not null then
    update blog.dev_blog_categories set name = btrim(p_name) where id = p_id;
  end if;
  if p_position is not null then
    select array_agg(id order by sort_order, id) into siblings
    from blog.dev_blog_categories where parent_id is not distinct from group_id and id <> p_id;
    siblings := coalesce(siblings, '{}');
    if p_position < 1 or p_position > cardinality(siblings) + 1 then
      raise exception using errcode = '22023', message = 'invalid position';
    end if;
    siblings := siblings[1:p_position - 1] || p_id || siblings[p_position:];
    update blog.dev_blog_categories c set sort_order = ordered.position
    from unnest(siblings) with ordinality as ordered(id, position) where c.id = ordered.id;
  end if;
  return (select jsonb_agg(to_jsonb(c) order by c.sort_order, c.slug)
    from blog.dev_blog_categories c where c.parent_id is not distinct from group_id);
end;
$$;

create or replace function dev_api.save_post(p_id uuid, p_edit boolean, p_session uuid, p_blog_post jsonb, p_names text[])
returns jsonb language plpgsql set search_path = '' as $$
declare
  saved blog.dev_blog_posts;
  selected_category uuid;
  requested_count integer := cardinality(p_names);
  updated_count integer;
begin
  if not p_edit then
    select * into saved from blog.dev_blog_posts where id = p_id for update;
    if found and saved.deleted_at is null then return blog.dev_blog_post_data(saved, true); end if;
    if found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  end if;

  select c.id into selected_category from blog.dev_blog_categories c left join blog.dev_blog_categories parent on parent.id = c.parent_id
  where (p_blog_post->>'categoryId' is not null and c.id = (p_blog_post->>'categoryId')::uuid)
    or (p_blog_post->>'categoryId' is null and coalesce(parent.slug, c.slug) = p_blog_post->>'category'
      and coalesce(case when parent.id is not null then c.slug end, '') = coalesce(p_blog_post->>'subCategory', ''));
  if selected_category is null then
    raise exception using errcode = '22023', message = 'invalid category';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('dev_api.categories:' || coalesce(selected_category::text, ''), 0));
  if exists(select from blog.dev_blog_categories where parent_id = selected_category) then
    if not p_edit then
      raise exception using errcode = '22023', message = 'choose a subcategory';
    end if;
    -- Keep a pre-existing top-level assignment when the first child has been added.
    perform id from blog.dev_blog_posts
    where id = p_id and category_id = selected_category and deleted_at is null for update;
    if not found then
      raise exception using errcode = '22023', message = 'choose a subcategory';
    end if;
  end if;

  if p_edit then
    update blog.dev_blog_posts set category_id = selected_category, title = p_blog_post->>'title', content = p_blog_post->>'content',
      summary = p_blog_post->>'summary', is_private = (p_blog_post->>'auth')::boolean,
      is_fixed = (p_blog_post->>'fixed')::boolean, is_complete = (p_blog_post->>'complete')::boolean,
      written_at = coalesce((p_blog_post->>'date')::timestamptz, written_at), updated_at = now()
    where id = p_id and deleted_at is null returning * into saved;
    if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
  else
    insert into blog.dev_blog_posts (id, category_id, title, content, summary, author, is_private, is_fixed, is_complete, written_at)
    values (p_id, selected_category, p_blog_post->>'title', p_blog_post->>'content', p_blog_post->>'summary',
      p_blog_post->>'author', (p_blog_post->>'auth')::boolean, (p_blog_post->>'fixed')::boolean,
      (p_blog_post->>'complete')::boolean, coalesce((p_blog_post->>'date')::timestamptz, now()))
    on conflict (id) do nothing returning * into saved;
    if not found then
      select * into saved from blog.dev_blog_posts where id = p_id and deleted_at is null;
      if not found then raise exception using errcode = 'P0002', message = 'post not found'; end if;
      return blog.dev_blog_post_data(saved, true);
    end if;
  end if;
  update blog.dev_blog_attachments a set post_id = p_id, session_id = null, sort_order = picks.position
  from unnest(p_names) with ordinality as picks(filename, position)
  where a.filename = picks.filename and a.deleted_at is null and (a.post_id = p_id or (a.post_id is null and a.session_id = p_session));
  get diagnostics updated_count = row_count;
  if updated_count <> requested_count then raise exception using errcode = '22023', message = 'invalid attachment'; end if;
  update blog.dev_blog_attachments set deleted_at = now() where post_id = p_id and deleted_at is null and not (filename = any(p_names));
  return blog.dev_blog_post_data(saved, true);
end;
$$;

revoke all on function dev_api.create_category(uuid, text, text) from public, anon, authenticated;
grant execute on function dev_api.create_category(uuid, text, text) to service_role;

notify pgrst, 'reload schema';
commit;
