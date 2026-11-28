"""Builds the in-depth Restaurant/Cafe/Bar and Hotel item templates.
Usage: python3 build_hospitality.py <output dir>
"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter
from hospitality_data import RESTAURANT_MENU, INGREDIENTS, HOTEL_ITEMS, ROOM_TYPES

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
        f"3. 'ጥሬ ዕቃዎች' — {len([l for l in INGREDIENTS.strip().splitlines() if l.strip()])} የኩሽና ጥሬ ዕቃዎች፤ የግዢ ዋጋና ያለዎትን ብዛት ይሙሉ። ስቶክዎን በmposmaster ለመከታተል ከፈለጉ እነዚህንም ማስገባት ይችላሉ፤ ስሌቱን (የስቶክ ዋጋ፣ የምግብ ወጪ) mposmaster ይሰራዋል።",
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
        "• የሚዘጋጁ ምግቦችና መጠጦች (ጥብስ፣ ማኪያቶ፣ ጁስ) 'Disabled' ናቸው — ስቶካቸው አይቆጠርም።",
        "• የታሸጉ መጠጦች (ለስላሳ፣ ውሃ፣ የጠርሙስ ቢራና ወይን፣ የጠርሙስ ውስኪ) 'Enabled' ናቸው — እያንዳንዱ ሽያጭ ከስቶክ ይቀንሳል፤ መጠጥ የጠፋበትን ያሳያል።",
        "• በመለኪያ (shot) የሚሸጥ ውስኪ ስቶኩ አይቆጠርም።",
        "",
        "## የአምዶቹ ቀለም",
        "• ሰማያዊ ርዕስ (A–H)፦ አሁን ያለው MPOS Import የሚቀበላቸው።",
        "• ግራጫ ርዕስ (I–Q)፦ Import ገና አይቀበላቸውም፤ ታክስና ኤክሳይስ ዕቃዎቹ ከገቡ በኋላ በእጅ ይስተካከላሉ። 'Station' የትኛው ትዕዛዝ ወዴት (ኩሽና/ባር) እንደሚሄድ ለማቀድ ነው።",
        "• ቢጫ ህዋስ፦ እርስዎ መሙላት ያለብዎት። ",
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
    cols = [("SKU", None, 10), ("Item Name", "የጥሬ ዕቃ ስም", 26), ("Description", "የእንግሊዝኛ ስም", 30),
            ("Category", "ምድብ", 16), ("Unit", "መለኪያ", 8), ("Purchase Price (ETB)", "የአንድ መለኪያ የግዢ ዋጋ", 16),
            ("Quantity", "ያለ ብዛት", 12)]
    header(ws, cols, fills=[GREEN] * 7)
    for r, (am, en, cat, unit) in enumerate(ing, 2):
        for j, v in enumerate([f"ING-{r - 1:03d}", am, en, cat, unit, None, None], 1):
            c = ws.cell(row=r, column=j, value=v)
            c.border = BD
            c.font = Font(name=AM if j == 2 else FN, size=10)
            if j in (6, 7):
                c.fill = YELLOW
            if j == 6:
                c.number_format = "#,##0.00"
    last = len(ing) + 1
    ws.freeze_panes = "C2"
    dv_list(ws, f"E2:E{last + 100}", sorted(UNITS))

    wb.save(f"{OUT}/NetPOS_Restaurant_Cafe_Bar_Items_v3.xlsx")
    print("restaurant", len(rows), "items,", len(ing), "ingredients")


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
        "3. 'ክፍሎች' — የሆቴልዎ ክፍሎች ዝርዝር (ቁጥር፣ ፎቅ፣ አይነት፣ አልጋ)፤ ክፍሎቹን በmposmaster ሲያዘጋጁ ይጠቅማል።",
        "",
        "## ደረጃዎች",
        "1. 'ክፍሎች' ገጽ፦ የሆቴልዎን ክፍሎች ይሙሉ፤ አይነቱን ከዝርዝሩ ይምረጡ።",
        "2. 'Items' ገጽ፦ የሌሉዎትን የክፍል አይነቶችና አገልግሎቶች ይሰርዙ፤ ዋጋዎቹን በ'Sale Price' ይሙሉ። VAT እና service charge በmposmaster ይሰላሉ።",
        "3. ሚኒባርና የእንግዳ ዕቃዎች ስቶክ ይቆጠራል (Enabled)፤ ያለዎትን ብዛት ይሙሉ።",
        "4. 'ምድቦች' ገጽ ላይ ያሉትን ምድቦች በMPOS ውስጥ በተመሳሳይ ስም ይፍጠሩ።",
        "5. 'Items' ገጹን እንደ CSV UTF-8 አስቀምጠው በMPOS Inventory → Import Items ያስገቡ፤ ወይም ፋይሉን ለNetPOS የምዝገባ ባለሙያዎ ይላኩ።",
        "",
        "## ሆቴልዎ ሬስቶራንት፣ ካፌ ወይም ባር አለው?",
        "• የምግብና የመጠጥ ሜኑ በዚህ ፋይል ውስጥ የለም፤ ለዚያ የ'ሬስቶራንት፣ ካፌና ባር' template ይጠቀሙ (ሜኑና ጥሬ ዕቃዎች ይዟል)። ሰራተኛችን በቦቱ ይልክልዎታል።",
        "• ሬስቶራንቱና ሆቴሉ በአንድ ስቶር ወይም በተለያየ ስቶር/ብራንች መሆን እንዳለባቸው ከምዝገባ ባለሙያው ጋር ይወስኑ (ለሪፖርትና ለEIMS ደረሰኝ ይጠቅማል)።",
        "",
        "## የዋጋ ዓይነቶች ለምን በተለያየ ረድፍ?",
        "• MPOS አንድ ዕቃ አንድ ዋጋ ስለሚይዝ፣ የድርጅት ወይም የሳምንት መጨረሻ ዋጋ የተለየ ዕቃ ሆኖ ቀርቧል። ካሸሩ ትክክለኛውን ዋጋ በመምረጥ ይሸጣል፤ ሪፖርቱም በዋጋ ዓይነት ይለያል።",
        "• ዋጋዎቹ በአንድ ምሽት ናቸው፤ ብዙ ምሽት ሲሆን 'Quantity' ላይ የምሽቱን ቁጥር ያስገቡ (ለምሳሌ 3 ምሽት = 3)።",
        "",
        "## የአምዶቹ ቀለም",
        "• ሰማያዊ ርዕስ (A–H)፦ አሁን ያለው MPOS Import የሚቀበላቸው። ግራጫ ርዕስ (I–Q)፦ Import ገና አይቀበላቸውም፤ በእጅ ይስተካከላሉ።",
        "• ቢጫ ህዋስ፦ እርስዎ መሙላት ያለብዎት።",
        "",
        "## ስለ ታክስ — ማረጋገጫ ያስፈልጋል",
        "• ሁሉም አገልግሎቶች VAT 15% ተደርገዋል። በNetPOS L2 EIMS/ታክስ ባለሙያ መረጋገጥ አለበት።",
        "• የservice charge አያያዝ (VAT በላዩ ላይ ይሰላል ወይ) በmposmaster ቅንብር ውስጥ ከL2 ባለሙያ ጋር ይወሰናል።",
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
    wb.save(f"{OUT}/NetPOS_Hotel_Items_v3.xlsx")
    print("hotel", len(rows), "items")


restaurant()
hotel()
