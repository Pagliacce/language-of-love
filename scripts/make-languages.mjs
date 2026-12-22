// Gera src/data/languages.json. Edite a lista abaixo e rode: node scripts/make-languages.mjs
import { writeFileSync } from 'node:fs'
const L = `
en|Inglês|I love you
pt|Português|Eu te amo
es|Espanhol|Te quiero
fr|Francês|Je t'aime
it|Italiano|Ti amo
de|Alemão|Ich liebe dich
ru|Russo|Я тебя люблю
ja|Japonês|愛してる
zh-Hans|Chinês (simplificado)|我爱你
zh-Hant|Chinês (tradicional)|我愛你
ko|Coreano|사랑해
ar|Árabe|أحبك
hi|Hindi|मैं तुमसे प्यार करता हूँ
bn|Bengali|আমি তোমাকে ভালোবাসি
ur|Urdu|میں تم سے محبت کرتا ہوں
pa|Punjabi|ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ
gu|Gujarati|હું તને પ્રેમ કરું છું
ta|Tâmil|நான் உன்னை காதலிக்கிறேன்
te|Télugo|నేను నిన్ను ప్రేమిస్తున్నాను
kn|Canarês|ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ
ml|Malaiala|ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു
mr|Marata|मी तुझ्यावर प्रेम करतो
ne|Nepalês|म तिमीलाई माया गर्छु
or|Oriá|ମୁଁ ତୁମକୁ ଭଲ ପାଏ
as|Assamês|মই তোমাক ভাল পাওঁ
sa|Sânscrito|अहं त्वयि स्निह्यामि
si|Cingalês|මම ඔයාට ආදරෙයි
tr|Turco|Seni seviyorum
az|Azerbaijano|Səni sevirəm
tk|Turcomeno|Men seni söýýärin
uz|Uzbeque|Men seni sevaman
kk|Cazaque|Мен сені сүйемін
ky|Quirguiz|Мен сени сүйөм
tt|Tártaro|Мин сине яратам
tg|Tadjique|Ман туро дӯст медорам
mn|Mongol|Би чамд хайртай
th|Tailandês|ฉันรักคุณ
lo|Laosiano|ຂ້ອຍຮັກເຈົ້າ
km|Khmer|ខ្ញុំស្រលាញ់អ្នក
my|Birmanês|ချစ်တယ်
vi|Vietnamita|Anh yêu em
id|Indonésio|Aku cinta kamu
ms|Malaio|Saya cintakan awak
jv|Javanês|Aku tresna marang kowe
su|Sundanês|Abdi bogoh ka anjeun
fil|Filipino|Mahal kita
ceb|Cebuano|Gihigugma tika
el|Grego|Σ' αγαπώ
fa|Persa|دوستت دارم
ps|Pachto|زه تا سره مینه لرم
ku|Curdo (kurmanji)|Ez ji te hez dikim
he|Hebraico|אני אוהב אותך
yi|Iídiche|איך האב דיך ליב
hy|Armênio|Ես քեզ սիրում եմ
ka|Georgiano|მიყვარხარ
am|Amárico|እወድሃለሁ
nl|Holandês|Ik hou van jou
af|Africâner|Ek het jou lief
fy|Frísio ocidental|Ik hâld fan dy
lb|Luxemburguês|Ech hunn dech gär
sv|Sueco|Jag älskar dig
no|Norueguês|Jeg elsker deg
da|Dinamarquês|Jeg elsker dig
is|Islandês|Ég elska þig
fo|Feroês|Eg elski teg
fi|Finlandês|Minä rakastan sinua
et|Estoniano|Ma armastan sind
lv|Letão|Es tevi mīlu
lt|Lituano|Aš tave myliu
pl|Polonês|Kocham cię
cs|Tcheco|Miluji tě
sk|Eslovaco|Ľúbim ťa
sl|Esloveno|Ljubim te
hr|Croata|Volim te
sr|Sérvio|Волим те
mk|Macedônio|Те сакам
bg|Búlgaro|Обичам те
uk|Ucraniano|Я тебе кохаю
be|Bielorrusso|Я цябе кахаю
hu|Húngaro|Szeretlek
ro|Romeno|Te iubesc
sq|Albanês|Të dua
mt|Maltês|Inħobbok
ca|Catalão|T'estimo
gl|Galego|Quérote
eu|Basco|Maite zaitut
oc|Occitano|T'aimi
co|Corso|Ti tengu caru
la|Latim|Te amo
br|Bretão|Da garout a ran
ga|Irlandês|Tá grá agam duit
gd|Gaélico escocês|Tha gaol agam ort
cy|Galês|Rwy'n dy garu di
eo|Esperanto|Mi amas vin
sw|Suaíli|Nakupenda
zu|Zulu|Ngiyakuthanda
xh|Xhosa|Ndiyakuthanda
tn|Tswana|Ke a go rata
sn|Shona|Ndinokuda
ny|Chichewa|Ndimakukonda
rw|Quiniaruanda|Ndagukunda
ln|Lingala|Nalingi yo
yo|Iorubá|Mo nífẹ̀ẹ́ rẹ
ig|Igbo|A hụrụ m gị n'anya
ha|Hauçá|Ina son ki
wo|Wolof|Dama la nob
so|Somali|Waan ku jeclahay
om|Oromo|Sin jaalladha
mg|Malgaxe|Tiako ianao
ht|Crioulo haitiano|Mwen renmen ou
haw|Havaiano|Aloha au iā ʻoe
mi|Maori|Kei te aroha au ki a koe
sm|Samoano|Ou te alofa ia te oe
to|Tonganês|ʻOku ou ʻofa atu
fj|Fijiano|Au domoni iko
qu|Quéchua|Munakuyki
gn|Guarani|Rohayhu
`.trim().split('\n').map(l => l.split('|'))
const tints = ['#ff7eb0', '#ff9cc0', '#ff6aa6', '#ffb8cd', '#f45c9c', '#ffd3df', '#ff86a8', '#f27ac0']
const out = L.map(([id, name, phrase], i) => ({
  id, name, phrase, color: tints[(i * 5) % tints.length],
  distribution: { weight: phrase.length > 21 ? 0.65 : 1, scale: 1, regions: ['petals', 'center', 'stem', 'leaves'] },
}))
console.log(out.length, 'idiomas; ids únicos:', new Set(out.map(o => o.id)).size)
if (process.argv[2] !== '--check') writeFileSync(new URL('../src/data/languages.json', import.meta.url), '[\n' + out.map(o => '  ' + JSON.stringify(o)).join(',\n') + '\n]\n')
