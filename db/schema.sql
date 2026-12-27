create table public.walls(handle text primary key, digest text not null, locked boolean default false, created timestamptz default now());
create table public.posts(id uuid primary key, handle text references walls, data jsonb not null, x int,y int, created timestamptz default now());
create index posts_wall on public.posts(handle,created);
alter table public.walls enable row level security;
alter table public.posts enable row level security;
revoke all on public.walls,public.posts from anon,authenticated;
grant all on public.walls,public.posts to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values('memories','memories',false,1500000);
alter table public.walls add column if not exists layout jsonb default '{}';
alter table public.walls add column if not exists theme jsonb default '{}';
alter table public.walls add column if not exists visible boolean default false;
alter table public.posts add column if not exists published boolean default false;
alter table public.walls add column if not exists backup text;
alter table public.walls add column if not exists proof text;
alter table public.walls add column if not exists proof_until bigint;
alter table public.walls add column if not exists verified_at bigint;
create table if not exists public.poster_limits(
  subject_key text primary key, hits int not null, expires timestamptz not null
);
alter table public.poster_limits enable row level security;
revoke all on public.poster_limits from anon, authenticated;
grant all on public.poster_limits to service_role;
create or replace function public.poster_count(subject text,seconds integer)
returns integer language plpgsql set search_path = public as $$
declare total int;
begin
 delete from public.poster_limits where expires < now();
 insert into public.poster_limits as lim(subject_key,hits,expires)
 values(subject,1,now()+make_interval(secs=>seconds))
 on conflict (subject_key) do update set hits=lim.hits+1 returning hits into total;
 return total;
end $$;
revoke execute on function public.poster_count(text,integer) from public,anon,authenticated;
grant execute on function public.poster_count(text,integer) to service_role;

create or replace function public.poster_limit_posts() returns trigger language plpgsql set search_path = public as $$
begin
 perform 1 from public.walls where handle=new.handle and not locked for update;
 if not found or (select count(*) from public.posts where handle=new.handle)>=100 then
    raise exception 'Wall closed or full';
 end if;
 return new;
end $$;
drop trigger if exists poster_capacity on public.posts;
create trigger poster_capacity before insert on public.posts for each row execute function public.poster_limit_posts();
