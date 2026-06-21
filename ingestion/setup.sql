-- Run once in the Supabase SQL editor to set up product columns and indexes.

alter table products add column if not exists handle text;
alter table products add column if not exists vendor text;
alter table products add column if not exists compare_at_price numeric;
alter table products add column if not exists published_at timestamptz;
alter table products add column if not exists shopify_created_at timestamptz;
alter table products add column if not exists shopify_updated_at timestamptz;
alter table products add column if not exists options jsonb default '[]'::jsonb;
alter table products add column if not exists variants jsonb default '[]'::jsonb;
alter table products add column if not exists images jsonb default '[]'::jsonb;
alter table products add column if not exists tags text[];

create index if not exists products_handle_idx on products (handle);
create index if not exists products_tags_gin_idx on products using gin (tags);

delete from products p
using products newer
where p.brand_id = newer.brand_id
  and p.external_product_id = newer.external_product_id
  and p.source_type = newer.source_type
  and p.created_at < newer.created_at;

create unique index if not exists products_external_source_unique
  on products (brand_id, external_product_id, source_type);

create unique index if not exists brands_website_unique
  on brands (lower(regexp_replace(website, '/$', '')));
