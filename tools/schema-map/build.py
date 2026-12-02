"""Monta o mapa do banco (HTML) e o esquema em texto (Markdown) a partir de schema.json.

Uso:
  1. Rode query.sql no Supabase e salve o JSON resultante em tools/schema-map/schema.json.
  2. python3 tools/schema-map/build.py
  3. Saem dist/apex-mapa-do-banco.html e dist/esquema-do-banco.md.
Tabelas novas que não estão em config.json entram na área "Outras" com a descrição vazia: complete config.json.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
DEL = {'cascade': 'apaga junto', 'set null': 'fica vazio', 'restrict': 'impede exclusão', 'derivada': 'derivada (não é chave real)', 'set default': 'volta ao padrão'}


def load():
    cfg = json.load(open(os.path.join(HERE, 'config.json'), encoding='utf-8'))
    s = json.load(open(os.path.join(HERE, 'schema.json'), encoding='utf-8'))
    tables = {}
    for t, c, ty, nul in s['cols']:
        tables.setdefault(t, {'cols': [], 'pk': [], 'fk': []})['cols'].append([c, ty, nul])
    for t, c in s['pks'] or []:
        if t in tables: tables[t]['pk'].append(c)
    for t, c, rt, rc, d in s['fks'] or []:
        if t in tables: tables[t]['fk'].append([c, rt, rc, d])
    counts = dict(s['counts'] or {})
    # Contas (auth.users) e tabelas derivadas
    tables['auth_users'] = {'cols': cfg['auth_users']['cols'], 'pk': cfg['auth_users']['pk'], 'fk': []}
    counts['auth_users'] = s['auth_users']
    for name, d in cfg['derived'].items():
        tables[name] = {'cols': d['cols'], 'pk': d['pk'], 'fk': d['fk'], 'derived': True}
        counts[name] = s.get(d['count_key'], 0)
    for t, cols in cfg['hidden_columns'].items():
        if t in tables:
            tables[t]['hidden'] = cols
            tables[t]['cols'] = [c for c in tables[t]['cols'] if c[0] not in cols]
    areas = {a: [t for t in ts if t in tables] for a, ts in cfg['areas'].items()}
    known = {t for ts in areas.values() for t in ts}
    extra = sorted(t for t in tables if t not in known)
    if extra: areas['Outras'] = extra
    desc = {t: cfg['descriptions'].get(t, '') for t in tables}
    return areas, desc, tables, counts, s.get('date', '')


def html(areas, desc, tables, counts, date):
    data = {'areas': areas, 'desc': desc, 'counts': counts,
            'tables': {t: {'cols': [[c, ty] for c, ty, _ in m['cols']], 'pk': m['pk'], 'fk': m['fk'],
                           'derived': m.get('derived', False), 'hidden': m.get('hidden', [])} for t, m in tables.items()}}
    tpl = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
    return tpl.replace('__DATA__', json.dumps(data, ensure_ascii=False).replace('</', '<\\/')).replace('__DATE__', date)


def markdown(areas, desc, tables, counts, date):
    out = ['# Apex — Esquema do banco (Supabase)', '',
           f'Atualizado em {date}. Diagrama interativo: `banco/apex-mapa-do-banco.html` (também publicado como página: https://claude.ai/artifact/4nBFZxteFwBm837UnkXerX).', '',
           'Regras gerais: toda tabela tem RLS ligado; quase tudo aponta para a conta (auth.users). O personal e o admin acessam dados de outras pessoas só por funções no servidor que conferem vínculo e permissão. `plans_exercicios` não existe no banco: é a lista de exercícios lida de `plans.data`.', '']
    for area, ts in areas.items():
        out.append(f'## {area}')
        for t in ts:
            m = tables[t]
            out += [f'### {t} ({counts.get(t, 0)} linhas)', desc.get(t, ''), '', '| Coluna | Tipo | Chave |', '|---|---|---|']
            fks = {f[0]: f for f in m['fk']}
            for c, ty, nul in m['cols']:
                k = 'PK' if c in m['pk'] else ''
                if c in fks:
                    f = fks[c]; k = (k + ' · ' if k else '') + f'FK → {f[1]}.{f[2]} ({DEL.get(f[3], f[3])})'
                out.append(f'| {c} | {ty}{"" if nul else ", obrigatório"} | {k} |')
            for c in m.get('hidden', []):
                out.append(f'| {c} | text | (não exportado) |')
            out.append('')
    return '\n'.join(out)


if __name__ == '__main__':
    parts = load()
    os.makedirs(os.path.join(HERE, 'dist'), exist_ok=True)
    open(os.path.join(HERE, 'dist', 'apex-mapa-do-banco.html'), 'w', encoding='utf-8').write(html(*parts))
    open(os.path.join(HERE, 'dist', 'esquema-do-banco.md'), 'w', encoding='utf-8').write(markdown(*parts))
    areas, _, tables, counts, _ = parts
    print(f"ok: {len(tables)} tabelas, {sum(len(m['fk']) for m in tables.values())} ligações, áreas: {', '.join(areas)}")
