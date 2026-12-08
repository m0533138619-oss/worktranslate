window.LANGS = [
  ["he","עברית"],["en","English"],["ar","العربية"],["ru","Русский"],["th","ไทย"],["zh","中文"],["hi","हिन्दी"],
  ["es","Español"],["fr","Français"],["de","Deutsch"],["it","Italiano"],["pt","Português"],["uk","Українська"],
  ["yi","ייִדיש"],["am","አማርኛ"],["ti","ትግርኛ"],["tr","Türkçe"],["fa","فارسی"],["ur","اردو"],["bn","বাংলা"],
  ["ja","日本語"],["ko","한국어"],["vi","Tiếng Việt"],["id","Bahasa Indonesia"],["ms","Bahasa Melayu"],["tl","Filipino"],
  ["ne","नेपाली"],["si","සිංහල"],["ta","தமிழ்"],["te","తెలుగు"],["mr","मराठी"],["gu","ગુજરાતી"],["pa","ਪੰਜਾਬੀ"],
  ["my","မြန်မာ"],["km","ខ្មែរ"],["lo","ລາວ"],["mn","Монгол"],["kk","Қазақ"],["uz","Oʻzbek"],["ka","ქართული"],
  ["hy","Հայերեն"],["az","Azərbaycan"],["pl","Polski"],["ro","Română"],["hu","Magyar"],["cs","Čeština"],["sk","Slovenčina"],
  ["bg","Български"],["sr","Српски"],["hr","Hrvatski"],["el","Ελληνικά"],["nl","Nederlands"],["sv","Svenska"],
  ["no","Norsk"],["da","Dansk"],["fi","Suomi"],["lt","Lietuvių"],["lv","Latviešu"],["et","Eesti"],["sw","Kiswahili"],
  ["ha","Hausa"],["yo","Yorùbá"],["ig","Igbo"],["so","Soomaali"],["zu","isiZulu"],["af","Afrikaans"],["ps","پښتو"],
  ["ku","Kurdî"],["sq","Shqip"],["mk","Македонски"],["sl","Slovenščina"],["be","Беларуская"],["ca","Català"],
];
window.RTL = ["he","ar","fa","ur","yi","ps"];
window.langName = c => (LANGS.find(l => l[0] === c) || [c, c])[1];
