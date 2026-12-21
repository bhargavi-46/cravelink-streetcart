/**
 * name | other names, comma separated | group | h(ot)/c(old) | v(eg)/n(on-veg)/b(oth) | prep minutes | usual price | Wikipedia page for the photo | ingredients
 * Prices are typical Indian menu prices, used as estimates. They don't come from Swiggy.
 */
export const DISH_ROWS = `
Momos|momo,steamed momos,veg momos,chicken momos,paneer momos,kurkure momos,fried momos,dumplings,dumpling,मोमोज,मोमो|momo|h|b|10|110|Momo (food)|maida,cabbage,carrot,garlic,chilli sauce
Tandoori momos|tandoori momo,afghani momos,तंदूरी मोमोज|momo|h|b|13|150|Momo (food)|maida,paneer,curd,tandoori masala,capsicum
Dim sum|dimsum,dim sums,bao,gyoza,wonton|momo|h|b|12|220|Dim sum|maida,cabbage,ginger,soy sauce
Hakka noodles|noodles,chowmein,chow mein,chowmin,veg noodles,chicken noodles,schezwan noodles,चाउमीन,नूडल्स|chinese|h|b|10|130|Chow mein|noodles,cabbage,capsicum,carrot,soy sauce
Fried rice|veg fried rice,egg fried rice,schezwan rice,chicken fried rice,schezwan fried rice|chinese|h|b|10|140|Fried rice|rice,carrot,capsicum,spring onion,soy sauce
Gobi manchurian|manchurian,veg manchurian,gobhi manchurian,chicken manchurian,मंचूरियन|chinese|h|v|12|150|Gobi manchurian|cauliflower,cornflour,soy sauce,garlic,spring onion
Chilli paneer|paneer chilli,chilly paneer|chinese|h|v|12|190|Chilli chicken|paneer,capsicum,onion,soy sauce,chilli sauce
Chilli chicken|chicken chilli,dragon chicken|chinese|h|n|14|220|Chilli chicken|chicken,capsicum,onion,soy sauce,chilli sauce
Spring roll|spring rolls,veg roll chinese|chinese|h|b|9|120|Spring roll|maida,cabbage,carrot,soy sauce
Manchow soup|soup,hot and sour soup,sweet corn soup,tomato soup|chinese|h|b|8|100|Manchow soup|cabbage,carrot,garlic,soy sauce,cornflour
Ramen|korean ramen,ramyun,buldak,spicy ramen,रामेन|chinese|h|b|12|260|Ramen|noodles,egg,spring onion,soy sauce
Sushi|sushi roll,maki,california roll|asian|c|b|15|380|Sushi|rice,cucumber,soy sauce
Pad thai|thai noodles|asian|h|b|12|280|Pad thai|noodles,peanuts,spring onion,egg
Thai curry|green curry,red curry,thai green curry|asian|h|b|14|290|Green curry|coconut milk,rice,capsicum,ginger
Korean fried chicken|korean chicken,kfc korean|asian|h|n|16|320|Korean fried chicken|chicken,cornflour,chilli sauce,honey
Kimbap|gimbap|asian|c|b|12|260|Gimbap|rice,cucumber,carrot,egg
Tteokbokki|korean rice cakes|asian|h|b|12|280|Tteokbokki|chilli sauce,spring onion,egg
Chicken biryani|biryani,biriyani,biryani chicken,dum biryani,hyderabadi biryani,chicken dum biryani,बिरयानी|biryani|h|n|15|220|Hyderabadi biryani|rice,chicken,curd,onion,biryani masala
Mutton biryani|lamb biryani,kolkata biryani,lucknowi biryani|biryani|h|n|18|320|Biryani|rice,mutton,curd,onion,biryani masala
Veg biryani|vegetable biryani,paneer biryani,egg biryani|biryani|h|v|14|180|Biryani|rice,paneer,curd,carrot,onion,biryani masala
Pulao|veg pulao,pulav,peas pulao,tawa pulao,yakhni pulao|biryani|h|b|12|140|Pilaf|rice,peas,carrot,onion,ghee
Butter chicken|murgh makhani,makhani chicken,बटर चिकन|north|h|n|15|280|Butter chicken|chicken,tomato,butter,cream,garam masala
Paneer butter masala|butter paneer,paneer makhani,paneer masala,पनीर बटर मसाला|north|h|v|13|230|Paneer makhani|paneer,tomato,butter,cream,garam masala
Palak paneer|saag paneer|north|h|v|13|210|Palak paneer|paneer,spinach,garlic,cream
Kadai paneer|kadhai paneer,karahi paneer|north|h|v|13|230|Karahi|paneer,capsicum,tomato,onion,garam masala
Shahi paneer|matar paneer,mutter paneer|north|h|v|13|230|Shahi paneer|paneer,cream,tomato,cashew
Paneer bhurji|bhurji,bhurji paneer,पनीर भुर्जी,भुर्जी|north|h|v|10|170|Bhurji|paneer,onion,tomato,butter,pav bhaji masala
Egg bhurji|anda bhurji,scrambled eggs,egg burji,अंडा भुर्जी|egg|h|n|8|90|Egg bhurji|egg,onion,tomato,green chilli,butter
Dal makhani|daal makhani,dal makhni,दाल मखनी|north|h|v|12|200|Dal makhani|urad dal,rajma,butter,cream,tomato
Dal tadka|dal fry,yellow dal,dal rice,dal chawal,daal,दाल|north|h|v|10|140|Dal|toor dal,tomato,garlic,ghee,cumin
Rajma chawal|rajma,rajma rice,राजमा|north|h|v|11|130|Rajma|rajma,rice,tomato,onion
Kadhi chawal|kadhi,kadhi pakora|north|h|v|11|130|Kadhi|curd,besan,rice
Chole bhature|chhole bhature,chola bhatura,chole,chhole,छोले भटूरे|street|h|v|10|120|Chole bhature|chickpeas,maida,curd,onion
Chole kulche|kulcha,amritsari kulcha,chole kulcha|street|h|v|10|110|Kulcha|chickpeas,maida,onion
Aloo paratha|paratha,parathe,gobi paratha,paneer paratha,आलू पराठा,पराठा|north|h|v|10|90|Aloo paratha|atta,potato,butter,curd
Butter naan|naan,garlic naan,tandoori roti,roti|north|h|v|7|50|Naan|maida,curd,butter
Naan khatai|nankhatai|bakery|c|v|1|60|Nankhatai|maida,ghee,sugar
Chicken curry|chicken masala,chicken kosha,kadai chicken,चिकन करी|north|h|n|15|240|Chicken curry|chicken,onion,tomato,garam masala
Mutton curry|rogan josh,mutton rogan josh,laal maas,nihari,मटन|north|h|n|18|340|Rogan josh|mutton,onion,curd,garam masala
Malai kofta|kofta,veg kofta|north|h|v|13|230|Kofta|paneer,potato,cream,cashew
Baingan bharta|bharta|north|h|v|12|150|Baingan bharta|brinjal,onion,tomato,garlic
Aloo gobi|aloo gobhi,gobi sabzi|north|h|v|11|140|Aloo gobi|potato,cauliflower,tomato,cumin
Bhindi masala|bhindi,okra|north|h|v|11|150|Bhindi masala|okra,onion,tomato,garam masala
Thali|veg thali,north indian thali,gujarati thali,rajasthani thali,south indian thali,थाली|thali|h|b|12|180|Thali|rice,atta,toor dal,curd,potato
Dal baati churma|dal bati,litti chokha,baati,दाल बाटी|thali|h|v|14|180|Dal bati|atta,toor dal,ghee,sugar
Tandoori chicken|chicken tandoori,al faham,alfaham,grilled chicken,तंदूरी चिकन|kebab|h|n|18|280|Tandoori chicken|chicken,curd,tandoori masala,lemon
Chicken tikka|tikka,malai tikka,चिकन टिक्का|kebab|h|n|15|250|Chicken tikka|chicken,curd,tandoori masala,capsicum
Paneer tikka|tandoori paneer,पनीर टिक्का|kebab|h|v|13|220|Paneer tikka|paneer,curd,tandoori masala,capsicum,onion
Seekh kebab|kebab,kabab,kebabs,galouti kebab,shami kebab,कबाब|kebab|h|n|14|240|Seekh kebab|mutton,onion,ginger,garam masala
Hara bhara kabab|veg kebab|kebab|h|v|12|160|Hara bhara kabab|spinach,peas,potato
Kathi roll|kaathi roll,kati roll,frankie,paneer roll,chicken roll,egg roll,roll,rolls,काठी रोल,रोल|roll|h|b|9|110|Kati roll|atta,paneer,onion,capsicum,green chutney
Shawarma|chicken shawarma,shwarma,shawerma,शवरमा|roll|h|n|9|130|Shawarma|chicken,pita bread,mayonnaise,cucumber
Wrap|chicken wrap,veg wrap,burrito wrap|roll|h|b|8|150|Wrap (food)|tortilla,lettuce,cheese,mayonnaise
Falafel|falafel wrap,hummus,pita|roll|h|v|10|170|Falafel|chickpeas,pita bread,cucumber,curd
Masala dosa|dosa,plain dosa,mysore dosa,paper dosa,cheese dosa,dosai,डोसा,मसाला डोसा|south|h|v|10|100|Masala dosa|dosa batter,potato,coconut,onion
Idli|idly,idli sambar,idli sambhar,इडली|south|h|v|7|60|Idli|idli batter,toor dal,coconut
Medu vada|vada,sambar vada,वड़ा सांभर|south|h|v|8|70|Medu vada|urad dal,coconut,green chilli
Uttapam|uthappam,onion uttapam|south|h|v|10|110|Uttapam|dosa batter,onion,tomato
Upma|rava upma,उपमा|south|h|v|7|60|Upma|semolina,onion,peas,peanuts
Pongal|ven pongal|south|h|v|9|80|Pongal (dish)|rice,moong dal,ghee,black pepper
Appam|appam stew,puttu|south|h|b|11|130|Appam|rice,coconut milk,carrot
Lemon rice|curd rice,bisi bele bath,puliyogare|south|h|v|8|90|Curd rice|rice,curd,peanuts
Kerala parotta|parotta,porotta,beef fry parotta,malabar parotta|south|h|b|9|80|Parotta|maida,ghee,onion
Chicken 65|chicken sixty five,chicken lollipop|south|h|n|13|210|Chicken 65|chicken,curd,cornflour,green chilli
Fish fry|fried fish,fish tawa fry,pomfret fry,amritsari fish,मछली|seafood|h|n|14|260|Fish fry|fish,lemon,garlic,semolina
Fish curry|goan fish curry,macher jhol,fish thali|seafood|h|n|15|260|Fish curry|fish,coconut milk,rice,tomato
Prawns|prawn curry,prawns masala,shrimp,prawn fry,झींगा|seafood|h|n|14|340|Prawn curry|prawns,coconut milk,garlic
Fish and chips|fish n chips,fish fingers|seafood|h|n|14|280|Fish and chips|fish,potato,maida
Pav bhaji|paav bhaji,pavbhaji,पाव भाजी|street|h|v|9|120|Pav bhaji|pav,potato,tomato,butter,pav bhaji masala
Vada pav|wada pav,vadapav,वड़ा पाव|street|h|v|6|40|Vada pav|pav,potato,besan,green chutney
Misal pav|missal pav,misal,मिसल|street|h|v|8|90|Misal|pav,moong sprouts,farsan,onion
Dabeli|kutchi dabeli,दाबेली|street|h|v|6|40|Dabeli|pav,potato,peanuts,pomegranate
Pani puri|golgappa,gol gappa,puchka,golgappe,panipuri,पानी पूरी,गोलगप्पे|street|c|v|5|50|Panipuri|puri shells,potato,chickpeas,mint
Bhel puri|bhel,jhalmuri,jhal muri,भेल|street|c|v|5|50|Bhelpuri|puffed rice,farsan,onion,tomato,tamarind chutney
Sev puri|dahi puri,papdi chaat,papri chaat|street|c|v|5|60|Sevpuri|puri shells,farsan,potato,curd
Chaat|aloo chaat,aloo tikki,aloo tikki chaat,tikki,raj kachori,चाट,टिक्की|street|h|v|7|70|Chaat|potato,chickpeas,curd,tamarind chutney
Dahi vada|dahi bhalla,dahi bhalle,दही वड़ा|street|c|v|5|80|Dahi vada|urad dal,curd,tamarind chutney
Samosa|samosas,samosa chaat,singara,समोसा|snack|h|v|5|25|Samosa|maida,potato,peas
Kachori|kota kachori,pyaaz kachori,कचौड़ी|snack|h|v|5|30|Kachori|maida,moong dal,onion
Pakora|pakoda,bhajiya,bhaji,onion bhaji,bread pakora,mirchi bhajji,पकोड़ा,पकौड़े|snack|h|v|7|50|Pakora|besan,onion,potato,green chilli
Poha|indori poha,kanda poha,पोहा|breakfast|h|v|6|40|Pohe|flattened rice,onion,peanuts,lemon
Dhokla|khaman,khaman dhokla,ढोकला|snack|h|v|5|60|Dhokla|besan,curd,mustard seeds
Fafda jalebi|fafda,फाफड़ा|snack|h|v|5|60|Fafda|besan,green chilli
Thepla|methi thepla,khakhra|snack|h|v|6|60|Thepla|atta,curd,fenugreek
Undhiyu|undhiyo|thali|h|v|14|180|Undhiyu|brinjal,potato,coconut,peanuts
Khichdi|masala khichdi,khichadi,खिचड़ी|thali|h|v|10|110|Khichdi (dish)|rice,moong dal,ghee,curd
Sabudana khichdi|sabudana vada|breakfast|h|v|8|80|Sabudana khichri|sabudana,peanuts,potato
Maggi|masala maggi,cheese maggi,egg maggi,instant noodles,मैगी|snack|h|b|6|50|Maggi noodles|noodles,onion,butter,cheese
Omelette|omelet,bread omelette,masala omelette,egg omelette,anda,आमलेट|egg|h|n|6|60|Omelette|egg,onion,green chilli,bread
Egg curry|anda curry,boiled eggs,boiled egg|egg|h|n|10|110|Egg curry|egg,onion,tomato,garam masala
French toast|bread toast,toast|breakfast|h|b|7|110|French toast|bread,egg,milk,honey
Pancakes|pancake,waffles pancake,पैनकेक|breakfast|h|b|9|170|Pancake|maida,milk,egg,honey
Waffle|waffles,belgian waffle|dessert|h|b|8|160|Belgian waffle|maida,milk,egg,chocolate sauce
Puri bhaji|poori bhaji,aloo puri,luchi,पूरी|breakfast|h|v|9|80|Puri (food)|atta,potato,green chilli
Burger|veg burger,chicken burger,cheeseburger,cheese burger,aloo tikki burger,zinger,smash burger,बर्गर|burger|h|b|9|130|Hamburger|burger buns,potato,cheese,lettuce,mayonnaise
French fries|fries,peri peri fries,loaded fries,cheese fries,फ्राइज|burger|h|v|7|100|French fries|potato,peri peri masala,ketchup
Fried chicken|crispy chicken,chicken wings,wings,chicken popcorn,chicken strips,nuggets,chicken nuggets|burger|h|n|13|220|Fried chicken|chicken,maida,cornflour,egg
Hot dog|hotdog,corn dog,sausage|burger|h|n|8|130|Hot dog|burger buns,sausage,ketchup
Pizza|margherita,cheese burst,pepperoni,veg pizza,paneer pizza,farmhouse pizza,पिज्जा,पिज़्ज़ा|pizza|h|b|14|240|Pizza|pizza base,cheese,tomato,capsicum
Garlic bread|cheesy garlic bread|pizza|h|v|8|130|Garlic bread|bread,butter,garlic,cheese
Pasta|white sauce pasta,red sauce pasta,alfredo,penne,spaghetti,mac and cheese,macaroni,पास्ता|italian|h|b|12|190|Pasta|pasta,milk,cheese,garlic
Lasagna|lasagne|italian|h|b|15|280|Lasagna|pasta,cheese,tomato
Sandwich|grilled sandwich,bombay sandwich,club sandwich,cheese sandwich,veg sandwich,toastie,सैंडविच|cafe|h|b|7|90|Bombay sandwich|bread,cucumber,tomato,cheese,green chutney
Croissant|croissants|bakery|c|v|2|130|Croissant|maida,butter
Tacos|taco,quesadilla,quesadillas|mexican|h|b|10|200|Taco|tortilla,rajma,cheese,lettuce
Nachos|cheese nachos,loaded nachos|mexican|h|v|6|160|Nachos|tortilla chips,cheese,tomato
Burrito|burrito bowl,rice bowl|mexican|h|b|10|230|Burrito|tortilla,rice,rajma,cheese
Steak|chicken steak,sizzler,sizzlers|continental|h|n|18|380|Steak|chicken,potato,butter,black pepper
Salad|caesar salad,greek salad,fruit salad,fruit bowl,healthy bowl|healthy|c|b|6|180|Caesar salad|lettuce,cucumber,tomato,lemon
Smoothie bowl|acai bowl,smoothie|healthy|c|v|5|190|Smoothie|banana,curd,oats,honey
Oats|overnight oats,porridge,daliya,muesli|healthy|h|v|5|90|Porridge|oats,milk,banana,honey
Corn|sweet corn,bhutta,masala corn,corn chaat,भुट्टा|snack|h|v|4|50|Corn on the cob|sweet corn,butter,lemon
Chocolate shake|iced chocolate,milkshake,shake,thick shake,oreo shake,kitkat shake,cold chocolate,chocolate milkshake,chocolate thick shake,शेक,मिल्कशेक|shake|c|v|4|130|Milkshake|milk,chocolate ice cream,drinking chocolate,ice cubes
Mango shake|mango milkshake,aamras,mango lassi,मैंगो शेक|shake|c|v|4|100|Mango lassi|milk,mango pulp,sugar,ice cubes
Banana shake|banana milkshake,protein shake|shake|c|v|4|90|Milkshake|milk,banana,honey
Cold coffee|iced coffee,frappe,iced latte,cold brew,dalgona coffee,frappuccino,कोल्ड कॉफी|coffee|c|v|4|120|Iced coffee|milk,instant coffee,sugar,ice cubes
Coffee|cappuccino,latte,espresso,filter coffee,americano,mocha,hot coffee,कॉफी|coffee|h|v|4|90|Cappuccino|milk,instant coffee,sugar
Hot chocolate|hot choco|coffee|h|v|5|140|Hot chocolate|milk,drinking chocolate,sugar
Chai|tea,masala chai,cutting chai,kulhad chai,adrak chai,irani chai,चाय|tea|h|v|5|20|Masala chai|milk,tea leaves,ginger,sugar
Matcha|matcha latte,iced matcha|coffee|c|v|5|220|Matcha|milk,sugar,ice cubes
Bubble tea|boba,boba tea|shake|c|v|6|200|Bubble tea|milk,tea leaves,sabudana
Lassi|sweet lassi,punjabi lassi,लस्सी|drink|c|v|3|60|Lassi|curd,sugar,ice cubes
Chaas|buttermilk,masala chaas,mattha,छाछ|drink|c|v|2|30|Chaas|curd,cumin,mint
Fresh juice|juice,orange juice,mosambi juice,sugarcane juice,ganne ka ras,watermelon juice,जूस|drink|c|v|4|70|Juice|orange,lemon,ice cubes
Lemonade|nimbu pani,lime soda,shikanji,mojito,virgin mojito,blue lagoon,नींबू पानी|drink|c|v|3|60|Limeade|lemon,mint,sugar,ice cubes
Falooda|kulfi falooda,फालूदा|icecream|c|v|5|120|Falooda|milk,vermicelli,chocolate ice cream
Ice cream|icecream,sundae,gelato,softy,ice cream roll,आइसक्रीम|icecream|c|v|3|80|Ice cream|chocolate ice cream,chocolate sauce
Kulfi|malai kulfi,matka kulfi,कुल्फी|icecream|c|v|2|50|Kulfi|milk,sugar,cashew
Brownie|walnut brownie,brownie with ice cream,sizzling brownie,ब्राउनी|bakery|c|b|3|110|Chocolate brownie|drinking chocolate,butter,maida,walnut
Cake|chocolate cake,birthday cake,pastry,red velvet,truffle cake,lava cake,choco lava cake,केक|bakery|c|b|2|120|Chocolate cake|maida,egg,drinking chocolate,butter
Cheesecake|basque cheesecake,new york cheesecake|bakery|c|b|2|190|Cheesecake|cream,biscuits,butter
Doughnut|donut,donuts,doughnuts|bakery|c|b|2|90|Doughnut|maida,sugar,chocolate sauce
Cookies|cookie,choco chip cookie,biscuits|bakery|c|b|2|70|Chocolate chip cookie|maida,butter,sugar,drinking chocolate
Tiramisu|tiramisu cake|dessert|c|b|3|240|Tiramisu|instant coffee,cream,biscuits
Gulab jamun|gulab jamoon,gulabjamun,गुलाब जामुन|sweet|h|v|2|60|Gulab jamun|milk powder,maida,sugar,ghee
Rasgulla|rosogolla,rasagola,rasgullas,रसगुल्ला|sweet|c|v|2|60|Rasgulla|milk,sugar,lemon
Rasmalai|ras malai,रसमलाई|sweet|c|v|2|90|Ras malai|milk,sugar,cashew
Jalebi|jalebis,imarti,जलेबी|sweet|h|v|5|60|Jalebi|maida,curd,sugar,ghee
Kheer|payasam,rice kheer,phirni,खीर|sweet|c|v|3|80|Kheer|milk,rice,sugar,cashew
Gajar halwa|gajar ka halwa,halwa,carrot halwa,moong dal halwa,sooji halwa,हलवा|sweet|h|v|3|90|Gajar ka halwa|carrot,milk,sugar,ghee
Kaju katli|barfi,burfi,kaju barfi,mithai,काजू कतली|sweet|c|v|1|120|Kaju katli|cashew,sugar,ghee
Ladoo|laddu,laddoo,motichoor ladoo,besan ladoo,लड्डू|sweet|c|v|1|60|Laddu|besan,sugar,ghee
Mysore pak|mysorepak|sweet|c|v|1|90|Mysore pak|besan,sugar,ghee
Rabri|rabdi,malai rabri,रबड़ी|sweet|c|v|2|90|Rabri|milk,sugar,cashew
Dhansak|parsi dhansak,berry pulao|north|h|n|16|260|Dhansak|mutton,toor dal,rice,brinjal
Haleem|hyderabadi haleem|kebab|h|n|14|230|Haleem|mutton,wheat,ghee,ginger
Keema pav|kheema pav,keema,kheema,कीमा|street|h|n|12|180|Keema|mutton,pav,onion,peas
Thukpa|thukpa soup|momo|h|b|11|150|Thukpa|noodles,cabbage,carrot,garlic
Pork|pork ribs,bacon,pork curry|continental|h|n|18|360|Pork ribs|chilli sauce,garlic,honey
Sarson ka saag|makki di roti,saag|north|h|v|14|180|Sarson da saag|spinach,ghee,garlic
Papad|masala papad|snack|h|v|3|40|Papadam|papad,onion,tomato
`;

/** name | size | usual price. Estimates for a small pack, not Swiggy Instamart prices. */
export const INGREDIENT_ROWS = `
maida|500 g|30
atta|1 kg|55
besan|500 g|55
semolina|500 g|32
cornflour|100 g|25
rice|1 kg|75
flattened rice|500 g|38
puffed rice|200 g|20
sabudana|500 g|50
oats|400 g|85
wheat|500 g|35
vermicelli|200 g|30
noodles|4 packs|56
pasta|500 g|70
bread|400 g|45
pav|6 pc|30
burger buns|4 pc|45
pita bread|4 pc|60
tortilla|6 pc|90
tortilla chips|150 g|60
pizza base|2 pc|50
puri shells|30 pc|40
dosa batter|1 kg|80
idli batter|1 kg|80
papad|200 g|60
biscuits|150 g|30
milk|500 ml|30
curd|400 g|40
paneer|200 g|90
butter|100 g|60
ghee|200 ml|140
cheese|200 g|130
cream|200 ml|65
milk powder|200 g|110
egg|6 pc|50
chicken|500 g|150
mutton|500 g|430
fish|500 g|260
prawns|250 g|220
sausage|250 g|160
onion|1 kg|40
tomato|500 g|25
potato|1 kg|32
garlic|100 g|30
ginger|100 g|18
green chilli|100 g|12
capsicum|250 g|25
carrot|500 g|28
cabbage|1 pc|30
cauliflower|1 pc|38
spinach|250 g|20
peas|250 g|40
okra|250 g|22
brinjal|500 g|28
cucumber|500 g|25
lettuce|1 pc|50
spring onion|100 g|15
sweet corn|2 pc|40
mint|100 g|12
lemon|4 pc|20
fenugreek|1 bunch|18
coconut|1 pc|40
banana|6 pc|40
orange|4 pc|70
pomegranate|2 pc|90
mango pulp|200 ml|60
chickpeas|500 g|65
rajma|500 g|80
toor dal|500 g|85
moong dal|500 g|70
urad dal|500 g|75
moong sprouts|200 g|30
peanuts|200 g|40
cashew|100 g|110
walnut|100 g|130
farsan|200 g|50
garam masala|50 g|40
biryani masala|50 g|45
tandoori masala|50 g|45
pav bhaji masala|50 g|42
peri peri masala|50 g|50
black pepper|50 g|65
cumin|100 g|45
mustard seeds|100 g|20
soy sauce|200 g|50
chilli sauce|200 g|55
green chutney|200 g|60
tamarind chutney|200 g|60
ketchup|200 g|50
mayonnaise|250 g|75
chocolate sauce|200 g|110
honey|100 g|60
sugar|1 kg|48
coconut milk|200 ml|80
instant coffee|25 g|80
tea leaves|100 g|50
drinking chocolate|100 g|70
chocolate ice cream|500 ml|130
ice cubes|1 kg|50
`;
