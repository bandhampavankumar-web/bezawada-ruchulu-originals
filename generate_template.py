import os
import zipfile
import csv

output_excel = r"c:\ProjectWorkings\ws2\BezawadaRuchuluOriginals\BRO_Platform_MultiTenant_Template.xlsx"
csv_dir = r"c:\ProjectWorkings\ws2\BezawadaRuchuluOriginals\template_sheets"
os.makedirs(csv_dir, exist_ok=True)

sheets_data = {
    "Tenants": {
        "headers": ["tenant_id", "tenant_name", "status", "config_enc", "created_at"],
        "sample": ["tenant_bro", "Bezawada Ruchulu Originals", "active", '{"brand":"BRO","currency":"INR"}', "2026-10-27T10:00:00Z"]
    },
    "Users": {
        "headers": ["tenant_id", "user_id", "email_hash", "email_enc", "name_enc", "password_hash", "auth_provider", "role", "status", "created_at"],
        "sample": ["tenant_bro", "usr_admin_001", "a1b2c3d4e5f6... (hmac_sha256)", "v2:iv:tag:cipher (encrypted)", "v2:iv:tag:cipher (encrypted)", "$2a$10$... (bcrypt)", "local", "tenant_admin", "active", "2026-10-27T10:00:00Z"]
    },
    "Data": {
        "headers": ["tenant_id", "record_id", "user_id", "data_type", "payload_enc", "hmac_tag", "created_at", "updated_at"],
        "sample": ["tenant_bro", "rec_001", "usr_admin_001", "product", "v2:iv:tag:cipher (encrypted JSON)", "hmac_signature", "2026-10-27T10:00:00Z", "2026-10-27T10:00:00Z"]
    },
    "AuditLogs": {
        "headers": ["tenant_id", "log_id", "timestamp", "user_id", "action", "ip_address"],
        "sample": ["tenant_bro", "log_001", "2026-10-27T10:00:00Z", "usr_admin_001", "USER_REGISTER", "127.0.0.1"]
    }
}

# 1. Generate individual CSVs
for sheet_name, data in sheets_data.items():
    csv_file = os.path.join(csv_dir, f"{sheet_name}.csv")
    with open(csv_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(data["headers"])
        if data.get("sample"):
            writer.writerow(data["sample"])
    print(f"Generated CSV: {csv_file}")

# 2. Generate multi-tab XLSX
content_types = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>"""

root_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>"""

workbook_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Tenants" sheetId="1" r:id="rId1"/>
    <sheet name="Users" sheetId="2" r:id="rId2"/>
    <sheet name="Data" sheetId="3" r:id="rId3"/>
    <sheet name="AuditLogs" sheetId="4" r:id="rId4"/>
  </sheets>
</workbook>"""

workbook_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"""

styles_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1">
    <font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  </cellXfs>
</styleSheet>"""

def col_name(n):
    result = ""
    while n > 0:
        n, remainder = divmod(n - 1, 26)
        result = chr(65 + remainder) + result
    return result

def generate_sheet_xml(headers, sample):
    xml_parts = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
        '<sheetData>'
    ]
    xml_parts.append('<row r="1">')
    for i, h in enumerate(headers, 1):
        ref = f"{col_name(i)}1"
        safe_text = str(h).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        xml_parts.append(f'<c r="{ref}" t="inlineStr"><is><t>{safe_text}</t></is></c>')
    xml_parts.append('</row>')

    if sample:
        xml_parts.append('<row r="2">')
        for i, val in enumerate(sample, 1):
            ref = f"{col_name(i)}2"
            safe_val = str(val).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            xml_parts.append(f'<c r="{ref}" t="inlineStr"><is><t>{safe_val}</t></is></c>')
        xml_parts.append('</row>')

    xml_parts.append('</sheetData>')
    xml_parts.append('</worksheet>')
    return "".join(xml_parts)

with zipfile.ZipFile(output_excel, 'w', zipfile.ZIP_DEFLATED) as zf:
    zf.writestr('[Content_Types].xml', content_types)
    zf.writestr('_rels/.rels', root_rels)
    zf.writestr('xl/workbook.xml', workbook_xml)
    zf.writestr('xl/_rels/workbook.xml.rels', workbook_rels)
    zf.writestr('xl/styles.xml', styles_xml)
    
    for idx, (sheet_name, data) in enumerate(sheets_data.items(), 1):
        sheet_content = generate_sheet_xml(data["headers"], data.get("sample"))
        zf.writestr(f'xl/worksheets/sheet{idx}.xml', sheet_content)

print(f"Generated multi-tab XLSX: {output_excel}")
