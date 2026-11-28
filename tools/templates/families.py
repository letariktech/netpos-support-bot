# Sample item lists per sector family. Line format: "Amharic | English | Category [| flags]"
# flags: S = service (no stock, Nature Service), N = stock not tracked, KG/LTR/MTR/BOX/SET/PR = unit,
#        X = possibly VAT-exempt (L2 to confirm), E = excise may apply (L2 to confirm)
# Family-level: (prefix, title_am, format, default unit, notes_am[list])

F = {}

F[1] = ("SUP", "ሱፐርማርኬትና አጠቃላይ ሱቅ", "T1", "PCS", [
"ዕቃዎቹ ስቶካቸው ይቆጠራል (Enabled)፤ ያለዎትን ብዛት በ'Quantity' ይሙሉ።",
"ባርኮድ ያላቸውን ዕቃዎች ባርኮዳቸውን በ'Barcode' አምድ ያስገቡ፤ ሽያጭ ላይ በscanner ይፈጥናል።",
"በኪሎ የሚሸጡ (ስኳር፣ ሩዝ፣ ዱቄት) መለኪያቸው KG ነው።",
], """
ጤፍ (ነጭ) | Teff (White) | Grains | KG
ጤፍ (ሰርገኛ) | Teff (Mixed) | Grains | KG
ሩዝ | Rice | Grains | KG
ስኳር | Sugar | Grains | KG
የስንዴ ዱቄት | Wheat Flour | Grains | KG
ፓስታ (500g) | Pasta 500g | Grains
መኮረኒ (500g) | Macaroni 500g | Grains
የምግብ ዘይት (1L) | Cooking Oil 1L | Oil | LTR
የምግብ ዘይት (5L) | Cooking Oil 5L | Oil
ጨው (1kg) | Salt 1kg | Spices
በርበሬ | Berbere | Spices | KG
ሚጥሚጣ | Mitmita | Spices | KG
ሽሮ ዱቄት | Shiro Powder | Spices | KG
ሻይ ቅጠል | Tea Leaves | Beverages
ቡና (የተቆላ) | Roasted Coffee | Beverages | KG
ውሃ (1L) | Water 1L | Beverages
ለስላሳ መጠጥ (1L) | Soft Drink 1L | Beverages
ጁስ (1L) | Juice 1L | Beverages
ወተት (1L) | Milk 1L | Dairy | X
እርጎ | Yoghurt | Dairy
ቅቤ | Butter | Dairy | KG
እንቁላል (በቁጥር) | Egg (each) | Dairy
ዳቦ | Bread | Bakery | X
ብስኩት | Biscuits | Snacks
ቸኮሌት | Chocolate | Snacks
ሳሙና (የልብስ) | Laundry Soap | Household
የእጅ ሳሙና | Hand Soap | Household
ኦሞ (ዱቄት ሳሙና) | Detergent Powder | Household
የሽንት ቤት ወረቀት | Toilet Paper | Household
ሶፍት (ሶፍት ወረቀት) | Tissue Paper | Household
የጥርስ ሳሙና | Toothpaste | Personal Care
ሻምፑ | Shampoo | Personal Care
ሎሽን | Body Lotion | Personal Care
የህፃናት ዳይፐር | Baby Diapers | Baby
የሴቶች ንፅህና መጠበቂያ | Sanitary Pads | Personal Care
ክብሪት | Matches | Household
ሻማ | Candles | Household
ባትሪ (ድንጋይ) | Batteries | Household
""")

F[2] = ("PHR", "ፋርማሲ፣ የህክምናና የላብራቶሪ ዕቃዎች", "T4", "PCS", [
"መድሃኒቶች የሚያልፍበት ቀን (expiry) እና ባች ቁጥር አላቸው፤ MPOS ገና ይህን መስክ ስለሌለው በ'Note' አምድ ይጻፉ።",
"በሀኪም ትዕዛዝ የሚሸጡ መድሃኒቶች የታክስ አያያዝ (VAT ነጻ ሊሆኑ ይችላሉ) በNetPOS L2 EIMS ባለሙያ መረጋገጥ አለበት።",
"መለኪያ፦ በፍሬ የሚሸጡ PCS፣ በፓኮ የሚሸጡ BOX።",
], """
ፓራሲታሞል 500mg (ፓኮ) | Paracetamol 500mg (strip) | Analgesics | BOX | X
አይቡፕሮፌን 400mg (ፓኮ) | Ibuprofen 400mg (strip) | Analgesics | BOX | X
አሞክሲሲሊን 500mg (ፓኮ) | Amoxicillin 500mg | Antibiotics | BOX | X
ሲፕሮፍሎክሳሲን 500mg | Ciprofloxacin 500mg | Antibiotics | BOX | X
ሜትሮኒዳዞል 250mg | Metronidazole 250mg | Antibiotics | BOX | X
ኦሜፕራዞል 20mg | Omeprazole 20mg | Gastro | BOX | X
ኦአርኤስ (ORS) | ORS Sachet | Gastro | X
የሳል ሽሮፕ | Cough Syrup | Cold & Flu | X
ቫይታሚን ሲ | Vitamin C | Vitamins
መልቲ ቫይታሚን | Multivitamin | Vitamins
ፎሊክ አሲድ | Folic Acid | Vitamins | X
የደም ግፊት መለኪያ | Blood Pressure Monitor | Devices
የስኳር መለኪያ (ግሉኮሜትር) | Glucometer | Devices
የስኳር መለኪያ ስትሪፕ | Glucose Test Strips | Devices | BOX
ቴርሞሜትር | Thermometer | Devices
ጓንት (የህክምና) | Medical Gloves | Consumables | BOX
የአፍ መሸፈኛ (ማስክ) | Face Mask | Consumables | BOX
ፋሻ | Bandage | First Aid
ፕላስተር | Adhesive Plaster | First Aid | BOX
ጥጥ | Cotton Wool | First Aid
አልኮል (70%) | Alcohol 70% | First Aid | LTR
ሲሪንጅ | Syringe | Consumables | X
የእርግዝና መመርመሪያ | Pregnancy Test | Diagnostics
የላብራቶሪ ቱቦ | Lab Test Tube | Laboratory | BOX
የህፃናት ወተት (ፎርሙላ) | Infant Formula | Baby
""")

F[3] = ("AGR", "የግብርና ግብዓቶች", "T1", "KG", [
"ማዳበሪያ፣ ምርጥ ዘርና የእንስሳት መኖ ብዙውን ጊዜ በኪሎ (KG) ወይም በኩንታል ይሸጣሉ፤ መለኪያውን ያስተካክሉ።",
"አንዳንድ የግብርና ግብዓቶች VAT ነጻ ሊሆኑ ይችላሉ፤ በL2 EIMS ባለሙያ ይረጋገጥ።",
], """
ዩሪያ ማዳበሪያ (50kg) | Urea Fertilizer 50kg | Fertilizer | PCS | X
ኤንፒኤስ ማዳበሪያ (50kg) | NPS Fertilizer 50kg | Fertilizer | PCS | X
ምርጥ የስንዴ ዘር | Improved Wheat Seed | Seeds | X
ምርጥ የበቆሎ ዘር | Improved Maize Seed | Seeds | X
የአትክልት ዘር (ፓኮ) | Vegetable Seeds (packet) | Seeds | PCS
ፀረ-ተባይ መድሃኒት (1L) | Pesticide 1L | Chemicals | PCS
ፀረ-አረም መድሃኒት (1L) | Herbicide 1L | Chemicals | PCS
የዶሮ መኖ | Poultry Feed | Animal Feed
የከብት መኖ | Cattle Feed | Animal Feed
የእንስሳት መድሃኒት | Veterinary Medicine | Animal Health | PCS
የመስኖ ቱቦ (ሜትር) | Irrigation Hose (m) | Equipment | MTR
መርጫ (ስፕሬየር) | Knapsack Sprayer | Equipment | PCS
አካፋ | Shovel | Tools | PCS
ዶማ | Hoe | Tools | PCS
ማጭድ | Sickle | Tools | PCS
""")

F[4] = ("FSH", "አልባሳት፣ ጫማና ስፖርት", "T2", "PCS", [
"አንድ ዓይነት ልብስ በተለያየ መጠን (S/M/L/XL) ወይም ቀለም ካለ፣ እያንዳንዱን መጠን የተለየ ረድፍ ያድርጉት (የተለየ SKU)፤ ለምሳሌ FSH-001-M፣ FSH-001-L።",
"የጫማ መጠን (38–45) በስሙ መጨረሻ ይጻፉ፤ ለምሳሌ 'የወንዶች ጫማ 42'።",
], """
ቲሸርት (የወንዶች) | Men's T-Shirt | Men
ሸሚዝ (የወንዶች) | Men's Shirt | Men
ሱሪ (ጂንስ) | Jeans | Men
ሱፍ ልብስ | Men's Suit | Men
ቀሚስ | Dress | Women
ጉርድ ቀሚስ | Skirt | Women
ሸሚዝ (የሴቶች) | Blouse | Women
የሀበሻ ቀሚስ | Habesha Kemis | Traditional
ነጠላ | Netela (Shawl) | Traditional
ጋቢ | Gabi | Traditional
የህፃናት ልብስ | Kids Clothes | Kids
ጃኬት | Jacket | Outerwear
ሹራብ | Sweater | Outerwear
የወንዶች ጫማ | Men's Shoes | Footwear | PR
የሴቶች ጫማ | Women's Shoes | Footwear | PR
የስፖርት ጫማ | Sports Shoes | Footwear | PR
ነጠላ ጫማ | Sandals | Footwear | PR
ካልሲ | Socks | Accessories | PR
ቀበቶ | Belt | Accessories
ቦርሳ (የሴቶች) | Handbag | Accessories
ኮፍያ | Cap | Accessories
የስፖርት ልብስ (ቱታ) | Tracksuit | Sports
የእግር ኳስ ማልያ | Football Jersey | Sports
ኳስ | Ball | Sports
""")

F[5] = ("ELC", "ኤሌክትሮኒክስ፣ ኮምፒውተርና ስልክ", "T3", "PCS", [
"ስልኮችና ኮምፒውተሮች IMEI ወይም serial number አላቸው፤ MPOS ገና ይህን መስክ ስለሌለው ሲሸጡ በደረሰኙ ማስታወሻ ወይም በ'Note' ይመዝግቡ።",
"ዋስትና (warranty) ያላቸውን ዕቃዎች የዋስትና ጊዜ በ'Note' አምድ ይጻፉ።",
"ጥገና አገልግሎት ከሰጡ እንደ አገልግሎት (Service) ተዘጋጅቷል፤ ስቶክ አይቆጠርም።",
], """
ስማርት ስልክ | Smartphone | Phones
ቀላል ስልክ | Feature Phone | Phones
ታብሌት | Tablet | Phones
ላፕቶፕ | Laptop | Computers
ዴስክቶፕ ኮምፒውተር | Desktop Computer | Computers
ሞኒተር | Monitor | Computers
ፕሪንተር | Printer | Computers
ኪቦርድ | Keyboard | Accessories
ማውስ | Mouse | Accessories
ፍላሽ (USB) | USB Flash Drive | Storage
ሜሞሪ ካርድ | Memory Card | Storage
ቻርጀር | Charger | Accessories
የስልክ ገመድ | USB Cable | Accessories
ኤርፎን | Earphones | Audio
ብሉቱዝ ስፒከር | Bluetooth Speaker | Audio
ቴሌቪዥን | Television | TV & Video
ዲሽ ሪሲቨር | Satellite Receiver | TV & Video
ፓወር ባንክ | Power Bank | Accessories
የስልክ መሸፈኛ (ከቨር) | Phone Case | Accessories
ስክሪን ፕሮቴክተር | Screen Protector | Accessories
ካሜራ | Camera | Photo
የሞባይል ካርድ | Mobile Airtime Card | Airtime | N
የስልክ ስክሪን ቅያሪ | Phone Screen Replacement | Repair | S
የኮምፒውተር ጥገና | Computer Repair | Repair | S
ሶፍትዌር ጭነት | Software Installation | Repair | S
""")

F[6] = ("CON", "የግንባታ ዕቃዎችና ሃርድዌር", "T7", "PCS", [
"ሲሚንቶ በኩንታል፣ ብረት በፍሬ ወይም በኪሎ፣ ቱቦና ሽቦ በሜትር ይሸጣሉ፤ መለኪያውን ከአሸጣጥዎ ጋር ያስተካክሉ።",
"ለደንበኞች ጅምላ ዋጋ ካለዎት፣ የተለየ ረድፍ (ለምሳሌ 'ሲሚንቶ - ጅምላ') ያድርጉ።",
], """
ሲሚንቶ (50kg) | Cement 50kg | Cement
ፌሮ ብረት 8mm | Rebar 8mm | Steel
ፌሮ ብረት 12mm | Rebar 12mm | Steel
ቆርቆሮ | Corrugated Iron Sheet | Roofing
ሚስማር | Nails | Hardware | KG
ብሎን | Bolts | Hardware | KG
የውሃ ቱቦ (PPR) | PPR Pipe | Plumbing | MTR
የፍሳሽ ቱቦ (PVC) | PVC Pipe | Plumbing | MTR
ቧንቧ | Water Tap | Plumbing
ሽንት ቤት (መቀመጫ) | Toilet Seat | Sanitary
የእጅ መታጠቢያ ገንዳ | Wash Basin | Sanitary
የኤሌክትሪክ ሽቦ (ሜትር) | Electric Wire (m) | Electrical | MTR
ሶኬት | Socket | Electrical
ማብሪያ ማጥፊያ | Light Switch | Electrical
አምፖል (LED) | LED Bulb | Electrical
ቀለም (4L) | Paint 4L | Paint
ቀለም (20L) | Paint 20L | Paint
ብሩሽ | Paint Brush | Paint
ሴራሚክ (ሜትር ካሬ) | Ceramic Tile (m²) | Tiles | MTR
በር (ብረት) | Metal Door | Doors & Windows
መስኮት | Window | Doors & Windows
ቁልፍ (ጋን) | Padlock | Hardware
መዶሻ | Hammer | Tools
መሰርሰሪያ (ድሪል) | Drill Machine | Tools
አሸዋ (ሜትር ኩብ) | Sand (m³) | Aggregates
ጠጠር (ሜትር ኩብ) | Gravel (m³) | Aggregates
""")

F[7] = ("VEH", "ተሽከርካሪ፣ መለዋወጫና ነዳጅ", "T3", "PCS", [
"መለዋወጫዎች የአምራች ቁጥር (part number) አላቸው፤ ፍለጋ እንዲቀል በ'Barcode' ወይም 'Description' አምድ ያስገቡ።",
"ነዳጅና ዘይት በሊትር (LTR) ይሸጣሉ።",
"ተሽከርካሪ የምትሸጡ ከሆነ የሻሲ ቁጥር በ'Note' ይመዝገብ፤ የኤክሳይስ አያያዝ በL2 ባለሙያ ይረጋገጥ።",
], """
ቤንዚን | Benzene (Petrol) | Fuel | LTR
ናፍጣ | Diesel | Fuel | LTR
የሞተር ዘይት (4L) | Engine Oil 4L | Lubricants
የሞተር ዘይት (1L) | Engine Oil 1L | Lubricants
የፍሬን ዘይት | Brake Fluid | Lubricants
ጎማ | Tyre | Tyres
ካለመዳሪ (ቲዩብ) | Inner Tube | Tyres
ባትሪ (የመኪና) | Car Battery | Electrical
የዘይት ማጣሪያ (ፊልተር) | Oil Filter | Filters
የአየር ማጣሪያ | Air Filter | Filters
የፍሬን ሸራ | Brake Pads | Brakes | SET
ሻማ (ስፓርክ ፕለግ) | Spark Plug | Engine
ፋን በልት | Fan Belt | Engine
አምፖል (የመኪና) | Car Bulb | Electrical
መጥረጊያ (ዋይፐር) | Wiper Blade | Accessories
የመኪና ምንጣፍ | Car Mat | Accessories | SET
ሞተር ሳይክል | Motorcycle | Vehicles | E
ባጃጅ | Bajaj (Three-wheeler) | Vehicles | E
ዘይት ቅያሪ አገልግሎት | Oil Change Service | Service | S
መኪና እጥበት | Car Wash | Service | S
""")

F[8] = ("HOM", "የቤትና የቢሮ ዕቃዎች፣ ኮስሞቲክስና ጌጣጌጥ", "T1", "PCS", [
"ጌጣጌጥ (ወርቅ/ብር) በግራም ዋጋ የሚሸጥ ከሆነ ክብደቱን በስሙ ይጻፉ፤ ለምሳሌ 'የወርቅ ቀለበት 5g'።",
"የጽሕፈት መሳሪያዎች በፍሬ ወይም በፓኮ (BOX) ይሸጣሉ።",
], """
ደብተር | Exercise Book | Stationery
እስክሪብቶ | Pen | Stationery | BOX
እርሳስ | Pencil | Stationery | BOX
A4 ወረቀት (ሪም) | A4 Paper (ream) | Stationery
ፋይል | File Folder | Office
ስቴፕለር | Stapler | Office
ካልኩሌተር | Calculator | Office
የቢሮ ወንበር | Office Chair | Furniture
ጠረጴዛ | Table | Furniture
ሶፋ | Sofa | Furniture | SET
አልጋ | Bed | Furniture
ፍራሽ | Mattress | Furniture
ብርድ ልብስ | Blanket | Home Textile
አንሶላ | Bed Sheet | Home Textile | SET
መጋረጃ | Curtain | Home Textile
ድስት | Cooking Pot | Kitchen | SET
ሳህን | Plate | Kitchen
ብርጭቆ | Glass | Kitchen
ጀበና | Jebena (Coffee Pot) | Kitchen
ሽቶ | Perfume | Cosmetics
የፊት ክሬም | Face Cream | Cosmetics
ሊፒስቲክ | Lipstick | Cosmetics
የፀጉር ቅባት | Hair Oil | Cosmetics
የወርቅ ቀለበት | Gold Ring | Jewelry
የብር ሀብል | Silver Necklace | Jewelry
የእጅ ሰዓት | Wrist Watch | Jewelry
""")

F[10] = ("HTL", "ሆቴል፣ ሎጅና እንግዳ ማረፊያ", "T6", "PCS", [
"ክፍሎች አገልግሎት (Service) ናቸው፤ ስቶክ አይቆጠርም። ዋጋው በአንድ ምሽት ነው።",
"ሆቴልዎ ሬስቶራንት ወይም ካፌ ካለው፣ የ'ሬስቶራንት፣ ካፌና ባር' template-ኡን ከዚህ ጋር ይጠቀሙ፤ ሰራተኛችንን ይጠይቁ።",
"የአገልግሎት ክፍያ (service charge) ከVAT ጋር ያለው አያያዝ በL2 EIMS ባለሙያ ይረጋገጥ።",
], """
ነጠላ ክፍል (በምሽት) | Single Room (per night) | Rooms | S
ድብል ክፍል (በምሽት) | Double Room (per night) | Rooms | S
ትዊን ክፍል (በምሽት) | Twin Room (per night) | Rooms | S
ስዊት (በምሽት) | Suite (per night) | Rooms | S
ተጨማሪ አልጋ | Extra Bed | Rooms | S
ቁርስ | Breakfast | Board | S
ግማሽ ቦርድ | Half Board | Board | S
የስብሰባ አዳራሽ (ቀን) | Meeting Hall (day) | Events | S
የስብሰባ አዳራሽ (ግማሽ ቀን) | Meeting Hall (half day) | Events | S
የሰርግ አዳራሽ | Wedding Hall | Events | S
ሻይ ቡና እረፍት (በሰው) | Coffee Break (per person) | Events | S
የልብስ እጥበት (በፍሬ) | Laundry (per item) | Services | S
የአውሮፕላን ማረፊያ ትራንስፖርት | Airport Transfer | Services | S
ስፓ / ማሳጅ | Spa / Massage | Wellness | S
ጂም (ቀን) | Gym (day pass) | Wellness | S
ሚኒባር - ውሃ | Minibar Water | Minibar
ሚኒባር - ለስላሳ | Minibar Soft Drink | Minibar
ሚኒባር - ቢራ | Minibar Beer | Minibar
""")

F[11] = ("WHS", "ጅምላ ንግድና አከፋፋይ", "T7", "BOX", [
"የጅምላ ዕቃዎች በካርቶን (BOX)፣ በኩንታል ወይም በፓሌት ይሸጣሉ፤ አንድ ካርቶን ስንት ፍሬ እንደሚይዝ በስሙ ይጻፉ (ለምሳሌ 'ውሃ 0.5L x 24')።",
"ለችርቻሮ ደንበኞች በፍሬም የሚሸጡ ከሆነ የተለየ ረድፍ ያድርጉ።",
], """
ውሃ 0.5L x 24 | Water 0.5L x24 | Beverages
ለስላሳ 300ml x 24 | Soft Drink 300ml x24 | Beverages
ዘይት 5L x 4 | Cooking Oil 5L x4 | Food
ስኳር (50kg ኩንታል) | Sugar 50kg sack | Food | PCS
ሩዝ (25kg) | Rice 25kg | Food | PCS
ዱቄት (50kg) | Flour 50kg | Food | PCS
ፓስታ 500g x 20 | Pasta 500g x20 | Food
ሳሙና x 48 | Soap x48 | Household
ኦሞ 1kg x 12 | Detergent 1kg x12 | Household
የሽንት ቤት ወረቀት x 48 | Toilet Paper x48 | Household
ብስኩት x 48 | Biscuits x48 | Snacks
ዳይፐር (ካርቶን) | Diapers (carton) | Baby
ደብተር x 100 | Exercise Books x100 | Stationery
""")

F[12] = ("IMP", "አስመጪና ላኪ", "T7", "PCS", [
"ለሚያስመጡት እያንዳንዱ ዕቃ የHS ኮድ በ'HS Code' አምድ ይሙሉ፤ ለEIMS ደረሰኝና ለኤክሳይስ ስሌት ያስፈልጋል።",
"የሚያስመጡት ዕቃ ኤክሳይስ ያለበት ከሆነ (መኪና፣ መጠጥ፣ ትምባሆ፣ ኮስሞቲክስ፣ ኤሌክትሮኒክስ...) መጠኑ በL2 EIMS ባለሙያ መወሰን አለበት።",
"ወደ ውጭ የሚላኩ (export) ዕቃዎች VAT0 ሊሆኑ ይችላሉ፤ በL2 ባለሙያ ይረጋገጥ።",
"ዝርዝሩ ምሳሌ ብቻ ነው፤ የራስዎን ዕቃዎች በዚሁ ቅርጽ ይጨምሩ።",
], """
ቡና (ለውጭ ገበያ) | Coffee (export) | Export | KG
ሰሊጥ (ለውጭ ገበያ) | Sesame (export) | Export | KG
ቦሎቄ (ለውጭ ገበያ) | Haricot Beans (export) | Export | KG
ቆዳና ሌጦ | Hides & Skins | Export
አበባ (ለውጭ ገበያ) | Flowers (export) | Export
የኤሌክትሮኒክስ ዕቃዎች | Electronics (import) | Import | E
መለዋወጫ (ተሽከርካሪ) | Vehicle Spare Parts (import) | Import
ማሽነሪ | Machinery (import) | Import
የግንባታ ዕቃዎች | Construction Materials (import) | Import
ኮስሞቲክስ | Cosmetics (import) | Import | E
ጨርቃጨርቅ | Textiles (import) | Import
የህክምና ዕቃዎች | Medical Supplies (import) | Import | X
""")

F[13] = ("MFG", "ማምረቻና የምግብ ማቀነባበሪያ", "T4", "PCS", [
"የሚያመርቷቸው ምርቶች (finished goods) የሚያልፍበት ቀንና ባች ቁጥር ካላቸው በ'Note' ይጻፉ።",
"ኤክሳይስ የሚጣልባቸው ምርቶች (መጠጥ፣ ትምባሆ፣ ስኳር ያለው መጠጥ፣ ኮስሞቲክስ...) አምራች ከሆኑ ኤክሳይስ በእርስዎ ደረጃ ይሰላል፤ መጠኑን L2 EIMS ባለሙያ ያረጋግጥ።",
"ጥሬ ዕቃዎችን (raw materials) ለክትትል ብቻ ከፈለጉ፣ 'Raw Materials' ምድብ ውስጥ ያስገቡ።",
], """
ዳቦ (ጅምላ) | Bread (wholesale) | Bakery | X
ኬክ | Cake | Bakery
ብስኩት (ፓኮ) | Biscuits (pack) | Snacks
ፓስታ (500g) | Pasta 500g | Food
ዱቄት (25kg) | Flour 25kg | Food
የታሸገ ውሃ (0.5L) | Bottled Water 0.5L | Beverages
ጁስ (1L) | Juice 1L | Beverages | E
ለስላሳ መጠጥ | Soft Drink | Beverages | E
ወተት (1L) | Pasteurized Milk 1L | Dairy | X
እርጎ | Yoghurt | Dairy
አይብ | Cheese | Dairy | KG
የምግብ ዘይት (የሚመረት) | Edible Oil | Food | LTR
ሳሙና (የሚመረት) | Soap | Chemicals
ፕላስቲክ እቃ | Plastic Container | Plastics
የወረቀት ቦርሳ | Paper Bag | Packaging
ልብስ (የሚመረት) | Garment | Textile
የእንጨት ዕቃ (ቤት ዕቃ) | Wooden Furniture | Furniture
የብረት ዕቃ (በር/መስኮት) | Metal Works | Metal
ጥሬ ዕቃ - ዱቄት | Raw Material - Flour | Raw Materials | KG
ጥሬ ዕቃ - ስኳር | Raw Material - Sugar | Raw Materials | KG
የማሸጊያ ዕቃ | Packaging Material | Raw Materials
""")

F[14] = ("AMU", "ግብርና፣ ማዕድንና መሰረተ ልማት", "T7", "KG", [
"የእርሻ ምርቶች በኪሎ ወይም በኩንታል ይሸጣሉ፤ መለኪያውን ያስተካክሉ።",
"ያልተቀነባበሩ የእርሻ ምርቶችና አንዳንድ አገልግሎቶች VAT ነጻ ሊሆኑ ይችላሉ፤ በL2 EIMS ባለሙያ ይረጋገጥ።",
], """
ጤፍ (ኩንታል) | Teff (quintal) | Crops | PCS | X
ስንዴ (ኩንታል) | Wheat (quintal) | Crops | PCS | X
በቆሎ (ኩንታል) | Maize (quintal) | Crops | PCS | X
ቡና (ያልተፈለፈለ) | Coffee (unwashed) | Crops | X
አትክልት | Vegetables | Horticulture | X
ፍራፍሬ | Fruits | Horticulture | X
አበባ (ቁጥቋጦ) | Flowers (stem) | Horticulture | PCS
የቁም ከብት | Cattle (live) | Livestock | PCS
በግ / ፍየል | Sheep / Goat | Livestock | PCS
ዶሮ | Chicken | Poultry | PCS
እንቁላል (ትሪ) | Eggs (tray) | Poultry | PCS
ማር | Honey | Apiculture
ጠጠር (ሜትር ኩብ) | Gravel (m³) | Mining | PCS
ድንጋይ (ሜትር ኩብ) | Stone (m³) | Mining | PCS
የውሃ አቅርቦት (ሜትር ኩብ) | Water Supply (m³) | Utilities | S
""")

F[15] = ("CTR", "የግንባታ ሥራ ተቋራጭ", "T8", "PCS", [
"ተቋራጮች ብዙውን ጊዜ በሥራ ደረጃ (milestone) ወይም በሜትር ካሬ ያስከፍላሉ፤ እነዚህ አገልግሎት (Service) ናቸው፤ ስቶክ አይቆጠርም።",
"ቅድመ ክፍያ (advance) እና ተቀናሽ (retention/withholding) ያላቸው ደረሰኞች በEIMS ላይ ልዩ አያያዝ አላቸው፤ L2 EIMS ባለሙያ ያግዝዎታል።",
], """
የግንባታ ሥራ (ሜትር ካሬ) | Building Works (m²) | Construction | S
የመሰረት ሥራ | Foundation Works | Construction | S
የኮንክሪት ሥራ (ሜትር ኩብ) | Concrete Works (m³) | Construction | S
የግንብ ሥራ (ሜትር ካሬ) | Masonry (m²) | Construction | S
የልስን ሥራ (ሜትር ካሬ) | Plastering (m²) | Finishing | S
የቀለም ሥራ (ሜትር ካሬ) | Painting (m²) | Finishing | S
የሴራሚክ ንጣፍ ሥራ (ሜትር ካሬ) | Tiling (m²) | Finishing | S
የኤሌክትሪክ ዝርጋታ | Electrical Installation | Installation | S
የቧንቧ ዝርጋታ | Plumbing Installation | Installation | S
የመንገድ ሥራ (ኪሎ ሜትር) | Road Works (km) | Civil | S
የዲዛይንና ቁጥጥር ሥራ | Design & Supervision | Consulting | S
ቅድመ ክፍያ (Advance) | Advance Payment | Payments | S
የሥራ ደረጃ ክፍያ (Milestone) | Milestone Payment | Payments | S
የማሽን ኪራይ (በቀን) | Equipment Rental (per day) | Rental | S
""")

F[16] = ("REP", "ጥገና፣ እድሳትና ተከላ", "T8", "PCS", [
"የጥገና አገልግሎቶች Service ናቸው፤ ለጥገናው የሚሸጡት መለዋወጫዎች ግን ዕቃ (Goods) ናቸው፤ ስቶካቸው ይቆጠራል።",
"የአገልግሎት ክፍያ በሰዓት ከሆነ ስሙ ላይ '(በሰዓት)' ይጻፉ።",
], """
የመኪና ጥገና (በሰዓት) | Vehicle Repair (per hour) | Vehicle | S
የሞተር ጥገና | Engine Overhaul | Vehicle | S
የኤሌክትሮኒክስ ጥገና | Electronics Repair | Electronics | S
የስልክ ጥገና | Phone Repair | Electronics | S
የኮምፒውተር ጥገና | Computer Repair | Electronics | S
የፍሪጅ ጥገና | Refrigerator Repair | Appliances | S
የልብስ ማጠቢያ ማሽን ጥገና | Washing Machine Repair | Appliances | S
የጀነሬተር ጥገና | Generator Repair | Machinery | S
የኤሌክትሪክ ሥራ | Electrical Work | Building | S
የቧንቧ ሥራ | Plumbing Work | Building | S
የኤሲ ተከላ | AC Installation | Installation | S
የዲሽ ተከላ | Satellite Dish Installation | Installation | S
የካሜራ (CCTV) ተከላ | CCTV Installation | Installation | S
መለዋወጫ (ጥቃቅን) | Spare Part (small) | Parts
የኤሌክትሪክ ሽቦ (ሜትር) | Electric Wire (m) | Parts | MTR
""")

F[17] = ("TRN", "ትራንስፖርት፣ ጉዞና ሎጂስቲክስ", "T8", "PCS", [
"የትራንስፖርትና የጉዞ አገልግሎቶች Service ናቸው፤ ስቶክ አይቆጠርም።",
"የህዝብ ትራንስፖርትና አንዳንድ የጉዞ አገልግሎቶች VAT ነጻ ሊሆኑ ይችላሉ፤ በL2 EIMS ባለሙያ ይረጋገጥ።",
], """
የጭነት ትራንስፖርት (በጉዞ) | Freight (per trip) | Freight | S
የጭነት ትራንስፖርት (በኩንታል) | Freight (per quintal) | Freight | S
የከተማ ውስጥ ማጓጓዣ | City Delivery | Delivery | S
የዕቃ ማድረሻ (ዴሊቨሪ) | Parcel Delivery | Delivery | S
የመኪና ኪራይ (በቀን) | Car Rental (per day) | Rental | S
የሹፌር አገልግሎት (በቀን) | Driver Service (per day) | Rental | S
የአውቶቡስ ትኬት | Bus Ticket | Passenger | S | X
የአየር ትኬት | Air Ticket | Travel | S
የጉብኝት ፓኬጅ | Tour Package | Travel | S
የሆቴል ቦታ ማስያዝ | Hotel Booking | Travel | S
የመጋዘን ኪራይ (በወር) | Warehouse Rent (per month) | Storage | S
የጉምሩክ ማስተላለፍ (ክሊራንስ) | Customs Clearing | Logistics | S
የዕቃ መጫኛና ማውረጃ | Loading & Unloading | Logistics | S
""")

F[18] = ("HLT", "የጤናና የእንስሳት ህክምና አገልግሎት", "T8", "PCS", [
"የህክምና አገልግሎቶች VAT ነጻ ሊሆኑ ይችላሉ፤ በL2 EIMS ባለሙያ ይረጋገጥ።",
"ክሊኒኩ መድሃኒት የሚሸጥ ከሆነ፣ የ'ፋርማሲ' template-ኡን ከዚህ ጋር ይጠቀሙ፤ ሰራተኛችንን ይጠይቁ።",
], """
የሀኪም ምርመራ (ካርድ) | Consultation (card) | Consultation | S | X
የስፔሻሊስት ምርመራ | Specialist Consultation | Consultation | S | X
የደም ምርመራ | Blood Test | Laboratory | S | X
የሽንት ምርመራ | Urine Test | Laboratory | S | X
የስኳር ምርመራ | Glucose Test | Laboratory | S | X
አልትራሳውንድ | Ultrasound | Imaging | S | X
ኤክስሬይ | X-Ray | Imaging | S | X
ኢሲጂ | ECG | Diagnostics | S | X
መርፌ መስጠት | Injection Service | Procedures | S | X
ቁስል ማከም (ድሬሲንግ) | Wound Dressing | Procedures | S | X
የጥርስ ህክምና | Dental Treatment | Dental | S | X
የአልጋ ክፍያ (በቀን) | Bed Charge (per day) | Inpatient | S | X
የእንስሳት ምርመራ | Veterinary Consultation | Veterinary | S
የእንስሳት ክትባት | Animal Vaccination | Veterinary | S
""")

F[19] = ("EDU", "ትምህርት፣ ስልጠናና የህጻናት ማቆያ", "T8", "PCS", [
"የትምህርትና የስልጠና ክፍያዎች VAT ነጻ ሊሆኑ ይችላሉ፤ በL2 EIMS ባለሙያ ይረጋገጥ።",
"የወር ክፍያ ከሆነ ስሙ ላይ '(በወር)' ይጻፉ፤ የምዝገባ ክፍያ ለብቻው ይሁን።",
"የሚሸጡ መጻሕፍትና ዩኒፎርም ዕቃ (Goods) ናቸው፤ ስቶካቸው ይቆጠራል።",
], """
የምዝገባ ክፍያ | Registration Fee | Fees | S | X
የትምህርት ክፍያ (በወር) | Tuition (per month) | Fees | S | X
የትምህርት ክፍያ (በሴሚስተር) | Tuition (per semester) | Fees | S | X
የፈተና ክፍያ | Exam Fee | Fees | S | X
የትራንስፖርት ክፍያ (በወር) | School Transport (per month) | Services | S
የምሳ ክፍያ (በወር) | School Lunch (per month) | Services | S
የአጭር ጊዜ ስልጠና | Short Course | Training | S | X
የኮምፒውተር ስልጠና | Computer Training | Training | S | X
የቋንቋ ስልጠና | Language Course | Training | S | X
የመንጃ ፈቃድ ስልጠና | Driving Lessons | Training | S
የህጻናት ማቆያ (በወር) | Daycare (per month) | Daycare | S
የህጻናት ማቆያ (በቀን) | Daycare (per day) | Daycare | S
ዩኒፎርም | School Uniform | Supplies
መጽሐፍ | Textbook | Supplies
""")

F[20] = ("ICT", "ICT፣ ሚዲያና መዝናኛ", "T8", "PCS", [
"የሶፍትዌር፣ የዲዛይንና የሚዲያ አገልግሎቶች Service ናቸው፤ ስቶክ አይቆጠርም።",
"የወር ምዝገባ (subscription) ከሆነ ስሙ ላይ '(በወር)' ይጻፉ።",
], """
የድረ-ገጽ ልማት | Website Development | Software | S
የሞባይል መተግበሪያ ልማት | Mobile App Development | Software | S
የሶፍትዌር ፍቃድ (በዓመት) | Software License (per year) | Software | S
የድረ-ገጽ ማስተናገጃ (በዓመት) | Web Hosting (per year) | Hosting | S
የዶሜን ምዝገባ | Domain Registration | Hosting | S
የኔትወርክ ዝርጋታ | Network Installation | IT Services | S
የአይቲ ድጋፍ (በወር) | IT Support (per month) | IT Services | S
ግራፊክ ዲዛይን | Graphic Design | Creative | S
የቪዲዮ ቀረጻ | Video Production | Media | S
የፎቶ ቀረጻ | Photography | Media | S
ማስታወቂያ (የሬዲዮ/ቲቪ) | Advertising (Radio/TV) | Advertising | S
የሶሻል ሚዲያ አስተዳደር (በወር) | Social Media Management | Advertising | S
ማተሚያ (በገጽ) | Printing (per page) | Printing | S
የሲኒማ ትኬት | Cinema Ticket | Entertainment | S
የጨዋታ ማዕከል (በሰዓት) | Game Zone (per hour) | Entertainment | S
""")

F[21] = ("PRO", "ሙያዊ፣ ፋይናንስና ሪል እስቴት አገልግሎቶች", "T8", "PCS", [
"ሙያዊ አገልግሎቶች Service ናቸው፤ ስቶክ አይቆጠርም።",
"የፋይናንስ አገልግሎቶችና የመኖሪያ ቤት ኪራይ VAT ነጻ ሊሆኑ ይችላሉ፤ የንግድ ቤት ኪራይ ግን VAT አለበት። በL2 EIMS ባለሙያ ይረጋገጥ።",
"ለሙያዊ አገልግሎቶች ደንበኛው ተቀናሽ (withholding) ሊያደርግ ይችላል፤ L2 EIMS ባለሙያ ያግዝዎታል።",
], """
የሂሳብ አያያዝ አገልግሎት (በወር) | Bookkeeping (per month) | Accounting | S
የኦዲት አገልግሎት | Audit Service | Accounting | S
የታክስ ማማከር | Tax Advisory | Consulting | S
የሕግ ማማከር | Legal Advisory | Legal | S
የንግድ ማማከር | Business Consulting | Consulting | S
የሰው ኃይል ቅጥር አገልግሎት | Recruitment Service | HR | S
የጥበቃ አገልግሎት (በወር) | Security Service (per month) | Security | S
የፅዳት አገልግሎት (በወር) | Cleaning Service (per month) | Facility | S
የንግድ ቤት ኪራይ (በወር) | Commercial Rent (per month) | Real Estate | S
የመኖሪያ ቤት ኪራይ (በወር) | Residential Rent (per month) | Real Estate | S | X
የደላላ ኮሚሽን | Brokerage Commission | Real Estate | S
የኢንሹራንስ አረቦን | Insurance Premium | Finance | S | X
የአገልግሎት ክፍያ (ኮሚሽን) | Service Fee / Commission | Finance | S
""")

F[22] = ("PER", "የግልና የማህበረሰብ አገልግሎቶች", "T8", "PCS", [
"የውበትና የግል አገልግሎቶች Service ናቸው፤ የሚሸጧቸው ምርቶች (ሻምፑ፣ ቅባት) ግን ዕቃ ናቸው፤ ስቶካቸው ይቆጠራል።",
], """
የፀጉር ቁርጥ (የወንዶች) | Men's Haircut | Barber | S
ፂም ማስተካከል | Beard Trim | Barber | S
የፀጉር ሥራ (የሴቶች) | Women's Hairdressing | Salon | S
ሹሩባ | Braiding | Salon | S
ዊግ / ቅጥያ ማስገባት | Wig / Extension Fitting | Salon | S
ማኒኬርና ፔዲኬር | Manicure & Pedicure | Beauty | S
ሜካፕ | Makeup | Beauty | S
ማሳጅ | Massage | Spa | S
የእንፋሎት መታጠቢያ (ስቲም) | Steam Bath | Spa | S
የልብስ እጥበት (በኪሎ) | Laundry (per kg) | Laundry | S
ደረቅ እጥበት (በፍሬ) | Dry Cleaning (per item) | Laundry | S
የልብስ ስፌት | Tailoring | Tailoring | S
የፎቶ ስቱዲዮ | Photo Studio | Photo | S
የጂም አባልነት (በወር) | Gym Membership (per month) | Fitness | S
ሻምፑ (ለሽያጭ) | Shampoo (retail) | Products
የፀጉር ቅባት (ለሽያጭ) | Hair Cream (retail) | Products
""")
