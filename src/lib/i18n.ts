/**
 * NaiKiDukaan i18n — 6 languages for UI labels, service names and the spoken
 * payment confirmation. Long-form copy (service descriptions, testnet notes,
 * payment-sheet internals) intentionally stays English.
 * Translations are first-pass: have a native speaker review them.
 */

export type Lang = 'en' | 'hi' | 'pa' | 'bn' | 'ta' | 'te'

export const LANGS: { code: Lang; label: string; speech: string }[] = [
  { code: 'en', label: 'English',  speech: 'en-IN' },
  { code: 'hi', label: 'हिंदी',     speech: 'hi-IN' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ',    speech: 'pa-IN' },
  { code: 'bn', label: 'বাংলা',     speech: 'bn-IN' },
  { code: 'ta', label: 'தமிழ்',     speech: 'ta-IN' },
  { code: 'te', label: 'తెలుగు',    speech: 'te-IN' },
]

type Row = Record<Lang, string>
const L = (en: string, hi: string, pa: string, bn: string, ta: string, te: string): Row =>
  ({ en, hi, pa, bn, ta, te })

export const DICT = {
  'nav.home':      L('Home', 'होम', 'ਘਰ', 'হোম', 'முகப்பு', 'హోమ్'),
  'nav.services':  L('Services', 'सेवाएँ', 'ਸੇਵਾਵਾਂ', 'সেবা', 'சேவைகள்', 'సేవలు'),
  'nav.pricelist': L('Price List', 'मूल्य सूची', 'ਕੀਮਤ ਸੂਚੀ', 'দামের তালিকা', 'விலை பட்டியல்', 'ధరల జాబితా'),
  'nav.cart':      L('Cart', 'कार्ट', 'ਕਾਰਟ', 'কার্ট', 'கார்ட்', 'కార్ట్'),
  'nav.profile':   L('Profile', 'प्रोफ़ाइल', 'ਪ੍ਰੋਫਾਈਲ', 'প্রোফাইল', 'சுயவிவரம்', 'ప్రొఫైల్'),

  'hdr.tag': L('Haircut · Beard · Champi', 'बाल · दाढ़ी · चम्पी', 'ਵਾਲ · ਦਾੜ੍ਹੀ · ਚੰਪੀ', 'চুল · দাড়ি · চাম্পি', 'முடி · தாடி · சம்பி', 'జుట్టు · గడ్డం · చంపి'),
  'lang.label': L('Language', 'भाषा', 'ਭਾਸ਼ਾ', 'ভাষা', 'மொழி', 'భాష'),

  'hero.eyebrow': L('Look Good · Feel Better', 'अच्छे दिखो · अच्छा महसूस करो', 'ਚੰਗੇ ਦਿਖੋ · ਚੰਗਾ ਮਹਿਸੂਸ ਕਰੋ', 'ভালো দেখুন · ভালো থাকুন', 'அழகாக இருங்கள் · நன்றாக உணருங்கள்', 'అందంగా కనిపించండి · బాగా అనుభూతి చెందండి'),
  'hero.native': L('नाई की दुकान', 'नाई की दुकान', 'ਨਾਈ ਦੀ ਦੁਕਾਨ', 'নাপিতের দোকান', 'முடிதிருத்தும் கடை', 'మంగలి దుకాణం'),
  'hero.sub': L(
    'Sasta, Sukoon aur Style • ₹ ki jagah USDC Checkout',
    'सस्ता, सुकून और स्टाइल • ₹ की जगह USDC चेकआउट',
    'ਸਸਤਾ, ਸੁਕੂਨ ਤੇ ਸਟਾਈਲ • ₹ ਦੀ ਥਾਂ USDC ਚੈੱਕਆਊਟ',
    'সস্তা, শান্তি আর স্টাইল • ₹-এর বদলে USDC চেকআউট',
    'மலிவு, நிம்மதி, ஸ்டைல் • ₹ க்கு பதில் USDC செக்அவுட்',
    'చౌక, ప్రశాంతత, స్టైల్ • ₹ బదులు USDC చెక్అవుట్',
  ),

  'qr.title': L('Scan & Pay with USDC', 'स्कैन करें और USDC से भुगतान करें', 'ਸਕੈਨ ਕਰੋ ਤੇ USDC ਨਾਲ ਭੁਗਤਾਨ ਕਰੋ', 'স্ক্যান করুন, USDC দিয়ে পেমেন্ট করুন', 'ஸ்கேன் செய்து USDC-யில் செலுத்துங்கள்', 'స్కాన్ చేసి USDCతో చెల్లించండి'),
  'qr.note': L(
    'Merchant wallet on Arc Testnet. For a verified receipt, pick a service below.',
    'दुकान का वॉलेट (Arc Testnet)। पक्की रसीद के लिए नीचे सेवा चुनें।',
    'ਦੁਕਾਨ ਦਾ ਵਾਲਿਟ (Arc Testnet)। ਪੱਕੀ ਰਸੀਦ ਲਈ ਹੇਠਾਂ ਸੇਵਾ ਚੁਣੋ।',
    'দোকানের ওয়ালেট (Arc Testnet)। যাচাই করা রসিদের জন্য নিচে সেবা বেছে নিন।',
    'கடை வாலட் (Arc Testnet). சரிபார்க்கப்பட்ட ரசீதுக்கு கீழே சேவையைத் தேர்வுசெய்யவும்.',
    'దుకాణ వాలెట్ (Arc Testnet). ధృవీకరించిన రసీదు కోసం క్రింద సేవను ఎంచుకోండి.',
  ),

  'home.featured':     L('Featured Services', 'खास सेवाएँ', 'ਖਾਸ ਸੇਵਾਵਾਂ', 'বিশেষ সেবা', 'சிறப்பு சேவைகள்', 'ప్రత్యేక సేవలు'),
  'home.seeAll':       L('See All →', 'सभी देखें →', 'ਸਭ ਵੇਖੋ →', 'সব দেখুন →', 'அனைத்தும் →', 'అన్నీ చూడండి →'),
  'home.browseAll':    L('Browse All Services', 'सभी सेवाएँ देखें', 'ਸਾਰੀਆਂ ਸੇਵਾਵਾਂ ਵੇਖੋ', 'সব সেবা দেখুন', 'அனைத்து சேவைகளும்', 'అన్ని సేవలు చూడండి'),
  'home.priceList':    L('Full Price List', 'पूरी मूल्य सूची', 'ਪੂਰੀ ਕੀਮਤ ਸੂਚੀ', 'সম্পূর্ণ দামের তালিকা', 'முழு விலை பட்டியல்', 'పూర్తి ధరల జాబితా'),
  'home.priceListSub': L('Core · Desi Styles · Combos', 'मुख्य · दबंग कट्स · कॉम्बो', 'ਮੁੱਖ · ਦਬੰਗ ਕੱਟ · ਕੌਂਬੋ', 'মূল · দাবাং কাট · কম্বো', 'முக்கியம் · தபாங் கட்ஸ் · காம்போ', 'ప్రధాన · దబంగ్ కట్స్ · కాంబోలు'),
  'pl.note':          L('All prices are in USDC on Arc Testnet. Tap a service to add it to your cart.', 'सभी कीमतें Arc Testnet पर USDC में हैं। कार्ट में जोड़ने के लिए किसी सेवा पर टैप करें।', 'ਸਾਰੀਆਂ ਕੀਮਤਾਂ Arc Testnet \'ਤੇ USDC ਵਿੱਚ ਹਨ। ਕਾਰਟ ਵਿੱਚ ਪਾਉਣ ਲਈ ਸੇਵਾ \'ਤੇ ਟੈਪ ਕਰੋ।', 'সব দাম Arc Testnet-এ USDC-তে। কার্টে যোগ করতে একটি সেবায় ট্যাপ করুন।', 'அனைத்து விலைகளும் Arc Testnet-ல் USDC-யில் உள்ளன. கார்ட்டில் சேர்க்க ஒரு சேவையைத் தட்டவும்.', 'అన్ని ధరలు Arc Testnetలో USDCలో ఉన్నాయి. కార్ట్‌కు జోడించడానికి సేవను నొక్కండి.'),
  'home.viewUsdc':     L('View USDC →', 'USDC देखें →', 'USDC ਵੇਖੋ →', 'USDC দেখুন →', 'USDC பார்க்க →', 'USDC చూడండి →'),

  'cat.all':   L('All', 'सभी', 'ਸਭ', 'সব', 'அனைத்தும்', 'అన్నీ'),
  'cat.core':  L('Core Services', 'मुख्य सेवाएँ', 'ਮੁੱਖ ਸੇਵਾਵਾਂ', 'মূল সেবা', 'முக்கிய சேவைகள்', 'ప్రధాన సేవలు'),
  'cat.desi':  L('Desi Styles', 'दबंग कट्स', 'ਦਬੰਗ ਕੱਟ', 'দাবাং কাট', 'தபாங் கட்ஸ்', 'దబంగ్ కట్స్'),
  'cat.combo': L('Special Combos', 'स्पेशल कॉम्बो', 'ਸਪੈਸ਼ਲ ਕੌਂਬੋ', 'স্পেশাল কম্বো', 'சிறப்பு காம்போ', 'స్పెషల్ కాంబోలు'),

  'svc.search':  L('Search…', 'खोजें…', 'ਖੋਜੋ…', 'খুঁজুন…', 'தேடுங்கள்…', 'వెతకండి…'),
  'svc.noMatch': L('No services match your search.', 'कोई सेवा नहीं मिली।', 'ਕੋਈ ਸੇਵਾ ਨਹੀਂ ਮਿਲੀ।', 'কোনো সেবা পাওয়া যায়নি।', 'பொருந்தும் சேவை இல்லை.', 'సేవ దొరకలేదు.'),
  'det.addToCart': L('Add to Cart', 'कार्ट में जोड़ें', 'ਕਾਰਟ ਵਿੱਚ ਪਾਓ', 'কার্টে যোগ করুন', 'கார்ட்டில் சேர்', 'కార్ట్‌కు జోడించండి'),

  'cart.subtotal':   L('Subtotal', 'उप-योग', 'ਉਪ-ਜੋੜ', 'সাবটোটাল', 'துணைத் தொகை', 'ఉప మొత్తం'),
  'cart.tax':        L('Service Tax', 'सेवा कर', 'ਸੇਵਾ ਟੈਕਸ', 'সেবা কর', 'சேவை வரி', 'సేవా పన్ను'),
  'cart.total':      L('Total', 'कुल', 'ਕੁੱਲ', 'মোট', 'மொத்தம்', 'మొత్తం'),
  'cart.payArc':     L('Pay with Arc USDC', 'Arc USDC से भुगतान करें', 'Arc USDC ਨਾਲ ਭੁਗਤਾਨ ਕਰੋ', 'Arc USDC দিয়ে পেমেন্ট করুন', 'Arc USDC-யில் செலுத்துங்கள்', 'Arc USDCతో చెల్లించండి'),
  'cart.connectPay': L('Connect Wallet & Pay', 'वॉलेट जोड़ें और भुगतान करें', 'ਵਾਲਿਟ ਜੋੜੋ ਤੇ ਭੁਗਤਾਨ ਕਰੋ', 'ওয়ালেট কানেক্ট করে পেমেন্ট করুন', 'வாலட் இணைத்து செலுத்துங்கள்', 'వాలెట్ కనెక్ట్ చేసి చెల్లించండి'),
  'cart.namePh':     L('Enter your full name', 'अपना पूरा नाम लिखें', 'ਆਪਣਾ ਪੂਰਾ ਨਾਮ ਲਿਖੋ', 'আপনার পুরো নাম লিখুন', 'உங்கள் முழு பெயரை உள்ளிடவும்', 'మీ పూర్తి పేరు నమోదు చేయండి'),

  'bal.unavailable': L('Balance unavailable', 'बैलेंस उपलब्ध नहीं', 'ਬੈਲੇਂਸ ਉਪਲਬਧ ਨਹੀਂ', 'ব্যালেন্স পাওয়া যাচ্ছে না', 'இருப்பு கிடைக்கவில்லை', 'బ్యాలెన్స్ అందుబాటులో లేదు'),
} satisfies Record<string, Row>

export type DictKey = keyof typeof DICT

/** Service names by service id. */
export const SERVICE_NAMES: Record<string, Row> = {
  'baal-katna':            L('Baal Katna / Classic Haircut', 'बाल कटना / क्लासिक हेयरकट', 'ਵਾਲ ਕੱਟਣਾ / ਕਲਾਸਿਕ ਹੇਅਰਕੱਟ', 'চুল কাটা / ক্লাসিক হেয়ারকাট', 'முடி வெட்டுதல் / கிளாசிக் ஹேர்கட்', 'జుట్టు కత్తిరింపు / క్లాసిక్ హెయిర్‌కట్'),
  'daadhi-setting':        L('Daadhi Setting / Beard Trim', 'दाढ़ी सेटिंग / बियर्ड ट्रिम', 'ਦਾੜ੍ਹੀ ਸੈਟਿੰਗ / ਬੀਅਰਡ ਟ੍ਰਿਮ', 'দাড়ি সেটিং / বিয়ার্ড ট্রিম', 'தாடி செட்டிங் / பியர்ட் டிரிம்', 'గడ్డం సెట్టింగ్ / బియర్డ్ ట్రిమ్'),
  'desi-champi':           L('Desi Champi / Head Massage', 'देसी चम्पी / हेड मसाज', 'ਦੇਸੀ ਚੰਪੀ / ਹੈੱਡ ਮਸਾਜ', 'দেশি চাম্পি / হেড ম্যাসাজ', 'தேசி சம்பி / தலை மசாஜ்', 'దేశీ చంపి / హెడ్ మసాజ్'),
  'bacchon-ke-baal':       L('Bacchon ke Baal / Kids Haircut', 'बच्चों के बाल / किड्स हेयरकट', 'ਬੱਚਿਆਂ ਦੇ ਵਾਲ / ਕਿੱਡਸ ਹੇਅਰਕੱਟ', 'বাচ্চাদের চুল / কিডস হেয়ারকাট', 'குழந்தைகள் முடி / கிட்ஸ் ஹேர்கட்', 'పిల్లల జుట్టు / కిడ్స్ హెయిర్‌కట్'),
  'clean-shave':           L('Clean Shave', 'क्लीन शेव', 'ਕਲੀਨ ਸ਼ੇਵ', 'ক্লিন শেভ', 'கிளீன் ஷேவ்', 'క్లీన్ షేవ్'),
  'shahrukh-cut':          L('Shahrukh Cut', 'शाहरुख कट', 'ਸ਼ਾਹਰੁਖ ਕੱਟ', 'শাহরুখ কাট', 'ஷாருக் கட்', 'షారుఖ్ కట్'),
  'govinda-cut':           L('Govinda Cut', 'गोविंदा कट', 'ਗੋਵਿੰਦਾ ਕੱਟ', 'গোবিন্দা কাট', 'கோவிந்தா கட்', 'గోవిందా కట్'),
  'army-cut':              L('Army Cut', 'आर्मी कट', 'ਆਰਮੀ ਕੱਟ', 'আর্মি কাট', 'ஆர்மி கட்', 'ఆర్మీ కట్'),
  'rajnikant-cut':         L('Rajnikant Cut', 'रजनीकांत कट', 'ਰਜਨੀਕਾਂਤ ਕੱਟ', 'রজনীকান্ত কাট', 'ரஜினிகாந்த் கட்', 'రజనీకాంత్ కట్'),
  'nirahua-cut':           L('Nirahua Cut', 'निरहुआ कट', 'ਨਿਰਹੂਆ ਕੱਟ', 'নিরহুয়া কাট', 'நிரஹுவா கட்', 'నిరహువా కట్'),
  'honey-singh-cut':       L('Honey Singh Cut', 'हनी सिंह कट', 'ਹਨੀ ਸਿੰਘ ਕੱਟ', 'হানি সিং কাট', 'ஹனி சிங் கட்', 'హనీ సింగ్ కట్'),
  'modi-cut':              L('Modi Cut', 'मोदी कट', 'ਮੋਦੀ ਕੱਟ', 'মোদি কাট', 'மோடி கட்', 'మోదీ కట్'),
  'nukkad-grooming-combo': L('Nukkad Grooming Combo', 'नुक्कड़ ग्रूमिंग कॉम्बो', 'ਨੁੱਕੜ ਗਰੂਮਿੰਗ ਕੌਂਬੋ', 'নুক্কড় গ্রুমিং কম্বো', 'நுக்கட் க்ரூமிங் காம்போ', 'నుక్కడ్ గ్రూమింగ్ కాంబో'),
  'full-desi-makeover':    L('Full Desi Makeover', 'फुल देसी मेकओवर', 'ਫੁੱਲ ਦੇਸੀ ਮੇਕਓਵਰ', 'ফুল দেশি মেকওভার', 'ஃபுல் தேசி மேக்ஓவர்', 'ఫుల్ దేశీ మేకోవర్'),
}

/** Spoken after a payment is verified on-chain. */
export const PAYMENT_SPOKEN: Row = L(
  'Payment successful. Welcome to NaiKiDukaan.',
  'भुगतान सफल रहा, नाई की दुकान में आपका स्वागत है',
  'ਭੁਗਤਾਨ ਸਫਲ ਰਿਹਾ, ਨਾਈ ਦੀ ਦੁਕਾਨ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ',
  'পেমেন্ট সফল হয়েছে, নাপিতের দোকানে আপনাকে স্বাগতম',
  'கட்டணம் வெற்றிகரமாக முடிந்தது, முடிதிருத்தும் கடைக்கு வரவேற்கிறோம்',
  'చెల్లింపు విజయవంతమైంది, మంగలి దుకాణానికి స్వాగతం',
)

/** Speak a message with the browser voice for `lang`. No-op if unsupported. */
export function speak(lang: Lang, text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    const code = LANGS.find(l => l.code === lang)?.speech ?? 'en-IN'
    const u = new SpeechSynthesisUtterance(text)
    u.lang = code
    const voices = window.speechSynthesis.getVoices()
    const voice = voices.find(v => v.lang === code) ?? voices.find(v => v.lang.startsWith(code.slice(0, 2)))
    if (voice) u.voice = voice
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  } catch {
    // Speech is a courtesy; never let it break the payment flow.
  }
}
