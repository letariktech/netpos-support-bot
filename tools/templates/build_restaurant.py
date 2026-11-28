import csv
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment

D=[ # sku, am, en, cat, stock, note
("RST-001","ፍርፍር","Firfir","Breakfast","Disabled",""),
("RST-002","ጨጨብሳ","Chechebsa","Breakfast","Disabled",""),
("RST-003","ፈጢራ","Fetira","Breakfast","Disabled",""),
("RST-004","እንቁላል ፍርፍር","Egg Firfir","Breakfast","Disabled",""),
("RST-005","ፉል","Ful","Breakfast","Disabled",""),
("RST-006","ቅንጬ","Kinche","Breakfast","Disabled",""),
("RST-007","ገንፎ","Genfo","Breakfast","Disabled",""),
("RST-101","ሽሮ","Shiro","Fasting Dishes","Disabled",""),
("RST-102","ሽሮ ተጋቢኖ","Shiro Tegabino","Fasting Dishes","Disabled",""),
("RST-103","በያይነቱ","Beyaynetu","Fasting Dishes","Disabled",""),
("RST-104","ምስር ወጥ","Misir Wot","Fasting Dishes","Disabled",""),
("RST-105","አትክልት ወጥ","Atkilt Wot","Fasting Dishes","Disabled",""),
("RST-106","ጎመን","Gomen","Fasting Dishes","Disabled",""),
("RST-201","ጥብስ","Beef Tibs","Meat Dishes","Disabled",""),
("RST-202","ቀይ ወጥ","Key Wot","Meat Dishes","Disabled",""),
("RST-203","ዶሮ ወጥ","Doro Wot","Meat Dishes","Disabled",""),
("RST-204","ክትፎ","Kitfo","Meat Dishes","Disabled",""),
("RST-205","ልዩ ክትፎ","Special Kitfo","Meat Dishes","Disabled",""),
("RST-206","ጎረድ ጎረድ","Gored Gored","Meat Dishes","Disabled",""),
("RST-207","ዝልዝል ጥብስ","Zilzil Tibs","Meat Dishes","Disabled",""),
("RST-208","ዱለት","Dulet","Meat Dishes","Disabled",""),
("RST-209","የበግ ጥብስ","Lamb Tibs","Meat Dishes","Disabled",""),
("RST-301","በርገር","Burger","International","Disabled",""),
("RST-302","ክለብ ሳንድዊች","Club Sandwich","International","Disabled",""),
("RST-303","ስፓጌቲ በሶስ","Spaghetti Bolognese","International","Disabled",""),
("RST-304","ፒዛ","Pizza","International","Disabled",""),
("RST-305","ቺፕስ","French Fries","International","Disabled",""),
("RST-306","ሰላጣ","Mixed Salad","International","Disabled",""),
("RST-401","ቡና","Coffee (Traditional)","Hot Drinks","Disabled",""),
("RST-402","ማኪያቶ","Macchiato","Hot Drinks","Disabled",""),
("RST-403","ኤስፕሬሶ","Espresso","Hot Drinks","Disabled",""),
("RST-404","ሻይ","Tea","Hot Drinks","Disabled",""),
("RST-405","ሻይ በወተት","Tea with Milk","Hot Drinks","Disabled",""),
("RST-406","ወተት","Hot Milk","Hot Drinks","Disabled",""),
("RST-501","ለስላሳ መጠጥ (300ml)","Soft Drink 300ml","Soft Drinks","Enabled","የታሸገ፦ ስቶክ ይቆጠራል"),
("RST-502","ውሃ (0.5L)","Water 0.5L","Soft Drinks","Enabled","የታሸገ፦ ስቶክ ይቆጠራል"),
("RST-503","ውሃ (1L)","Water 1L","Soft Drinks","Enabled","የታሸገ፦ ስቶክ ይቆጠራል"),
("RST-504","ጋዝ ያለው የማዕድን ውሃ","Sparkling Mineral Water","Soft Drinks","Enabled","የታሸገ፦ ስቶክ ይቆጠራል"),
("RST-601","አቮካዶ ጁስ","Avocado Juice","Juices","Disabled",""),
("RST-602","ማንጎ ጁስ","Mango Juice","Juices","Disabled",""),
("RST-603","ፓፓያ ጁስ","Papaya Juice","Juices","Disabled",""),
("RST-604","ስፕሪስ","Spris (Mixed Juice)","Juices","Disabled",""),
("RST-605","ብርቱካን ጁስ","Orange Juice","Juices","Disabled",""),
("RST-701","ቢራ (ጠርሙስ)","Beer Bottle","Beer","Enabled","ኤክሳይስ፦ 'መመሪያ' ገጽን ይመልከቱ"),
("RST-702","ድራፍት ቢራ","Draft Beer","Beer","Disabled","ኤክሳይስ፦ 'መመሪያ' ገጽን ይመልከቱ"),
("RST-801","ጠጅ (ብርጭቆ)","Tej (Glass)","Wine & Spirits","Disabled","ኤክሳይስ፦ 'መመሪያ' ገጽን ይመልከቱ"),
("RST-802","የሀገር ውስጥ ወይን (ጠርሙስ)","Local Wine Bottle","Wine & Spirits","Enabled","ኤክሳይስ፦ 'መመሪያ' ገጽን ይመልከቱ"),
("RST-803","ውስኪ (መለኪያ)","Whisky (Shot)","Wine & Spirits","Disabled","ኤክሳይስ፦ 'መመሪያ' ገጽን ይመልከቱ"),
("RST-901","ሳምቡሳ","Sambusa","Bakery","Disabled",""),
("RST-902","ዳቦ","Bread","Bakery","Disabled",""),
("RST-903","ኬክ (ቁራጭ)","Cake Slice","Bakery","Disabled",""),
("RST-904","ዶናት","Donut","Bakery","Disabled",""),
]
H=[("SKU","SKU",12),("Item Name","የዕቃ ስም",26),("Description","የእንግሊዝኛ ስም",24),("Category","ምድብ",16),
   ("Sale Price (ETB)","የሽያጭ ዋጋ (ብር)",16),("Purchase Price (ETB)","የግዢ ዋጋ (ብር)",16),("Quantity","ብዛት (ስቶክ)",12),("Barcode","ባርኮድ",14),
   ("Tax","ታክስ",12),("Excise Rate (%)","ኤክሳይስ (%)",12),("Item Type","የዕቃ ዓይነት",14),("Stock Management","የስቶክ ክትትል",16),
   ("Unit","መለኪያ",9),("Nature","ዓይነት (EIMS)",12),("HS Code","HS ኮድ",11),("Note","ማስታወሻ",34)]
rows=[[s,am,en,cat,None,None,None,None,"VAT 15%",0,"Physical item",st,"PCS","Goods",None,note] for s,am,en,cat,st,note in D]

F="Arial"; AM="Nyala"
thin=Side(style="thin",color="BFBFBF"); bd=Border(top=thin,bottom=thin,left=thin,right=thin)
wb=Workbook()
# --- Instructions
ws=wb.active; ws.title="መመሪያ"
ws.sheet_view.showGridLines=False
ws.column_dimensions["A"].width=4; ws.column_dimensions["B"].width=110
lines=[("የዕቃ ማስገቢያ ናሙና — ሬስቶራንት፣ ካፌና ባር (ፎርማት T5)",True,15),
("NetPOS / mposmaster.com · ረቂቅ 1 · 28 November 2026",False,10),
("",False,11),
("ይህ ፋይል ምንድነው?",True,12),
("ለሬስቶራንት፣ ለካፌና ለባር የተለመዱ 52 ዕቃዎች ዝርዝር ነው። የማይሸጡትን ይሰርዙ፣ የሚጎድሉትን ይጨምሩ፣ ዋጋ ይሙሉ፤ ከዚያ ወደ MPOS ያስገቡ።",False,11),
("",False,11),
("ደረጃዎች",True,12),
("1. ወደ 'Items' ገጽ ይሂዱ። ቢጫ ቀለም ያላቸውን ህዋሶች (የሽያጭ ዋጋ) ይሙሉ፤ ዋጋ የሌለው ዕቃ አይገባም።",False,11),
("2. የማይሸጡትን ረድፎች ይሰርዙ፤ የራስዎን ዕቃዎች ከታች ይጨምሩ (SKU የማይደገም መሆን አለበት)።",False,11),
("3. የታሸጉ መጠጦች (ውሃ፣ ለስላሳ፣ የጠርሙስ ቢራ) 'Enabled' ናቸው፤ ያለዎትን ብዛት በ'Quantity' ይሙሉ። የሚዘጋጁ ምግቦች 'Disabled' ናቸው።",False,11),
("4. 'Items' ገጹን እንደ CSV UTF-8 ያስቀምጡ (File → Save As → CSV UTF-8)።",False,11),
("5. በMPOS፦ Inventory → Import Items → ፋይሉን ይምረጡ → 'Separated with a comma' → እያንዳንዱን አምድ ከMPOS መስክ ጋር ያዛምዱ → Import።",False,11),
("",False,11),
("የአምዶቹ ቀለም",True,12),
("ሰማያዊ ርዕስ (አምድ A–H)፦ አሁን ያለው Import የሚቀበላቸው።",False,11),
("ግራጫ ርዕስ (አምድ I–P)፦ Import ገና አይቀበላቸውም። Import እስኪሻሻል ታክስና ኤክሳይስ ከገቡ በኋላ በእያንዳንዱ ዕቃ ላይ በእጅ ይስተካከላሉ።",False,11),
("ቢጫ ህዋስ፦ እርስዎ መሙላት ያለብዎት።",False,11),
("",False,11),
("ምሳሌ (የተሞላ ረድፍ)",True,12),
("RST-101 | ሽሮ | Shiro | Fasting Dishes | 150 | 90 | (ባዶ) | (ባዶ) | VAT 15% | 0 | Physical item | Disabled | PCS | Goods",False,11),
("",False,11),
("ስለ ታክስ — ማረጋገጫ ያስፈልጋል",True,12),
("• ሁሉም ዕቃዎች VAT 15% ተደርገዋል። ይህ በNetPOS L2 EIMS/ታክስ ባለሙያዎች ከመላኩ በፊት መረጋገጥ አለበት።",False,11),
("• ኤክሳይስ 0 ተደርጓል፤ ኤክሳይስ የሚጣለው ብዙውን ጊዜ በአምራች ወይም በአስመጪ ደረጃ ነው። ሬስቶራንቱ መጠጡን ራሱ የሚያመርት ወይም የሚያስመጣ ከሆነ (ለምሳሌ ጠጅ) የኤክሳይስ መጠኑ በL2 ባለሙያ መወሰን አለበት።",False,11),
("• የምድብ (Category) ስሞቹ በእንግሊዝኛ ናቸው፤ Import ምድቡን በስሙ ስለሚፈልገው። ምድቦቹ ቀድመው በMPOS ውስጥ መኖር አለባቸው፤ ካልኖሩ ዕቃው ወደ ነባሪው ምድብ ይገባል።",False,11),
]
for i,(t,b,s) in enumerate(lines,1):
    c=ws.cell(row=i,column=2,value=t); c.font=Font(name=AM,bold=b,size=s,color="1F4E79" if b else "000000"); c.alignment=Alignment(wrap_text=True,vertical="top")
# --- Items
it=wb.create_sheet("Items")
blue=PatternFill("solid",fgColor="1F4E79"); grey=PatternFill("solid",fgColor="7F7F7F"); yellow=PatternFill("solid",fgColor="FFF2CC")
for j,(en,am,w) in enumerate(H,1):
    c=it.cell(row=1,column=j,value=en); c.font=Font(name=F,bold=True,color="FFFFFF",size=10)
    c.fill=blue if j<=8 else grey; c.alignment=Alignment(horizontal="center",vertical="center",wrap_text=True); c.border=bd
    it.column_dimensions[c.column_letter].width=w
    c.comment=Comment(am,"NetPOS")
for r,row in enumerate(rows,2):
    for j,v in enumerate(row,1):
        c=it.cell(row=r,column=j,value=v); c.border=bd
        c.font=Font(name=AM if j in (2,16) else F,size=10)
        if j==5: c.fill=yellow; c.number_format='#,##0.00'
        if j==6: c.number_format='#,##0.00'
it.freeze_panes="C2"; it.row_dimensions[1].height=30
it.auto_filter.ref=f"A1:P{len(rows)+1}"
n=len(rows)+200
def dv(col,opts):
    d=DataValidation(type="list",formula1='"'+",".join(opts)+'"',allow_blank=True); it.add_data_validation(d); d.add(f"{col}2:{col}{n}")
dv("I",["VAT 15%","VAT0","VATEX"]); dv("K",["Physical item","Digital Item","Grouped products"]); dv("L",["Enabled","Disabled"])
dv("M",["PCS","KG","LTR","MTR","BOX"]); dv("N",["Goods","Service"])
d=DataValidation(type="decimal",operator="greaterThan",formula1="0",allow_blank=True,error="ዋጋ ከ0 በላይ መሆን አለበት",showErrorMessage=True); it.add_data_validation(d); d.add(f"E2:E{n}")
wb.save("NetPOS_Restaurant_Cafe_Items_Template.xlsx")
with open("NetPOS_Restaurant_Cafe_Items_Import.csv","w",newline="",encoding="utf-8") as f:
    w=csv.writer(f); w.writerow([h[0] for h in H]); w.writerows([["" if v is None else v for v in r] for r in rows])
print(len(rows))
