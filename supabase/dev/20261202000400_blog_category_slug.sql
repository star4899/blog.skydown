begin;

create function dev_api.update_category(
  p_id uuid, p_name text, p_position integer, p_slug text
)
returns jsonb language plpgsql set search_path = '' as $$
declare
  group_id uuid;
begin
  select parent_id into group_id from blog.dev_blog_categories where id = p_id;
  if not found then raise exception using errcode = 'P0002', message = 'category not found'; end if;

  if p_slug is null or p_slug !~ '^[A-Za-z-]{1,80}$'
    or (group_id is null and lower(p_slug) in ('admin', 'api', 'login', 'logincheck', 'modify', 'search', 'temp', 'upload', 'write')) then
    raise exception using errcode = '22023', message = 'invalid category address';
  end if;

  -- The existing edit RPC acquires the sibling-group lock for this transaction.
  perform dev_api.save_category(p_id, p_name, p_position);
  update blog.dev_blog_categories set slug = p_slug where id = p_id;
  return (select jsonb_agg(to_jsonb(c) order by c.sort_order, c.slug)
    from blog.dev_blog_categories c where c.parent_id is not distinct from group_id);
end;
$$;

revoke all on function dev_api.update_category(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function dev_api.update_category(uuid, text, integer, text) to service_role;

notify pgrst, 'reload schema';
commit;
