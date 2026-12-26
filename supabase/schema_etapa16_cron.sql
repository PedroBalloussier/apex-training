-- Apex — etapa 16 (agenda): resumo e limpeza todas as noites, às 04:10 UTC (01:10 em São Paulo).
create extension if not exists pg_cron;
select cron.schedule('apex-metrics-nightly', '10 4 * * *', 'select public.metrics_nightly()');
