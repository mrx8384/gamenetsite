import { z } from "zod";
import { toEnglishDigits } from "@/lib/format";
import { parseMapLocation } from "@/lib/map-location";

/**
 * Editable site texts and contact info. One definition drives the admin forms,
 * server validation and defaults. Stored in site_settings under key `site.<group>`.
 */
export type FieldType = "text" | "textarea" | "url" | "phone" | "email" | "map";
export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  max: number;
  default: string;
  hint?: string;
}
export interface GroupDef {
  label: string;
  description: string;
  fields: FieldDef[];
}

export const SITE_GROUPS = {
  home: {
    label: "صفحهٔ اصلی",
    description: "متن‌های بخش‌های صفحهٔ اصلی.",
    fields: [
      { key: "heroEyebrow", label: "برچسب بالای تیتر اصلی", type: "text", max: 60, default: "از ۲۰۲۱ در کنار گیمرها" },
      { key: "heroTitle", label: "تیتر اصلی", type: "text", max: 80, default: "جایی برای بازی، رقابت و خرید" },
      { key: "heroSubtitle", label: "متن زیر تیتر اصلی", type: "textarea", max: 300, default: "فروشگاه محصولات گیمینگ، کاتالوگ بازی‌های PS4 و PS5، تورنومنت‌های FC و خدمات ویژهٔ همکاران — همه در اتم گیم کلاب." },
      { key: "shopTitle", label: "عنوان بخش فروشگاه", type: "text", max: 60, default: "فروشگاه اتم" },
      { key: "shopSubtitle", label: "توضیح بخش فروشگاه", type: "text", max: 200, default: "محصولات منتخب گیمینگ با قیمت شفاف و ارسال مطمئن." },
      { key: "catalogTitle", label: "عنوان بخش کاتالوگ", type: "text", max: 60, default: "کاتالوگ بازی‌ها" },
      { key: "catalogSubtitle", label: "توضیح بخش کاتالوگ", type: "text", max: 200, default: "ببینید چه بازی‌هایی در اتم آمادهٔ اجراست؛ جدا برای PS4 و PS5، با جست‌وجو و دسته‌بندی." },
      { key: "tournamentsBadge", label: "برچسب زرد بالای بخش تورنومنت", type: "text", max: 30, default: "", hint: "مثلاً «ثبت‌نام باز است» یا «به‌زودی». خالی = برچسب نمایش داده نمی‌شود." },
      { key: "tournamentsTitle", label: "عنوان بخش تورنومنت", type: "text", max: 60, default: "تورنومنت‌های FC" },
      { key: "tournamentsSubtitle", label: "توضیح بخش تورنومنت", type: "textarea", max: 300, default: "مسابقات FIFA و EA SPORTS FC با ثبت‌نام آنلاین، جدول مسابقات و اعلام نتایج." },
      { key: "tournamentsButton", label: "متن دکمهٔ بخش تورنومنت", type: "text", max: 40, default: "مشاهدهٔ تورنومنت‌ها" },
      { key: "partnersTitle", label: "عنوان بخش همکاران", type: "text", max: 60, default: "خدمات همکاران" },
      { key: "partnersSubtitle", label: "توضیح بخش همکاران", type: "text", max: 200, default: "برای گیم‌نت‌ها، فروشگاه‌ها و تیم‌های ای‌اسپورت: پنل اختصاصی و ابزارهای حرفه‌ای." },
      { key: "partner1Title", label: "ویژگی ۱ — عنوان", type: "text", max: 60, default: "پنل اختصاصی همکار" },
      { key: "partner1Body", label: "ویژگی ۱ — توضیح", type: "text", max: 160, default: "وضعیت درخواست، اشتراک و ابزارها در یک داشبورد." },
      { key: "partner2Title", label: "ویژگی ۲ — عنوان", type: "text", max: 60, default: "تست دسته (Gamepad Tester)" },
      { key: "partner2Body", label: "ویژگی ۲ — توضیح", type: "text", max: 160, default: "ابزار بررسی سلامت دسته‌ها برای همکاران دارای اشتراک فعال." },
      { key: "partner3Title", label: "ویژگی ۳ — عنوان", type: "text", max: 60, default: "همکاری در تورنومنت‌ها" },
      { key: "partner3Body", label: "ویژگی ۳ — توضیح", type: "text", max: 160, default: "میزبانی و برگزاری مسابقات با پشتیبانی اتم." },
      { key: "newsTitle", label: "عنوان بخش اخبار", type: "text", max: 60, default: "تازه‌ترین اخبار" },
      { key: "newsSubtitle", label: "توضیح بخش اخبار", type: "text", max: 200, default: "اخبار دنیای بازی و رویدادهای اتم." },
      { key: "aboutTitle", label: "عنوان بخش درباره ما", type: "text", max: 60, default: "دربارهٔ اتم گیم کلاب" },
      { key: "aboutBody", label: "متن کوتاه درباره ما", type: "textarea", max: 600, default: "اتم گیم کلاب از سال ۲۰۲۱ فعالیت خود را آغاز کرده است. هدف ما ساختن فضایی حرفه‌ای و صمیمی برای گیمرهاست؛ از تجربهٔ بازی و رقابت گرفته تا خرید مطمئن محصولات گیمینگ." },
    ],
  },
  contact: {
    label: "تماس و شبکه‌های اجتماعی",
    description: "در صفحهٔ تماس با ما و فوتر نمایش داده می‌شود. فیلدهای خالی نمایش داده نمی‌شوند.",
    fields: [
      { key: "phone", label: "تلفن", type: "phone", max: 20, default: "" },
      { key: "mobile", label: "موبایل / واتس‌اپ", type: "phone", max: 20, default: "" },
      { key: "email", label: "ایمیل", type: "email", max: 120, default: "" },
      { key: "address", label: "نشانی", type: "textarea", max: 300, default: "" },
      { key: "hours", label: "ساعات کاری", type: "text", max: 120, default: "", hint: "مثلاً شنبه تا پنجشنبه، ۱۰ تا ۲۲" },
      { key: "mapLocation", label: "موقعیت فروشگاه روی نقشه (گوگل‌مپ)", type: "map", max: 3000, default: "", hint: "در گوگل‌مپ روی فروشگاه بزنید ← Share ← «Embed a map» و کد HTML را اینجا بچسبانید (دقیق‌ترین). لینک کامل گوگل‌مپ یا مختصات مثل 35.7123, 51.4045 هم قبول است. لینک کوتاه maps.app.goo.gl فقط دکمهٔ مسیریابی می‌سازد، نه نقشه." },
      { key: "mapUrl", label: "لینک نقشهٔ دیگر (نشان یا بلد، اختیاری)", type: "url", max: 300, default: "", hint: "یک دکمهٔ مسیریابی دیگر کنار گوگل‌مپ و Waze نشان داده می‌شود." },
      { key: "instagram", label: "اینستاگرام", type: "url", max: 200, default: "", hint: "آدرس کامل، مثلاً https://instagram.com/..." },
      { key: "telegram", label: "تلگرام", type: "url", max: 200, default: "" },
      { key: "whatsapp", label: "واتس‌اپ", type: "url", max: 200, default: "" },
      { key: "eitaa", label: "ایتا", type: "url", max: 200, default: "" },
      { key: "bale", label: "بله", type: "url", max: 200, default: "" },
      { key: "aparat", label: "آپارات", type: "url", max: 200, default: "" },
      { key: "youtube", label: "یوتیوب", type: "url", max: 200, default: "" },
    ],
  },
  general: {
    label: "عمومی و فوتر",
    description: "توضیحات سایت (برای موتورهای جست‌وجو) و متن‌های فوتر.",
    fields: [
      { key: "homeTitle", label: "عنوان صفحهٔ اصلی در گوگل (سئو)", type: "text", max: 70, default: "اتم گیم کلاب | گیم‌نت، فروشگاه گیمینگ و تورنومنت FC", hint: "همان عنوانی که در نتایج گوگل و تب مرورگر دیده می‌شود؛ حدود ۵۰ تا ۶۰ حرف." },
      { key: "siteDescription", label: "توضیح سایت (سئو)", type: "textarea", max: 300, default: "اتم گیم کلاب؛ گیم‌نت و باشگاه گیمینگ با فروشگاه محصولات گیمینگ، کاتالوگ بازی‌های PS4 و PS5، تورنومنت‌های FC و خدمات ویژهٔ گیم‌نت‌های همکار.", hint: "توضیح کوتاه سایت در نتایج گوگل؛ حدود ۱۲۰ تا ۱۶۰ حرف." },
      { key: "footerDescription", label: "متن معرفی در فوتر", type: "textarea", max: 300, default: "باشگاه گیمینگ اتم؛ فروشگاه، کاتالوگ بازی‌ها، تورنومنت‌ها و خدمات همکاران." },
      { key: "footerSince", label: "متن سال تأسیس در فوتر", type: "text", max: 60, default: "فعالیت از سال ۲۰۲۱" },
      { key: "copyright", label: "متن حق نشر", type: "text", max: 120, default: "اتم گیم کلاب — تمامی حقوق محفوظ است." },
      { key: "enamadCode", label: "کد اینماد (دسترسی فنی)", type: "text", max: 20, default: "", hint: "فقط عدد، همان کدی که اینماد در مرحلهٔ «افزودن متاتگ» می‌دهد؛ متاتگ enamad خودکار در صفحه‌ها قرار می‌گیرد." },
    ],
  },
  tournaments: {
    label: "تورنومنت",
    description: "متن‌های صفحهٔ تورنومنت‌ها و تست دسته.",
    fields: [
      { key: "comingSoon", label: "پیام صفحهٔ تورنومنت", type: "text", max: 120, default: "بخش تورنومنت به‌زودی فعال می‌شود." },
      { key: "badge", label: "برچسب بازی‌ها", type: "text", max: 60, default: "FIFA · EA SPORTS FC" },
      { key: "gamepadTesterText", label: "متن صفحهٔ تست دسته", type: "textarea", max: 300, default: "تست کامل دسته‌های PS4، PS5 و Xbox در مرورگر: دکمه‌ها، تریگرها، آنالوگ‌ها، دریفت، دامنهٔ حرکت و لرزش — ویژهٔ همکاران دارای اشتراک فعال." },
      { key: "gamepadLockedText", label: "تست دسته — پیام برای کاربران بدون دسترسی", type: "textarea", max: 300, default: "این ابزار ویژهٔ همکاران تأییدشدهٔ اتم با اشتراک فعال است." },
      { key: "gamepadGrantedText", label: "تست دسته — پیام برای همکاران دارای اشتراک", type: "textarea", max: 300, default: "اشتراک شما فعال است. ابزار تست دسته به‌زودی در همین صفحه برای شما فعال می‌شود." },
    ],
  },
  partners: {
    label: "همکاران",
    description: "متن‌های صفحهٔ همکاران، فرم درخواست و پنل همکار.",
    fields: [
      { key: "pageTitle", label: "عنوان صفحهٔ همکاران", type: "text", max: 80, default: "همکاری با اتم" },
      { key: "pageIntro", label: "متن معرفی صفحهٔ همکاران", type: "textarea", max: 600, default: "گیم‌نت‌ها، فروشگاه‌ها و تیم‌های ای‌اسپورت می‌توانند با ثبت درخواست همکاری، پنل اختصاصی همکار و دسترسی به ابزارهای ویژهٔ اتم را دریافت کنند." },
      { key: "applyNote", label: "توضیح بالای فرم درخواست", type: "textarea", max: 400, default: "اطلاعات کسب‌وکار خود را کامل وارد کنید. درخواست شما پس از بررسی توسط تیم اتم تأیید می‌شود و نتیجه را در پنل همکار می‌بینید." },
      { key: "pendingText", label: "پیام درخواست در انتظار بررسی", type: "textarea", max: 300, default: "درخواست شما ثبت شد و در صف بررسی است. نتیجه در همین صفحه نمایش داده می‌شود." },
      { key: "plansTitle", label: "عنوان بخش اشتراک‌ها", type: "text", max: 80, default: "اشتراک‌های همکاران" },
      { key: "plansNote", label: "پیام غیرفعال بودن خرید اشتراک", type: "textarea", max: 300, default: "خرید اشتراک به‌زودی فعال می‌شود." },
    ],
  },
  organizations: {
    label: "سازمان‌های طرف قرارداد",
    description: "عنوان و توضیح بخش «سازمان‌های طرف قرارداد» در صفحهٔ اصلی (زیر «درباره اتم»).",
    fields: [
      { key: "title", label: "عنوان بخش", type: "text", max: 80, default: "سازمان‌های طرف قرارداد" },
      { key: "subtitle", label: "توضیح زیر عنوان", type: "text", max: 200, default: "سازمان‌ها و مجموعه‌هایی که با اتم گیم کلاب قرارداد همکاری دارند.", hint: "اگر خالی باشد نمایش داده نمی‌شود." },
    ],
  },
  park: {
    label: "شهربازی اتم گیم",
    description: "متن‌های صفحهٔ «شهربازی اتم گیم». عکس و توضیح هر بخش را در فهرست پایین همین صفحه عوض کنید.",
    fields: [
      { key: "title", label: "عنوان صفحه", type: "text", max: 80, default: "شهربازی اتم گیم" },
      { key: "subtitle", label: "جملهٔ زیر عنوان", type: "text", max: 160, default: "بازی، رقابت و سرگرمی برای همهٔ سنین — زیر یک سقف." },
      { key: "intro", label: "متن معرفی", type: "textarea", max: 1200, default: "در مجموعهٔ اتم گیم کلاب از گیم‌نت پلی‌استیشن تا ایرهاکی، فوت‌پول، میزهای FOOTBALLS، دنیای ماشین‌آلات راه‌سازی کنترلی و گوشهٔ گریم کودکان، برای هر سلیقه‌ای سرگرمی هست. قبل از آمدن می‌توانید کل مجموعه را در دنیای سه‌بعدی اتم بگردید." },
      { key: "sectionTitle", label: "عنوان بخش بازی‌ها", type: "text", max: 80, default: "بازی‌ها و بخش‌های مجموعه" },
      { key: "ctaTitle", label: "عنوان کادر پایین صفحه", type: "text", max: 80, default: "قبل از آمدن، مجموعه را سه‌بعدی ببینید" },
      { key: "ctaText", label: "متن کادر پایین صفحه", type: "textarea", max: 300, default: "با شخصیت پسر یا دختر اتم در فضای بازسازی‌شدهٔ مجموعه قدم بزنید، مینی‌گیم‌ها را امتحان کنید و امتیاز جمع کنید." },
    ],
  },
  booking: {
    label: "رزرو",
    description: "متن‌های صفحهٔ رزرو. شیفت‌ها، قیمت‌ها، روزهای تعطیل و نحوهٔ پرداخت در «مدیریت ← رزرو» تنظیم می‌شوند.",
    fields: [
      { key: "title", label: "عنوان صفحه", type: "text", max: 80, default: "رزرو اتم گیم کلاب" },
      { key: "subtitle", label: "جملهٔ زیر عنوان", type: "text", max: 200, default: "کل مجموعه را برای تولد، جشن یا دورهمی‌تان در یکی از شیفت‌ها رزرو کنید." },
      { key: "intro", label: "توضیح بالای فرم", type: "textarea", max: 1000, default: "روز و شیفت دلخواه را انتخاب کنید. بعد از ثبت، رزرو در «حساب کاربری ← رزروهای من» دیده می‌شود." },
      { key: "rules", label: "قوانین رزرو", type: "textarea", max: 2000, default: "", hint: "هر خط یک قانون؛ مثلاً شرایط لغو، ساعت حضور، تعداد نفرات." },
      { key: "successText", label: "پیام بعد از رزرو موفق", type: "textarea", max: 400, default: "رزرو شما ثبت شد. لطفاً سر وقت در مجموعه حاضر باشید؛ کد رزرو را هنگام ورود اعلام کنید." },
      { key: "emptyText", label: "پیام وقتی شیفتی تعریف نشده", type: "text", max: 200, default: "فعلاً شیفتی برای رزرو آنلاین تعریف نشده است؛ برای رزرو تماس بگیرید." },
    ],
  },
  gameRequest: {
    label: "لیست بازی (کاتالوگ)",
    description: "متن‌های انتخاب بازی در کاتالوگ و فرم ارسال برای پشتیبان. روشن/خاموش کردن این قابلیت در «نمایش بخش‌ها» است.",
    fields: [
      { key: "hint", label: "راهنمای بالای کاتالوگ", type: "text", max: 200, default: "بازی‌های دلخواهتان را با دکمهٔ «+» روی عکس انتخاب کنید و لیست را برای ما بفرستید." },
      { key: "buttonText", label: "متن دکمهٔ ارسال", type: "text", max: 40, default: "ارسال برای پشتیبان" },
      { key: "formTitle", label: "عنوان فرم", type: "text", max: 80, default: "ارسال لیست بازی برای پشتیبان" },
      { key: "formIntro", label: "توضیح فرم", type: "textarea", max: 400, default: "نام، شمارهٔ موبایل و نوع کنسول خود را وارد کنید تا همکاران ما برای نصب بازی‌ها با شما تماس بگیرند." },
      { key: "successText", label: "پیام بعد از ارسال", type: "textarea", max: 400, default: "لیست شما ارسال شد. همکاران ما به‌زودی با شما تماس می‌گیرند." },
    ],
  },
  authNotice: {
    label: "اطلاعیهٔ ورود و ثبت‌نام",
    description: "پیامی که بالای فرم‌های ورود، ثبت‌نام و بازیابی رمز نشان داده می‌شود؛ مثلاً وقتی ارسال پیامک یا ایمیل مشکل دارد. خالی = بدون اطلاعیه.",
    fields: [
      { key: "title", label: "عنوان اطلاعیه (اختیاری)", type: "text", max: 80, default: "", hint: "مثلاً «اختلال موقت در ارسال پیامک»" },
      { key: "register", label: "اطلاعیهٔ صفحهٔ ثبت‌نام", type: "textarea", max: 600, default: "", hint: "مثلاً: ارسال پیامک موقتاً مختل است؛ لطفاً با «ادامه با گوگل» یا ایمیل ثبت‌نام کنید." },
      { key: "login", label: "اطلاعیهٔ صفحهٔ ورود", type: "textarea", max: 600, default: "" },
      { key: "reset", label: "اطلاعیهٔ صفحهٔ بازیابی رمز", type: "textarea", max: 600, default: "" },
      { key: "tone", label: "رنگ اطلاعیه", type: "text", max: 10, default: "warning", hint: "warning (زرد، هشدار) یا info (آبی، اطلاع‌رسانی)" },
    ],
  },
  support: {
    label: "پشتیبانی آنلاین",
    description: "متن‌های پنجرهٔ چت پشتیبانی و شمارهٔ دریافت پیامک پیام‌های جدید.",
    fields: [
      { key: "title", label: "عنوان پنجرهٔ چت", type: "text", max: 60, default: "پشتیبانی آنلاین اتم" },
      { key: "welcome", label: "پیام خوش‌آمد", type: "textarea", max: 300, default: "سلام! سؤال یا مشکلتان را بنویسید؛ همکاران ما در اولین فرصت پاسخ می‌دهند." },
      { key: "hours", label: "ساعات پاسخ‌گویی", type: "text", max: 120, default: "", hint: "زیر عنوان چت نمایش داده می‌شود، مثلاً «پاسخ‌گویی: هر روز ۱۰ تا ۲۲»" },
      { key: "loginText", label: "پیام برای کاربران واردنشده", type: "textarea", max: 300, default: "برای گفت‌وگو با پشتیبانی، وارد حساب کاربری خود شوید یا ثبت‌نام کنید." },
      { key: "notifyMobile", label: "موبایل دریافت پیامک پیام‌های جدید", type: "phone", max: 20, default: "", hint: "مثلاً 09121234567 — اگر خالی باشد پیامک ارسال نمی‌شود." },
    ],
  },
} as const satisfies Record<string, GroupDef>;

export type SiteGroupKey = keyof typeof SITE_GROUPS;
export type SiteGroupValues<G extends SiteGroupKey> = { [K in (typeof SITE_GROUPS)[G]["fields"][number]["key"]]: string };

export function isSiteGroup(v: unknown): v is SiteGroupKey {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(SITE_GROUPS, v);
}

function fieldSchema(f: FieldDef) {
  const base = z.string().trim().max(f.max, `حداکثر ${f.max.toLocaleString("fa-IR")} کاراکتر`);
  switch (f.type) {
    case "url":
      return base.refine((v) => v === "" || /^https:\/\/[^\s<>"]+$/i.test(v), "آدرس باید با https:// شروع شود");
    case "map":
      return base.refine((v) => v === "" || parseMapLocation(v) !== null, "لینک گوگل‌مپ، کد Embed یا مختصات (مثل 35.7, 51.4) را وارد کنید.");
    case "email":
      return base.refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "ایمیل معتبر نیست");
    case "phone":
      return base
        .transform((v) => toEnglishDigits(v).replace(/[\s-]/g, ""))
        .pipe(z.string().regex(/^(\+?\d{4,15})?$/, "شمارهٔ تلفن معتبر نیست"));
    default:
      return base;
  }
}

/** Zod schema for one group; missing keys fall back to "" (cleared). */
export function groupSchema(group: SiteGroupKey) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of SITE_GROUPS[group].fields as readonly FieldDef[]) shape[f.key] = z.preprocess((v) => (v == null ? "" : v), fieldSchema(f));
  return z.object(shape);
}

export function groupDefaults<G extends SiteGroupKey>(group: G): SiteGroupValues<G> {
  return Object.fromEntries((SITE_GROUPS[group].fields as readonly FieldDef[]).map((f) => [f.key, f.default])) as SiteGroupValues<G>;
}
