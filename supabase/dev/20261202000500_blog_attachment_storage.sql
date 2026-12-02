begin;

insert into storage.buckets (id, name, public, file_size_limit)
values ('dev-blog-attachments', 'dev-blog-attachments', false, 10485760)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'dev-blog-attachments' and not public
      and file_size_limit = 10485760 and allowed_mime_types is null
  ) then
    raise exception 'existing attachment bucket configuration does not match';
  end if;
end;
$$;

-- Block direct access even if the shared project has permissive Storage policies.
create policy dev_blog_attachments_server_only
on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'dev-blog-attachments')
with check (bucket_id <> 'dev-blog-attachments');

commit;
