# In-depth item lists for Restaurant/Cafe/Bar (family 9) and Hotel (family 10).
# Menu line: "Amharic | English | Category | Station [| flags]"
#   Station: KIT kitchen, BAR bar, CAF coffee/juice counter, BAK bakery/pastry, SRV service (no preparation)
#   flags: ST = stock counted (bottled/packaged), U:<unit>, S = service, X = may be VAT-exempt, E = excise note, M = modifier/extra

RESTAURANT_MENU = """
ፍርፍር | Firfir | Breakfast | KIT
ፍርፍር በቅቤ | Firfir with Butter | Breakfast | KIT
ጨጨብሳ | Chechebsa | Breakfast | KIT
ጨጨብሳ በእንቁላል | Chechebsa with Egg | Breakfast | KIT
ፈጢራ | Fetira | Breakfast | KIT
ፈጢራ በማር | Fetira with Honey | Breakfast | KIT
እንቁላል ፍርፍር | Scrambled Eggs (Ethiopian) | Breakfast | KIT
እንቁላል በስጋ | Eggs with Meat | Breakfast | KIT
ኦምሌት | Omelette | Breakfast | KIT
ስፓኒሽ ኦምሌት | Spanish Omelette | Breakfast | KIT
ፉል | Ful | Breakfast | KIT
ፉል ስፔሻል | Special Ful | Breakfast | KIT
ቅንጬ | Kinche | Breakfast | KIT
ገንፎ | Genfo | Breakfast | KIT
ቂጣ ፍርፍር | Kita Firfir | Breakfast | KIT
አምባሻ በሻይ | Ambasha with Tea | Breakfast | KIT
ኮንቲኔንታል ቁርስ | Continental Breakfast | Breakfast | KIT
ኢንግሊሽ ቁርስ | Full English Breakfast | Breakfast | KIT
ፓንኬክ | Pancakes | Breakfast | KIT
ፍሬንች ቶስት | French Toast | Breakfast | KIT
ሽሮ | Shiro | Fasting | KIT
ሽሮ ተጋቢኖ | Shiro Tegabino | Fasting | KIT
ቦዘና ሽሮ | Bozena Shiro (with meat) | Meat Dishes | KIT
በያይነቱ | Beyaynetu (Fasting Combo) | Fasting | KIT
በያይነቱ ስፔሻል | Special Beyaynetu | Fasting | KIT
ምስር ወጥ | Misir Wot | Fasting | KIT
ክክ አልጫ | Kik Alicha | Fasting | KIT
አትክልት ወጥ | Atkilt Wot | Fasting | KIT
ጎመን | Gomen | Fasting | KIT
ፎሶሊያ | Fosolia | Fasting | KIT
ድንች ወጥ | Potato Stew | Fasting | KIT
ቲማቲም ፍትፍት | Timatim Fitfit | Fasting | KIT
አቮካዶ ሰላጣ | Avocado Salad | Fasting | KIT
የፆም ፓስታ | Fasting Pasta | Fasting | KIT
ጥብስ (የበሬ) | Beef Tibs | Meat Dishes | KIT
ለጋ ጥብስ | Lega Tibs | Meat Dishes | KIT
ደረቅ ጥብስ | Dry Tibs | Meat Dishes | KIT
ሸክላ ጥብስ | Shekla Tibs (clay pot) | Meat Dishes | KIT
ዝልዝል ጥብስ | Zilzil Tibs | Meat Dishes | KIT
የበግ ጥብስ | Lamb Tibs | Meat Dishes | KIT
የፍየል ጥብስ | Goat Tibs | Meat Dishes | KIT
ቀይ ወጥ | Key Wot | Meat Dishes | KIT
አልጫ ወጥ | Alicha Wot | Meat Dishes | KIT
ቅቅል | Kikil (Meat Soup) | Meat Dishes | KIT
ዶሮ ወጥ | Doro Wot | Meat Dishes | KIT
ክትፎ | Kitfo | Meat Dishes | KIT
ልዩ ክትፎ | Special Kitfo | Meat Dishes | KIT
ቆጮ በክትፎ | Kitfo with Kocho | Meat Dishes | KIT
ጎረድ ጎረድ | Gored Gored | Meat Dishes | KIT
ዱለት | Dulet | Meat Dishes | KIT
ቁርጥ (በኪሎ) | Kurt / Raw Meat (per kg) | Meat Dishes | KIT | U:KG
ጥሬ ስጋ ስፔሻል | Special Raw Meat Platter | Meat Dishes | KIT
ምንቸት አብሽ | Minchet Abish | Meat Dishes | KIT
ጭቅና ጥብስ | Chikina Tibs | Meat Dishes | KIT
የሀበሻ ኮምቦ (ለ2 ሰው) | Habesha Combo (for 2) | Platters | KIT
የቤተሰብ ኮምቦ (ለ4 ሰው) | Family Combo (for 4) | Platters | KIT
የአሳ ጥብስ | Fried Fish (Asa Tibs) | Fish | KIT
አሳ ጉላሽ | Fish Goulash | Fish | KIT
ፊሌት አሳ | Fish Fillet | Fish | KIT
አሳ ኮቶሌት | Fish Cutlet | Fish | KIT
የተጠበሰ ዶሮ (ግማሽ) | Grilled Chicken (half) | Chicken | KIT
የተጠበሰ ዶሮ (ሙሉ) | Grilled Chicken (whole) | Chicken | KIT
ዶሮ ጥብስ | Chicken Tibs | Chicken | KIT
ቺክን ዊንግስ | Chicken Wings | Chicken | KIT
ቺክን ኑጌት | Chicken Nuggets | Chicken | KIT
ቢፍ ስቴክ | Beef Steak | Grill | KIT
ፔፐር ስቴክ | Pepper Steak | Grill | KIT
ሚክስድ ግሪል | Mixed Grill | Grill | KIT
ላም ቾፕ | Lamb Chops | Grill | KIT
ቢፍ በርገር | Beef Burger | Burgers & Sandwiches | KIT
ቺዝ በርገር | Cheeseburger | Burgers & Sandwiches | KIT
ዳብል በርገር | Double Burger | Burgers & Sandwiches | KIT
ቺክን በርገር | Chicken Burger | Burgers & Sandwiches | KIT
ክለብ ሳንድዊች | Club Sandwich | Burgers & Sandwiches | KIT
ቱና ሳንድዊች | Tuna Sandwich | Burgers & Sandwiches | KIT
እንቁላል ሳንድዊች | Egg Sandwich | Burgers & Sandwiches | KIT
ሻዋርማ | Shawarma | Burgers & Sandwiches | KIT
ማርጋሪታ ፒዛ | Pizza Margherita | Pizza | KIT
ቬጂቴሪያን ፒዛ | Vegetarian Pizza | Pizza | KIT
ቺክን ፒዛ | Chicken Pizza | Pizza | KIT
ቢፍ ፒዛ | Beef Pizza | Pizza | KIT
ስፔሻል ፒዛ | Special Pizza | Pizza | KIT
ቱና ፒዛ | Tuna Pizza | Pizza | KIT
ስፓጌቲ በሶስ | Spaghetti Bolognese | Pasta | KIT
ስፓጌቲ በአትክልት | Spaghetti with Vegetables | Pasta | KIT
ላዛኛ | Lasagna | Pasta | KIT
ፔኔ አራቢያታ | Penne Arrabbiata | Pasta | KIT
ፓስታ በቱና | Pasta with Tuna | Pasta | KIT
ፍራይድ ራይስ | Fried Rice | Rice | KIT
ቺክን ፍራይድ ራይስ | Chicken Fried Rice | Rice | KIT
ቢርያኒ | Biryani | Rice | KIT
የአትክልት ሾርባ | Vegetable Soup | Soups & Salads | KIT
የዶሮ ሾርባ | Chicken Soup | Soups & Salads | KIT
የምስር ሾርባ | Lentil Soup | Soups & Salads | KIT
ሚክስድ ሰላጣ | Mixed Salad | Soups & Salads | KIT
ቺክን ሰላጣ | Chicken Salad | Soups & Salads | KIT
ቱና ሰላጣ | Tuna Salad | Soups & Salads | KIT
ቺፕስ | French Fries | Sides | KIT
ሩዝ (ተጨማሪ) | Rice (side) | Sides | KIT
የተቀቀለ አትክልት | Steamed Vegetables | Sides | KIT
ተጨማሪ እንጀራ | Extra Injera | Extras | KIT | M
ተጨማሪ ዳቦ | Extra Bread | Extras | KIT | M
ተጨማሪ እንቁላል | Extra Egg | Extras | KIT | M
ተጨማሪ ቺዝ | Extra Cheese | Extras | KIT | M
ተጨማሪ አይብ | Extra Ayib | Extras | KIT | M
ተጨማሪ ቅቤ | Extra Butter | Extras | KIT | M
ተጨማሪ አዋዜ / ሚጥሚጣ | Extra Awaze / Mitmita | Extras | KIT | M
የህፃናት በርገር | Kids Burger | Kids Menu | KIT
የህፃናት ፓስታ | Kids Pasta | Kids Menu | KIT
የህፃናት ቺክን ኑጌት | Kids Chicken Nuggets | Kids Menu | KIT
ቡና (ሀበሻ፣ በሲኒ) | Traditional Coffee (cup) | Hot Drinks | CAF
ቡና (ጀበና) | Coffee (full Jebena) | Hot Drinks | CAF
ማኪያቶ | Macchiato | Hot Drinks | CAF
ኤስፕሬሶ | Espresso | Hot Drinks | CAF
ደብል ኤስፕሬሶ | Double Espresso | Hot Drinks | CAF
አሜሪካኖ | Americano | Hot Drinks | CAF
ካፑቺኖ | Cappuccino | Hot Drinks | CAF
ካፌ ላቴ | Caffè Latte | Hot Drinks | CAF
ሞካ | Mocha | Hot Drinks | CAF
ሆት ቸኮሌት | Hot Chocolate | Hot Drinks | CAF
ሻይ | Tea | Hot Drinks | CAF
ሻይ በወተት | Tea with Milk | Hot Drinks | CAF
ስፕሪስ ሻይ (ሻይ ቡና) | Spris (Tea & Coffee) | Hot Drinks | CAF
የሎሚ ሻይ | Lemon Tea | Hot Drinks | CAF
የዝንጅብል ሻይ | Ginger Tea | Hot Drinks | CAF
የአረንጓዴ ሻይ | Green Tea | Hot Drinks | CAF
ወተት (ትኩስ) | Hot Milk | Hot Drinks | CAF
አይስድ ኮፊ | Iced Coffee | Cold Drinks | CAF
አይስድ ላቴ | Iced Latte | Cold Drinks | CAF
ሚልክሼክ | Milkshake | Cold Drinks | CAF
አቮካዶ ጁስ | Avocado Juice | Juices | CAF
ማንጎ ጁስ | Mango Juice | Juices | CAF
ፓፓያ ጁስ | Papaya Juice | Juices | CAF
ብርቱካን ጁስ | Orange Juice | Juices | CAF
ሙዝ ጁስ | Banana Juice | Juices | CAF
ስፕሪስ ጁስ | Spris Juice (layered) | Juices | CAF
እንጆሪ ጁስ | Strawberry Juice | Juices | CAF
ሎሚናት | Lemonade | Juices | CAF
ፍሩት ስሙዚ | Fruit Smoothie | Juices | CAF
ኮካ ኮላ (300ml ጠርሙስ) | Coca-Cola 300ml | Soft Drinks | SRV | ST
ፋንታ (300ml) | Fanta 300ml | Soft Drinks | SRV | ST
ስፕራይት (300ml) | Sprite 300ml | Soft Drinks | SRV | ST
ለስላሳ (ቆርቆሮ 330ml) | Soft Drink Can 330ml | Soft Drinks | SRV | ST
አምቦ ውሃ (ጋዝ ያለው) | Ambo Mineral Water | Soft Drinks | SRV | ST
ውሃ (0.5L) | Water 0.5L | Water | SRV | ST
ውሃ (1L) | Water 1L | Water | SRV | ST
ውሃ (2L) | Water 2L | Water | SRV | ST
ማልታ (ከአልኮል ነጻ) | Malt Drink (non-alcoholic) | Soft Drinks | SRV | ST
ኢነርጂ ድሪንክ | Energy Drink | Soft Drinks | SRV | ST | E
ቢራ - ቅዱስ ጊዮርጊስ | Beer - St. George | Beer | BAR | ST | E
ቢራ - ሀበሻ | Beer - Habesha | Beer | BAR | ST | E
ቢራ - ዋልያ | Beer - Walia | Beer | BAR | ST | E
ቢራ - ሜታ | Beer - Meta | Beer | BAR | ST | E
ቢራ - ዳሽን | Beer - Dashen | Beer | BAR | ST | E
ቢራ - በደሌ | Beer - Bedele | Beer | BAR | ST | E
ቢራ - ሐረር | Beer - Harar | Beer | BAR | ST | E
ቢራ - የውጭ (ጠርሙስ) | Imported Beer (bottle) | Beer | BAR | ST | E
ድራፍት ቢራ (ብርጭቆ) | Draft Beer (glass) | Beer | BAR | E
ድራፍት ቢራ (ጃግ) | Draft Beer (jug) | Beer | BAR | E
ጠጅ (ብርሌ) | Tej (Berele) | Local Drinks | BAR | E
ጠጅ (ጠርሙስ) | Tej (bottle) | Local Drinks | BAR | E
አረቄ (መለኪያ) | Areke (shot) | Local Drinks | BAR | E
ጠላ (ብርጭቆ) | Tella (glass) | Local Drinks | BAR | E
ቀይ ወይን (ብርጭቆ) | Red Wine (glass) | Wine | BAR | E
ነጭ ወይን (ብርጭቆ) | White Wine (glass) | Wine | BAR | E
ቀይ ወይን (ጠርሙስ) - የሀገር ውስጥ | Local Red Wine (bottle) | Wine | BAR | ST | E
ነጭ ወይን (ጠርሙስ) - የሀገር ውስጥ | Local White Wine (bottle) | Wine | BAR | ST | E
ወይን (ጠርሙስ) - የውጭ | Imported Wine (bottle) | Wine | BAR | ST | E
ውስኪ (መለኪያ) | Whisky (shot) | Spirits | BAR | E
ውስኪ (ጠርሙስ) | Whisky (bottle) | Spirits | BAR | ST | E
ቮድካ (መለኪያ) | Vodka (shot) | Spirits | BAR | E
ጂን (መለኪያ) | Gin (shot) | Spirits | BAR | E
ኮኛክ / ብራንዲ (መለኪያ) | Cognac / Brandy (shot) | Spirits | BAR | E
ኮክቴል | Cocktail | Cocktails | BAR | E
ሞክቴል (ከአልኮል ነጻ) | Mocktail | Cocktails | BAR
ሳምቡሳ (ምስር) | Sambusa (lentil) | Bakery & Pastry | BAK
ሳምቡሳ (ስጋ) | Sambusa (meat) | Bakery & Pastry | BAK
ዳቦ | Bread | Bakery & Pastry | BAK | X
ዳቦ ቆሎ | Dabo Kolo | Bakery & Pastry | BAK
ክሮሳን | Croissant | Bakery & Pastry | BAK
ዶናት | Donut | Bakery & Pastry | BAK
ሙፊን | Muffin | Bakery & Pastry | BAK
ኬክ (ቁራጭ) | Cake Slice | Desserts | BAK
ቸኮሌት ኬክ (ቁራጭ) | Chocolate Cake Slice | Desserts | BAK
የልደት ኬክ (ሙሉ) | Birthday Cake (whole) | Desserts | BAK
አይስክሬም | Ice Cream | Desserts | BAK
ፍሩት ሰላጣ | Fruit Salad | Desserts | BAK
የቡና ሥነ ስርዓት (ለቡድን) | Coffee Ceremony (group) | Services | SRV | S
የቦታ ኪራይ / ክፍያ (ፓርቲ) | Venue Fee (party) | Services | SRV | S
የኬክ መቁረጫ ክፍያ | Cake Cutting Fee | Services | SRV | S
የማሸጊያ ክፍያ (ቴክ አዌይ) | Take-away Packaging | Services | SRV
"""

# Ingredients / raw materials for stock and recipe costing: "Amharic | English | Category | Unit"
INGREDIENTS = """
እንጀራ | Injera | Staples | PCS
የጤፍ ዱቄት | Teff Flour | Staples | KG
የስንዴ ዱቄት | Wheat Flour | Staples | KG
ዳቦ (ለአገልግሎት) | Bread (for service) | Staples | PCS
ሩዝ | Rice | Staples | KG
ፓስታ | Pasta | Staples | KG
የበሬ ስጋ | Beef | Meat | KG
የበግ ስጋ | Lamb | Meat | KG
የፍየል ስጋ | Goat Meat | Meat | KG
ዶሮ (ሙሉ) | Whole Chicken | Meat | PCS
አሳ (ፊሌት) | Fish Fillet | Meat | KG
እንቁላል | Eggs | Dairy & Eggs | PCS
ወተት | Milk | Dairy & Eggs | LTR
ቅቤ (የሀበሻ) | Niter Kibbeh (spiced butter) | Dairy & Eggs | KG
አይብ | Ayib (cottage cheese) | Dairy & Eggs | KG
ቺዝ (ሞዛሬላ) | Mozzarella Cheese | Dairy & Eggs | KG
የምግብ ዘይት | Cooking Oil | Oils & Fats | LTR
ሽሮ ዱቄት | Shiro Powder | Legumes | KG
ምስር | Lentils | Legumes | KG
ክክ | Split Peas | Legumes | KG
ፉል (ባቄላ) | Fava Beans | Legumes | KG
ቀይ ሽንኩርት | Red Onion | Vegetables | KG
ነጭ ሽንኩርት | Garlic | Vegetables | KG
ቲማቲም | Tomato | Vegetables | KG
ድንች | Potato | Vegetables | KG
ካሮት | Carrot | Vegetables | KG
ጎመን | Kale / Collard Greens | Vegetables | KG
ቃሪያ | Green Chili | Vegetables | KG
ሰላጣ | Lettuce | Vegetables | KG
አቮካዶ | Avocado | Fruits | KG
ማንጎ | Mango | Fruits | KG
ፓፓያ | Papaya | Fruits | KG
ሙዝ | Banana | Fruits | KG
ብርቱካን | Orange | Fruits | KG
ሎሚ | Lemon | Fruits | KG
በርበሬ | Berbere | Spices | KG
ሚጥሚጣ | Mitmita | Spices | KG
ጨው | Salt | Spices | KG
ስኳር | Sugar | Dry Goods | KG
የቡና ፍሬ (የተቆላ) | Roasted Coffee Beans | Coffee & Tea | KG
ሻይ ቅጠል | Tea Leaves | Coffee & Tea | KG
የበርገር ዳቦ | Burger Bun | Bakery Inputs | PCS
የፒዛ ሊጥ | Pizza Dough | Bakery Inputs | PCS
የቲማቲም ሶስ | Tomato Sauce | Sauces | KG
የማሸጊያ ሳጥን | Take-away Box | Packaging | PCS
የጋዝ ሲሊንደር | Cooking Gas Cylinder | Utilities | PCS
ከሰል | Charcoal | Utilities | KG
"""

# Recipes for the costing sheet: dish -> [(ingredient English name, qty per portion)]
RECIPES = [
    ("ሽሮ", "Shiro", [("Shiro Powder", 0.08), ("Cooking Oil", 0.03), ("Red Onion", 0.05), ("Garlic", 0.005), ("Tomato", 0.03), ("Injera", 2)]),
    ("ጥብስ (የበሬ)", "Beef Tibs", [("Beef", 0.25), ("Niter Kibbeh (spiced butter)", 0.02), ("Red Onion", 0.06), ("Green Chili", 0.02), ("Tomato", 0.03), ("Injera", 2)]),
    ("ዶሮ ወጥ", "Doro Wot", [("Whole Chicken", 0.25), ("Eggs", 1), ("Red Onion", 0.15), ("Berbere", 0.03), ("Niter Kibbeh (spiced butter)", 0.03), ("Injera", 2)]),
    ("ክትፎ", "Kitfo", [("Beef", 0.25), ("Niter Kibbeh (spiced butter)", 0.04), ("Mitmita", 0.01), ("Ayib (cottage cheese)", 0.05), ("Kale / Collard Greens", 0.05)]),
    ("ቢፍ በርገር", "Beef Burger", [("Beef", 0.15), ("Burger Bun", 1), ("Mozzarella Cheese", 0.02), ("Lettuce", 0.02), ("Tomato", 0.03), ("Potato", 0.2), ("Cooking Oil", 0.05)]),
    ("ስፓጌቲ በሶስ", "Spaghetti Bolognese", [("Pasta", 0.12), ("Beef", 0.08), ("Tomato Sauce", 0.08), ("Red Onion", 0.03), ("Cooking Oil", 0.02)]),
    ("ማኪያቶ", "Macchiato", [("Roasted Coffee Beans", 0.008), ("Milk", 0.12), ("Sugar", 0.01)]),
    ("አቮካዶ ጁስ", "Avocado Juice", [("Avocado", 0.3), ("Sugar", 0.02), ("Milk", 0.05)]),
]

# Hotel items: "Amharic | English | Category | Station [| flags]"  (station here = department)
HOTEL_ITEMS = """
ስታንዳርድ ነጠላ ክፍል — መደበኛ ዋጋ (በምሽት) | Standard Single — Rack Rate (night) | Rooms | FO | S
ስታንዳርድ ነጠላ ክፍል — የድርጅት ዋጋ (በምሽት) | Standard Single — Corporate Rate (night) | Rooms | FO | S
ስታንዳርድ ድብል ክፍል — መደበኛ ዋጋ (በምሽት) | Standard Double — Rack Rate (night) | Rooms | FO | S
ስታንዳርድ ድብል ክፍል — የድርጅት ዋጋ (በምሽት) | Standard Double — Corporate Rate (night) | Rooms | FO | S
ትዊን ክፍል — መደበኛ ዋጋ (በምሽት) | Twin Room — Rack Rate (night) | Rooms | FO | S
ትዊን ክፍል — የድርጅት ዋጋ (በምሽት) | Twin Room — Corporate Rate (night) | Rooms | FO | S
ዴሉክስ ክፍል — መደበኛ ዋጋ (በምሽት) | Deluxe Room — Rack Rate (night) | Rooms | FO | S
ዴሉክስ ክፍል — የድርጅት ዋጋ (በምሽት) | Deluxe Room — Corporate Rate (night) | Rooms | FO | S
ጁኒየር ስዊት (በምሽት) | Junior Suite (night) | Rooms | FO | S
ኤክስኪዩቲቭ ስዊት (በምሽት) | Executive Suite (night) | Rooms | FO | S
የቤተሰብ ክፍል (በምሽት) | Family Room (night) | Rooms | FO | S
የሳምንት መጨረሻ ዋጋ (በምሽት) | Weekend Rate (night) | Rooms | FO | S
የረጅም ጊዜ ቆይታ ዋጋ (7+ ምሽት) | Long Stay Rate (7+ nights) | Rooms | FO | S
የወር ቆይታ (በወር) | Monthly Stay (per month) | Rooms | FO | S
የቀን አገልግሎት (Day Use) | Day Use | Rooms | FO | S
ተጨማሪ አልጋ | Extra Bed | Room Extras | FO | S
የህፃን አልጋ (ክሪብ) | Baby Cot | Room Extras | FO | S
ቀደም ብሎ መግባት (Early Check-in) | Early Check-in | Room Extras | FO | S
ዘግይቶ መውጣት (Late Check-out) | Late Check-out | Room Extras | FO | S
ያለመምጣት ቅጣት (No-show) | No-show Charge | Room Extras | FO | S
የስረዛ ክፍያ (Cancellation) | Cancellation Fee | Room Extras | FO | S
የጠፋ ቁልፍ ካርድ | Lost Key Card | Room Extras | FO | S
የንብረት ጉዳት ክፍያ | Damage Charge | Room Extras | FO | S
ቁርስ (በሰው) | Breakfast (per person) | Board | FB | S
ቁርስ ቡፌ | Breakfast Buffet | Board | FB | S
ግማሽ ቦርድ (በሰው) | Half Board (per person) | Board | FB | S
ሙሉ ቦርድ (በሰው) | Full Board (per person) | Board | FB | S
የክፍል አገልግሎት ክፍያ (Room Service) | Room Service Charge | Board | FB | S
ትልቅ አዳራሽ — ሙሉ ቀን | Main Hall — Full Day | Meetings & Events | EV | S
ትልቅ አዳራሽ — ግማሽ ቀን | Main Hall — Half Day | Meetings & Events | EV | S
ትንሽ የስብሰባ ክፍል — ሙሉ ቀን | Meeting Room — Full Day | Meetings & Events | EV | S
ትንሽ የስብሰባ ክፍል — ግማሽ ቀን | Meeting Room — Half Day | Meetings & Events | EV | S
የቦርድ ክፍል (በሰዓት) | Boardroom (per hour) | Meetings & Events | EV | S
የሙሉ ቀን ስብሰባ ፓኬጅ (በሰው) | Full-Day Meeting Package (per person) | Meetings & Events | EV | S
የግማሽ ቀን ስብሰባ ፓኬጅ (በሰው) | Half-Day Meeting Package (per person) | Meetings & Events | EV | S
ሻይ ቡና እረፍት (በሰው) | Coffee Break (per person) | Meetings & Events | EV | S
የምሳ ቡፌ (በሰው) | Lunch Buffet (per person) | Meetings & Events | EV | S
የእራት ቡፌ (በሰው) | Dinner Buffet (per person) | Meetings & Events | EV | S
ኮክቴል ፓርቲ (በሰው) | Cocktail Reception (per person) | Meetings & Events | EV | S
የሰርግ ፓኬጅ (በሰው) | Wedding Package (per person) | Meetings & Events | EV | S
የሰርግ አዳራሽ ኪራይ | Wedding Hall Rental | Meetings & Events | EV | S
ፕሮጀክተር ኪራይ (በቀን) | Projector Rental (day) | Event Equipment | EV | S
የድምፅ ሲስተም ኪራይ (በቀን) | Sound System Rental (day) | Event Equipment | EV | S
ማይክሮፎን ኪራይ | Microphone Rental | Event Equipment | EV | S
የአዳራሽ ማስዋብ | Hall Decoration | Event Equipment | EV | S
የሸሚዝ እጥበት | Laundry - Shirt | Laundry | HK | S
የሱሪ እጥበት | Laundry - Trousers | Laundry | HK | S
የሱፍ ልብስ ደረቅ እጥበት | Dry Clean - Suit | Laundry | HK | S
የቀሚስ እጥበት | Laundry - Dress | Laundry | HK | S
የጃኬት ደረቅ እጥበት | Dry Clean - Jacket | Laundry | HK | S
የውስጥ ልብስ እጥበት | Laundry - Underwear | Laundry | HK | S
ካልሲ እጥበት (ጥንድ) | Laundry - Socks (pair) | Laundry | HK | S
ልብስ መተኮስ (በፍሬ) | Ironing (per item) | Laundry | HK | S
አስቸኳይ እጥበት (ተጨማሪ) | Express Laundry Surcharge | Laundry | HK | S
የአውሮፕላን ማረፊያ ማድረሻ | Airport Drop-off | Transport | FO | S
ከአውሮፕላን ማረፊያ መቀበል | Airport Pick-up | Transport | FO | S
የከተማ ጉብኝት (ግማሽ ቀን) | City Tour (half day) | Transport | FO | S
የመኪና ኪራይ ከሹፌር ጋር (በቀን) | Car with Driver (per day) | Transport | FO | S
ማሳጅ (60 ደቂቃ) | Massage (60 min) | Spa & Wellness | SP | S
ማሳጅ (30 ደቂቃ) | Massage (30 min) | Spa & Wellness | SP | S
ስቲም / ሳውና | Steam / Sauna | Spa & Wellness | SP | S
ጂም (የቀን ማለፊያ) | Gym Day Pass | Spa & Wellness | SP | S
ጂም (የወር አባልነት) | Gym Monthly Membership | Spa & Wellness | SP | S
የመዋኛ ገንዳ (የቀን ማለፊያ) | Swimming Pool Day Pass | Spa & Wellness | SP | S
ማተም (በገጽ) | Printing (per page) | Business Center | FO | S
ስካን (በገጽ) | Scanning (per page) | Business Center | FO | S
ፎቶ ኮፒ (በገጽ) | Photocopy (per page) | Business Center | FO | S
ሚኒባር - ውሃ (0.5L) | Minibar - Water 0.5L | Minibar | HK | ST
ሚኒባር - ለስላሳ | Minibar - Soft Drink | Minibar | HK | ST
ሚኒባር - ጁስ (ፓኬት) | Minibar - Juice Pack | Minibar | HK | ST
ሚኒባር - ቢራ | Minibar - Beer | Minibar | HK | ST | E
ሚኒባር - ወይን (ትንሽ ጠርሙስ) | Minibar - Wine (small bottle) | Minibar | HK | ST | E
ሚኒባር - ኦቾሎኒ / ስናክ | Minibar - Nuts / Snacks | Minibar | HK | ST
ሚኒባር - ቸኮሌት | Minibar - Chocolate | Minibar | HK | ST
የጥርስ ብሩሽ ኪት | Dental Kit | Amenities | HK | ST
የፂም መላጫ ኪት | Shaving Kit | Amenities | HK | ST
ሰሊፐር (ተጨማሪ) | Slippers (extra) | Amenities | HK | ST
"""

ROOM_TYPES = ["Standard Single", "Standard Double", "Twin", "Deluxe", "Junior Suite", "Executive Suite", "Family"]
