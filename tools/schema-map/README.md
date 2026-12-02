# Mapa do banco

Gera o diagrama interativo das tabelas do Supabase e o esquema em texto.

**Regra do projeto:** toda entrega que muda o banco (novo `supabase/schema_etapaN.sql`) também atualiza o mapa:

1. Rodar `query.sql` no Supabase e salvar o JSON em `schema.json`.
2. `python3 tools/schema-map/build.py` gera `dist/apex-mapa-do-banco.html` e `dist/esquema-do-banco.md`.
3. Tabela nova: incluir em `config.json` (área e descrição). Coluna que não deve aparecer: `hidden_columns`.
4. Publicar o HTML na página "Apex · Mapa do banco" e salvar os dois arquivos no projeto do Claude, em `banco/`.

`schema.json` e `dist/` não vão para o repositório (estão no `.gitignore` desta pasta).
