/**
 * UI language. English is the default and doubles as the message key; Turkish
 * comes from TR, and a missing entry falls back to the English text.
 * Browser: LocaleProvider sets the current locale before the app renders.
 * Server: pass the request's locale (see i18n-server.ts) explicitly.
 */
export type Locale = "en" | "tr";
export const LOCALES: Locale[] = ["en", "tr"];
export const LOCALE_COOKIE = "kept_lang";

export const parseLocale = (value: unknown): Locale => (value === "tr" ? "tr" : "en");
export const intlLocale = (locale: Locale) => (locale === "tr" ? "tr-TR" : "en-US");

let current: Locale = "en";
export function setCurrentLocale(locale: Locale) {
  current = locale;
}
export const currentLocale = () => current;

type Vars = Record<string, string | number>;

export function t(text: string, vars?: Vars, locale: Locale = current): string {
  const s = locale === "tr" ? (TR[text] ?? text) : text;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

export const TR: Record<string, string> = {
  // Shell and navigation
  "Explore": "Keşfet",
  "My groups": "Gruplarım",
  "Create": "Oluştur",
  "Profile": "Profil",
  "Main menu": "Ana menü",
  "Language": "Dil",
  "Theme": "Tema",
  "System": "Sistem",
  "Light": "Açık",
  "Dark": "Koyu",
  "Loading…": "Yükleniyor…",
  "Open in Phantom": "Phantom'da aç",
  "Waiting for signature…": "İmza bekleniyor…",
  "Sign in": "Giriş yap",
  "Connect wallet": "Cüzdan bağla",
  "To sign in, you sign a message with your wallet. No fee.": "Giriş için cüzdanınla bir mesaj imzalarsın. Ücret alınmaz.",
  "Something went wrong": "Bir şeyler ters gitti",
  "Connection error": "Bağlantı hatası",
  "Connect your wallet first": "Önce cüzdanını bağla",
  "Connect your wallet": "Cüzdanını bağla",
  "This wallet can't sign messages": "Bu cüzdan mesaj imzalamayı desteklemiyor",
  "Signature cancelled": "İmza iptal edildi",
  "Could not sign in": "Giriş yapılamadı",
  "Waiting for wallet approval…": "Cüzdan onayı bekleniyor…",
  "Back to group": "Gruba dön",

  // Wallet and transaction errors
  "Transaction cancelled": "İşlem iptal edildi",
  "Not enough SOL or USDC": "Yetersiz SOL veya USDC bakiyesi",
  "The group has started; joining is closed": "Grup başladı, artık katılınamaz",
  "The group is full": "Grup dolu",
  "Wrong invite code": "Davet kodu yanlış",
  "The moderator wallet can't join groups": "Moderatör cüzdanı gruplara katılamaz",
  "Invalid group settings": "Grup ayarları geçersiz",
  "You already joined this group": "Bu gruba zaten katıldın",
  "Transaction failed": "İşlem başarısız oldu",
  "The transaction failed on-chain": "İşlem zincirde başarısız oldu",
  "This wallet can't sign transactions": "Cüzdan imzalamayı desteklemiyor",

  // Time and amounts
  "{n} day": "{n} gün",
  "{n} days": "{n} gün",
  "{n} hour": "{n} saat",
  "{n} hours": "{n} saat",
  "{n} minute": "{n} dakika",
  "{n} minutes": "{n} dakika",
  "{n} second": "{n} saniye",
  "{n} seconds": "{n} saniye",
  "{d}d {h}h": "{d} gün {h} sa",
  "{h}h {m}m": "{h} sa {m} dk",
  "{m}m {s}s": "{m} dk {s} sn",
  "{s}s": "{s} sn",
  "Not started": "Başlamadı",
  "In progress": "Devam ediyor",
  "Review period": "İtiraz süresi",
  "Finished": "Bitti",
  "Day {n}": "{n}. gün",

  // Faucet
  "Sent test USDC and a little devnet SOL": "Test USDC ve biraz devnet SOL gönderildi",
  "Sent test USDC": "Test USDC gönderildi",
  "Sent a little devnet SOL": "Biraz devnet SOL gönderildi",
  "Could not send": "Gönderilemedi",
  "Sending…": "Gönderiliyor…",
  "Get test USDC": "Test USDC al",

  // Group card and explore
  "Entry": "Giriş",
  "Pot": "Pot",
  "Members": "Üyeler",
  "Starts in {time}": "Başlamasına {time}",
  "Everyone pays the same entry and posts a proof photo every day. Those who keep their word split the pot.":
    "Herkes aynı giriş ücretini yatırır, her gün kanıt fotoğrafı atar. Sözünü tutanlar potu paylaşır.",
  "I have an invite link": "Davet linkim var",
  "Paste the link": "Linki yapıştır",
  "Open": "Aç",
  "That doesn't look like an invite link": "Bu bir davet linkine benzemiyor",
  "Loading groups…": "Gruplar yükleniyor…",
  "No open groups to join right now. Create the first one!": "Şu an katılınabilecek açık grup yok. İlkini sen oluştur!",
  "You don't have any groups yet.": "Henüz bir grubun yok.",
  "Browse groups": "Gruplara göz at",
  "You created it but aren't a member": "Oluşturdun, üye değilsin",
  "Sign in to see your groups.": "Gruplarını görmek için giriş yap.",
  "Opening invite…": "Davet açılıyor…",

  // Phantom sheet and callback
  "Phantom will open. Approve there and you'll come right back here.":
    "Phantom açılacak. Orada onayla, sonra otomatik olarak buraya dönersin.",
  "Kept runs on devnet: in Phantom, turn on Testnet Mode and pick Solana Devnet.":
    "Kept devnet'te çalışır: Phantom'da Testnet Mode açık ve Solana Devnet seçili olmalı.",
  "Approve in Phantom": "Phantom'da onayla",
  "Cancel": "Vazgeç",
  "Processing Phantom's response…": "Phantom yanıtı işleniyor…",
  "Phantom couldn't sign. In Phantom, go to Settings → Developer Settings → Testnet Mode, pick Solana Devnet, then disconnect and reconnect from the wallet menu here.":
    "Phantom imzalayamadı. Phantom'da Ayarlar → Developer Settings → Testnet Mode'u açıp Solana Devnet'i seç, sonra buradaki cüzdan menüsünden bağlantıyı kesip tekrar bağlan.",
  "Phantom's response is incomplete": "Phantom yanıtı eksik",
  "Signing in…": "Giriş yapılıyor…",
  "Sending: {label}…": "{label} gönderiliyor…",
  "The transaction expired, try again": "İşlemin süresi doldu, tekrar dene",
  "Go back": "Geri dön",
  "Connection info not found, connect again": "Bağlantı bilgisi bulunamadı, tekrar bağlan",
  "Couldn't decode Phantom's response": "Phantom yanıtı çözülemedi",
  "Session not found, connect again": "Oturum bulunamadı, tekrar bağlan",
  "Sign-in signature": "Giriş imzası",
  "Connection": "Bağlantı",
  "Signature": "İmza",
  "Transaction": "İşlem",
  "Join": "Katılma",
  "Claim my share": "Payımı al",
  "Dispute": "İtiraz",
  "Invalid ruling": "Geçersiz kararı",
  "Valid ruling": "Geçerli kararı",

  // Onboarding and profile
  "Could not save": "Kaydedilemedi",
  "Choose your nickname": "Takma adını seç",
  "Sign in to choose a nickname.": "Takma ad seçmek için giriş yap.",
  "Nickname": "Takma ad",
  "example_name": "ornek_ad",
  "3-20 characters: lowercase letters, digits and _. It can't be changed later.":
    "3-20 karakter; küçük harf, rakam ve _. Sonradan değiştirilemez.",
  "Saving…": "Kaydediliyor…",
  "Continue": "Devam et",
  "Sign in to see your profile.": "Profilini görmek için giriş yap.",
  "Moderator wallet (can't join groups)": "Moderatör cüzdanı (gruplara katılamaz)",
  "Review page": "İnceleme sayfası",
  "Wallet": "Cüzdan",
  "Sign out": "Çıkış yap",

  // Create
  "Title must be at least 3 characters": "Başlık en az 3 karakter olmalı",
  "Task must be at least 3 characters": "Görev en az 3 karakter olmalı",
  "Entry fee must be 1-1000 USDC": "Giriş ücreti 1-1000 USDC arası olmalı",
  "Days must be 1-30": "Gün sayısı 1-30 arası olmalı",
  "Jokers must be fewer than days": "Joker sayısı gün sayısından az olmalı",
  "Member limit must be 2-300": "Kişi sınırı 2-300 arası olmalı",
  "Start must be at least 1 minute from now": "Başlangıç en az 1 dakika sonra olmalı",
  "Create group": "Grubu oluştur",
  "Create a group": "Grup oluştur",
  "Sign in to create a group.": "Grup oluşturmak için giriş yap.",
  "What are you promising?": "Ne için söz veriyorsunuz?",
  "Title": "Başlık",
  "e.g. Study every day until finals": "Ör. Finallere kadar her gün ders",
  "Task (photos are checked against this)": "Görev (fotoğraf buna göre kontrol edilir)",
  "e.g. Play guitar for 30 minutes a day": "Ör. Her gün 30 dakika gitar çal",
  "Entry fee (USDC)": "Giriş ücreti (USDC)",
  "Member limit": "Kişi sınırı",
  "Days": "Gün sayısı",
  "Jokers (days you can skip)": "Joker (atlanabilir gün)",
  "Day length (demo)": "Bir gün kaç sürsün? (demo)",
  "Start": "Başlangıç",
  "Who can join?": "Kimler katılabilir?",
  "Anyone (listed on Explore)": "Herkes (Keşfet'te görünür)",
  "Invite link only (friends)": "Sadece davet linkiyle (arkadaş grubu)",
  "Post a photo on at least {required} of {days} days to win. Nobody can join after the start.":
    "{days} günün en az {required}'inde fotoğraf atanlar kazanır. Grup başladıktan sonra kimse katılamaz.",
  "Workout": "Spor",
  "Studying": "Ders çalışma",
  "Reading": "Kitap okuma",
  "Other": "Diğer",
  "Work out every day": "Her gün spor yap",
  "Study every day": "Her gün ders çalış",
  "Read every day": "Her gün kitap oku",

  // Group page
  "Loading group…": "Grup yükleniyor…",
  "Group not found": "Grup bulunamadı",
  "Entry fee": "Giriş ücreti",
  "Goal": "Hedef",
  "{a}/{b} days": "{a}/{b} gün",
  "Start:": "Başlangıç:",
  "{time} left": "{time} kaldı",
  "End:": "Bitiş:",
  "Payouts open {d} after the end (time for disputes and the moderator).":
    "Ödemeler bitişten {d} sonra açılır (itiraz ve moderatör süresi).",
  "Nobody has joined yet.": "Henüz kimse katılmadı.",
  "View the group on Solana Explorer": "Grubu Solana Explorer'da gör",
  "The group is full.": "Grup dolu.",
  "Enter the invite code": "Davet kodunu gir",
  "Sign in to join.": "Katılmak için giriş yap.",
  "Joining locks {amount} in the vault. Those who finish split the pot; if nobody finishes, everyone gets their money back.":
    "Katılınca {amount} kasaya kilitlenir. Görevi tamamlayanlar potu paylaşır; kimse tamamlamazsa herkes parasını geri alır.",
  "Invite code": "Davet kodu",
  "This wallet is the moderator and can't join groups. Switch to another account in Phantom to join.":
    "Bu cüzdan moderatör, gruplara katılamaz. Katılmak için Phantom'da başka bir hesaba geç.",
  "Your wallet doesn't have enough test USDC.": "Cüzdanında yeterli test USDC yok.",
  "You need a little devnet SOL for the fee.": "İşlem ücreti için biraz devnet SOL gerekiyor.",
  "Join · {amount}": "Katıl · {amount}",
  "Photos and disputes": "Fotoğraflar ve itiraz",
  "You're in ✓ Once the group starts, post your photo here every day.":
    "Bu gruptasın ✓ Grup başlayınca her gün buradan fotoğraf atacaksın.",
  "The challenge is over. The last photos can still be disputed; payouts open in {time}.":
    "Meydan okuma bitti. Son fotoğraflar için itiraz ve moderatör süresi sürüyor; ödemeler {time} sonra açılacak.",
  "Today's check-in is done ✓": "Bugünkü check-in tamam ✓",
  "Take today's photo": "Bugünün fotoğrafını çek",
  "Results": "Sonuçlar",
  "{n} kept their word. {amount} each.": "{n} kişi sözünü tuttu. Kişi başı {amount}.",
  "Winners:": "Kazananlar:",
  "Nobody reached the goal; everyone gets the entry fee ({amount}) back.":
    "Kimse hedefe ulaşmadı; herkes giriş ücretini ({amount}) geri alır.",
  "You claimed your share ✓": "Payını aldın ✓",
  "View the transaction on Solana Explorer": "İşlemi Solana Explorer'da gör",
  "You didn't reach the goal this time, so there's no payout for you.": "Bu sefer hedefe ulaşamadın; ödeme alamıyorsun.",
  "💰 Claim my share · {amount}": "💰 Payımı al · {amount}",
  "Invite": "Davet et",
  "It's only stored in this browser; share the link now.": "Sadece bu tarayıcıda saklı; linki şimdi paylaş.",
  "Copied ✓": "Kopyalandı ✓",
  "Copy link": "Linki kopyala",
  "Action URL copied ✓": "Action adresi kopyalandı ✓",
  "Copy Solana Action URL": "Solana Action adresini kopyala",
  "The invite link is also a Blink: it opens as a “Join” card in Blink-aware wallets and on X.":
    "Davet linki aynı zamanda bir Blink: Blink destekleyen cüzdanlarda ve X'te \"Katıl\" kartı olarak açılır.",

  // Check-in
  "The camera needs a secure (https) connection.": "Kamera için güvenli (https) bağlantı gerekiyor.",
  "Camera permission was denied. Allow camera access for this site in your browser settings.":
    "Kamera izni verilmedi. Tarayıcı ayarlarından bu siteye kamera izni ver.",
  "No camera found on this device.": "Bu cihazda kamera bulunamadı.",
  "Couldn't open the camera.": "Kamera açılamadı.",
  "Getting today's code…": "Günün kodu alınıyor…",
  "Couldn't get the code": "Kod alınamadı",
  "Your photo is saved. See you tomorrow with a new code.": "Fotoğrafın kaydedildi. Yarın yeni bir kodla görüşürüz.",
  "Day {n} · today's code": "{n}. gün · bugünün kodu",
  "Day ends in {time}": "Günün bitmesine {time}",
  "Flip camera": "Kamerayı çevir",
  "Take photo": "Fotoğraf çek",
  "Photos are taken live on this screen; no gallery uploads. Take it while doing the task: {task}.":
    "Fotoğraf bu ekrandan canlı çekilir; galeriden seçilemez. Görevi yaparken çek: {task}.",
  "Captured photo": "Çekilen fotoğraf",
  "Retake": "Tekrar çek",
  "Submit": "Gönder",
  "Checking your photo…": "Fotoğraf kontrol ediliyor…",
  "Approved ✓ Now approve the check-in in your wallet…": "Onaylandı ✓ Şimdi cüzdanında check-in işlemini onayla…",
  "Sign in to post a photo.": "Fotoğraf göndermek için giriş yap.",

  // Feed
  "Rejected by the moderator": "Moderatör reddetti",
  "Approved by the moderator": "Moderatör onayladı",
  "Under moderator review": "Moderatör incelemesinde",
  "Write your reason": "Gerekçeni yaz",
  "Why are you disputing? (e.g. wrong finger count, task not shown)":
    "Neden itiraz ediyorsun? (ör. parmak sayısı yanlış, görev görünmüyor)",
  "Flag": "İtiraz et",
  "Loading photos…": "Fotoğraflar yükleniyor…",
  "No photos open for disputes.": "İtiraz süresi açık fotoğraf yok.",
  "Member": "Üye",
  "{name}'s check-in photo": "{name} check-in fotoğrafı",
  "Couldn't load the photo": "Fotoğraf yüklenemedi",
  "Required pose:": "İstenen poz:",
  "{time} left to dispute": "İtiraz için {time}",
  "You flagged this.": "İtiraz ettin.",
  "Flag this photo": "Bu fotoğrafa itiraz et",
  "Photos": "Fotoğraflar",
  "If a photo breaks the rules, flag it with a reason. With enough flags it goes to the moderator, who decides.":
    "Kurala uymayan bir fotoğraf görürsen gerekçesiyle itiraz et. Yeterli itiraz gelirse fotoğraf moderatöre gider; kararı o verir.",
  "Sign in to see the photos.": "Fotoğrafları görmek için giriş yap.",

  // Review
  "Looks valid": "Geçerli görünüyor",
  "Looks invalid": "Geçersiz görünüyor",
  "Not sure": "Emin değil",
  "Disputed photo": "İtiraz edilen fotoğraf",
  "Reasons ({n} flags)": "İtiraz gerekçeleri ({n} itiraz)",
  "No reason given.": "Gerekçe yazılmamış.",
  "AI suggestion": "Yapay zekâ önerisi",
  "No suggestion available; decide from the photo and the reasons.":
    "Öneri alınamadı; fotoğrafa ve gerekçelere bakarak karar ver.",
  "This is only a suggestion. The decision is yours.": "Bu sadece bir öneri. Karar senin.",
  "{time} left to decide. Without a ruling the photo stays valid.":
    "Karar için {time}. Karar verilmezse fotoğraf geçerli sayılır.",
  "Waiting for approval…": "Onay bekleniyor…",
  "Valid": "Geçerli",
  "Invalid": "Geçersiz",
  "This page is only for the moderator wallet.": "Bu sayfa sadece moderatör cüzdanı içindir.",
  "Loading disputes (preparing AI suggestions)…": "İtirazlar yükleniyor (yapay zekâ önerileri hazırlanıyor)…",
  "No pending disputes. 🎉": "Bekleyen itiraz yok. 🎉",
  "Review": "İnceleme",
  "Sign in with the moderator wallet to see disputes.": "İtirazları görmek için moderatör cüzdanıyla giriş yap.",

  // Daily code
  "Hold your hand above your head": "Elini başının üstünde tut",
  "Hold your hand beside your face": "Elini yüzünün yanında tut",
  "Hold your hand at chest height": "Elini göğüs hizanda tut",
  "{position} and show {n} fingers": "{position} ve {n} parmak göster",
  "{position} and show 1 finger": "{position} ve 1 parmak göster",

  // Photo check
  "Photos of a screen aren't accepted; shoot the scene directly.": "Ekran fotoğrafı kabul edilmiyor; ortamı doğrudan çek.",
  "Printed or stock images aren't accepted.": "Basılı ya da hazır görsel kabul edilmiyor.",
  "The photo doesn't show the task: \"{task}\".": "Fotoğrafta görev görünmüyor: \"{task}\".",
  "Your hand and fingers aren't clearly visible.": "Elin ve parmakların net görünmüyor.",
  "Expected {expected} fingers, but the photo shows {seen}.": "{expected} parmak bekleniyordu, fotoğrafta {seen} görünüyor.",
  "Your hand isn't in the required position.": "Elin istenen yerde değil.",
  "The photo isn't clear enough; try again in better light.": "Fotoğraf yeterince net değil; daha iyi ışıkta tekrar dene.",
  "Approved": "Onaylandı",
  "This photo was already used.": "Bu fotoğraf daha önce kullanılmış.",

  // API errors
  "Invalid request": "Geçersiz istek",
  "Invalid wallet address": "Geçersiz cüzdan adresi",
  "Could not create a sign-in code": "Giriş kodu oluşturulamadı",
  "Could not verify sign-in": "Giriş doğrulanamadı",
  "The sign-in code expired, try again": "Giriş kodunun süresi doldu, tekrar dene",
  "Could not verify the signature": "İmza doğrulanamadı",
  "Not signed in": "Giriş yapılmadı",
  "The check-in isn't on-chain yet": "Check-in zincirde henüz görünmüyor",
  "The photo is too large": "Fotoğraf çok büyük",
  "The day changed, refresh the page": "Gün değişti, sayfayı yenile",
  "You already posted today's photo": "Bugünün fotoğrafını zaten gönderdin",
  "You've used all {n} attempts for today": "Bugün için {n} deneme hakkın doldu",
  "Could not read the photo": "Fotoğraf okunamadı",
  "The photo couldn't be checked right now, try again shortly": "Fotoğraf şu an kontrol edilemedi, biraz sonra tekrar dene",
  "Could not prepare the check-in, try again": "Check-in hazırlanamadı, tekrar dene",
  "Your balance is fine; no test funds needed for now": "Bakiyen yeterli, şimdilik test parası gerekmiyor",
  "Could not send test funds, try again shortly": "Test parası gönderilemedi, biraz sonra tekrar dene",
  "The reason must be 1-200 characters": "Gerekçe 1-200 karakter olmalı",
  "The flag isn't on-chain yet": "İtiraz zincirde henüz görünmüyor",
  "Could not save the reason": "Gerekçe kaydedilemedi",
  "Title must be 3-60 and task 3-200 characters": "Başlık 3-60, görev 3-200 karakter olmalı",
  "Invalid group number": "Geçersiz grup numarası",
  "This group already exists": "Bu grup zaten oluşturulmuş",
  "This group belongs to someone else": "Bu grup başka birine ait",
  "Could not load groups, try again shortly": "Gruplar okunamadı, biraz sonra tekrar dene",
  "Invalid group address": "Geçersiz grup adresi",
  "Could not load the feed, try again": "Akış okunamadı, tekrar dene",
  "Could not load the group, try again shortly": "Grup okunamadı, biraz sonra tekrar dene",
  "Could not get today's code, try again": "Günün kodu alınamadı, tekrar dene",
  "Use 3-20 characters: lowercase letters, digits and _": "3-20 karakter; küçük harf, rakam ve _ kullan",
  "This wallet already has a nickname": "Bu cüzdanın zaten bir takma adı var",
  "That nickname is taken": "Bu takma ad alınmış",
  "Could not load the profile": "Profil okunamadı",
  "This page is only for the moderator": "Bu sayfa sadece moderatör içindir",
  "Could not load disputes, try again": "İtirazlar okunamadı, tekrar dene",
  "You're not a member of this group": "Bu grubun üyesi değilsin",
  "The group hasn't started yet": "Grup henüz başlamadı",
  "Only group members can see the photos": "Fotoğrafları sadece grup üyeleri görebilir",
  "demo speed: 1 day = {d}": "demo hızı: bir gün {d}",
  "Full": "Dolu",
  "No spots left": "Yer kalmadı",
  "1 spot left": "1 kişilik yer kaldı",
  "{n} spots left": "{n} kişilik yer kaldı",
  "Joining closed · the challenge is on": "Katılım kapandı · meydan okuma sürüyor",
  "Search groups (e.g. running, reading)": "Grup ara (ör. koşu, kitap)",
  "Search groups": "Grup ara",
  "No groups match “{q}”.": "“{q}” ile eşleşen grup yok.",
  "Missing information": "Eksik bilgi",
  "Could not save the confirmation": "Onay kaydedilemedi",
  "Could not save the group details": "Grup bilgisi kaydedilemedi",
  "Could not save the nickname": "Takma ad kaydedilemedi",
  "The challenge is over": "Meydan okuma bitti",
};
