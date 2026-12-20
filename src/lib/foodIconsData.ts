// Generato automaticamente da FoodIcons.kt dell'app Android: mantenere allineati.
export type FoodCategoryKey = "LATTICINI" | "CARNE_PESCE" | "FRUTTA" | "VERDURA" | "PANE_PASTA" | "DOLCI_SNACK" | "DISPENSA" | "BEVANDE" | "PRONTI";
export const CATEGORIES: { key: FoodCategoryKey; label: string; tint: string }[] = [
  {
    "key": "LATTICINI",
    "label": "Latticini e uova",
    "tint": "#E3F1FF"
  },
  {
    "key": "CARNE_PESCE",
    "label": "Carne e pesce",
    "tint": "#FFE4E4"
  },
  {
    "key": "FRUTTA",
    "label": "Frutta",
    "tint": "#FFEBD6"
  },
  {
    "key": "VERDURA",
    "label": "Verdura",
    "tint": "#DDF5E3"
  },
  {
    "key": "PANE_PASTA",
    "label": "Pane, pasta e cereali",
    "tint": "#F7EBD9"
  },
  {
    "key": "DOLCI_SNACK",
    "label": "Dolci e snack",
    "tint": "#F6E3F7"
  },
  {
    "key": "DISPENSA",
    "label": "Dispensa e condimenti",
    "tint": "#FFF3CC"
  },
  {
    "key": "BEVANDE",
    "label": "Bevande",
    "tint": "#DDF3F7"
  },
  {
    "key": "PRONTI",
    "label": "Piatti pronti e altro",
    "tint": "#ECEFF1"
  }
];
export interface FoodIcon { emoji: string; label: string; category: FoodCategoryKey; keywords: string[] }
export const DEFAULT_ICON: FoodIcon = { emoji: "🍽️", label: "Generico", category: "PRONTI", keywords: [] };
export const ICONS: FoodIcon[] = [
  {"emoji": "🥛", "label": "Latte e panna", "category": "LATTICINI", "keywords": ["latte", "panna", "besciamella", "milk", "bevanda vegetale", "bevanda di soia", "bevanda di avena", "drink avena"]},
  {"emoji": "🧀", "label": "Formaggio", "category": "LATTICINI", "keywords": ["formaggi", "mozzarell", "parmigiano", "grana", "pecorino", "ricotta", "stracchino", "crescenza", "gorgonzola", "burrata", "scamorza", "provola", "emmental", "fontina", "mascarpone", "feta", "philadelphia", "asiago", "taleggio", "brie", "caciotta", "fiordilatte", "fior di latte", "sottilette", "edamer", "cheese", "robiola", "squacquerone"]},
  {"emoji": "🥣", "label": "Yogurt", "category": "LATTICINI", "keywords": ["yogurt", "yoghurt", "kefir", "skyr", "budino", "dessert al cucchiaio"]},
  {"emoji": "🧈", "label": "Burro", "category": "LATTICINI", "keywords": ["burro", "margarina", "butter"]},
  {"emoji": "🥚", "label": "Uova", "category": "LATTICINI", "keywords": ["uova", "uovo", "egg", "albume"]},
  {"emoji": "🥩", "label": "Carne", "category": "CARNE_PESCE", "keywords": ["carne", "manzo", "bistecc", "vitell", "maiale", "agnello", "macinato", "fettin", "arrosto", "spezzatino", "lonza", "filetto", "costat", "scaloppin", "bollito", "coniglio", "polpett", "beef"]},
  {"emoji": "🍗", "label": "Pollo e tacchino", "category": "CARNE_PESCE", "keywords": ["pollo", "tacchino", "petto", "cosce", "fusi", "alette", "cotolett", "chicken", "nuggets", "anatra"]},
  {"emoji": "🥓", "label": "Salumi", "category": "CARNE_PESCE", "keywords": ["prosciutto", "pancetta", "speck", "salame", "mortadella", "bresaola", "guanciale", "coppa", "salumi", "affettat", "bacon", "lardo", "cotto", "crudo", "culatello", "nduja"]},
  {"emoji": "🌭", "label": "Würstel e salsiccia", "category": "CARNE_PESCE", "keywords": ["wurstel", "würstel", "salsicc", "hot dog", "cotechino", "zampone"]},
  {"emoji": "🍔", "label": "Hamburger", "category": "CARNE_PESCE", "keywords": ["hamburger", "burger"]},
  {"emoji": "🐟", "label": "Pesce", "category": "CARNE_PESCE", "keywords": ["pesce", "salmone", "tonno", "merluzzo", "orata", "branzino", "spigola", "sgombro", "baccala", "alici", "acciughe", "sardine", "trota", "pesce spada", "platessa", "nasello", "halibut", "filetti di", "fish", "sushi"]},
  {"emoji": "🦐", "label": "Frutti di mare", "category": "CARNE_PESCE", "keywords": ["gamber", "cozze", "vongole", "calamar", "polpo", "seppi", "surimi", "scampi", "frutti di mare", "mazzancolle", "totani"]},
  {"emoji": "🍎", "label": "Mela", "category": "FRUTTA", "keywords": ["mela", "mele", "apple"]},
  {"emoji": "🍐", "label": "Pera", "category": "FRUTTA", "keywords": ["pera", "pere"]},
  {"emoji": "🍊", "label": "Agrumi", "category": "FRUTTA", "keywords": ["arancia", "arance", "mandarin", "clementin", "pompelmo", "orange"]},
  {"emoji": "🍋", "label": "Limone", "category": "FRUTTA", "keywords": ["limon", "lime", "bergamotto"]},
  {"emoji": "🍌", "label": "Banana", "category": "FRUTTA", "keywords": ["banan"]},
  {"emoji": "🍇", "label": "Uva", "category": "FRUTTA", "keywords": ["uva", "uvetta", "grape"]},
  {"emoji": "🍓", "label": "Fragole e frutti di bosco", "category": "FRUTTA", "keywords": ["fragol", "frutti di bosco", "mirtill", "lampon", "more", "ribes", "berries"]},
  {"emoji": "🍒", "label": "Ciliegie", "category": "FRUTTA", "keywords": ["cilieg", "amarene", "visciole"]},
  {"emoji": "🍑", "label": "Pesca e albicocca", "category": "FRUTTA", "keywords": ["pesca", "pesche", "albicocc", "nettarin", "prugn", "susin"]},
  {"emoji": "🍍", "label": "Ananas", "category": "FRUTTA", "keywords": ["ananas"]},
  {"emoji": "🥝", "label": "Kiwi", "category": "FRUTTA", "keywords": ["kiwi"]},
  {"emoji": "🍉", "label": "Anguria", "category": "FRUTTA", "keywords": ["anguria", "cocomero"]},
  {"emoji": "🍈", "label": "Melone", "category": "FRUTTA", "keywords": ["melone", "meloni"]},
  {"emoji": "🥭", "label": "Mango e frutta esotica", "category": "FRUTTA", "keywords": ["mango", "papaya", "frutto della passione", "litchi", "cachi", "fichi", "melagran"]},
  {"emoji": "🥥", "label": "Cocco", "category": "FRUTTA", "keywords": ["cocco"]},
  {"emoji": "🥑", "label": "Avocado", "category": "FRUTTA", "keywords": ["avocado", "guacamole"]},
  {"emoji": "🍅", "label": "Pomodoro", "category": "VERDURA", "keywords": ["pomodor", "datterin", "ciliegin", "tomato"]},
  {"emoji": "🥕", "label": "Carota", "category": "VERDURA", "keywords": ["carot"]},
  {"emoji": "🥔", "label": "Patata", "category": "VERDURA", "keywords": ["patat", "pure", "purè"]},
  {"emoji": "🧅", "label": "Cipolla", "category": "VERDURA", "keywords": ["cipoll", "scalogn", "porro", "porri"]},
  {"emoji": "🧄", "label": "Aglio", "category": "VERDURA", "keywords": ["aglio"]},
  {"emoji": "🥦", "label": "Broccoli e cavoli", "category": "VERDURA", "keywords": ["brocco", "cavol", "verza", "cime di rapa", "friarielli", "cavolini"]},
  {"emoji": "🥬", "label": "Insalata e verdure a foglia", "category": "VERDURA", "keywords": ["insalat", "lattug", "spinac", "rucol", "bietol", "valerian", "radicchio", "indivia", "songino", "cicoria", "scarola", "iceberg", "misticanza", "verdur", "minestrone", "erbe"]},
  {"emoji": "🥒", "label": "Zucchina e cetriolo", "category": "VERDURA", "keywords": ["zucchin", "cetriol", "zucca"]},
  {"emoji": "🍆", "label": "Melanzana", "category": "VERDURA", "keywords": ["melanzan"]},
  {"emoji": "🌶️", "label": "Peperoni e peperoncino", "category": "VERDURA", "keywords": ["peperon", "friggitell"]},
  {"emoji": "🌽", "label": "Mais", "category": "VERDURA", "keywords": ["mais", "pannocchi", "corn"]},
  {"emoji": "🍄", "label": "Funghi", "category": "VERDURA", "keywords": ["funghi", "fungo", "champignon", "porcini", "chiodini"]},
  {"emoji": "🌱", "label": "Legumi", "category": "VERDURA", "keywords": ["legumi", "fagiol", "ceci", "lenticchi", "piselli", "fave", "soia", "edamame", "tofu", "lupini"]},
  {"emoji": "🍞", "label": "Pane", "category": "PANE_PASTA", "keywords": ["pane", "pancarre", "pan carre", "pan bauletto", "toast", "tramezzin", "piadin", "tortill", "fette biscottate", "bread"]},
  {"emoji": "🥖", "label": "Baguette e grissini", "category": "PANE_PASTA", "keywords": ["baguette", "filone", "grissin", "ciabatta", "focacc", "schiacciat", "friselle"]},
  {"emoji": "🥐", "label": "Cornetti e brioche", "category": "PANE_PASTA", "keywords": ["cornett", "brioche", "croissant", "pain au", "saccottin", "girella"]},
  {"emoji": "🍝", "label": "Pasta", "category": "PANE_PASTA", "keywords": ["pasta", "spaghett", "penne", "fusilli", "rigaton", "tagliatell", "fettuccin", "lasagn", "linguine", "farfalle", "orecchiette", "paccheri", "maccheron", "bucatini", "tortiglion", "mezze maniche", "ditalini", "noodles", "gnocchi"]},
  {"emoji": "🥟", "label": "Pasta ripiena", "category": "PANE_PASTA", "keywords": ["ravioli", "tortellin", "tortelloni", "agnolotti", "cappelletti", "mezzelune", "gyoza"]},
  {"emoji": "🍚", "label": "Riso", "category": "PANE_PASTA", "keywords": ["riso", "risotto", "carnaroli", "arborio", "basmati", "rice"]},
  {"emoji": "🌾", "label": "Farina e cereali", "category": "PANE_PASTA", "keywords": ["farina", "cereal", "avena", "muesli", "granola", "corn flakes", "fiocchi", "semola", "orzo perlato", "farro", "quinoa", "couscous", "cous cous", "polenta", "pangrattato", "lievito"]},
  {"emoji": "🍕", "label": "Pizza", "category": "PANE_PASTA", "keywords": ["pizz", "calzone"]},
  {"emoji": "🥨", "label": "Cracker e salatini", "category": "PANE_PASTA", "keywords": ["cracker", "taralli", "salatin", "gallette", "schiacciatine", "bretzel", "pretzel"]},
  {"emoji": "🍪", "label": "Biscotti", "category": "DOLCI_SNACK", "keywords": ["biscott", "frollin", "cookie", "wafer", "savoiardi", "amaretti", "pavesini"]},
  {"emoji": "🍫", "label": "Cioccolato", "category": "DOLCI_SNACK", "keywords": ["cioccolat", "nutella", "crema spalmabile", "cacao", "chocolate", "kinder", "pralin", "ovetto"]},
  {"emoji": "🍰", "label": "Torte e merendine", "category": "DOLCI_SNACK", "keywords": ["torta", "merendin", "plumcake", "pandoro", "panettone", "colomba", "crostat", "tiramisu", "dolce", "dolci", "muffin", "pan di spagna", "strudel", "cake", "babà", "cannoli"]},
  {"emoji": "🍨", "label": "Gelato", "category": "DOLCI_SNACK", "keywords": ["gelat", "ghiacciol", "sorbetto", "semifreddo", "cono", "ice cream"]},
  {"emoji": "🍯", "label": "Miele e marmellata", "category": "DOLCI_SNACK", "keywords": ["miele", "marmellat", "confettur", "composta", "sciroppo d'acero"]},
  {"emoji": "🍬", "label": "Caramelle", "category": "DOLCI_SNACK", "keywords": ["caramell", "chewing", "gomme", "liquirizia", "mentine", "lecca", "gelatine", "orsetti"]},
  {"emoji": "🍿", "label": "Popcorn", "category": "DOLCI_SNACK", "keywords": ["popcorn", "pop corn"]},
  {"emoji": "🥜", "label": "Frutta secca", "category": "DOLCI_SNACK", "keywords": ["frutta secca", "arachid", "noci", "mandorl", "noccio", "pistacchi", "anacardi", "pinoli", "semi di", "datteri", "nuts"]},
  {"emoji": "🍟", "label": "Patatine", "category": "DOLCI_SNACK", "keywords": ["patatine", "chips", "pringles", "snack salat", "tortilla chips", "nachos"]},
  {"emoji": "🥫", "label": "Scatolame e conserve", "category": "DISPENSA", "keywords": ["passata", "pelati", "polpa di pomodoro", "sugo", "ragu", "pesto", "conserv", "in scatola", "sottolio", "sott'olio", "sottaceti", "concentrato", "olive", "capperi", "carciofini", "giardiniera", "lattina", "zuppa pronta"]},
  {"emoji": "🍶", "label": "Olio, aceto e salse", "category": "DISPENSA", "keywords": ["olio", "aceto", "maionese", "ketchup", "senape", "salsa", "salse", "dressing", "soia sauce", "salsa di soia", "glassa"]},
  {"emoji": "🧂", "label": "Sale, spezie e zucchero", "category": "DISPENSA", "keywords": ["sale", "spezi", "pepe", "zucchero", "dado", "brodo granulare", "origano", "rosmarino", "basilico", "curry", "paprika", "cannella", "noce moscata", "vanillin", "dolcificante", "bicarbonato"]},
  {"emoji": "☕", "label": "Caffè e tè", "category": "BEVANDE", "keywords": ["caffe", "caffè", "capsul", "cialde", "orzo", "the ", "tè", "te verde", "tisan", "camomill", "infuso", "ginseng", "coffee", "tea"]},
  {"emoji": "🧃", "label": "Succhi di frutta", "category": "BEVANDE", "keywords": ["succo", "succhi", "spremut", "nettare", "smoothie", "estathe", "the freddo", "tè freddo", "juice", "santal", "derby blue", "yoga ", "zuegg", "multivitamin", "frullato di frutta", "centrifugat"]},
  {"emoji": "🥤", "label": "Bibite", "category": "BEVANDE", "keywords": ["bibit", "cola", "aranciata", "gassosa", "chinotto", "energy", "tonica", "soda", "limonata", "sprite", "fanta", "red bull", "gatorade", "powerade", "milkshake", "frappè", "frappe"]},
  {"emoji": "💧", "label": "Acqua", "category": "BEVANDE", "keywords": ["acqua", "water"]},
  {"emoji": "🍷", "label": "Vino rosso", "category": "BEVANDE", "keywords": ["vino", "lambrusco", "chianti", "wine", "barolo", "barbera", "nebbiolo", "montepulciano", "primitivo", "nero d'avola", "sangiovese", "valpolicella", "amarone", "dolcetto", "merlot", "cabernet", "brunello", "aglianico", "negroamaro", "rosso di", "bonarda", "cannonau", "teroldego", "sagrantino", "refosco"]},
  {"emoji": "🥂", "label": "Vino bianco e rosé", "category": "BEVANDE", "keywords": ["vino bianco", "vino rosato", "vino rosé", "rosato", "pinot grigio", "vermentino", "falanghina", "chardonnay", "sauvignon", "gewurztraminer", "soave", "trebbiano", "greco di tufo", "fiano", "verdicchio", "ribolla", "pecorino d'abruzzo", "passerina", "lugana", "gavi", "arneis", "grillo", "vino frizzante"]},
  {"emoji": "🍾", "label": "Spumante e bollicine", "category": "BEVANDE", "keywords": ["spumante", "prosecco", "champagne", "franciacorta", "trentodoc", "moscato d'asti", "asti spumante", "bollicine", "metodo classico", "cremant"]},
  {"emoji": "🍺", "label": "Birra", "category": "BEVANDE", "keywords": ["birra", "beer", "lager", "ipa", "weiss", "weizen", "stout", "pils", "radler", "peroni", "moretti", "menabrea", "ichnusa", "heineken", "nastro azzurro", "forst", "tennent", "corona", "beck", "leffe", "paulaner", "poretti"]},
  {"emoji": "🍹", "label": "Aperitivi e cocktail", "category": "BEVANDE", "keywords": ["aperitiv", "spritz", "aperol", "campari", "crodino", "sanbitter", "bitter", "cocktail", "mojito", "analcolic", "campari soda", "pina colada", "sangria"]},
  {"emoji": "🥃", "label": "Liquori", "category": "BEVANDE", "keywords": ["liquor", "amaro", "grappa", "whisky", "vodka", "gin", "rum", "limoncello", "vermouth"]},
  {"emoji": "🍲", "label": "Zuppe e piatti pronti", "category": "PRONTI", "keywords": ["zuppa", "minestr", "vellutat", "brodo", "piatto pronto", "pronto da", "lasagna pronta", "risotto pronto"]},
  {"emoji": "🥗", "label": "Insalate pronte", "category": "PRONTI", "keywords": ["insalata di riso", "insalata pronta", "insalatona", "poke"]},
  {"emoji": "🥪", "label": "Panini e sandwich", "category": "PRONTI", "keywords": ["panino", "panini", "sandwich", "wrap"]},
  {"emoji": "🧊", "label": "Surgelati", "category": "PRONTI", "keywords": ["surgelat", "ghiaccio", "frozen"]},
  {"emoji": "🍼", "label": "Infanzia", "category": "PRONTI", "keywords": ["omogeneizzat", "latte in polvere", "pappa", "baby", "biberon"]},
  {"emoji": "🐾", "label": "Cibo per animali", "category": "PRONTI", "keywords": ["crocchette", "per gatti", "per cani", "gatto", "cane", "pet food", "lettiera"]},
  DEFAULT_ICON,
];
