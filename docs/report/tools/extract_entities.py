# -*- coding: utf-8 -*-
"""Đọc các entity JPA trong backend -> entities.json (tên lớp, bảng, trường, cột, kiểu, khóa).
Dùng để vẽ sơ đồ lớp / ERD chính xác theo mã nguồn. Chạy: python -X utf8 extract_entities.py
"""
import re, os, json

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'backend'))
SERVICES = {
    'identity': 'identity-service/src/main/java',
    'workspace': 'workspace-service/src/main/java',
    'work': 'work-service/src/main/java',
    'notification': 'notification-service/src/main/java',
    'ai': 'ai-service/src/main/java',
}
SQL = {'UUID': 'uuid', 'String': 'varchar(255)', 'Integer': 'int', 'int': 'int', 'Long': 'bigint', 'long': 'bigint',
       'Boolean': 'boolean', 'boolean': 'boolean', 'LocalDate': 'date', 'LocalDateTime': 'timestamp',
       'Instant': 'timestamp', 'OffsetDateTime': 'timestamptz', 'BigDecimal': 'numeric', 'Double': 'double', 'double': 'double',
       'Map<String,Object>': 'jsonb'}


def snake(s):
    return re.sub(r'(?<!^)(?=[A-Z])', '_', s).lower()


def parse(path):
    src = open(path, encoding='utf-8').read()
    if '@Entity' not in src:
        return None
    cls = re.search(r'public\s+(?:abstract\s+)?class\s+(\w+)', src).group(1)
    tbl = re.search(r'@Table\s*\(\s*name\s*=\s*"([^"]+)"', src)
    table = tbl.group(1) if tbl else snake(cls) + 's'
    fields = []
    for m in re.finditer(r'((?:[ \t]*@[^\n]*\n|[ \t]*/\*(?:(?!\*/).)*\*/[ \t]*\n|[ \t]*//[^\n]*\n)*)[ \t]*private\s+(?!static)([\w<>?,\[\] .]+?)\s+(\w+)\s*(?:=[^;]*)?;', src, flags=re.S):
        ann, jtype, name = m.group(1), m.group(2).strip(), m.group(3)
        if '@Transient' in ann or name in ('serialVersionUID',):
            continue
        col = re.search(r'@Column\s*\([^)]*?name\s*=\s*"([^"]+)"', ann)
        jc = re.search(r'@JoinColumn\s*\([^)]*?name\s*=\s*"([^"]+)"', ann)
        column = (col.group(1) if col else (jc.group(1) if jc else snake(name)))
        jt = jtype.replace(' ', '')
        sql = SQL.get(jt)
        if sql is None:
            if '@Enumerated' in ann:
                sql = 'varchar(50)'
            elif 'jsonb' in ann.lower() or 'JdbcTypeCode' in ann or jt.startswith('Map') or jt.startswith('List'):
                sql = 'jsonb'
            else:
                sql = 'varchar(255)'
        if jt == 'String':
            ln = re.search(r'length\s*=\s*(\d+)', ann)
            if ln:
                sql = f'varchar({ln.group(1)})'
            if 'TEXT' in ann:
                sql = 'text'
            cd = re.search(r'columnDefinition\s*=\s*"([^"]+)"', ann)
            if cd and cd.group(1).lower() in ('text', 'jsonb'):
                sql = cd.group(1).lower()
        fields.append(dict(name=name, column=column, jtype=jt, sql=sql, pk='@Id' in ann,
                           nullable=not re.search(r'nullable\s*=\s*false', ann) and '@Id' not in ann,
                           unique=bool(re.search(r'unique\s*=\s*true', ann))))
    return dict(cls=cls, table=table, fields=fields, file=os.path.basename(path))


out = {}
for svc, rel in SERVICES.items():
    base = os.path.join(ROOT, rel)
    ents = []
    for dp, _, fs in os.walk(base):
        for f in fs:
            if f.endswith('.java') and 'entity' in dp.replace('\\', '/'):
                e = parse(os.path.join(dp, f))
                if e:
                    ents.append(e)
    if svc == 'identity':  # bảng phụ @ElementCollection của User (user_roles)
        ents.append(dict(cls='UserRole', table='user_roles', file='User.java', fields=[
            dict(name='userId', column='user_id', jtype='UUID', sql='uuid', pk=True, nullable=False, unique=False),
            dict(name='role', column='role', jtype='String', sql='varchar(255)', pk=True, nullable=False, unique=False)]))
    out[svc] = sorted(ents, key=lambda e: e['cls'])
    print(svc, len(ents))
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'entities.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)
