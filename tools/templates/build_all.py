import re, json, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment
exec(open("families.py").read())
EN = {1:"Supermarket",2:"Pharmacy",3:"Agri_Inputs",4:"Fashion",5:"Electronics",6:"Construction_Materials",7:"Vehicles_Parts_Fuel",
      8:"Home_Office_Cosmetics",10:"Hotel",11:"Wholesale",12:"Import_Export",13:"Manufacturing",14:"Agri_Mining_Utilities",
      15:"Contractors",16:"Repair_Installation",17:"Transport_Logistics",18:"Health",19:"Education",20:"ICT_Media",21:"Professional_Services",22:"Personal_Services"}
H=[("SKU","SKU",12),("Item Name","የዕቃ ስም",30),("Description","የእንግሊዝኛ ስም",28),("Category","ምድብ",18),
   ("Sale Price (ETB)","የሽያጭ ዋጋ (ብር)",16),("Purchase Price (ETB)","የግዢ ዋጋ (ብር)",16),("Quantity","ብዛት (ስቶክ)",12),("Barcode","ባርኮድ",14),
   ("Tax","ታክስ",12),("Excise Rate (%)","ኤክሳይስ (%)",12),("Item Type","የዕቃ ዓይነት",14),("Stock Management","የስቶክ ክትትል",16),
   ("Unit","መለኪያ",9),("Nature","ዓይነት (EIMS)",12),("HS Code","HS ኮድ",11),("Note","ማስታወሻ",40)]
UNITS={"KG","LTR","MTR","BOX","PCS","SET","PR"}
thin=Side(style="thin",color="BFBFBF"); bd=Border(top=thin,bottom=thin,left=thin,right=thin)
blue=PatternFill("solid",fgColor="1F4E79"); grey=PatternFill("solid",fgColor="7F7F7F"); yellow=PatternFill("solid",fgColor="FFF2CC")
FN="Arial"; AM="Nyala"
out={}
for fid,(prefix,title,fmt,dunit,notes,items) in sorted(F.items()):
    if fid == 10: continue  # hotel: built in depth by build_hospitality.py
    rows=[]; cats=[]
    for i,line in enumerate([l for l in items.strip().splitlines() if l.strip()]):
        parts=[p.strip() for p in line.split("|")]
        am,en,cat,flags=parts[0],parts[1],parts[2],parts[3:]
        svc="S" in flags; unit=next((f for f in flags if f in UNITS),dunit if not svc else "PCS")
        stock="Disabled" if (svc or "N" in flags) else "Enabled"
        note=[]
        if "X" in flags: note.append("VAT ነጻ (VATEX) ሊሆን ይችላል — L2 ያረጋግጥ")
        if "E" in flags: note.append("ኤክሳይስ ሊኖር ይችላል — L2 ያረጋግጥ")
        if cat not in cats: cats.append(cat)
        sku=f"{prefix}-{cats.index(cat)+1}{i+1:02d}"
        rows.append([sku,am,en,cat,None,None,None,None,"VAT 15%",0,"Digital Item" if svc else "Physical item",stock,unit,"Service" if svc else "Goods",None,"; ".join(note)])
    wb=Workbook(); ws=wb.active; ws.title="መመሪያ"; ws.sheet_view.showGridLines=False
    ws.column_dimensions["A"].width=4; ws.column_dimensions["B"].width=110
    ex=rows[0]
    lines=[(f"የዕቃ ማስገቢያ ናሙና — {title} (ፎርማት {fmt})",True,15),
    ("NetPOS / mposmaster.com · ረቂቅ 1 · 28 November 2026",False,10),("",False,11),
    ("ይህ ፋይል ምንድነው?",True,12),
    (f"ለዚህ ዘርፍ የተለመዱ {len(rows)} ዕቃዎች/አገልግሎቶች ናሙና ዝርዝር ነው። የማይሸጡትን ይሰርዙ፣ የሚጎድሉትን ይጨምሩ፣ ዋጋ ይሙሉ፤ ከዚያ ለNetPOS ሰራተኛ ይላኩ ወይም ወደ MPOS ያስገቡ።",False,11),("",False,11),
    ("ደረጃዎች",True,12),
    ("1. ወደ 'Items' ገጽ ይሂዱ። ቢጫ ቀለም ያላቸውን ህዋሶች (የሽያጭ ዋጋ) ይሙሉ፤ ዋጋ የሌለው ዕቃ አይገባም።",False,11),
    ("2. የማይሸጡትን ረድፎች ይሰርዙ፤ የራስዎን ዕቃዎች ከታች ይጨምሩ (SKU የማይደገም መሆን አለበት)።",False,11),
    ("3. ስቶኩ የሚቆጠር ዕቃ ('Enabled') ያለዎትን ብዛት በ'Quantity' ይሙሉ። አገልግሎቶች 'Disabled' ናቸው።",False,11),
    ("4. 'Items' ገጹን እንደ CSV UTF-8 ያስቀምጡ (File → Save As → CSV UTF-8)።",False,11),
    ("5. በMPOS፦ Inventory → Import Items → ፋይሉን ይምረጡ → 'Separated with a comma' → እያንዳንዱን አምድ ከMPOS መስክ ጋር ያዛምዱ → Import።",False,11),("",False,11),
    ("ለዚህ ዘርፍ ልዩ ማስታወሻዎች",True,12)]+[("• "+n,False,11) for n in notes]+[("",False,11),
    ("የአምዶቹ ቀለም",True,12),
    ("ሰማያዊ ርዕስ (አምድ A–H)፦ አሁን ያለው Import የሚቀበላቸው።",False,11),
    ("ግራጫ ርዕስ (አምድ I–P)፦ Import ገና አይቀበላቸውም። Import እስኪሻሻል ታክስና ኤክሳይስ ከገቡ በኋላ በእያንዳንዱ ዕቃ ላይ በእጅ ይስተካከላሉ።",False,11),
    ("ቢጫ ህዋስ፦ እርስዎ መሙላት ያለብዎት።",False,11),("",False,11),
    ("ምሳሌ (የተሞላ ረድፍ)",True,12),
    (f"{ex[0]} | {ex[1]} | {ex[2]} | {ex[3]} | 500 | 350 | {'(ባዶ)' if ex[11]=='Disabled' else '20'} | (ባዶ) | VAT 15% | 0 | {ex[10]} | {ex[11]} | {ex[12]} | {ex[13]}",False,11),("",False,11),
    ("ስለ ታክስ — ማረጋገጫ ያስፈልጋል",True,12),
    ("• ሁሉም ዕቃዎች VAT 15% ተደርገዋል። 'Note' አምድ ላይ 'L2 ያረጋግጥ' ያለባቸው ዕቃዎች VAT ነጻ ወይም ኤክሳይስ ያለባቸው ሊሆኑ ይችላሉ፤ ከመላኩ በፊት በNetPOS L2 EIMS/ታክስ ባለሙያ መረጋገጥ አለባቸው።",False,11),
    ("• የምድብ (Category) ስሞቹ በእንግሊዝኛ ናቸው፤ Import ምድቡን በስሙ ስለሚፈልገው። ምድቦቹ ቀድመው በMPOS ውስጥ መኖር አለባቸው፤ ካልኖሩ ዕቃው ወደ ነባሪው ምድብ ይገባል።",False,11)]
    for i,(t,b,s) in enumerate(lines,1):
        c=ws.cell(row=i,column=2,value=t); c.font=Font(name=AM,bold=b,size=s,color="1F4E79" if b else "000000"); c.alignment=Alignment(wrap_text=True,vertical="top")
    it=wb.create_sheet("Items")
    for j,(en,am,w) in enumerate(H,1):
        c=it.cell(row=1,column=j,value=en); c.font=Font(name=FN,bold=True,color="FFFFFF",size=10)
        c.fill=blue if j<=8 else grey; c.alignment=Alignment(horizontal="center",vertical="center",wrap_text=True); c.border=bd
        it.column_dimensions[c.column_letter].width=w; c.comment=Comment(am,"NetPOS")
    for r,row in enumerate(rows,2):
        for j,v in enumerate(row,1):
            c=it.cell(row=r,column=j,value=v); c.border=bd; c.font=Font(name=AM if j in (2,16) else FN,size=10)
            if j==5: c.fill=yellow; c.number_format='#,##0.00'
            if j==6: c.number_format='#,##0.00'
    it.freeze_panes="C2"; it.row_dimensions[1].height=30; it.auto_filter.ref=f"A1:P{len(rows)+1}"
    n=len(rows)+200
    def dv(col,opts):
        d=DataValidation(type="list",formula1='"'+",".join(opts)+'"',allow_blank=True); it.add_data_validation(d); d.add(f"{col}2:{col}{n}")
    dv("I",["VAT 15%","VAT0","VATEX"]); dv("K",["Physical item","Digital Item","Grouped products"]); dv("L",["Enabled","Disabled"])
    dv("M",["PCS","KG","LTR","MTR","BOX","SET","PR"]); dv("N",["Goods","Service"])
    d=DataValidation(type="decimal",operator="greaterThan",formula1="0",allow_blank=True,error="ዋጋ ከ0 በላይ መሆን አለበት",showErrorMessage=True); it.add_data_validation(d); d.add(f"E2:E{n}")
    fn=f"NetPOS_{prefix}_{EN[fid]}_Items_Template.xlsx"
    wb.save(sys.argv[1]+"/"+fn); out[fid]=fn
    print(fid, len(rows), fn)
out[9]="NetPOS_Restaurant_Cafe_Bar_Items_Template.xlsx"; out[10]="NetPOS_HTL_Hotel_Items_Template_v2.xlsx"
json.dump(out,open(sys.argv[1]+"/../tpl_map.json","w"))
