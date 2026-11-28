"""Builds the in-depth Restaurant/Cafe/Bar and Hotel item templates.
Usage: python3 build_hospitality.py <output dir>
"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter
from hospitality_data import RESTAURANT_MENU, INGREDIENTS, RECIPES, HOTEL_ITEMS, ROOM_TYPES

OUT = sys.argv[1]
FN, AM = "Arial", "Nyala"
thin = Side(style="thin", color="BFBFBF")
BD = Border(top=thin, bottom=thin, left=thin, right=thin)
BLUE = PatternFill("solid", fgColor="1F4E79")
GREY = PatternFill("solid", fgColor="7F7F7F")
GREEN = PatternFill("solid", fgColor="375623")
YELLOW = PatternFill("solid", fgColor="FFF2CC")
LIGHT = PatternFill("solid", fgColor="DDEBF7")
INPUT_FONT = Font(name=FN, size=10, color="0000FF")
UNITS = {"KG", "LTR", "MTR", "BOX", "PCS", "SET", "PR"}

H = [("SKU", "SKU", 12), ("Item Name", "የዕቃ ስም", 34), ("Description", "የእንግሊዝኛ ስም", 32), ("Category", "ምድብ", 20),
     ("Sale Price (ETB)", "የሽያጭ ዋጋ (ብር)", 15), ("Purchase Price (ETB)", "የግዢ ዋጋ (ብር)", 15), ("Quantity", "ብዛት (ስቶክ)", 11),
     ("Barcode", "ባርኮድ", 14), ("Tax", "ታክስ", 11), ("Excise Rate (%)", "ኤክሳይስ (%)", 11), ("Item Type", "የዕቃ ዓይነት", 14),
     ("Stock Management", "የስቶክ ክትትል", 15), ("Unit", "መለኪያ", 8), ("Nature", "ዓይነት (EIMS)", 11), ("HS Code", "HS ኮድ", 10),
     ("Note", "ማስታወሻ", 44), ("Station", "የዝግጅት ቦታ / ክፍል", 16)]


def header(ws, cols, row=1, fills=None):
    for j, (en, am, w) in enumerate(cols, 1):
        c = ws.cell(row=row, column=j, value=en)
        c.font = Font(name=FN, bold=True, color="FFFFFF", size=10)
        c.fill = fills[j - 1] if fills else BLUE
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = BD
        ws.column_dimensions[get_column_letter(j)].width = w
        if am:
            c.comment = Comment(am, "NetPOS")
    ws.row_dimensions[row].height = 30


def dv_list(ws, rng, opts):
    d = DataValidation(type="list", formula1='"' + ",".join(opts) + '"', allow_blank=True)
    ws.add_data_validation(d)
    d.add(rng)


def parse(block, station_names):
    rows, cats = [], []
    for i, line in enumerate([l for l in block.strip().splitlines() if l.strip()]):
        p = [x.strip() for x in line.split("|")]
        am, en, cat, station, flags = p[0], p[1], p[2], p[3], p[4:]
        svc = "S" in flags
        stock = "Enabled" if "ST" in flags else "Disabled"
        unit = next((f[2:] for f in flags if f.startswith("U:")), "PCS")
        note = []
        if "M" in flags: note.append("ተጨማሪ (extra) — ከዋናው ምግብ ጋር ይሸጣል")
        if "ST" in flags: note.append("የታሸገ፦ ስቶክ ይቆጠራል")
        if "X" in flags: note.append("VAT ነጻ (VATEX) ሊሆን ይችላል — L2 ያረጋግጥ")
        if "E" in flags: note.append("ኤክሳይስ፦ በአብዛኛው በአምራች/አስመጪ ይከፈላል — 'መመሪያ' ይመልከቱ")
        if cat not in cats: cats.append(cat)
        rows.append(dict(am=am, en=en, cat=cat, station=station_names.get(station, station), svc=svc, stock=stock, unit=unit,
                         note="; ".join(note), ci=cats.index(cat) + 1, i=i + 1))
    return rows


def items_sheet(wb, rows, prefix, stations):
    it = wb.create_sheet("Items")
    fills = [BLUE] * 8 + [GREY] * 9
    header(it, H, fills=fills)
    for r, d in enumerate(rows, 2):
        vals = [f"{prefix}-{d['ci']:02d}{d['i']:03d}", d["am"], d["en"], d["cat"], None, None, None, None, "VAT 15%", 0,
                "Digital Item" if d["svc"] else "Physical item", d["stock"], d["unit"], "Service" if d["svc"] else "Goods", None,
                d["note"], d["station"]]
        for j, v in enumerate(vals, 1):
            c = it.cell(row=r, column=j, value=v)
            c.border = BD
            c.font = Font(name=AM if j in (2, 16) else FN, size=10)
            if j in (5, 6):
                c.number_format = "#,##0.00"
            if j == 5:
                c.fill = YELLOW
            if j == 7 and d["stock"] == "Enabled":
                c.fill = YELLOW
    n = len(rows) + 300
    it.freeze_panes = "C2"
    it.auto_filter.ref = f"A1:Q{len(rows) + 1}"
    dv_list(it, f"I2:I{n}", ["VAT 15%", "VAT0", "VATEX"])
    dv_list(it, f"K2:K{n}", ["Physical item", "Digital Item", "Grouped products"])
    dv_list(it, f"L2:L{n}", ["Enabled", "Disabled"])
    dv_list(it, f"M2:M{n}", sorted(UNITS))
    dv_list(it, f"N2:N{n}", ["Goods", "Service"])
    dv_list(it, f"Q2:Q{n}", stations)
    d = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True, error="ዋጋ ከ0 በላይ መሆን አለበት", showErrorMessage=True)
    it.add_data_validation(d)
    d.add(f"E2:E{n}")
    return it


def instructions(wb, lines):
    ws = wb.active
    ws.title = "መመሪያ"
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 4
    ws.column_dimensions["B"].width = 115
    for i, t in enumerate(lines, 1):
        bold = t.startswith("#")
        size = 15 if t.startswith("# ") and i == 1 else 12 if bold else 11
        txt = t.lstrip("# ").rstrip() if bold else t
        c = ws.cell(row=i, column=2, value=txt)
        c.font = Font(name=AM, bold=bold, size=size, color="1F4E79" if bold else "000000")
        c.alignment = Alignment(wrap_text=True, vertical="top")


def categories_sheet(wb, rows):
    ws = wb.create_sheet("ምድቦች")
    header(ws, [("Category", "ምድብ (በMPOS ውስጥ በዚህ ስም ይፍጠሩ)", 26), ("Items", "የዕቃዎች ብዛት", 10), ("Station", "የዝግጅት ቦታ", 22)])
    seen = []
    for d in rows:
        if d["cat"] not in [s[0] for s in seen]:
            seen.append((d["cat"], d["station"]))
    for r, (cat, st) in enumerate(seen, 2):
        ws.cell(row=r, column=1, value=cat).font = Font(name=FN, size=10)
        c = ws.cell(row=r, column=2, value=f"=COUNTIF(Items!D:D,A{r})")
        c.font = Font(name=FN, size=10)
        ws.cell(row=r, column=3, value=st).font = Font(name=FN, size=10)
        for j in (1, 2, 3):
            ws.cell(row=r, column=j).border = BD
    last = len(seen) + 1
    ws.cell(row=last + 1, column=1, value="ጠቅላላ / Total").font = Font(name=AM, bold=True, size=10)
    ws.cell(row=last + 1, column=2, value=f"=SUM(B2:B{last})").font = Font(name=FN, bold=True, size=10)
    ws.freeze_panes = "A2"


# ============================== RESTAURANT ==============================
def restaurant():
    stations = {"KIT": "Kitchen (ኩሽና)", "BAR": "Bar (ባር)", "CAF": "Coffee & Juice (ቡና/ጁስ)", "BAK": "Bakery (ዳቦ ቤት)", "SRV": "Service (አገልግሎት)"}
    rows = parse(RESTAURANT_MENU, stations)
    wb = Workbook()
    instructions(wb, [
        "# የዕቃ ማስገቢያ ናሙና — ሬስቶራንት፣ ካፌና ባር (ፎርማት T5 · ዝርዝር እትም)",
        "NetPOS / mposmaster.com · ረቂቅ 2 · 28 November 2026",
        "",
        "## ይህ ፋይል ምን ይዟል?",
        f"1. 'Items' — {len(rows)} የተለመዱ የሜኑ ዕቃዎች (ቁርስ፣ የፆም፣ የስጋ፣ አሳ፣ ዶሮ፣ ግሪል፣ በርገር፣ ፒዛ፣ ፓስታ፣ ሾርባ፣ ተጨማሪዎች፣ ቡና፣ ጁስ፣ ለስላሳ፣ ቢራ፣ ወይን፣ መጠጥ፣ ዳቦና ኬክ)።",
        "2. 'ምድቦች' — በMPOS ውስጥ መጀመሪያ መፈጠር ያለባቸው ምድቦች፣ እና እያንዳንዱ ምድብ የሚዘጋጅበት ቦታ (ኩሽና፣ ባር፣ ቡና/ጁስ፣ ዳቦ ቤት)።",
        f"3. 'ጥሬ ዕቃዎች' — {len([l for l in INGREDIENTS.strip().splitlines() if l.strip()])} የኩሽና ጥሬ ዕቃዎች፤ የግዢ ዋጋና ያለዎትን ብዛት ሲሞሉ የስቶክ ዋጋ ይሰላል፣ መቼ መግዛት እንዳለብዎት ያሳያል።",
        "4. 'የምግብ ወጪ' — የአንድ ሳህን ምግብ ወጪ (COGS) ማስያ፤ የጥሬ ዕቃ ዋጋ ሲሞሉ የሚመከረውን የሽያጭ ዋጋና የምግብ ወጪ መቶኛ (food cost %) ያሳያል።",
        "",
        "## ደረጃዎች",
        "1. 'Items' ገጽ፦ የማይሸጡትን ረድፎች ይሰርዙ፤ የራስዎን ዕቃዎች ከታች ይጨምሩ (SKU የማይደገም መሆን አለበት)።",
        "2. ቢጫ ህዋሶችን ይሙሉ፦ የሽያጭ ዋጋ (ሁሉም)፣ እና የታሸጉ መጠጦች ያለዎትን ብዛት ('Quantity')። ዋጋ የሌለው ዕቃ አይገባም።",
        "3. ስሞቹን እንደ ሜኑዎ ያስተካክሉ (ለምሳሌ 'ቢራ - ሀበሻ' ን በሚሸጡት ብራንድ)። ደረሰኝ ላይ የሚታየው 'Item Name' ነው።",
        "4. 'ምድቦች' ገጽ ላይ ያሉትን ምድቦች በMPOS ውስጥ በተመሳሳይ ስም ይፍጠሩ (Inventory → Categories)።",
        "5. 'Items' ገጹን እንደ CSV UTF-8 ያስቀምጡ (File → Save As → CSV UTF-8)።",
        "6. በMPOS፦ Inventory → Import Items → ፋይሉን ይምረጡ → 'Separated with a comma' → እያንዳንዱን አምድ ከMPOS መስክ ጋር ያዛምዱ → Import።",
        "7. ወይም የተሞላውን ፋይል ለNetPOS የምዝገባ ባለሙያዎ በቦቱ ይላኩ፤ እኛ እናስገባልዎታለን።",
        "",
        "## የስቶክ አያያዝ",
        "• የሚዘጋጁ ምግቦችና መጠጦች (ጥብስ፣ ማኪያቶ፣ ጁስ) 'Disabled' ናቸው — ስቶካቸው አይቆጠርም፤ ወጪያቸውን በ'የምግብ ወጪ' ገጽ ይቆጣጠሩ።",
        "• የታሸጉ መጠጦች (ለስላሳ፣ ውሃ፣ የጠርሙስ ቢራና ወይን፣ የጠርሙስ ውስኪ) 'Enabled' ናቸው — እያንዳንዱ ሽያጭ ከስቶክ ይቀንሳል፤ መጠጥ የጠፋበትን ያሳያል።",
        "• በመለኪያ (shot) የሚሸጥ ውስኪ ስቶኩ አይቆጠርም፤ የጠርሙስ ብዛት በ'ጥሬ ዕቃዎች' ገጽ ቢከታተሉ ይመከራል።",
        "",
        "## የአምዶቹ ቀለም",
        "• ሰማያዊ ርዕስ (A–H)፦ አሁን ያለው MPOS Import የሚቀበላቸው።",
        "• ግራጫ ርዕስ (I–Q)፦ Import ገና አይቀበላቸውም፤ ታክስና ኤክሳይስ ዕቃዎቹ ከገቡ በኋላ በእጅ ይስተካከላሉ። 'Station' የትኛው ትዕዛዝ ወዴት (ኩሽና/ባር) እንደሚሄድ ለማቀድ ነው።",
        "• ቢጫ ህዋስ፦ እርስዎ መሙላት ያለብዎት። ሰማያዊ ጽሑፍ፦ መቀየር የሚችሉት ግምት (ለምሳሌ የምግብ ወጪ ዒላማ 33%)።",
        "",
        "## ምሳሌ (የተሞላ ረድፍ)",
        "RST-02021 | ሽሮ | Shiro | Fasting | 180 | (ባዶ) | (ባዶ) | (ባዶ) | VAT 15% | 0 | Physical item | Disabled | PCS | Goods | | | Kitchen",
        "",
        "## ስለ ታክስ — ማረጋገጫ ያስፈልጋል",
        "• ሁሉም ዕቃዎች VAT 15% ተደርገዋል። በNetPOS L2 EIMS/ታክስ ባለሙያ መረጋገጥ አለበት፤ ድርጅትዎ በVAT ሳይሆን በTOT (ተርን ኦቨር ታክስ) የተመዘገበ ከሆነ ለባለሙያው ይንገሩ።",
        "• ኤክሳይስ 0 ተደርጓል። በቢራ፣ በወይንና በአልኮል መጠጦች ላይ ኤክሳይስ በአብዛኛው የሚከፈለው በአምራች ወይም በአስመጪ ደረጃ ነው። እርስዎ መጠጡን ራስዎ የሚያመርቱ (ለምሳሌ ጠጅ፣ ጠላ) ወይም የሚያስመጡ ከሆነ መጠኑ በL2 ባለሙያ ይወሰናል።",
        "• የአገልግሎት ክፍያ (service charge) የሚያስከፍሉ ከሆነ፣ በደረሰኝ ላይ እንዴት እንደሚታይና VAT እንዴት እንደሚሰላበት L2 ባለሙያ ያረጋግጥልዎታል።",
        "• ሁሉም ዋጋዎች በብር (ETB) ናቸው።",
    ])
    items_sheet(wb, rows, "RST", list(stations.values()))
    categories_sheet(wb, rows)

    # ---------- Ingredients ----------
    ing = [[x.strip() for x in l.split("|")] for l in INGREDIENTS.strip().splitlines() if l.strip()]
    ws = wb.create_sheet("ጥሬ ዕቃዎች")
    cols = [("SKU", None, 10), ("Item Name", "የጥሬ ዕቃ ስም", 26), ("Description", "የእንግሊዝኛ ስም (የምግብ ወጪ ገጹ በዚህ ስም ይፈልጋል)", 30),
            ("Category", "ምድብ", 16), ("Unit", "መለኪያ", 8), ("Purchase Price per Unit (ETB)", "የአንድ መለኪያ የግዢ ዋጋ", 16),
            ("Quantity on Hand", "ያለ ብዛት", 12), ("Reorder Level", "መቼ ይገዛ (ዝቅተኛ ብዛት)", 13), ("Stock Value (ETB)", "የስቶክ ዋጋ", 15),
            ("Status", "ሁኔታ", 14)]
    header(ws, cols, fills=[GREEN] * 10)
    for r, (am, en, cat, unit) in enumerate(ing, 2):
        vals = [f"ING-{r - 1:03d}", am, en, cat, unit, None, None, None, f"=IFERROR(F{r}*G{r},0)",
                f'=IF(OR(G{r}="",H{r}=""),"",IF(G{r}<=H{r},"ይግዙ / Reorder","በቂ / OK"))']
        for j, v in enumerate(vals, 1):
            c = ws.cell(row=r, column=j, value=v)
            c.border = BD
            c.font = Font(name=AM if j == 2 else FN, size=10)
            if j in (6, 7, 8):
                c.fill = YELLOW
            if j in (6, 9):
                c.number_format = '#,##0.00;(#,##0.00);"-"'
            if j in (7, 8):
                c.number_format = '#,##0.###'
    last = len(ing) + 1
    ws.cell(row=last + 1, column=8, value="ጠቅላላ").font = Font(name=AM, bold=True, size=10)
    c = ws.cell(row=last + 1, column=9, value=f"=SUM(I2:I{last})")
    c.font = Font(name=FN, bold=True, size=10)
    c.number_format = '#,##0.00;(#,##0.00);"-"'
    ws.freeze_panes = "C2"
    dv_list(ws, f"E2:E{last + 100}", sorted(UNITS))
    ING_LAST = last + 100  # lookups cover rows the user adds

    # ---------- Recipe costing ----------
    rc = wb.create_sheet("የምግብ ወጪ")
    rc.sheet_view.showGridLines = False
    widths = [34, 12, 9, 16, 16, 4, 30, 14, 14, 14, 14, 12]
    for j, w in enumerate(widths, 1):
        rc.column_dimensions[get_column_letter(j)].width = w
    rc["A1"] = "የምግብ ወጪ ማስያ (Recipe Costing / COGS)"
    rc["A1"].font = Font(name=AM, bold=True, size=14, color="1F4E79")
    rc["A2"] = "የጥሬ ዕቃ ዋጋዎች ከ'ጥሬ ዕቃዎች' ገጽ በራሳቸው ይመጣሉ። ብዛቱ በአንድ ሳህን (portion) ነው፤ በኩሽናዎ ልክ ያስተካክሉ። ሰማያዊ ቁጥሮችን መቀየር ይችላሉ።"
    rc["A2"].font = Font(name=AM, size=10, italic=True)
    rc["A4"], rc["B4"] = "የምግብ ወጪ ዒላማ (Target food cost %)", 0.33
    rc["A5"], rc["B5"] = "VAT", 0.15
    for a in ("A4", "A5"):
        rc[a].font = Font(name=AM, size=10, bold=True)
    for b in ("B4", "B5"):
        rc[b].font = INPUT_FONT
        rc[b].number_format = "0.0%"
        rc[b].fill = LIGHT
        rc[b].border = BD
    rc["C4"] = "← ሬስቶራንቶች በአብዛኛው 28%–35% ያደርጉታል"
    rc["C4"].font = Font(name=AM, size=9, italic=True, color="7F7F7F")

    # summary table (right side)
    sum_cols = ["ምግብ / Dish", "ወጪ (ብር)", "የሚመከር ዋጋ (ያለ VAT)", "የሚመከር ዋጋ (ከVAT ጋር)", "የሜኑ ዋጋ (ያለ VAT)", "Food cost %"]
    for j, t in enumerate(sum_cols, 7):
        c = rc.cell(row=4, column=j, value=t)
        c.font = Font(name=AM, bold=True, color="FFFFFF", size=10)
        c.fill = BLUE
        c.alignment = Alignment(wrap_text=True, horizontal="center", vertical="center")
        c.border = BD
    rc.row_dimensions[4].height = 32

    row = 8
    summary_row = 5
    for am, en, parts in RECIPES:
        rc.cell(row=row, column=1, value=f"{am} — {en}").font = Font(name=AM, bold=True, size=11, color="FFFFFF")
        for j in range(1, 6):
            rc.cell(row=row, column=j).fill = BLUE
        row += 1
        for j, t in enumerate(["ጥሬ ዕቃ (Ingredient)", "ብዛት", "መለኪያ", "የመለኪያ ዋጋ", "ወጪ"], 1):
            c = rc.cell(row=row, column=j, value=t)
            c.font = Font(name=AM, bold=True, size=10)
            c.fill = LIGHT
            c.border = BD
        row += 1
        first = row
        for name, qty in parts:
            rc.cell(row=row, column=1, value=name)
            rc.cell(row=row, column=2, value=qty)
            rc.cell(row=row, column=3, value=f"=IFERROR(INDEX('ጥሬ ዕቃዎች'!$E$2:$E${ING_LAST},MATCH(A{row},'ጥሬ ዕቃዎች'!$C$2:$C${ING_LAST},0)),\"?\")")
            rc.cell(row=row, column=4, value=f"=IFERROR(INDEX('ጥሬ ዕቃዎች'!$F$2:$F${ING_LAST},MATCH(A{row},'ጥሬ ዕቃዎች'!$C$2:$C${ING_LAST},0)),0)")
            rc.cell(row=row, column=5, value=f"=B{row}*D{row}")
            for j in range(1, 6):
                c = rc.cell(row=row, column=j)
                c.border = BD
                c.font = INPUT_FONT if j in (1, 2) else Font(name=FN, size=10, color="008000" if j in (3, 4) else "000000")
            rc.cell(row=row, column=2).number_format = "0.000"
            rc.cell(row=row, column=4).number_format = '#,##0.00;(#,##0.00);"-"'
            rc.cell(row=row, column=5).number_format = '#,##0.00;(#,##0.00);"-"'
            row += 1
        # two blank lines for extra ingredients
        for _ in range(2):
            rc.cell(row=row, column=3, value=f"=IF(A{row}=\"\",\"\",IFERROR(INDEX('ጥሬ ዕቃዎች'!$E$2:$E${ING_LAST},MATCH(A{row},'ጥሬ ዕቃዎች'!$C$2:$C${ING_LAST},0)),\"?\"))")
            rc.cell(row=row, column=4, value=f"=IF(A{row}=\"\",0,IFERROR(INDEX('ጥሬ ዕቃዎች'!$F$2:$F${ING_LAST},MATCH(A{row},'ጥሬ ዕቃዎች'!$C$2:$C${ING_LAST},0)),0))")
            rc.cell(row=row, column=5, value=f"=IF(A{row}=\"\",0,B{row}*D{row})")
            for j in range(1, 6):
                c = rc.cell(row=row, column=j)
                c.border = BD
                c.font = INPUT_FONT if j in (1, 2) else Font(name=FN, size=10)
            rc.cell(row=row, column=4).number_format = '#,##0.00;(#,##0.00);"-"'
            rc.cell(row=row, column=5).number_format = '#,##0.00;(#,##0.00);"-"'
            row += 1
        lastp = row - 1
        lines = [("የአንድ ሳህን ወጪ (Plate cost)", f"=SUM(E{first}:E{lastp})"),
                 ("የሚመከር ዋጋ — ያለ VAT", f"=IF($B$4>0,E{row}/$B$4,0)"),
                 ("የሚመከር ዋጋ — ከVAT ጋር", f"=E{row + 1}*(1+$B$5)"),
                 ("የሜኑ ዋጋዎ — ያለ VAT (ይሙሉ)", None),
                 ("ትክክለኛ የምግብ ወጪ %", f"=IF(E{row + 3}>0,E{row}/E{row + 3},\"\")")]
        cost_row = row
        for k, (label, f) in enumerate(lines):
            rc.cell(row=row, column=4, value=label).font = Font(name=AM, bold=True, size=10)
            c = rc.cell(row=row, column=5, value=f)
            c.border = BD
            c.font = Font(name=FN, bold=True, size=10)
            c.number_format = "0.0%" if k == 4 else '#,##0.00;(#,##0.00);"-"'
            if f is None:
                c.fill = YELLOW
            row += 1
        # summary line
        refs = [f"=A{first - 2}", f"=E{cost_row}", f"=E{cost_row + 1}", f"=E{cost_row + 2}", f"=E{cost_row + 3}", f"=E{cost_row + 4}"]
        for j, v in enumerate(refs, 7):
            c = rc.cell(row=summary_row, column=j, value=v)
            c.border = BD
            c.font = Font(name=AM if j == 7 else FN, size=10)
            c.number_format = "0.0%" if j == 12 else '#,##0.00;(#,##0.00);"-"'
        summary_row += 1
        row += 2
    rc.freeze_panes = "A7"
    wb.save(f"{OUT}/NetPOS_Restaurant_Cafe_Bar_Items_Template.xlsx")
    print("restaurant", len(rows), "items,", len(ing), "ingredients,", len(RECIPES), "recipes")


# ============================== HOTEL ==============================
def hotel():
    stations = {"FO": "Front Office (እንግዳ መቀበያ)", "FB": "F&B (ምግብና መጠጥ)", "EV": "Events (ስብሰባና ዝግጅት)",
                "HK": "Housekeeping (ክፍል አገልግሎት)", "SP": "Spa & Gym"}
    rows = parse(HOTEL_ITEMS, stations)
    wb = Workbook()
    instructions(wb, [
        "# የዕቃ ማስገቢያ ናሙና — ሆቴል፣ ሎጅና እንግዳ ማረፊያ (ፎርማት T6 · ዝርዝር እትም)",
        "NetPOS / mposmaster.com · ረቂቅ 2 · 28 November 2026",
        "",
        "## ይህ ፋይል ምን ይዟል?",
        f"1. 'Items' — {len(rows)} የሆቴል አገልግሎቶችና ዕቃዎች፦ የክፍል አይነቶች በዋጋ ዓይነት (መደበኛ፣ የድርጅት፣ የሳምንት መጨረሻ፣ የረጅም ቆይታ)፣ ተጨማሪ ክፍያዎች፣ ቦርድ፣ ስብሰባና ዝግጅት፣ እጥበት፣ ትራንስፖርት፣ ስፓና ጂም፣ ቢዝነስ ሴንተር፣ ሚኒባርና የእንግዳ ዕቃዎች።",
        "2. 'ምድቦች' — በMPOS ውስጥ መጀመሪያ የሚፈጠሩ ምድቦችና የሚመለከተው ክፍል (department)።",
        "3. 'ክፍሎች' — የሆቴልዎ ክፍሎች ዝርዝር (ቁጥር፣ ፎቅ፣ አይነት፣ አልጋ)፤ ከታች በአይነት ይቆጠራሉ።",
        "4. 'የዋጋ ማስያ' — የክፍል መሰረታዊ ዋጋ ሲሞሉ የድርጅት፣ የሳምንት መጨረሻና የረጅም ቆይታ ዋጋዎችን እና ከservice charge እና VAT ጋር ያለውን የመጨረሻ ዋጋ ያሰላል።",
        "",
        "## ደረጃዎች",
        "1. 'ክፍሎች' ገጽ፦ የሆቴልዎን ክፍሎች ይሙሉ፤ አይነቱን ከዝርዝሩ ይምረጡ። ይህ ስንት አይነት ክፍል እንዳለዎት ያሳያል።",
        "2. 'የዋጋ ማስያ' ገጽ፦ ለእያንዳንዱ የክፍል አይነት መሰረታዊ ዋጋ (ቢጫ) ይሙሉ፤ ቅናሾችንና service charge መቶኛን (ሰማያዊ) ያስተካክሉ።",
        "3. 'Items' ገጽ፦ የሌሉዎትን የክፍል አይነቶችና አገልግሎቶች ይሰርዙ፤ ዋጋዎቹን ከ'የዋጋ ማስያ' ወስደው በ'Sale Price' ይሙሉ (ያለ VAT)።",
        "4. ሚኒባርና የእንግዳ ዕቃዎች ስቶክ ይቆጠራል (Enabled)፤ ያለዎትን ብዛት ይሙሉ።",
        "5. 'ምድቦች' ገጽ ላይ ያሉትን ምድቦች በMPOS ውስጥ በተመሳሳይ ስም ይፍጠሩ።",
        "6. 'Items' ገጹን እንደ CSV UTF-8 አስቀምጠው በMPOS Inventory → Import Items ያስገቡ፤ ወይም ፋይሉን ለNetPOS የምዝገባ ባለሙያዎ ይላኩ።",
        "",
        "## ሆቴልዎ ሬስቶራንት፣ ካፌ ወይም ባር አለው?",
        "• የምግብና የመጠጥ ሜኑ በዚህ ፋይል ውስጥ የለም፤ ለዚያ የ'ሬስቶራንት፣ ካፌና ባር' template ይጠቀሙ (ሜኑ፣ ጥሬ ዕቃና የምግብ ወጪ ማስያ ይዟል)። ሰራተኛችን በቦቱ ይልክልዎታል።",
        "• ሬስቶራንቱና ሆቴሉ በአንድ ስቶር ወይም በተለያየ ስቶር/ብራንች መሆን እንዳለባቸው ከምዝገባ ባለሙያው ጋር ይወስኑ (ለሪፖርትና ለEIMS ደረሰኝ ይጠቅማል)።",
        "",
        "## የዋጋ ዓይነቶች ለምን በተለያየ ረድፍ?",
        "• MPOS አንድ ዕቃ አንድ ዋጋ ስለሚይዝ፣ የድርጅት ወይም የሳምንት መጨረሻ ዋጋ የተለየ ዕቃ ሆኖ ቀርቧል። ካሸሩ ትክክለኛውን ዋጋ በመምረጥ ይሸጣል፤ ሪፖርቱም በዋጋ ዓይነት ይለያል።",
        "• ዋጋዎቹ በአንድ ምሽት ናቸው፤ ብዙ ምሽት ሲሆን 'Quantity' ላይ የምሽቱን ቁጥር ያስገቡ (ለምሳሌ 3 ምሽት = 3)።",
        "",
        "## የአምዶቹ ቀለም",
        "• ሰማያዊ ርዕስ (A–H)፦ አሁን ያለው MPOS Import የሚቀበላቸው። ግራጫ ርዕስ (I–Q)፦ Import ገና አይቀበላቸውም፤ በእጅ ይስተካከላሉ።",
        "• ቢጫ ህዋስ፦ እርስዎ መሙላት ያለብዎት። ሰማያዊ ቁጥር፦ መቀየር የሚችሉት ግምት።",
        "",
        "## ስለ ታክስ — ማረጋገጫ ያስፈልጋል",
        "• ሁሉም አገልግሎቶች VAT 15% ተደርገዋል። በNetPOS L2 EIMS/ታክስ ባለሙያ መረጋገጥ አለበት።",
        "• 'የዋጋ ማስያ' VAT በservice charge ላይም እንደሚሰላ ገምቷል (ዋጋ × (1 + service charge) × (1 + VAT))። ሆቴልዎ የሚሰራበት መንገድ ከዚህ የተለየ ከሆነ L2 ባለሙያው ያስተካክልልዎታል።",
        "• የቱሪስት ወይም የውጭ ምንዛሪ ክፍያ፣ እና ቅድመ ክፍያ (deposit) በEIMS ደረሰኝ ላይ ልዩ አያያዝ ሊኖራቸው ይችላል፤ L2 ባለሙያ ያግዝዎታል።",
        "• ሚኒባር ቢራና ወይን፦ ኤክሳይስ በአብዛኛው በአምራች/አስመጪ ደረጃ ይከፈላል፤ 0 ተደርጓል።",
    ])
    items_sheet(wb, rows, "HTL", list(stations.values()))
    categories_sheet(wb, rows)

    # ---------- Rooms ----------
    ws = wb.create_sheet("ክፍሎች")
    cols = [("Room No", "የክፍል ቁጥር", 11), ("Floor", "ፎቅ", 8), ("Room Type", "የክፍል አይነት", 20), ("Bed Type", "የአልጋ አይነት", 14),
            ("Max Guests", "ከፍተኛ እንግዶች", 11), ("View / Feature", "ልዩ ገጽታ (balcony, view...)", 24), ("Status", "ሁኔታ", 14), ("Note", "ማስታወሻ", 30)]
    header(ws, cols, fills=[GREEN] * 8)
    r = 2
    for floor in (1, 2, 3):
        for n in range(1, 12):
            vals = [f"{floor}{n:02d}", floor, None, None, None, None, "Available", None]
            for j, v in enumerate(vals, 1):
                c = ws.cell(row=r, column=j, value=v)
                c.border = BD
                c.font = Font(name=FN, size=10)
                if j in (3, 4, 5):
                    c.fill = YELLOW
            r += 1
    last = r + 60
    dv_list(ws, f"C2:C{last}", ROOM_TYPES)
    dv_list(ws, f"D2:D{last}", ["Single", "Double", "Queen", "King", "Twin", "Triple"])
    dv_list(ws, f"G2:G{last}", ["Available", "Out of Order", "Renovation"])
    ws.freeze_panes = "A2"
    # summary to the right
    ws["J1"], ws["K1"] = "የክፍል አይነት", "ብዛት"
    for a in ("J1", "K1"):
        ws[a].font = Font(name=AM, bold=True, color="FFFFFF", size=10)
        ws[a].fill = BLUE
        ws[a].border = BD
    ws.column_dimensions["J"].width = 20
    ws.column_dimensions["K"].width = 9
    for i, t in enumerate(ROOM_TYPES, 2):
        ws.cell(row=i, column=10, value=t).font = Font(name=FN, size=10)
        ws.cell(row=i, column=11, value=f"=COUNTIF($C$2:$C${last},J{i})").font = Font(name=FN, size=10)
    tr = len(ROOM_TYPES) + 2
    ws.cell(row=tr, column=10, value="ጠቅላላ ክፍሎች").font = Font(name=AM, bold=True, size=10)
    ws.cell(row=tr, column=11, value=f"=SUM(K2:K{tr - 1})").font = Font(name=FN, bold=True, size=10)
    ws.cell(row=tr + 1, column=10, value="አይነት ያልተመረጠላቸው").font = Font(name=AM, size=10, italic=True)
    ws.cell(row=tr + 1, column=11, value=f'=COUNTIFS($A$2:$A${last},"<>",$C$2:$C${last},"")').font = Font(name=FN, size=10)
    ws.cell(row=tr + 3, column=10, value="ናሙናው 3 ፎቅ × 11 ክፍል (33) ነው፤ እንደ ሆቴልዎ ይጨምሩ ወይም ይሰርዙ።").font = Font(name=AM, size=9, italic=True)

    # ---------- Rate calculator ----------
    rc = wb.create_sheet("የዋጋ ማስያ")
    rc.sheet_view.showGridLines = False
    rc["A1"] = "የክፍል ዋጋ ማስያ (Room Rate Calculator)"
    rc["A1"].font = Font(name=AM, bold=True, size=14, color="1F4E79")
    rc["A2"] = "መሰረታዊ ዋጋውን (ያለ service charge እና VAT) በቢጫ ይሙሉ፤ ሰማያዊ መቶኛዎችን መቀየር ይችላሉ። 'Items' ላይ የሚሞላው 'ያለ VAT' ያለው ዋጋ ነው።"
    rc["A2"].font = Font(name=AM, size=10, italic=True)
    inputs = [("የድርጅት ቅናሽ (Corporate discount)", 0.15), ("የሳምንት መጨረሻ ቅናሽ (Weekend discount)", 0.10),
              ("የረጅም ቆይታ ቅናሽ (7+ ምሽት)", 0.20), ("Service charge", 0.10), ("VAT", 0.15)]
    for i, (label, v) in enumerate(inputs, 4):
        rc.cell(row=i, column=1, value=label).font = Font(name=AM, bold=True, size=10)
        c = rc.cell(row=i, column=2, value=v)
        c.font = INPUT_FONT
        c.number_format = "0.0%"
        c.fill = LIGHT
        c.border = BD
    rc["C7"] = "← service charge ካላስከፈሉ 0% ያድርጉ"
    rc["C7"].font = Font(name=AM, size=9, italic=True, color="7F7F7F")
    hdr = ["የክፍል አይነት", "መደበኛ (Rack) — መሰረታዊ", "የድርጅት", "የሳምንት መጨረሻ", "የረጅም ቆይታ",
           "መደበኛ — ከSC ጋር (ያለ VAT)", "መደበኛ — የመጨረሻ (ከVAT ጋር)", "የድርጅት — የመጨረሻ", "የሳምንት መጨረሻ — የመጨረሻ", "የረጅም ቆይታ — የመጨረሻ"]
    widths = [20, 16, 14, 14, 14, 18, 18, 16, 18, 16]
    for j, (t, w) in enumerate(zip(hdr, widths), 1):
        c = rc.cell(row=10, column=j, value=t)
        c.font = Font(name=AM, bold=True, color="FFFFFF", size=10)
        c.fill = BLUE if j <= 5 else GREEN
        c.alignment = Alignment(wrap_text=True, horizontal="center", vertical="center")
        c.border = BD
        rc.column_dimensions[get_column_letter(j)].width = w
    rc.row_dimensions[10].height = 44
    rc.column_dimensions["A"].width = 34
    for i, t in enumerate(ROOM_TYPES, 11):
        f = {
            1: t,
            2: None,
            3: f"=B{i}*(1-$B$4)",
            4: f"=B{i}*(1-$B$5)",
            5: f"=B{i}*(1-$B$6)",
            6: f"=B{i}*(1+$B$7)",
            7: f"=B{i}*(1+$B$7)*(1+$B$8)",
            8: f"=C{i}*(1+$B$7)*(1+$B$8)",
            9: f"=D{i}*(1+$B$7)*(1+$B$8)",
            10: f"=E{i}*(1+$B$7)*(1+$B$8)",
        }
        for j in range(1, 11):
            c = rc.cell(row=i, column=j, value=f[j])
            c.border = BD
            c.font = Font(name=FN, size=10)
            if j > 1:
                c.number_format = '#,##0.00;(#,##0.00);"-"'
            if j == 2:
                c.fill = YELLOW
    rc.freeze_panes = "A11"
    wb.save(f"{OUT}/NetPOS_HTL_Hotel_Items_Template_v2.xlsx")
    print("hotel", len(rows), "items")


restaurant()
hotel()
