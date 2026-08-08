import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

// Vernacular support. UI chrome (nav + landing + intro) is translated via these
// dictionaries; the AI report itself is translated on-demand by the backend
// /api/translate endpoint into any of these languages.
export interface Language {
  code: string;
  label: string; // native label shown in the switcher
}

export const LANGUAGES: Language[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'മലയാളം' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
];

type Dict = Record<string, string>;

// Core chrome strings. Languages without an entry fall back to English, so the
// app is always usable; the high-value vernacular output is the AI report.
const STRINGS: Record<string, Dict> = {
  en: {
    'nav.home': 'Home',
    'nav.analyze': 'Analyse my policy',
    'nav.admin': 'Admin',
    'nav.language': 'Language',
    'hero.title': 'Know if your insurance is right for you.',
    'hero.subtitle':
      'Upload your existing policy or tell us a few details. We work out the right sum insured for your family and find the best Indian health & life insurance plans — what’s covered, what isn’t, and what’s missing.',
    'hero.cta': 'Analyse my policy',
    'hero.ctaNew': 'I’m new to insurance',
    'stats.insurers': 'IRDAI insurers tracked',
    'stats.plans': 'Plans catalogued',
    'stats.customers': 'Happy customers',
    'features.title': 'How KnowMyPolicy helps you',
    'how.title': 'Three simple steps',
    'trust.title': 'Trusted by careful buyers',
    'cta.title': 'Ready to find the right cover?',
    'cta.button': 'Start free analysis',
    'intro.title': 'Let’s analyse your cover',
    'intro.question': 'Do you already have an insurance policy?',
    'intro.haveTitle': 'Yes, I have a policy',
    'intro.haveDesc':
      'Upload it — we’ll review inclusions, exclusions, gaps, whether the sum insured is right, and better options.',
    'intro.newTitle': 'No, treat me as new',
    'intro.newDesc':
      'Answer a few quick questions and we’ll recommend the right sum insured and the best plans for you.',
    'form.back': 'Back',
    'report.translate': 'Read in',
    'report.translating': 'Translating…',
    'report.share': 'Share',
    'report.new': 'New analysis',
  },
  hi: {
    'nav.home': 'होम',
    'nav.analyze': 'मेरी पॉलिसी जांचें',
    'nav.admin': 'एडमिन',
    'nav.language': 'भाषा',
    'hero.title': 'जानिए आपका बीमा आपके लिए सही है या नहीं।',
    'hero.subtitle':
      'अपनी मौजूदा पॉलिसी अपलोड करें या कुछ जानकारी दें। हम आपके परिवार के लिए सही बीमा राशि तय करते हैं और भारत की सर्वश्रेष्ठ स्वास्थ्य व जीवन बीमा योजनाएँ खोजते हैं — क्या शामिल है, क्या नहीं, और क्या छूट रहा है।',
    'hero.cta': 'मेरी पॉलिसी जांचें',
    'hero.ctaNew': 'मैं बीमा में नया हूँ',
    'stats.insurers': 'IRDAI बीमाकर्ता ट्रैक किए गए',
    'stats.plans': 'सूचीबद्ध योजनाएँ',
    'stats.customers': 'संतुष्ट ग्राहक',
    'features.title': 'KnowMyPolicy आपकी कैसे मदद करता है',
    'how.title': 'तीन आसान कदम',
    'trust.title': 'सतर्क खरीदारों का भरोसा',
    'cta.title': 'सही कवर पाने के लिए तैयार हैं?',
    'cta.button': 'मुफ्त विश्लेषण शुरू करें',
    'intro.title': 'आइए आपका कवर जांचें',
    'intro.question': 'क्या आपके पास पहले से कोई बीमा पॉलिसी है?',
    'intro.haveTitle': 'हाँ, मेरे पास पॉलिसी है',
    'intro.haveDesc':
      'इसे अपलोड करें — हम समावेश, बहिष्करण, कमियाँ, बीमा राशि सही है या नहीं, और बेहतर विकल्प बताएँगे।',
    'intro.newTitle': 'नहीं, मुझे नया मानें',
    'intro.newDesc':
      'कुछ आसान सवालों के जवाब दें और हम सही बीमा राशि व सर्वश्रेष्ठ योजनाएँ सुझाएँगे।',
    'form.back': 'वापस',
    'report.translate': 'इसमें पढ़ें',
    'report.translating': 'अनुवाद हो रहा है…',
    'report.share': 'साझा करें',
    'report.new': 'नया विश्लेषण',
  },
  mr: {
    'nav.home': 'मुख्यपृष्ठ',
    'nav.analyze': 'माझी पॉलिसी तपासा',
    'nav.admin': 'अ‍ॅडमिन',
    'nav.language': 'भाषा',
    'hero.title': 'तुमचा विमा तुमच्यासाठी योग्य आहे का ते जाणून घ्या.',
    'hero.subtitle':
      'तुमची सध्याची पॉलिसी अपलोड करा किंवा काही तपशील द्या. आम्ही तुमच्या कुटुंबासाठी योग्य विमा रक्कम ठरवतो आणि भारतातील सर्वोत्तम आरोग्य व जीवन विमा योजना शोधतो — काय समाविष्ट आहे, काय नाही आणि काय राहून जात आहे.',
    'hero.cta': 'माझी पॉलिसी तपासा',
    'hero.ctaNew': 'मी विम्यात नवीन आहे',
    'stats.insurers': 'IRDAI विमा कंपन्या',
    'stats.plans': 'सूचीबद्ध योजना',
    'stats.customers': 'समाधानी ग्राहक',
    'features.title': 'KnowMyPolicy तुम्हाला कशी मदत करते',
    'how.title': 'तीन सोप्या पायऱ्या',
    'trust.title': 'काळजीपूर्वक खरेदीदारांचा विश्वास',
    'cta.title': 'योग्य कव्हर मिळवण्यास तयार आहात?',
    'cta.button': 'मोफत विश्लेषण सुरू करा',
    'intro.title': 'चला तुमचे कव्हर तपासूया',
    'intro.question': 'तुमच्याकडे आधीच विमा पॉलिसी आहे का?',
    'intro.haveTitle': 'होय, माझ्याकडे पॉलिसी आहे',
    'intro.haveDesc':
      'ती अपलोड करा — आम्ही समावेश, वगळणे, त्रुटी, विमा रक्कम योग्य आहे का आणि उत्तम पर्याय सांगू.',
    'intro.newTitle': 'नाही, मला नवीन समजा',
    'intro.newDesc':
      'काही सोप्या प्रश्नांची उत्तरे द्या आणि आम्ही योग्य विमा रक्कम व सर्वोत्तम योजना सुचवू.',
    'form.back': 'मागे',
    'report.translate': 'यामध्ये वाचा',
    'report.translating': 'भाषांतर होत आहे…',
    'report.share': 'शेअर करा',
    'report.new': 'नवीन विश्लेषण',
  },
};

interface I18nCtx {
  lang: string;
  setLang: (code: string) => void;
  t: (key: string) => string;
}

const Ctx = createContext<I18nCtx | null>(null);
const STORE_KEY = 'kmp_lang';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<string>(
    () => localStorage.getItem(STORE_KEY) || 'en'
  );

  useEffect(() => {
    localStorage.setItem(STORE_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nCtx>(
    () => ({
      lang,
      setLang: setLangState,
      t: (key: string) => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key,
    }),
    [lang]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
