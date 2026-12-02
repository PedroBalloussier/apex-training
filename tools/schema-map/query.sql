-- Lê a estrutura do banco e as contagens para o mapa. Rodar no Supabase (SQL ou ferramenta execute_sql)
-- e salvar o JSON da coluna "s" em tools/schema-map/schema.json.
select json_build_object(
  'date', to_char(now() at time zone 'utc', 'DD/MM/YYYY'),
  'cols', (select json_agg(json_build_array(c.table_name, c.column_name,
             case when c.data_type = 'timestamp with time zone' then 'timestamptz' when c.data_type = 'ARRAY' then 'array' else c.data_type end,
             c.is_nullable = 'YES') order by c.table_name, c.ordinal_position)
           from information_schema.columns c join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
           where c.table_schema = 'public' and t.table_type = 'BASE TABLE'),
  'pks', (select json_agg(json_build_array(tc.table_name, kcu.column_name))
          from information_schema.table_constraints tc
          join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
          where tc.table_schema = 'public' and tc.constraint_type = 'PRIMARY KEY'),
  'fks', (select json_agg(json_build_array(cl.relname, a.attname, case when rn.nspname = 'auth' then 'auth_users' else rc.relname end, ra.attname,
                 case con.confdeltype when 'c' then 'cascade' when 'n' then 'set null' when 'r' then 'restrict' when 'a' then 'restrict' else 'set default' end))
          from pg_constraint con
          join pg_class cl on cl.oid = con.conrelid join pg_namespace n on n.oid = cl.relnamespace
          join pg_class rc on rc.oid = con.confrelid join pg_namespace rn on rn.oid = rc.relnamespace
          cross join lateral unnest(con.conkey, con.confkey) as k(a1, a2)
          join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.a1
          join pg_attribute ra on ra.attrelid = con.confrelid and ra.attnum = k.a2
          where con.contype = 'f' and n.nspname = 'public'),
  'counts', (select json_object_agg(c.relname,
               (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I', c.relname), false, true, '')))[1]::text::int)
             from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r'),
  'auth_users', (select count(*) from auth.users),
  'plan_exercises', (select count(*) from public.plans p cross join jsonb_array_elements(p.data -> 'days') d cross join jsonb_array_elements(d -> 'exercises'))
) as s;
