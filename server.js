"use strict";

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const { Pool } = require("pg");

const app = express();
const server = http.createServer(app);

/* =========================================================
   CONFIG
========================================================= */

const PORT = Number(process.env.PORT) || 10000;

const JWT_SECRET =
    process.env.JWT_SECRET ||
    "M4_CHAT_CHANGE_THIS_SECRET_2026";

const ADMIN_PASSWORD =
    process.env.ADMIN_PASSWORD ||
    "M4_Admin@2026#Vip";

const PUBLIC_DIR = path.join(__dirname, "public");
const DATABASE_URL = process.env.DATABASE_URL || "";

const STORY_TTL_MS = 24 * 60 * 60 * 1000;
const VALID_REACTIONS = ["like", "heart", "haha", "wow", "sad", "angry"];
const VALID_GROUP_ROLES = ["member", "moderator", "admin"];

const VALID_NITRO_TIERS = {
    none:  { label: "Free",        pricePerMonth: 0,      defaultMonths: 0 },
    basic: { label: "Nitro Basic", pricePerMonth: 29000,  defaultMonths: 1 },
    boost: { label: "Nitro Boost", pricePerMonth: 79000,  defaultMonths: 12 },
    ultra: { label: "Nitro Max",   pricePerMonth: 149000, defaultMonths: 72 }
};

const PRESET_AVATAR_FRAMES = [
    "none",
    "discord_nitro",
    "cyber_pulse",
    "solar_flare",
    "matrix_orbit",
    "void_lightning"
];

const VALID_BADGES = [
    "verified",
    "ceo",
    "scam",
    "ff",
    "v_badge",
    "cr7",
    "csharp",
    "paypal",
    "tiktok",
    "vip"
];

const LANGUAGES_100 = [
    { code: "vi", name: "Tiếng Việt", englishName: "Vietnamese", country: "Vietnam", countryCode: "VN", flag: "🇻🇳", dir: "ltr" },
    { code: "en", name: "English", englishName: "English", country: "United States", countryCode: "US", flag: "🇺🇸", dir: "ltr" },
    { code: "en-GB", name: "English (UK)", englishName: "English (UK)", country: "United Kingdom", countryCode: "GB", flag: "🇬🇧", dir: "ltr" },
    { code: "zh-CN", name: "简体中文", englishName: "Chinese (Simplified)", country: "China", countryCode: "CN", flag: "🇨🇳", dir: "ltr" },
    { code: "zh-TW", name: "繁體中文", englishName: "Chinese (Traditional)", country: "Taiwan", countryCode: "TW", flag: "🇹🇼", dir: "ltr" },
    { code: "ja", name: "日本語", englishName: "Japanese", country: "Japan", countryCode: "JP", flag: "🇯🇵", dir: "ltr" },
    { code: "ko", name: "한국어", englishName: "Korean", country: "South Korea", countryCode: "KR", flag: "🇰🇷", dir: "ltr" },
    { code: "fr", name: "Français", englishName: "French", country: "France", countryCode: "FR", flag: "🇫🇷", dir: "ltr" },
    { code: "de", name: "Deutsch", englishName: "German", country: "Germany", countryCode: "DE", flag: "🇩🇪", dir: "ltr" },
    { code: "es", name: "Español", englishName: "Spanish", country: "Spain", countryCode: "ES", flag: "🇪🇸", dir: "ltr" },
    { code: "pt", name: "Português", englishName: "Portuguese", country: "Portugal", countryCode: "PT", flag: "🇵🇹", dir: "ltr" },
    { code: "pt-BR", name: "Português (Brasil)", englishName: "Portuguese (Brazil)", country: "Brazil", countryCode: "BR", flag: "🇧🇷", dir: "ltr" },
    { code: "ru", name: "Русский", englishName: "Russian", country: "Russia", countryCode: "RU", flag: "🇷🇺", dir: "ltr" },
    { code: "ar", name: "العربية", englishName: "Arabic", country: "Saudi Arabia", countryCode: "SA", flag: "🇸🇦", dir: "rtl" },
    { code: "hi", name: "हिन्दी", englishName: "Hindi", country: "India", countryCode: "IN", flag: "🇮🇳", dir: "ltr" },
    { code: "th", name: "ไทย", englishName: "Thai", country: "Thailand", countryCode: "TH", flag: "🇹🇭", dir: "ltr" },
    { code: "id", name: "Bahasa Indonesia", englishName: "Indonesian", country: "Indonesia", countryCode: "ID", flag: "🇮🇩", dir: "ltr" },
    { code: "ms", name: "Bahasa Melayu", englishName: "Malay", country: "Malaysia", countryCode: "MY", flag: "🇲🇾", dir: "ltr" },
    { code: "tl", name: "Filipino", englishName: "Filipino", country: "Philippines", countryCode: "PH", flag: "🇵🇭", dir: "ltr" },
    { code: "it", name: "Italiano", englishName: "Italian", country: "Italy", countryCode: "IT", flag: "🇮🇹", dir: "ltr" },
    { code: "nl", name: "Nederlands", englishName: "Dutch", country: "Netherlands", countryCode: "NL", flag: "🇳🇱", dir: "ltr" },
    { code: "pl", name: "Polski", englishName: "Polish", country: "Poland", countryCode: "PL", flag: "🇵🇱", dir: "ltr" },
    { code: "tr", name: "Türkçe", englishName: "Turkish", country: "Turkey", countryCode: "TR", flag: "🇹🇷", dir: "ltr" },
    { code: "uk", name: "Українська", englishName: "Ukrainian", country: "Ukraine", countryCode: "UA", flag: "🇺🇦", dir: "ltr" },
    { code: "sv", name: "Svenska", englishName: "Swedish", country: "Sweden", countryCode: "SE", flag: "🇸🇪", dir: "ltr" },
    { code: "no", name: "Norsk", englishName: "Norwegian", country: "Norway", countryCode: "NO", flag: "🇳🇴", dir: "ltr" },
    { code: "da", name: "Dansk", englishName: "Danish", country: "Denmark", countryCode: "DK", flag: "🇩🇰", dir: "ltr" },
    { code: "fi", name: "Suomi", englishName: "Finnish", country: "Finland", countryCode: "FI", flag: "🇫🇮", dir: "ltr" },
    { code: "cs", name: "Čeština", englishName: "Czech", country: "Czechia", countryCode: "CZ", flag: "🇨🇿", dir: "ltr" },
    { code: "el", name: "Ελληνικά", englishName: "Greek", country: "Greece", countryCode: "GR", flag: "🇬🇷", dir: "ltr" },
    { code: "he", name: "עברית", englishName: "Hebrew", country: "Israel", countryCode: "IL", flag: "🇮🇱", dir: "rtl" },
    { code: "ro", name: "Română", englishName: "Romanian", country: "Romania", countryCode: "RO", flag: "🇷🇴", dir: "ltr" },
    { code: "hu", name: "Magyar", englishName: "Hungarian", country: "Hungary", countryCode: "HU", flag: "🇭🇺", dir: "ltr" },
    { code: "bg", name: "Български", englishName: "Bulgarian", country: "Bulgaria", countryCode: "BG", flag: "🇧🇬", dir: "ltr" },
    { code: "hr", name: "Hrvatski", englishName: "Croatian", country: "Croatia", countryCode: "HR", flag: "🇭🇷", dir: "ltr" },
    { code: "sk", name: "Slovenčina", englishName: "Slovak", country: "Slovakia", countryCode: "SK", flag: "🇸🇰", dir: "ltr" },
    { code: "sl", name: "Slovenščina", englishName: "Slovenian", country: "Slovenia", countryCode: "SI", flag: "🇸🇮", dir: "ltr" },
    { code: "sr", name: "Српски", englishName: "Serbian", country: "Serbia", countryCode: "RS", flag: "🇷🇸", dir: "ltr" },
    { code: "lt", name: "Lietuvių", englishName: "Lithuanian", country: "Lithuania", countryCode: "LT", flag: "🇱🇹", dir: "ltr" },
    { code: "lv", name: "Latviešu", englishName: "Latvian", country: "Latvia", countryCode: "LV", flag: "🇱🇻", dir: "ltr" },
    { code: "et", name: "Eesti", englishName: "Estonian", country: "Estonia", countryCode: "EE", flag: "🇪🇪", dir: "ltr" },
    { code: "is", name: "Íslenska", englishName: "Icelandic", country: "Iceland", countryCode: "IS", flag: "🇮🇸", dir: "ltr" },
    { code: "ga", name: "Gaeilge", englishName: "Irish", country: "Ireland", countryCode: "IE", flag: "🇮🇪", dir: "ltr" },
    { code: "mt", name: "Malti", englishName: "Maltese", country: "Malta", countryCode: "MT", flag: "🇲🇹", dir: "ltr" },
    { code: "sq", name: "Shqip", englishName: "Albanian", country: "Albania", countryCode: "AL", flag: "🇦🇱", dir: "ltr" },
    { code: "mk", name: "Македонски", englishName: "Macedonian", country: "North Macedonia", countryCode: "MK", flag: "🇲🇰", dir: "ltr" },
    { code: "bs", name: "Bosanski", englishName: "Bosnian", country: "Bosnia and Herzegovina", countryCode: "BA", flag: "🇧🇦", dir: "ltr" },
    { code: "ka", name: "ქართული", englishName: "Georgian", country: "Georgia", countryCode: "GE", flag: "🇬🇪", dir: "ltr" },
    { code: "hy", name: "Հայերեն", englishName: "Armenian", country: "Armenia", countryCode: "AM", flag: "🇦🇲", dir: "ltr" },
    { code: "az", name: "Azərbaycan", englishName: "Azerbaijani", country: "Azerbaijan", countryCode: "AZ", flag: "🇦🇿", dir: "ltr" },
    { code: "kk", name: "Қазақша", englishName: "Kazakh", country: "Kazakhstan", countryCode: "KZ", flag: "🇰🇿", dir: "ltr" },
    { code: "uz", name: "Oʻzbekcha", englishName: "Uzbek", country: "Uzbekistan", countryCode: "UZ", flag: "🇺🇿", dir: "ltr" },
    { code: "ky", name: "Кыргызча", englishName: "Kyrgyz", country: "Kyrgyzstan", countryCode: "KG", flag: "🇰🇬", dir: "ltr" },
    { code: "tg", name: "Тоҷикӣ", englishName: "Tajik", country: "Tajikistan", countryCode: "TJ", flag: "🇹🇯", dir: "ltr" },
    { code: "tk", name: "Türkmençe", englishName: "Turkmen", country: "Turkmenistan", countryCode: "TM", flag: "🇹🇲", dir: "ltr" },
    { code: "mn", name: "Монгол", englishName: "Mongolian", country: "Mongolia", countryCode: "MN", flag: "🇲🇳", dir: "ltr" },
    { code: "ne", name: "नेपाली", englishName: "Nepali", country: "Nepal", countryCode: "NP", flag: "🇳🇵", dir: "ltr" },
    { code: "si", name: "සිංහල", englishName: "Sinhala", country: "Sri Lanka", countryCode: "LK", flag: "🇱🇰", dir: "ltr" },
    { code: "bn", name: "বাংলা", englishName: "Bengali", country: "Bangladesh", countryCode: "BD", flag: "🇧🇩", dir: "ltr" },
    { code: "pa", name: "ਪੰਜਾਬੀ", englishName: "Punjabi", country: "Pakistan", countryCode: "PK", flag: "🇵🇰", dir: "ltr" },
    { code: "ur", name: "اردو", englishName: "Urdu", country: "Pakistan", countryCode: "PK", flag: "🇵🇰", dir: "rtl" },
    { code: "fa", name: "فارسی", englishName: "Persian", country: "Iran", countryCode: "IR", flag: "🇮🇷", dir: "rtl" },
    { code: "ps", name: "پښتو", englishName: "Pashto", country: "Afghanistan", countryCode: "AF", flag: "🇦🇫", dir: "rtl" },
    { code: "ta", name: "தமிழ்", englishName: "Tamil", country: "Singapore", countryCode: "SG", flag: "🇸🇬", dir: "ltr" },
    { code: "my", name: "မြန်မာ", englishName: "Burmese", country: "Myanmar", countryCode: "MM", flag: "🇲🇲", dir: "ltr" },
    { code: "km", name: "ខ្មែរ", englishName: "Khmer", country: "Cambodia", countryCode: "KH", flag: "🇰🇭", dir: "ltr" },
    { code: "lo", name: "ລາວ", englishName: "Lao", country: "Laos", countryCode: "LA", flag: "🇱🇦", dir: "ltr" },
    { code: "sw", name: "Kiswahili", englishName: "Swahili", country: "Kenya", countryCode: "KE", flag: "🇰🇪", dir: "ltr" },
    { code: "am", name: "አማርኛ", englishName: "Amharic", country: "Ethiopia", countryCode: "ET", flag: "🇪🇹", dir: "ltr" },
    { code: "so", name: "Soomaali", englishName: "Somali", country: "Somalia", countryCode: "SO", flag: "🇸🇴", dir: "ltr" },
    { code: "yo", name: "Yorùbá", englishName: "Yoruba", country: "Nigeria", countryCode: "NG", flag: "🇳🇬", dir: "ltr" },
    { code: "ha", name: "Hausa", englishName: "Hausa", country: "Niger", countryCode: "NE", flag: "🇳🇪", dir: "ltr" },
    { code: "zu", name: "isiZulu", englishName: "Zulu", country: "South Africa", countryCode: "ZA", flag: "🇿🇦", dir: "ltr" },
    { code: "af", name: "Afrikaans", englishName: "Afrikaans", country: "Namibia", countryCode: "NA", flag: "🇳🇦", dir: "ltr" },
    { code: "mg", name: "Malagasy", englishName: "Malagasy", country: "Madagascar", countryCode: "MG", flag: "🇲🇬", dir: "ltr" },
    { code: "rw", name: "Kinyarwanda", englishName: "Kinyarwanda", country: "Rwanda", countryCode: "RW", flag: "🇷🇼", dir: "ltr" },
    { code: "sn", name: "chiShona", englishName: "Shona", country: "Zimbabwe", countryCode: "ZW", flag: "🇿🇼", dir: "ltr" },
    { code: "be", name: "Беларуская", englishName: "Belarusian", country: "Belarus", countryCode: "BY", flag: "🇧🇾", dir: "ltr" },
    { code: "ca", name: "Català", englishName: "Catalan", country: "Andorra", countryCode: "AD", flag: "🇦🇩", dir: "ltr" },
    { code: "lb", name: "Lëtzebuergesch", englishName: "Luxembourgish", country: "Luxembourg", countryCode: "LU", flag: "🇱🇺", dir: "ltr" },
    { code: "mi", name: "Te Reo Māori", englishName: "Maori", country: "New Zealand", countryCode: "NZ", flag: "🇳🇿", dir: "ltr" },
    { code: "sm", name: "Gagana Samoa", englishName: "Samoan", country: "Samoa", countryCode: "WS", flag: "🇼🇸", dir: "ltr" },
    { code: "fj", name: "Vosa Vakaviti", englishName: "Fijian", country: "Fiji", countryCode: "FJ", flag: "🇫🇯", dir: "ltr" },
    { code: "to", name: "Lea Fakatonga", englishName: "Tongan", country: "Tonga", countryCode: "TO", flag: "🇹🇴", dir: "ltr" },
    { code: "ht", name: "Kreyòl Ayisyen", englishName: "Haitian Creole", country: "Haiti", countryCode: "HT", flag: "🇭🇹", dir: "ltr" },
    { code: "qu", name: "Runasimi", englishName: "Quechua", country: "Peru", countryCode: "PE", flag: "🇵🇪", dir: "ltr" },
    { code: "gn", name: "Avañe'ẽ", englishName: "Guarani", country: "Paraguay", countryCode: "PY", flag: "🇵🇾", dir: "ltr" },
    { code: "es-MX", name: "Español (México)", englishName: "Spanish (Mexico)", country: "Mexico", countryCode: "MX", flag: "🇲🇽", dir: "ltr" },
    { code: "es-AR", name: "Español (Argentina)", englishName: "Spanish (Argentina)", country: "Argentina", countryCode: "AR", flag: "🇦🇷", dir: "ltr" },
    { code: "es-CO", name: "Español (Colombia)", englishName: "Spanish (Colombia)", country: "Colombia", countryCode: "CO", flag: "🇨🇴", dir: "ltr" },
    { code: "fr-CA", name: "Français (Canada)", englishName: "French (Canada)", country: "Canada", countryCode: "CA", flag: "🇨🇦", dir: "ltr" },
    { code: "de-CH", name: "Deutsch (Schweiz)", englishName: "German (Switzerland)", country: "Switzerland", countryCode: "CH", flag: "🇨🇭", dir: "ltr" },
    { code: "de-AT", name: "Deutsch (Österreich)", englishName: "German (Austria)", country: "Austria", countryCode: "AT", flag: "🇦🇹", dir: "ltr" },
    { code: "fr-BE", name: "Français (Belgique)", englishName: "French (Belgium)", country: "Belgium", countryCode: "BE", flag: "🇧🇪", dir: "ltr" },
    { code: "ar-EG", name: "العربية (مصر)", englishName: "Arabic (Egypt)", country: "Egypt", countryCode: "EG", flag: "🇪🇬", dir: "rtl" },
    { code: "ar-AE", name: "العربية (الإمارات)", englishName: "Arabic (UAE)", country: "United Arab Emirates", countryCode: "AE", flag: "🇦🇪", dir: "rtl" },
    { code: "ar-MA", name: "العربية (المغرب)", englishName: "Arabic (Morocco)", country: "Morocco", countryCode: "MA", flag: "🇲🇦", dir: "rtl" },
    { code: "en-AU", name: "English (Australia)", englishName: "English (Australia)", country: "Australia", countryCode: "AU", flag: "🇦🇺", dir: "ltr" },
    { code: "zh-HK", name: "粵語 (香港)", englishName: "Cantonese (Hong Kong)", country: "Hong Kong", countryCode: "HK", flag: "🇭🇰", dir: "ltr" },
    { code: "dz", name: "རྫོང་ཁ", englishName: "Dzongkha", country: "Bhutan", countryCode: "BT", flag: "🇧🇹", dir: "ltr" }
].map(item => ({
    ...item,
    flagUrl: `https://flagcdn.com/w80/${item.countryCode.toLowerCase()}.png`
}));

const VALID_LANGUAGE_CODES = new Set(LANGUAGES_100.map(l => l.code));

function normalizeLanguage(value) {
    if (typeof value !== "string") return "vi";
    const trimmed = value.trim();
    if (VALID_LANGUAGE_CODES.has(trimmed)) return trimmed;
    const lower = trimmed.toLowerCase();
    const matched = LANGUAGES_100.find(
        l => l.code.toLowerCase() === lower
    );
    return matched ? matched.code : "vi";
}


function parseUserBadges(rawBadges, verifiedFlag = false) {
    let arr = [];
    if (Array.isArray(rawBadges)) {
        arr = rawBadges;
    } else if (typeof rawBadges === "string" && rawBadges.trim()) {
        try {
            const parsed = JSON.parse(rawBadges);
            if (Array.isArray(parsed)) arr = parsed;
        } catch {}
    }

    const set = new Set();
    for (const item of arr) {
        const key = String(item || "").trim().toLowerCase();
        if (VALID_BADGES.includes(key)) {
            set.add(key);
        }
    }

    if (verifiedFlag) {
        set.add("verified");
    }

    return VALID_BADGES.filter(id => set.has(id));
}

if (!DATABASE_URL) {
    console.error("[ERROR] DATABASE_URL NOT FOUND");
}

const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: DATABASE_URL
        ? { rejectUnauthorized: false }
        : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
});

pool.on("error", error => {
    console.error("[POSTGRES]", error);
});

const io = new Server(server, {
    cors: {
        origin: true,
        credentials: true,
        methods: ["GET", "POST"]
    },
    maxHttpBufferSize: 100 * 1024 * 1024
});

/* =========================================================
   EXPRESS
========================================================= */

app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({
    extended: true,
    limit: "100mb"
}));
app.use(cookieParser());

const ALLOWED_ORIGINS = [
    "https://m4chatxyz.web.app",
    "https://m4chatxyz.firebaseapp.com"
];

app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (ALLOWED_ORIGINS.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token");
    }
    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }
    next();
});
app.use(express.static(PUBLIC_DIR));

/* =========================================================
   HELPERS
========================================================= */

function now() {
    return Date.now();
}

function createID() {
    return Date.now().toString(36) +
        "-" +
        crypto.randomBytes(8).toString("hex");
}

function cleanUsername(value) {
    if (typeof value !== "string") return "";

    return value
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 30);
}

function normalizeUsername(value) {
    return cleanUsername(value).toLowerCase();
}

function validUsername(value) {
    return /^[A-Za-z0-9_]{3,20}$/.test(value);
}

function cleanText(value, max = 1000) {
    if (typeof value !== "string") return "";
    return value.trim().slice(0, max);
}

function sanitizeImageInput(value) {
    if (typeof value !== "string") return "";
    const v = value.trim();
    if (!v) return "";
    if (/^data:image\//i.test(v)) {
        return v.replace(/\s+/g, "");
    }
    return v;
}

function validImage(value, max = 35 * 1024 * 1024) {
    if (typeof value !== "string") return false;
    const v = sanitizeImageInput(value);
    if (!v || v.length > max) return false;
    if (/^blob:/i.test(v)) return false;
    if (/^data:image\/[a-z0-9.+-]+(?:;[^,]+)?;base64,[A-Za-z0-9+/=]+$/i.test(v)) return true;
    if (/^data:image\/[a-z0-9.+-]+(?:;[^,]+)?;base64,/i.test(v)) return true;
    if (/^https?:\/\/.{5,2000}$/i.test(v)) return true;
    if (/^\/(?!\/)[A-Za-z0-9_./-]{2,500}$/.test(v)) return true;
    return false;
}

function validVideo(value, max = 70 * 1024 * 1024) {
    return (
        typeof value === "string" &&
        value.length > 0 &&
        value.length <= max &&
        /^data:video\/[a-z0-9.+-]+(?:;[^,]+)?;base64,/i.test(value)
    );
}

function isValidPrivacy(value) {
    return ["public", "private", "friends"].includes(value);
}

function isValidAvatarFrame(value) {
    if (typeof value !== "string") return false;
    const v = value.trim();
    if (PRESET_AVATAR_FRAMES.includes(v)) return true;
    if (/^https?:\/\/.{5,500}$/i.test(v)) return true;
    return validImage(v, 5 * 1024 * 1024);
}

function resolveNitroState(nitroTier, nitroExpiresAt, avatarFrame, nitroMonths) {
    const exp = Number(nitroExpiresAt) || 0;
    const isExpired = exp > 0 && exp < now();
    const rawTier = String(nitroTier || "none").toLowerCase();
    const normalizedTier = rawTier === "max" ? "ultra" : rawTier;
    const activeTier = isExpired
        ? "none"
        : (VALID_NITRO_TIERS[normalizedTier] ? normalizedTier : "none");
    const activeFrame = activeTier === "none" ? "none" : (avatarFrame || "none");

    let months = 0;
    if (activeTier !== "none") {
        const storedMonths = Number(nitroMonths) || 0;
        if (activeTier === "ultra") {
            months = Math.max(storedMonths, 72);
        } else if (storedMonths > 0) {
            months = storedMonths;
        } else if (activeTier === "boost") {
            months = 12;
        } else {
            months = 1;
        }
    }

    return {
        nitroTier: activeTier,
        nitroMonths: months,
        nitroExpiresAt: isExpired ? 0 : exp,
        avatarFrame: activeFrame
    };
}

function emptyReactionCounts() {
    return {
        like: 0,
        heart: 0,
        haha: 0,
        wow: 0,
        sad: 0,
        angry: 0
    };
}

/* =========================================================
   DATABASE INIT (GIỮ NGUYÊN DỮ LIỆU CŨ + MIGRATE CỘT MỚI)
========================================================= */

async function initDatabase() {

    console.log("[POSTGRES] Initializing...");

    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            username_key VARCHAR(30) PRIMARY KEY,
            username VARCHAR(30) NOT NULL,
            password_hash TEXT NOT NULL,
            avatar TEXT DEFAULT '',
            created_at BIGINT NOT NULL,
            last_login BIGINT DEFAULT NULL
        )
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT ''
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS cover TEXT DEFAULT ''
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT FALSE
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS badges TEXT DEFAULT '[]'
    `);

    await pool.query(`
        UPDATE users
        SET badges = '["verified"]'
        WHERE COALESCE(verified, FALSE) = TRUE
          AND (badges IS NULL OR badges = '' OR badges = '[]')
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS balance BIGINT DEFAULT 0
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS nitro_tier VARCHAR(30) DEFAULT 'none'
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS nitro_months INTEGER DEFAULT 0
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS nitro_expires_at BIGINT DEFAULT 0
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS avatar_frame TEXT DEFAULT 'none'
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS banned BOOLEAN DEFAULT FALSE
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS ban_reason TEXT DEFAULT ''
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS banned_at BIGINT DEFAULT 0
    `);

    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS language VARCHAR(20) DEFAULT 'vi'
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS user_avatars (
            username_key VARCHAR(30) PRIMARY KEY,
            mime_type VARCHAR(50) NOT NULL DEFAULT 'image/jpeg',
            data_url TEXT NOT NULL,
            updated_at BIGINT NOT NULL
        )
    `);

    try {
        const legacyAvatars = await pool.query(`
            SELECT username_key, username, avatar
            FROM users
            WHERE avatar LIKE 'data:image/%'
        `);
        for (const row of legacyAvatars.rows) {
            const dataUrl = String(row.avatar || "").trim();
            const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
            if (!mimeMatch) continue;
            const mimeType = mimeMatch[1].toLowerCase();
            const ts = Date.now();
            await pool.query(`
                INSERT INTO user_avatars (username_key, mime_type, data_url, updated_at)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (username_key) DO UPDATE
                SET mime_type = EXCLUDED.mime_type,
                    data_url = EXCLUDED.data_url,
                    updated_at = EXCLUDED.updated_at
            `, [row.username_key, mimeType, dataUrl, ts]);
            const publicUrl = `/api/avatar/${encodeURIComponent(row.username)}?v=${ts}`;
            await pool.query(`UPDATE users SET avatar = $1 WHERE username_key = $2`, [publicUrl, row.username_key]);
            await syncUserAvatarInBackground(row.username_key, publicUrl);
        }
    } catch (migrateErr) {
        console.error("[AVATAR MIGRATE]", migrateErr);
    }

    await pool.query(`
        CREATE TABLE IF NOT EXISTS call_notifications (
            id VARCHAR(150) PRIMARY KEY,
            call_id VARCHAR(150) NOT NULL,
            from_key VARCHAR(30) NOT NULL,
            from_username VARCHAR(30) NOT NULL,
            from_avatar TEXT DEFAULT '',
            to_key VARCHAR(30) NOT NULL,
            to_username VARCHAR(30) NOT NULL,
            call_type VARCHAR(20) DEFAULT 'audio',
            status VARCHAR(30) NOT NULL DEFAULT 'missed',
            is_read BOOLEAN DEFAULT FALSE,
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_call_notifications_to
        ON call_notifications(to_key, is_read, created_at DESC)
    `);

    await pool.query(`
        UPDATE users
        SET nitro_months = 72
        WHERE nitro_tier IN ('ultra', 'max') AND COALESCE(nitro_months, 0) < 72
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS wallet_transactions (
            id VARCHAR(150) PRIMARY KEY,
            from_key VARCHAR(30) DEFAULT 'system',
            from_username VARCHAR(30) DEFAULT 'SYSTEM',
            to_key VARCHAR(30) NOT NULL,
            to_username VARCHAR(30) NOT NULL,
            tx_type VARCHAR(30) NOT NULL,
            amount BIGINT DEFAULT 0,
            nitro_tier VARCHAR(30) DEFAULT '',
            note TEXT DEFAULT '',
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_wallet_tx_user
        ON wallet_transactions(to_key, from_key, created_at DESC)
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS messages (
            id VARCHAR(150) PRIMARY KEY,
            conversation_key VARCHAR(100) NOT NULL,
            sender_key VARCHAR(30) NOT NULL,
            sender_username VARCHAR(30) NOT NULL,
            sender_avatar TEXT DEFAULT '',
            receiver_key VARCHAR(30) NOT NULL,
            text TEXT DEFAULT '',
            image TEXT DEFAULT '',
            message_time BIGINT NOT NULL,
            reply_username VARCHAR(30) DEFAULT '',
            reply_text TEXT DEFAULT ''
        )
    `);

    await pool.query(`
        ALTER TABLE messages
        ADD COLUMN IF NOT EXISTS shared_post TEXT DEFAULT ''
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_messages_conversation
        ON messages(conversation_key, message_time)
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS friend_requests (
            id VARCHAR(150) PRIMARY KEY,
            from_key VARCHAR(30) NOT NULL,
            to_key VARCHAR(30) NOT NULL,
            from_username VARCHAR(30) NOT NULL,
            to_username VARCHAR(30) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'pending',
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_friend_requests_to
        ON friend_requests(to_key, status)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_friend_requests_from
        ON friend_requests(from_key, status)
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS friendships (
            id VARCHAR(150) PRIMARY KEY,
            user_a VARCHAR(30) NOT NULL,
            user_b VARCHAR(30) NOT NULL,
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_friendships_a
        ON friendships(user_a)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_friendships_b
        ON friendships(user_b)
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS posts (
            id VARCHAR(150) PRIMARY KEY,
            author_key VARCHAR(30) NOT NULL,
            author_username VARCHAR(30) NOT NULL,
            author_avatar TEXT DEFAULT '',
            content TEXT DEFAULT '',
            image TEXT DEFAULT '',
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        ALTER TABLE posts
        ADD COLUMN IF NOT EXISTS video TEXT DEFAULT ''
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_posts_created
        ON posts(created_at DESC)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_posts_author
        ON posts(author_key, created_at DESC)
    `);

    /* SOCIAL GROUPS */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS social_groups (
            id VARCHAR(150) PRIMARY KEY,
            name VARCHAR(80) NOT NULL,
            description TEXT DEFAULT '',
            avatar TEXT DEFAULT '',
            cover TEXT DEFAULT '',
            owner_key VARCHAR(30) NOT NULL,
            owner_username VARCHAR(30) NOT NULL,
            privacy VARCHAR(20) NOT NULL DEFAULT 'public',
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_social_groups_created
        ON social_groups(created_at DESC)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_social_groups_owner
        ON social_groups(owner_key)
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS group_members (
            id VARCHAR(150) PRIMARY KEY,
            group_id VARCHAR(150) NOT NULL,
            user_key VARCHAR(30) NOT NULL,
            username VARCHAR(30) NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'member',
            joined_at BIGINT NOT NULL,
            UNIQUE(group_id, user_key)
        )
    `);

    await pool.query(`
        ALTER TABLE group_members
        ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'member'
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_group_members_group
        ON group_members(group_id, joined_at)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_group_members_user
        ON group_members(user_key)
    `);

    /* GROUP CHAT MESSAGES */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS group_messages (
            id VARCHAR(150) PRIMARY KEY,
            group_id VARCHAR(150) NOT NULL,
            sender_key VARCHAR(30) NOT NULL,
            sender_username VARCHAR(30) NOT NULL,
            sender_avatar TEXT DEFAULT '',
            text TEXT DEFAULT '',
            image TEXT DEFAULT '',
            message_time BIGINT NOT NULL
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_group_messages_group
        ON group_messages(group_id, message_time ASC)
    `);

    /* POST REACTIONS (LIKE, HEART, HAHA, WOW, SAD, ANGRY) */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS post_reactions (
            id VARCHAR(150) PRIMARY KEY,
            post_id VARCHAR(150) NOT NULL,
            user_key VARCHAR(30) NOT NULL,
            type VARCHAR(20) NOT NULL,
            created_at BIGINT NOT NULL,
            UNIQUE(post_id, user_key, type)
        )
    `);

    await pool.query(`
        ALTER TABLE post_reactions
        ADD COLUMN IF NOT EXISTS type VARCHAR(20) NOT NULL DEFAULT 'like'
    `);

    await pool.query(`
        ALTER TABLE post_reactions
        ADD COLUMN IF NOT EXISTS created_at BIGINT NOT NULL DEFAULT 0
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_post_reactions_post
        ON post_reactions(post_id)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_post_reactions_user
        ON post_reactions(user_key, created_at DESC)
    `);

    /* POST COMMENTS + NESTED REPLIES */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS post_comments (
            id VARCHAR(150) PRIMARY KEY,
            post_id VARCHAR(150) NOT NULL,
            author_key VARCHAR(30) NOT NULL,
            author_username VARCHAR(30) NOT NULL,
            author_avatar TEXT DEFAULT '',
            content TEXT NOT NULL,
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        ALTER TABLE post_comments
        ADD COLUMN IF NOT EXISTS content TEXT NOT NULL DEFAULT ''
    `);

    await pool.query(`
        ALTER TABLE post_comments
        ADD COLUMN IF NOT EXISTS parent_id VARCHAR(150) DEFAULT NULL
    `);

    await pool.query(`
        ALTER TABLE post_comments
        ADD COLUMN IF NOT EXISTS reply_to_username VARCHAR(30) DEFAULT ''
    `);

    await pool.query(`
        ALTER TABLE post_comments
        ADD COLUMN IF NOT EXISTS created_at BIGINT NOT NULL DEFAULT 0
    `);

    await pool.query(`
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'post_comments' AND column_name = 'text'
            ) THEN
                ALTER TABLE post_comments ALTER COLUMN text DROP NOT NULL;
                UPDATE post_comments
                SET content = text
                WHERE (content IS NULL OR content = '') AND text IS NOT NULL;
            END IF;
        END $$;
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_post_comments_post
        ON post_comments(post_id, created_at ASC)
    `);

    /* POST REPOSTS (TIKTOK-STYLE) */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS post_reposts (
            id VARCHAR(150) PRIMARY KEY,
            post_id VARCHAR(150) NOT NULL,
            user_key VARCHAR(30) NOT NULL,
            username VARCHAR(30) NOT NULL,
            created_at BIGINT NOT NULL,
            UNIQUE(post_id, user_key)
        )
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_post_reposts_post
        ON post_reposts(post_id)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_post_reposts_user
        ON post_reposts(user_key, created_at DESC)
    `);

    /* STORIES (24H) & STORY LIKES */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS stories (
            id VARCHAR(150) PRIMARY KEY,
            author_key VARCHAR(30) NOT NULL,
            author_username VARCHAR(30) NOT NULL,
            author_avatar TEXT DEFAULT '',
            text TEXT DEFAULT '',
            image TEXT DEFAULT '',
            shared_post_id VARCHAR(150) DEFAULT NULL,
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        ALTER TABLE stories
        ADD COLUMN IF NOT EXISTS shared_post_id VARCHAR(150) DEFAULT NULL
    `);

    await pool.query(`
        ALTER TABLE stories
        ADD COLUMN IF NOT EXISTS video TEXT DEFAULT ''
    `);

    await pool.query(`
        ALTER TABLE stories
        ADD COLUMN IF NOT EXISTS bg_color VARCHAR(40) DEFAULT ''
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_stories_created
        ON stories(created_at DESC)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_stories_author
        ON stories(author_key, created_at DESC)
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS story_likes (
            id VARCHAR(150) PRIMARY KEY,
            story_id VARCHAR(150) NOT NULL,
            user_key VARCHAR(30) NOT NULL,
            created_at BIGINT NOT NULL,
            UNIQUE(story_id, user_key)
        )
    `);

    await pool.query(`
        ALTER TABLE story_likes
        ADD COLUMN IF NOT EXISTS created_at BIGINT NOT NULL DEFAULT 0
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_story_likes_story
        ON story_likes(story_id)
    `);

    console.log("[POSTGRES] Database ready.");
}

/* =========================================================
   USER DATABASE
========================================================= */

async function getUser(username) {

    const key = normalizeUsername(username);
    if (!key) return null;

    const result = await pool.query(`
        SELECT
            username_key,
            username,
            password_hash,
            avatar,
            bio,
            cover,
            COALESCE(verified, FALSE) AS verified,
            COALESCE(badges, '[]') AS badges,
            COALESCE(balance, 0) AS balance,
            COALESCE(nitro_tier, 'none') AS nitro_tier,
            COALESCE(nitro_months, 0) AS nitro_months,
            COALESCE(nitro_expires_at, 0) AS nitro_expires_at,
            COALESCE(avatar_frame, 'none') AS avatar_frame,
            COALESCE(banned, FALSE) AS banned,
            COALESCE(ban_reason, '') AS ban_reason,
            COALESCE(banned_at, 0) AS banned_at,
            COALESCE(language, 'vi') AS language,
            created_at,
            last_login
        FROM users
        WHERE username_key = $1
        LIMIT 1
    `, [key]);

    if (!result.rows.length) return null;

    const row = result.rows[0];
    const nitro = resolveNitroState(
        row.nitro_tier,
        row.nitro_expires_at,
        row.avatar_frame,
        row.nitro_months
    );

    return {
        username: row.username,
        usernameKey: row.username_key,
        passwordHash: row.password_hash,
        avatar: row.avatar || "",
        bio: row.bio || "",
        cover: row.cover || "",
        verified: parseUserBadges(row.badges, Boolean(row.verified)).includes("verified"),
        badges: parseUserBadges(row.badges, Boolean(row.verified)),
        balance: Number(row.balance) || 0,
        nitroTier: nitro.nitroTier,
        nitroMonths: nitro.nitroMonths,
        nitroExpiresAt: nitro.nitroExpiresAt,
        avatarFrame: nitro.avatarFrame,
        banned: Boolean(row.banned),
        banReason: row.ban_reason || "",
        bannedAt: Number(row.banned_at) || 0,
        language: normalizeLanguage(row.language || "vi"),
        createdAt: Number(row.created_at),
        lastLogin: row.last_login
            ? Number(row.last_login)
            : null
    };
}

async function createUser(username, password, language = "vi") {

    const clean = cleanUsername(username);
    const key = normalizeUsername(clean);
    const passwordHash = await bcrypt.hash(password, 12);
    const createdAt = now();
    const avatar = clean.charAt(0).toUpperCase();
    const safeLang = normalizeLanguage(language);

    const result = await pool.query(`
        INSERT INTO users (
            username_key,
            username,
            password_hash,
            avatar,
            language,
            created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
    `, [
        key,
        clean,
        passwordHash,
        avatar,
        safeLang,
        createdAt
    ]);

    const row = result.rows[0];

    return {
        username: row.username,
        usernameKey: row.username_key,
        passwordHash: row.password_hash,
        avatar: row.avatar || "",
        bio: "",
        cover: "",
        verified: false,
        badges: [],
        balance: 0,
        nitroTier: "none",
        nitroMonths: 0,
        nitroExpiresAt: 0,
        avatarFrame: "none",
        banned: false,
        banReason: "",
        bannedAt: 0,
        language: normalizeLanguage(row.language || safeLang),
        createdAt: Number(row.created_at),
        lastLogin: null
    };
}

/* =========================================================
   CHANGE USERNAME DATABASE
========================================================= */

async function changeUsernameDatabase(oldUsername, newUsername) {

    const oldKey = normalizeUsername(oldUsername);
    const newClean = cleanUsername(newUsername);
    const newKey = normalizeUsername(newClean);

    if (!oldKey || !newKey) {
        throw new Error("USERNAME_INVALID");
    }

    if (!validUsername(newClean)) {
        throw new Error("USERNAME_FORMAT");
    }

    if (oldKey === newKey) {
        throw new Error("USERNAME_SAME");
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const current = await client.query(`
            SELECT username_key, username, avatar
            FROM users
            WHERE username_key = $1
            FOR UPDATE
        `, [oldKey]);

        if (!current.rows.length) {
            throw new Error("USER_NOT_FOUND");
        }

        const exists = await client.query(`
            SELECT 1 FROM users
            WHERE username_key = $1
            LIMIT 1
        `, [newKey]);

        if (exists.rows.length) {
            throw new Error("USERNAME_EXISTS");
        }

        await client.query(`
            UPDATE messages
            SET
                sender_key = CASE
                    WHEN sender_key = $1 THEN $2
                    ELSE sender_key
                END,
                receiver_key = CASE
                    WHEN receiver_key = $1 THEN $2
                    ELSE receiver_key
                END,
                sender_username = CASE
                    WHEN sender_key = $1 THEN $3
                    ELSE sender_username
                END
            WHERE sender_key = $1 OR receiver_key = $1
        `, [oldKey, newKey, newClean]);

        await client.query(`
            UPDATE messages
            SET conversation_key =
                CASE
                    WHEN sender_key < receiver_key
                    THEN sender_key || '::' || receiver_key
                    ELSE receiver_key || '::' || sender_key
                END
            WHERE sender_key = $1 OR receiver_key = $1
        `, [newKey]);

        await client.query(`
            UPDATE friend_requests
            SET
                from_username = CASE
                    WHEN from_key = $1 THEN $3
                    ELSE from_username
                END,
                to_username = CASE
                    WHEN to_key = $1 THEN $3
                    ELSE to_username
                END,
                from_key = CASE
                    WHEN from_key = $1 THEN $2
                    ELSE from_key
                END,
                to_key = CASE
                    WHEN to_key = $1 THEN $2
                    ELSE to_key
                END
            WHERE from_key = $1 OR to_key = $1
        `, [oldKey, newKey, newClean]);

        await client.query(`
            UPDATE friendships
            SET
                user_a = CASE
                    WHEN user_a = $1 THEN $2
                    ELSE user_a
                END,
                user_b = CASE
                    WHEN user_b = $1 THEN $2
                    ELSE user_b
                END
            WHERE user_a = $1 OR user_b = $1
        `, [oldKey, newKey]);

        await client.query(`
            UPDATE posts
            SET
                author_key = $1,
                author_username = $2
            WHERE author_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE post_reactions
            SET user_key = $1
            WHERE user_key = $2
        `, [newKey, oldKey]);

        await client.query(`
            UPDATE post_comments
            SET
                author_key = $1,
                author_username = $2
            WHERE author_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE post_comments
            SET reply_to_username = $1
            WHERE LOWER(reply_to_username) = $2
        `, [newClean, oldKey]);

        await client.query(`
            UPDATE post_reposts
            SET
                user_key = $1,
                username = $2
            WHERE user_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE stories
            SET
                author_key = $1,
                author_username = $2
            WHERE author_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE story_likes
            SET user_key = $1
            WHERE user_key = $2
        `, [newKey, oldKey]);

        await client.query(`
            UPDATE social_groups
            SET
                owner_key = $1,
                owner_username = $2
            WHERE owner_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE group_members
            SET
                user_key = $1,
                username = $2
            WHERE user_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE group_messages
            SET
                sender_key = $1,
                sender_username = $2
            WHERE sender_key = $3
        `, [newKey, newClean, oldKey]);

        await client.query(`
            UPDATE wallet_transactions
            SET
                from_username = CASE
                    WHEN from_key = $1 THEN $3
                    ELSE from_username
                END,
                to_username = CASE
                    WHEN to_key = $1 THEN $3
                    ELSE to_username
                END,
                from_key = CASE
                    WHEN from_key = $1 THEN $2
                    ELSE from_key
                END,
                to_key = CASE
                    WHEN to_key = $1 THEN $2
                    ELSE to_key
                END
            WHERE from_key = $1 OR to_key = $1
        `, [oldKey, newKey, newClean]);

        const currentAvatar = String(current.rows[0]?.avatar || "");
        const nextAvatarUrl = currentAvatar.startsWith("/api/avatar/")
            ? `/api/avatar/${encodeURIComponent(newClean)}?v=${Date.now()}`
            : currentAvatar;

        await client.query(`
            UPDATE user_avatars
            SET username_key = $1, updated_at = $2
            WHERE username_key = $3
        `, [newKey, Date.now(), oldKey]);

        const updated = await client.query(`
            UPDATE users
            SET username_key = $1, username = $2, avatar = $3
            WHERE username_key = $4
            RETURNING *
        `, [newKey, newClean, nextAvatarUrl, oldKey]);

        if (!updated.rows.length) {
            throw new Error("USER_UPDATE_FAILED");
        }

        await client.query("COMMIT");

        const row = updated.rows[0];
        if (row.avatar && row.avatar.startsWith("/api/avatar/")) {
            await syncUserAvatarInBackground(newKey, row.avatar);
        }
        const nitro = resolveNitroState(
            row.nitro_tier,
            row.nitro_expires_at,
            row.avatar_frame,
            row.nitro_months
        );

        return {
            username: row.username,
            usernameKey: row.username_key,
            avatar: row.avatar || "",
            bio: row.bio || "",
            cover: row.cover || "",
            balance: Number(row.balance) || 0,
            nitroTier: nitro.nitroTier,
            nitroMonths: nitro.nitroMonths,
            nitroExpiresAt: nitro.nitroExpiresAt,
            avatarFrame: nitro.avatarFrame,
            createdAt: Number(row.created_at),
            lastLogin: row.last_login
                ? Number(row.last_login)
                : null
        };

    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch {}
        throw error;
    } finally {
        client.release();
    }
}

/* =========================================================
   JWT / AUTH
========================================================= */

function createToken(user) {
    return jwt.sign(
        { username: user.username },
        JWT_SECRET,
        { expiresIn: "30d" }
    );
}

function getTokenFromRequest(req) {
    if (req.cookies?.m4_token) return req.cookies.m4_token;
    const auth = req.headers?.authorization || "";
    if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
    return "";
}

function verifyToken(token) {
    if (!token) return null;

    try {
        return jwt.verify(token, JWT_SECRET);
    } catch {
        return null;
    }
}

async function getAuthenticatedUser(req) {
    const payload = verifyToken(getTokenFromRequest(req));

    if (!payload?.username) return null;

    return getUser(payload.username);
}

async function requireAuth(req, res, next) {
    try {
        const user = await getAuthenticatedUser(req);

        if (!user) {
            return res.status(401).json({
                success: false,
                ok: false,
                message: "Bạn chưa đăng nhập."
            });
        }

        if (user.banned) {
            clearAuthCookie(res);
            const reasonText = user.banReason || "Vi phạm chính sách cộng đồng M4 Chat.";
            return res.status(403).json({
                success: false,
                ok: false,
                banned: true,
                banReason: reasonText,
                bannedAt: user.bannedAt,
                message: `Tài khoản của bạn đã bị khóa vĩnh viễn. Lý do: ${reasonText}`
            });
        }

        req.user = user;
        next();

    } catch (error) {
        console.error("[AUTH]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể xác thực tài khoản."
        });
    }
}

const IS_HTTPS_PROD = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);

function setAuthCookie(res, token) {
    res.cookie("m4_token", token, {
        httpOnly: true,
        sameSite: IS_HTTPS_PROD ? "none" : "lax",
        secure: IS_HTTPS_PROD,
        maxAge: 30 * 24 * 60 * 60 * 1000,
        path: "/"
    });
}

function clearAuthCookie(res) {
    res.clearCookie("m4_token", {
        httpOnly: true,
        sameSite: IS_HTTPS_PROD ? "none" : "lax",
        secure: IS_HTTPS_PROD,
        path: "/"
    });
}

/* =========================================================
   ADMIN AUTH & BRUTE-FORCE PROTECTION
========================================================= */

const adminLoginAttempts = new Map();
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_LOCK_WINDOW_MS = 15 * 60 * 1000;

function getClientIp(req) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim();
    }
    return req.ip || req.socket?.remoteAddress || "unknown";
}

function checkAdminRateLimit(ip) {
    const entry = adminLoginAttempts.get(ip);
    if (!entry) return { blocked: false };
    if (now() > entry.resetAt) {
        adminLoginAttempts.delete(ip);
        return { blocked: false };
    }
    if (entry.count >= ADMIN_MAX_ATTEMPTS) {
        const waitMinutes = Math.max(1, Math.ceil((entry.resetAt - now()) / 60000));
        return { blocked: true, waitMinutes };
    }
    return { blocked: false };
}

function recordAdminFailedAttempt(ip) {
    const current = adminLoginAttempts.get(ip);
    if (!current || now() > current.resetAt) {
        adminLoginAttempts.set(ip, { count: 1, resetAt: now() + ADMIN_LOCK_WINDOW_MS });
    } else {
        current.count += 1;
    }
}

function safeCompareSecret(input, expected) {
    const a = Buffer.from(String(input || ""), "utf8");
    const b = Buffer.from(String(expected || ""), "utf8");
    if (a.length !== b.length || b.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
}

function createAdminToken() {
    return jwt.sign(
        { role: "m4_super_admin" },
        JWT_SECRET,
        { expiresIn: "12h" }
    );
}

function setAdminCookie(res, token) {
    res.cookie("m4_admin_token", token, {
        httpOnly: true,
        sameSite: IS_HTTPS_PROD ? "none" : "lax",
        secure: IS_HTTPS_PROD,
        maxAge: 12 * 60 * 60 * 1000,
        path: "/"
    });
}

function clearAdminCookie(res) {
    res.clearCookie("m4_admin_token", {
        httpOnly: true,
        sameSite: IS_HTTPS_PROD ? "none" : "lax",
        secure: IS_HTTPS_PROD,
        path: "/"
    });
}

function hasValidAdminSession(req) {
    try {
        const token = req.cookies?.m4_admin_token || req.headers?.["x-admin-token"] || "";
        if (!token) return false;
        const payload = jwt.verify(token, JWT_SECRET);
        return payload?.role === "m4_super_admin";
    } catch {
        return false;
    }
}

function requireAdmin(req, res, next) {
    if (!hasValidAdminSession(req)) {
        clearAdminCookie(res);
        return res.status(401).json({
            ok: false,
            success: false,
            error: "Chưa đăng nhập quyền Admin.",
            message: "Chưa đăng nhập quyền Admin."
        });
    }
    req.isAdmin = true;
    return next();
}

/* =========================================================
   ONLINE SYSTEM
========================================================= */

const onlineUsers = new Map();

function addOnlineUser(username, socketId) {

    const key = normalizeUsername(username);
    if (!key) return;

    if (!onlineUsers.has(key)) {
        onlineUsers.set(key, new Set());
    }

    onlineUsers.get(key).add(socketId);

    io.emit("user_status", {
        username,
        online: true
    });
}

function removeOnlineUser(username, socketId) {

    const key = normalizeUsername(username);
    const sockets = onlineUsers.get(key);

    if (!sockets) return;

    sockets.delete(socketId);

    if (sockets.size === 0) {
        onlineUsers.delete(key);

        io.emit("user_status", {
            username,
            online: false
        });
    }
}

function isUserOnline(username) {
    const sockets = onlineUsers.get(
        normalizeUsername(username)
    );

    return !!(sockets && sockets.size);
}

function sendToUser(username, event, data) {

    const sockets = onlineUsers.get(
        normalizeUsername(username)
    );

    if (!sockets || sockets.size === 0) return false;

    for (const id of sockets) {
        io.to(id).emit(event, data);
    }

    return true;
}

function sendToOtherSockets(username, excludeSocketId, event, data) {
    const sockets = onlineUsers.get(
        normalizeUsername(username)
    );
    if (!sockets || sockets.size === 0) return false;

    let sent = false;
    for (const id of sockets) {
        if (id !== excludeSocketId) {
            io.to(id).emit(event, data);
            sent = true;
        }
    }
    return sent;
}

const activeCalls = new Map();
const userActiveCall = new Map();
const CALL_RING_TIMEOUT_MS = 45000;

async function saveCallNotification({
    callId,
    fromUser,
    toUser,
    callType = "audio",
    status = "missed"
}) {
    try {
        const id = createID();
        const createdAt = now();
        await pool.query(`
            INSERT INTO call_notifications (
                id,
                call_id,
                from_key,
                from_username,
                from_avatar,
                to_key,
                to_username,
                call_type,
                status,
                is_read,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE,$10)
        `, [
            id,
            callId,
            normalizeUsername(fromUser.username),
            fromUser.username,
            fromUser.avatar || "",
            normalizeUsername(toUser.username),
            toUser.username,
            callType,
            status,
            createdAt
        ]);

        const payload = {
            id,
            callId,
            from: fromUser.username,
            fromAvatar: fromUser.avatar || "",
            to: toUser.username,
            callType,
            status,
            isRead: false,
            createdAt
        };

        sendToUser(toUser.username, "call_notification", payload);
        return payload;
    } catch (err) {
        console.error("[SAVE CALL NOTIFICATION]", err);
        return null;
    }
}

function cleanupCall(callId) {
    const call = activeCalls.get(callId);
    if (!call) return null;
    if (call.timeoutTimer) {
        clearTimeout(call.timeoutTimer);
        call.timeoutTimer = null;
    }
    activeCalls.delete(callId);
    if (userActiveCall.get(call.fromKey) === callId) {
        userActiveCall.delete(call.fromKey);
    }
    if (userActiveCall.get(call.toKey) === callId) {
        userActiveCall.delete(call.toKey);
    }
    return call;
}

function disconnectBannedUserSockets(username, banReason, bannedAt) {
    const key = normalizeUsername(username);
    const sockets = onlineUsers.get(key);
    if (!sockets || !sockets.size) return;

    const reasonText = banReason || "Vi phạm chính sách cộng đồng M4 Chat.";
    const socketIds = Array.from(sockets);

    for (const id of socketIds) {
        const targetSocket = io.sockets.sockets.get(id);
        if (targetSocket) {
            targetSocket.emit("account_banned", {
                username,
                banned: true,
                banReason: reasonText,
                bannedAt: Number(bannedAt) || now(),
                message: `Tài khoản của bạn đã bị khóa vĩnh viễn. Lý do: ${reasonText}`
            });
            targetSocket.disconnect(true);
        }
        sockets.delete(id);
    }

    if (sockets.size === 0) {
        onlineUsers.delete(key);
        io.emit("user_status", {
            username,
            online: false
        });
    }
}

/* =========================================================
   REGISTER
========================================================= */

app.post("/api/register", async (req, res) => {
    try {
        const username = cleanUsername(req.body?.username);
        const password = typeof req.body?.password === "string"
            ? req.body.password
            : "";
        const confirmPassword =
            typeof req.body?.confirmPassword === "string"
                ? req.body.confirmPassword
                : "";

        if (!validUsername(username)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Username chỉ được dùng chữ, số và dấu _, từ 3 đến 20 ký tự."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Mật khẩu phải có ít nhất 6 ký tự."
            });
        }

        if (confirmPassword && password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Mật khẩu xác nhận không khớp."
            });
        }

        if (await getUser(username)) {
            return res.status(409).json({
                success: false,
                ok: false,
                message: "Username đã tồn tại."
            });
        }

        const requestedLang = normalizeLanguage(req.body?.language || req.cookies?.m4_lang || "vi");
        const user = await createUser(username, password, requestedLang);
        const token = createToken(user);
        setAuthCookie(res, token);

        return res.json({
            success: true,
            ok: true,
            token,
            message: "Tạo tài khoản thành công.",
            user: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                balance: user.balance,
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                nitroExpiresAt: user.nitroExpiresAt,
                avatarFrame: user.avatarFrame,
                language: user.language,
                online: false
            }
        });

    } catch (error) {
        console.error("[REGISTER]", error);

        return res.status(error.code === "23505" ? 409 : 500).json({
            success: false,
            ok: false,
            message: error.code === "23505"
                ? "Username đã tồn tại."
                : "Không thể tạo tài khoản."
        });
    }
});

/* =========================================================
   LOGIN
========================================================= */

app.post("/api/login", async (req, res) => {
    try {
        const username = cleanUsername(req.body?.username);
        const password = typeof req.body?.password === "string"
            ? req.body.password
            : "";

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Vui lòng nhập username và mật khẩu."
            });
        }

        const user = await getUser(username);

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({
                success: false,
                ok: false,
                message: "Username hoặc mật khẩu không đúng."
            });
        }

        if (user.banned) {
            const reasonText = user.banReason || "Vi phạm chính sách cộng đồng M4 Chat.";
            return res.status(403).json({
                success: false,
                ok: false,
                banned: true,
                banReason: reasonText,
                bannedAt: user.bannedAt,
                message: `Tài khoản của bạn đã bị khóa vĩnh viễn. Lý do: ${reasonText}`
            });
        }

        const loginTime = now();
        const requestedLang = req.body?.language ? normalizeLanguage(req.body.language) : null;
        const effectiveLang = requestedLang || user.language || "vi";

        await pool.query(`
            UPDATE users
            SET last_login = $1, language = $2
            WHERE username_key = $3
        `, [loginTime, effectiveLang, user.usernameKey]);

        user.lastLogin = loginTime;
        user.language = effectiveLang;
        const token = createToken(user);
        setAuthCookie(res, token);

        return res.json({
            success: true,
            ok: true,
            token,
            message: "Đăng nhập thành công.",
            user: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                balance: user.balance,
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                nitroExpiresAt: user.nitroExpiresAt,
                avatarFrame: user.avatarFrame,
                language: user.language,
                online: isUserOnline(user.username)
            }
        });

    } catch (error) {
        console.error("[LOGIN]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể đăng nhập."
        });
    }
});

/* =========================================================
   ME
========================================================= */

app.get("/api/me", requireAuth, async (req, res) => {

    const user = req.user;

    const count = await getFriendCount(user.usernameKey);

    return res.json({
        success: true,
        ok: true,
        authenticated: true,
        isAdmin: hasValidAdminSession(req),
        user: {
            username: user.username,
            avatar: user.avatar,
            bio: user.bio,
            cover: user.cover,
            verified: Boolean(user.verified),
            badges: Array.isArray(user.badges) ? user.badges : parseUserBadges(null, Boolean(user.verified)),
            isAdmin: hasValidAdminSession(req),
            balance: user.balance,
            nitroTier: user.nitroTier,
            nitroMonths: user.nitroMonths,
            nitroExpiresAt: user.nitroExpiresAt,
            avatarFrame: user.avatarFrame,
            language: user.language || "vi",
            friendCount: count,
            online: isUserOnline(user.username),
            createdAt: user.createdAt
        }
    });
});

/* =========================================================
   100 LANGUAGES & CALL NOTIFICATIONS API
========================================================= */

app.get("/api/languages", (req, res) => {
    return res.json({
        ok: true,
        success: true,
        count: LANGUAGES_100.length,
        languages: LANGUAGES_100
    });
});

app.post("/api/language", async (req, res) => {
    try {
        const lang = normalizeLanguage(req.body?.language || "vi");
        res.cookie("m4_lang", lang, {
            sameSite: IS_HTTPS_PROD ? "none" : "lax",
            secure: IS_HTTPS_PROD,
            maxAge: 365 * 24 * 60 * 60 * 1000,
            path: "/"
        });

        const authUser = await getAuthenticatedUser(req);
        if (authUser) {
            await pool.query(
                `UPDATE users SET language = $1 WHERE username_key = $2`,
                [lang, authUser.usernameKey]
            );
            sendToUser(authUser.username, "language_updated", { language: lang });
        }

        return res.json({
            ok: true,
            success: true,
            language: lang
        });
    } catch (error) {
        console.error("[SET LANGUAGE]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể lưu ngôn ngữ."
        });
    }
});

app.get("/api/call-notifications", requireAuth, async (req, res) => {
    try {
        const rows = await pool.query(`
            SELECT
                id,
                call_id AS "callId",
                from_username AS "from",
                from_avatar AS "fromAvatar",
                to_username AS "to",
                call_type AS "callType",
                status,
                is_read AS "isRead",
                created_at AS "createdAt"
            FROM call_notifications
            WHERE to_key = $1
            ORDER BY created_at DESC
            LIMIT 50
        `, [req.user.usernameKey]);

        return res.json({
            ok: true,
            success: true,
            notifications: rows.rows.map(r => ({
                ...r,
                createdAt: Number(r.createdAt) || 0
            }))
        });
    } catch (error) {
        console.error("[GET CALL NOTIFICATIONS]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể tải thông báo cuộc gọi."
        });
    }
});

app.post("/api/call-notifications/read", requireAuth, async (req, res) => {
    try {
        await pool.query(`
            UPDATE call_notifications
            SET is_read = TRUE
            WHERE to_key = $1 AND is_read = FALSE
        `, [req.user.usernameKey]);

        return res.json({
            ok: true,
            success: true
        });
    } catch (error) {
        console.error("[READ CALL NOTIFICATIONS]", error);
        return res.status(500).json({
            ok: false,
            success: false
        });
    }
});

/* =========================================================
   CHANGE USERNAME
========================================================= */

app.post("/api/change-username", requireAuth, async (req, res) => {
    try {
        const newUsername = cleanUsername(req.body?.username);

        if (!validUsername(newUsername)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Username phải từ 3 đến 20 ký tự, chỉ gồm chữ, số và dấu gạch dưới."
            });
        }

        const oldUsername = req.user.username;

        if (normalizeUsername(oldUsername) === normalizeUsername(newUsername)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Username mới giống username hiện tại."
            });
        }

        const updatedUser = await changeUsernameDatabase(
            oldUsername,
            newUsername
        );

        const token = createToken(updatedUser);
        setAuthCookie(res, token);

        const oldKey = normalizeUsername(oldUsername);
        const newKey = normalizeUsername(updatedUser.username);
        const oldSockets = onlineUsers.get(oldKey);

        if (oldSockets?.size) {
            onlineUsers.delete(oldKey);
            onlineUsers.set(newKey, oldSockets);

            for (const socketId of oldSockets) {
                const connectedSocket = io.sockets.sockets.get(socketId);

                if (connectedSocket) {
                    connectedSocket.leave("user:" + oldKey);
                    connectedSocket.join("user:" + newKey);

                    connectedSocket.emit("username_changed", {
                        oldUsername,
                        username: updatedUser.username,
                        avatar: updatedUser.avatar
                    });
                }
            }
        }

        io.emit("user_status", {
            username: updatedUser.username,
            online: isUserOnline(updatedUser.username)
        });

        return res.json({
            success: true,
            ok: true,
            token,
            message: "Đổi username thành công.",
            user: {
                username: updatedUser.username,
                avatar: updatedUser.avatar,
                bio: updatedUser.bio,
                cover: updatedUser.cover,
                balance: updatedUser.balance,
                nitroTier: updatedUser.nitroTier,
                nitroMonths: updatedUser.nitroMonths,
                nitroExpiresAt: updatedUser.nitroExpiresAt,
                avatarFrame: updatedUser.avatarFrame,
                online: isUserOnline(updatedUser.username)
            }
        });

    } catch (error) {
        console.error("[CHANGE USERNAME]", error);

        const messages = {
            USERNAME_INVALID: "Username không hợp lệ.",
            USERNAME_FORMAT: "Username phải từ 3 đến 20 ký tự.",
            USERNAME_SAME: "Username mới giống username hiện tại.",
            USERNAME_EXISTS: "Username này đã được người khác sử dụng.",
            USER_NOT_FOUND: "Không tìm thấy tài khoản.",
            USER_UPDATE_FAILED: "Không thể cập nhật tài khoản."
        };

        if (messages[error.message]) {
            return res.status(error.message === "USERNAME_EXISTS" ? 409 : 400).json({
                success: false,
                ok: false,
                message: messages[error.message]
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                ok: false,
                message: "Username này đã được người khác sử dụng."
            });
        }

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể đổi username lúc này."
        });
    }
});

/* =========================================================
   LOGOUT / HEALTH
========================================================= */

app.post("/api/logout", (req, res) => {
    clearAuthCookie(res);
    clearAdminCookie(res);

    return res.json({
        success: true,
        ok: true
    });
});

app.get("/api/health", async (req, res) => {
    try {
        const db = await pool.query("SELECT NOW() AS time");
        const users = await pool.query("SELECT COUNT(*)::int AS count FROM users");
        const messages = await pool.query("SELECT COUNT(*)::int AS count FROM messages");
        const posts = await pool.query("SELECT COUNT(*)::int AS count FROM posts");
        const groups = await pool.query("SELECT COUNT(*)::int AS count FROM social_groups");
        const stories = await pool.query("SELECT COUNT(*)::int AS count FROM stories");

        return res.json({
            success: true,
            ok: true,
            name: "M4 Chat",
            status: "online",
            database: "connected",
            users: users.rows[0].count,
            messages: messages.rows[0].count,
            posts: posts.rows[0].count,
            groups: groups.rows[0].count,
            stories: stories.rows[0].count,
            time: now(),
            postgresTime: db.rows[0].time
        });

    } catch (error) {
        console.error("[HEALTH]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            status: "database_error",
            database: "disconnected"
        });
    }
});

/* =========================================================
   PROFILE API (POSTS + REPOSTS + LIKED VIDEOS + FRIEND STATE)
========================================================= */

async function getFriendCount(usernameKey) {

    const result = await pool.query(`
        SELECT COUNT(*)::int AS count
        FROM friendships
        WHERE user_a = $1 OR user_b = $1
    `, [usernameKey]);

    return result.rows[0].count;
}

app.get("/api/profile/:username", requireAuth, async (req, res) => {
    try {
        const username = cleanUsername(req.params.username);
        const user = await getUser(username);

        if (!user) {
            return res.status(404).json({
                success: false,
                ok: false,
                message: "Không tìm thấy hồ sơ."
            });
        }

        const viewerKey = req.user.usernameKey;
        const isMine = viewerKey === user.usernameKey;

        const [
            friendCount,
            postCountResult,
            storyCountResult,
            recentPostsRes,
            repostsRes,
            likedVideosRes
        ] = await Promise.all([
            getFriendCount(user.usernameKey),
            pool.query(`SELECT COUNT(*)::int AS count FROM posts WHERE author_key = $1`, [user.usernameKey]),
            pool.query(`SELECT COUNT(*)::int AS count FROM stories WHERE author_key = $1`, [user.usernameKey]),
            pool.query(`
                SELECT
                    p.*,
                    COALESCE(NULLIF(u.avatar, ''), p.author_avatar, '') AS current_avatar,
                    COALESCE(u.verified, FALSE) AS author_verified,
                    COALESCE(u.badges, '[]') AS author_badges,
                    COALESCE(u.nitro_tier, 'none') AS author_nitro_tier,
                    COALESCE(u.nitro_months, 0) AS author_nitro_months,
                    COALESCE(u.nitro_expires_at, 0) AS author_nitro_expires_at,
                    COALESCE(u.avatar_frame, 'none') AS author_avatar_frame
                FROM posts p
                LEFT JOIN users u ON u.username_key = p.author_key
                WHERE p.author_key = $1
                ORDER BY p.created_at DESC
                LIMIT 30
            `, [user.usernameKey]),
            pool.query(`
                SELECT
                    p.*,
                    COALESCE(NULLIF(u.avatar, ''), p.author_avatar, '') AS current_avatar,
                    COALESCE(u.verified, FALSE) AS author_verified,
                    COALESCE(u.badges, '[]') AS author_badges,
                    COALESCE(u.nitro_tier, 'none') AS author_nitro_tier,
                    COALESCE(u.nitro_months, 0) AS author_nitro_months,
                    COALESCE(u.nitro_expires_at, 0) AS author_nitro_expires_at,
                    COALESCE(u.avatar_frame, 'none') AS author_avatar_frame,
                    pr.created_at AS reposted_at
                FROM post_reposts pr
                JOIN posts p ON p.id = pr.post_id
                LEFT JOIN users u ON u.username_key = p.author_key
                WHERE pr.user_key = $1
                ORDER BY pr.created_at DESC
                LIMIT 30
            `, [user.usernameKey]),
            pool.query(`
                SELECT DISTINCT ON (p.id)
                    p.*,
                    COALESCE(NULLIF(u.avatar, ''), p.author_avatar, '') AS current_avatar,
                    COALESCE(u.verified, FALSE) AS author_verified,
                    COALESCE(u.badges, '[]') AS author_badges,
                    COALESCE(u.nitro_tier, 'none') AS author_nitro_tier,
                    COALESCE(u.nitro_months, 0) AS author_nitro_months,
                    COALESCE(u.nitro_expires_at, 0) AS author_nitro_expires_at,
                    COALESCE(u.avatar_frame, 'none') AS author_avatar_frame,
                    r.created_at AS reacted_at
                FROM post_reactions r
                JOIN posts p ON p.id = r.post_id
                LEFT JOIN users u ON u.username_key = p.author_key
                WHERE r.user_key = $1 AND COALESCE(p.video, '') <> ''
                ORDER BY p.id, r.created_at DESC
                LIMIT 30
            `, [user.usernameKey])
        ]);

        const mapRowToPost = row => {
            const nitro = resolveNitroState(
                row.author_nitro_tier,
                row.author_nitro_expires_at,
                row.author_avatar_frame,
                row.author_nitro_months
            );
            return {
                id: row.id,
                username: row.author_username,
                avatar: row.current_avatar || row.author_avatar || "",
                verified: parseUserBadges(row.author_badges, Boolean(row.author_verified)).includes("verified"),
                badges: parseUserBadges(row.author_badges, Boolean(row.author_verified)),
                nitroTier: nitro.nitroTier,
                nitroMonths: nitro.nitroMonths,
                avatarFrame: nitro.avatarFrame,
                content: row.content || "",
                image: row.image || "",
                video: row.video || "",
                time: Number(row.created_at),
                createdAt: Number(row.created_at),
                mine: row.author_key === viewerKey
            };
        };

        const [posts, reposts, likedVideos] = await Promise.all([
            attachPostMeta(recentPostsRes.rows.map(mapRowToPost), viewerKey),
            attachPostMeta(repostsRes.rows.map(mapRowToPost), viewerKey),
            attachPostMeta(
                likedVideosRes.rows
                    .sort((a, b) => Number(b.reacted_at) - Number(a.reacted_at))
                    .map(mapRowToPost),
                viewerKey
            )
        ]);

        let isFriend = false;
        let hasIncomingRequest = false;
        let hasOutgoingRequest = false;

        if (!isMine) {
            isFriend = await hasFriend(viewerKey, user.usernameKey);
            if (!isFriend) {
                hasIncomingRequest = await hasPendingRequest(user.usernameKey, viewerKey);
                hasOutgoingRequest = await hasPendingRequest(viewerKey, user.usernameKey);
            }
        }

        return res.json({
            success: true,
            ok: true,
            profile: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                verified: Boolean(user.verified),
                badges: Array.isArray(user.badges) ? user.badges : [],
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                avatarFrame: user.avatarFrame,
                friendCount,
                postCount: postCountResult.rows[0].count,
                storyCount: storyCountResult.rows[0].count,
                online: isUserOnline(user.username),
                createdAt: user.createdAt,
                mine: isMine,
                isFriend,
                hasIncomingRequest,
                hasOutgoingRequest,
                posts,
                reposts,
                likedVideos
            }
        });

    } catch (error) {
        console.error("[GET PROFILE]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể tải hồ sơ."
        });
    }
});

async function syncUserAvatarInBackground(usernameKey, newAvatar) {
    if (!usernameKey) return;
    const val = String(newAvatar || "");
    await Promise.allSettled([
        pool.query(`UPDATE posts SET author_avatar = $1 WHERE author_key = $2`, [val, usernameKey]),
        pool.query(`UPDATE stories SET author_avatar = $1 WHERE author_key = $2`, [val, usernameKey]),
        pool.query(`UPDATE post_comments SET author_avatar = $1 WHERE author_key = $2`, [val, usernameKey]),
        pool.query(`UPDATE messages SET sender_avatar = $1 WHERE sender_key = $2`, [val, usernameKey]),
        pool.query(`UPDATE group_messages SET sender_avatar = $1 WHERE sender_key = $2`, [val, usernameKey])
    ]);
}

async function persistUserAvatarRecord(usernameKey, username, avatarInput) {
    const cleanInput = String(avatarInput || "").trim();
    if (!cleanInput) {
        await pool.query(`DELETE FROM user_avatars WHERE username_key = $1`, [usernameKey]);
        if (typeof m4ScheduleBackupToDrive === "function") {
            m4ScheduleBackupToDrive("avatar_deleted", 5000);
        }
        return "";
    }
    const mimeMatch = cleanInput.match(/^data:(image\/[a-zA-Z0-9.+-]+)(?:;[^,]+)?;base64,/i);
    if (mimeMatch) {
        const mimeType = mimeMatch[1].toLowerCase();
        const updatedAt = Date.now();
        await pool.query(`
            INSERT INTO user_avatars (username_key, mime_type, data_url, updated_at)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (username_key) DO UPDATE
            SET mime_type = EXCLUDED.mime_type,
                data_url = EXCLUDED.data_url,
                updated_at = EXCLUDED.updated_at
        `, [usernameKey, mimeType, cleanInput, updatedAt]);
        if (typeof m4ScheduleBackupToDrive === "function") {
            m4ScheduleBackupToDrive("avatar_updated", 5000);
        }
        return `/api/avatar/${encodeURIComponent(username)}?v=${updatedAt}`;
    }
    return cleanInput;
}

async function handleSaveAvatar(req, res) {
    try {
        const rawAvatar = typeof req.body?.avatar === "string"
            ? req.body.avatar.trim()
            : "";
        const avatar = sanitizeImageInput(rawAvatar);

        if (/^blob:/i.test(avatar)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Không thể lưu URL tạm (blob:). Vui lòng gửi dữ liệu ảnh base64 hoặc URL https."
            });
        }

        if (!avatar || !validImage(avatar)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh đại diện không hợp lệ hoặc quá lớn."
            });
        }

        const storedAvatar = await persistUserAvatarRecord(
            req.user.usernameKey,
            req.user.username,
            avatar
        );

        await pool.query(`
            UPDATE users
            SET avatar = $1
            WHERE username_key = $2
        `, [storedAvatar, req.user.usernameKey]);

        await syncUserAvatarInBackground(req.user.usernameKey, storedAvatar);

        const fresh = await getUser(req.user.username);

        io.emit("user_avatar", {
            username: fresh.username,
            avatar: fresh.avatar
        });

        io.emit("profile_updated", {
            username: fresh.username,
            avatar: fresh.avatar,
            bio: fresh.bio,
            cover: fresh.cover
        });

        return res.json({
            success: true,
            ok: true,
            avatar: fresh.avatar,
            user: {
                username: fresh.username,
                avatar: fresh.avatar,
                bio: fresh.bio,
                cover: fresh.cover,
                verified: Boolean(fresh.verified),
                nitroTier: fresh.nitroTier,
                nitroMonths: fresh.nitroMonths,
                avatarFrame: fresh.avatarFrame
            }
        });
    } catch (error) {
        console.error("[SAVE AVATAR]", error);
        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể lưu ảnh đại diện."
        });
    }
}

app.get("/api/avatar/:username", async (req, res) => {
    try {
        const key = normalizeUsername(req.params.username);
        if (!key) return res.status(400).end();

        let dataUrl = "";
        let mimeType = "image/jpeg";

        const avRes = await pool.query(
            `SELECT mime_type, data_url FROM user_avatars WHERE username_key = $1 LIMIT 1`,
            [key]
        );

        if (avRes.rows.length && avRes.rows[0].data_url) {
            dataUrl = String(avRes.rows[0].data_url);
            mimeType = String(avRes.rows[0].mime_type || "image/jpeg");
        } else {
            const uRes = await pool.query(
                `SELECT avatar FROM users WHERE username_key = $1 LIMIT 1`,
                [key]
            );
            const fallbackAvatar = String(uRes.rows[0]?.avatar || "").trim();
            if (fallbackAvatar.startsWith("data:image/")) {
                dataUrl = fallbackAvatar;
            } else if (/^https?:\/\//i.test(fallbackAvatar)) {
                return res.redirect(302, fallbackAvatar);
            }
        }

        if (!dataUrl) {
            return res.status(404).end();
        }

        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+)(?:;[^,]+)?;base64,([\s\S]+)$/i);
        if (!match) {
            return res.status(404).end();
        }

        const finalMime = match[1].toLowerCase() || mimeType;
        const imgBuffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");

        res.setHeader("Content-Type", finalMime);
        res.setHeader("Content-Length", imgBuffer.length);
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.setHeader(
            "Cache-Control",
            req.query.v ? "public, max-age=31536000, immutable" : "public, max-age=300"
        );
        return res.send(imgBuffer);
    } catch (error) {
        console.error("[GET AVATAR IMAGE]", error);
        return res.status(500).end();
    }
});

app.get("/api/avatar", requireAuth, async (req, res) => {
    return res.json({
        success: true,
        ok: true,
        avatar: req.user.avatar || ""
    });
});
app.post("/api/avatar", requireAuth, handleSaveAvatar);
app.put("/api/avatar", requireAuth, handleSaveAvatar);
app.patch("/api/avatar", requireAuth, handleSaveAvatar);

async function handleUpdateProfile(req, res) {
    try {
        const bio = req.body?.bio !== undefined
            ? cleanText(req.body.bio, 500)
            : req.user.bio;
        const removeAvatar = req.body?.removeAvatar === true;
        const removeCover = req.body?.removeCover === true;

        const rawAvatar = sanitizeImageInput(
            typeof req.body?.avatar === "string" ? req.body.avatar : ""
        );
        const rawCover = sanitizeImageInput(
            typeof req.body?.cover === "string" ? req.body.cover : ""
        );

        if (rawAvatar && !validImage(rawAvatar)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh đại diện không hợp lệ hoặc quá lớn."
            });
        }

        if (rawCover && !validImage(rawCover, 35 * 1024 * 1024)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh bìa không hợp lệ hoặc quá lớn."
            });
        }

        let storedAvatar = null;
        if (removeAvatar) {
            storedAvatar = await persistUserAvatarRecord(req.user.usernameKey, req.user.username, "");
        } else if (rawAvatar) {
            storedAvatar = await persistUserAvatarRecord(req.user.usernameKey, req.user.username, rawAvatar);
        }

        const nextAvatarParam = storedAvatar;
        const nextCoverParam = removeCover ? "" : (rawCover || null);

        const result = await pool.query(`
            UPDATE users
            SET
                bio = $1,
                avatar = CASE
                    WHEN $2::text IS NULL THEN avatar
                    ELSE $2
                END,
                cover = CASE
                    WHEN $3::text IS NULL THEN cover
                    ELSE $3
                END
            WHERE username_key = $4
            RETURNING
                username,
                avatar,
                bio,
                cover
        `, [
            bio,
            nextAvatarParam,
            nextCoverParam,
            req.user.usernameKey
        ]);

        if (!result.rows.length) {
            return res.status(404).json({
                success: false,
                ok: false,
                message: "Không tìm thấy tài khoản."
            });
        }

        const row = result.rows[0];

        if (removeAvatar || rawAvatar) {
            await syncUserAvatarInBackground(req.user.usernameKey, row.avatar);
            io.emit("user_avatar", {
                username: row.username,
                avatar: row.avatar
            });
        }

        const fresh = await getUser(row.username);

        io.emit("profile_updated", {
            username: fresh.username,
            avatar: fresh.avatar,
            bio: fresh.bio,
            cover: fresh.cover
        });

        return res.json({
            success: true,
            ok: true,
            message: "Đã cập nhật hồ sơ.",
            user: {
                username: fresh.username,
                avatar: fresh.avatar,
                bio: fresh.bio,
                cover: fresh.cover,
                verified: Boolean(fresh.verified),
                nitroTier: fresh.nitroTier,
                nitroMonths: fresh.nitroMonths,
                avatarFrame: fresh.avatarFrame
            }
        });

    } catch (error) {
        console.error("[UPDATE PROFILE]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể cập nhật hồ sơ."
        });
    }
}

app.post("/api/profile", requireAuth, handleUpdateProfile);
app.put("/api/profile", requireAuth, handleUpdateProfile);
app.patch("/api/profile", requireAuth, handleUpdateProfile);

/* =========================================================
   USER API
========================================================= */

app.get("/api/user/:username", async (req, res) => {
    try {
        const user = await getUser(req.params.username);

        if (!user) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy người dùng."
            });
        }

        return res.json({
            ok: true,
            user: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                verified: Boolean(user.verified),
                badges: Array.isArray(user.badges) ? user.badges : [],
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                avatarFrame: user.avatarFrame,
                online: isUserOnline(user.username)
            }
        });

    } catch (error) {
        console.error("[USER]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể lấy thông tin người dùng."
        });
    }
});

/* =========================================================
   CONVERSATION
========================================================= */

function conversationKey(userA, userB) {
    const a = normalizeUsername(userA);
    const b = normalizeUsername(userB);

    if (!a || !b) return "";

    return [a, b].sort().join("::");
}

async function getConversation(userA, userB) {

    const key = conversationKey(userA, userB);
    if (!key) return [];

    const result = await pool.query(`
        SELECT
            m.id,
            m.sender_username AS username,
            COALESCE(NULLIF(u.avatar, ''), m.sender_avatar, '') AS avatar,
            COALESCE(u.verified, FALSE) AS verified,
            COALESCE(u.badges, '[]') AS badges,
            COALESCE(u.nitro_tier, 'none') AS nitro_tier,
            COALESCE(u.nitro_months, 0) AS nitro_months,
            COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
            COALESCE(u.avatar_frame, 'none') AS avatar_frame,
            m.receiver_key,
            m.text,
            m.image,
            m.message_time AS time,
            m.reply_username,
            m.reply_text,
            m.shared_post
        FROM messages m
        LEFT JOIN users u ON u.username_key = m.sender_key
        WHERE m.conversation_key = $1
        ORDER BY m.message_time ASC
        LIMIT 5000
    `, [key]);

    return result.rows.map(row => {
        let parsedSharedPost = null;
        if (row.shared_post) {
            try {
                parsedSharedPost = JSON.parse(row.shared_post);
            } catch {}
        }

        const nitro = resolveNitroState(
            row.nitro_tier,
            row.nitro_expires_at,
            row.avatar_frame,
            row.nitro_months
        );

        return {
            id: row.id,
            username: row.username,
            avatar: row.avatar || "",
            verified: parseUserBadges(row.badges, Boolean(row.verified)).includes("verified"),
            badges: parseUserBadges(row.badges, Boolean(row.verified)),
            nitroTier: nitro.nitroTier,
            nitroMonths: nitro.nitroMonths,
            avatarFrame: nitro.avatarFrame,
            text: row.text || "",
            image: row.image || "",
            time: Number(row.time),
            reply: row.reply_username || row.reply_text
                ? {
                    username: row.reply_username || "",
                    text: row.reply_text || ""
                }
                : null,
            sharedPost: parsedSharedPost
        };
    });
}

async function storeMessage(from, to, message) {

    const conversation = conversationKey(from, to);
    const sender = await getUser(from);
    const sharedPostJSON = message.sharedPost
        ? JSON.stringify(message.sharedPost)
        : "";

    await pool.query(`
        INSERT INTO messages (
            id,
            conversation_key,
            sender_key,
            sender_username,
            sender_avatar,
            receiver_key,
            text,
            image,
            message_time,
            reply_username,
            reply_text,
            shared_post
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (id) DO NOTHING
    `, [
        message.id,
        conversation,
        normalizeUsername(from),
        sender ? sender.username : from,
        sender ? sender.avatar : "",
        normalizeUsername(to),
        message.text || "",
        message.image || "",
        message.time,
        message.reply?.username || "",
        message.reply?.text || "",
        sharedPostJSON
    ]);

    return message;
}

app.get("/api/messages", requireAuth, async (req, res) => {
    try {
        const withUser = cleanUsername(req.query.with);

        if (!withUser) {
            return res.status(400).json({
                ok: false,
                message: "Thiếu người chat."
            });
        }

        const otherUser = await getUser(withUser);

        if (!otherUser) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy người chat."
            });
        }

        return res.json({
            ok: true,
            messages: await getConversation(
                req.user.username,
                otherUser.username
            )
        });

    } catch (error) {
        console.error("[MESSAGES]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải tin nhắn."
        });
    }
});

/* =========================================================
   SOCIAL POSTS + 6 REACTIONS + COMMENTS/REPLIES + REPOSTS
========================================================= */

async function attachPostMeta(posts, currentUserKey) {
    if (!posts.length) return [];

    const postIds = posts.map(p => p.id);

    const [
        reactionsRes,
        commentsRes,
        repostsRes,
        storyShareRes
    ] = await Promise.all([
        pool.query(`
            SELECT post_id, user_key, type
            FROM post_reactions
            WHERE post_id = ANY($1::text[])
        `, [postIds]).catch(err => {
            console.error("[POST META REACTIONS]", err.message);
            return { rows: [] };
        }),
        pool.query(`
            SELECT
                c.id,
                c.post_id,
                c.author_key,
                c.author_username,
                COALESCE(NULLIF(u.avatar, ''), c.author_avatar, '') AS avatar,
                COALESCE(u.verified, FALSE) AS verified,
                COALESCE(u.badges, '[]') AS badges,
                COALESCE(u.nitro_tier, 'none') AS nitro_tier,
                COALESCE(u.nitro_months, 0) AS nitro_months,
                COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
                COALESCE(u.avatar_frame, 'none') AS avatar_frame,
                COALESCE(ru.verified, FALSE) AS reply_to_verified,
                COALESCE(ru.badges, '[]') AS reply_to_badges,
                c.content,
                c.parent_id,
                c.reply_to_username,
                c.created_at
            FROM post_comments c
            LEFT JOIN users u ON u.username_key = c.author_key
            LEFT JOIN users ru ON ru.username_key = LOWER(TRIM(c.reply_to_username))
            WHERE c.post_id = ANY($1::text[])
            ORDER BY c.created_at ASC
        `, [postIds]).catch(err => {
            console.error("[POST META COMMENTS]", err.message);
            return { rows: [] };
        }),
        pool.query(`
            SELECT post_id, user_key
            FROM post_reposts
            WHERE post_id = ANY($1::text[])
        `, [postIds]).catch(err => {
            console.error("[POST META REPOSTS]", err.message);
            return { rows: [] };
        }),
        pool.query(`
            SELECT shared_post_id, COUNT(*)::int AS share_count
            FROM stories
            WHERE shared_post_id = ANY($1::text[])
            GROUP BY shared_post_id
        `, [postIds]).catch(err => {
            console.error("[POST META STORIES]", err.message);
            return { rows: [] };
        })
    ]);

    const reactionMap = new Map();
    for (const r of reactionsRes.rows) {
        if (!reactionMap.has(r.post_id)) {
            reactionMap.set(r.post_id, {
                counts: emptyReactionCounts(),
                total: 0,
                myReaction: null
            });
        }
        const item = reactionMap.get(r.post_id);
        const type = VALID_REACTIONS.includes(r.type) ? r.type : "like";
        item.counts[type] += 1;
        item.total += 1;
        if (r.user_key === currentUserKey) {
            item.myReaction = type;
        }
    }

    const commentMap = new Map();
    for (const c of commentsRes.rows) {
        if (!commentMap.has(c.post_id)) commentMap.set(c.post_id, []);
        const cNitro = resolveNitroState(c.nitro_tier, c.nitro_expires_at, c.avatar_frame, c.nitro_months);
        commentMap.get(c.post_id).push({
            id: c.id,
            postId: c.post_id,
            username: c.author_username,
            avatar: c.avatar || "",
            verified: parseUserBadges(c.badges, Boolean(c.verified)).includes("verified"),
            badges: parseUserBadges(c.badges, Boolean(c.verified)),
            nitroTier: cNitro.nitroTier,
            nitroMonths: cNitro.nitroMonths,
            avatarFrame: cNitro.avatarFrame,
            content: c.content || "",
            parentId: c.parent_id || null,
            replyToUsername: c.reply_to_username || "",
            replyToVerified: parseUserBadges(c.reply_to_badges, Boolean(c.reply_to_verified)).includes("verified"),
            replyToBadges: parseUserBadges(c.reply_to_badges, Boolean(c.reply_to_verified)),
            createdAt: Number(c.created_at) || 0,
            mine: c.author_key === currentUserKey
        });
    }

    const repostMap = new Map();
    for (const rp of repostsRes.rows) {
        if (!repostMap.has(rp.post_id)) {
            repostMap.set(rp.post_id, { count: 0, reposted: false });
        }
        const entry = repostMap.get(rp.post_id);
        entry.count += 1;
        if (rp.user_key === currentUserKey) {
            entry.reposted = true;
        }
    }

    const shareMap = new Map();
    for (const s of storyShareRes.rows) {
        shareMap.set(s.shared_post_id, Number(s.share_count));
    }

    return posts.map(p => {
        const meta = reactionMap.get(p.id) || {
            counts: emptyReactionCounts(),
            total: 0,
            myReaction: null
        };
        const rpMeta = repostMap.get(p.id) || {
            count: 0,
            reposted: false
        };

        return {
            ...p,
            reactionCounts: meta.counts,
            reactionsTotal: meta.total,
            myReaction: meta.myReaction,
            likesCount: meta.counts.like,
            heartsCount: meta.counts.heart,
            liked: meta.myReaction === "like",
            hearted: meta.myReaction === "heart",
            repostsCount: rpMeta.count,
            reposted: rpMeta.reposted,
            sharesToStoryCount: shareMap.get(p.id) || 0,
            comments: commentMap.get(p.id) || []
        };
    });
}

async function handleCreatePost(req, res) {
    try {
        const rawContent = req.body?.content !== undefined
            ? req.body.content
            : req.body?.text;
        const content = cleanText(rawContent, 10000);

        let image = typeof req.body?.image === "string"
            ? req.body.image
            : "";
        let video = typeof req.body?.video === "string"
            ? req.body.video
            : "";

        if (!image && !video && typeof req.body?.media === "string") {
            if (req.body.media.startsWith("data:video/")) {
                video = req.body.media;
            } else if (req.body.media.startsWith("data:image/")) {
                image = req.body.media;
            }
        }

        if (!content && !image && !video) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Bài viết cần có nội dung, hình ảnh hoặc video."
            });
        }

        if (image && !validImage(image, 20 * 1024 * 1024)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh bài viết không hợp lệ hoặc quá lớn."
            });
        }

        if (video && !validVideo(video, 70 * 1024 * 1024)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Video bài viết không hợp lệ hoặc quá lớn (tối đa 45MB)."
            });
        }

        const user = req.user;

        const post = {
            id: createID(),
            author_key: user.usernameKey,
            author_username: user.username,
            author_avatar: user.avatar || "",
            content,
            image,
            video,
            created_at: now()
        };

        await pool.query(`
            INSERT INTO posts (
                id,
                author_key,
                author_username,
                author_avatar,
                content,
                image,
                video,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `, [
            post.id,
            post.author_key,
            post.author_username,
            post.author_avatar,
            post.content,
            post.image,
            post.video,
            post.created_at
        ]);

        const responsePost = {
            id: post.id,
            username: post.author_username,
            avatar: post.author_avatar,
            verified: Boolean(user.verified),
            nitroTier: user.nitroTier,
            nitroMonths: user.nitroMonths,
            avatarFrame: user.avatarFrame,
            content: post.content,
            image: post.image,
            video: post.video,
            time: post.created_at,
            createdAt: post.created_at,
            reactionCounts: emptyReactionCounts(),
            reactionsTotal: 0,
            myReaction: null,
            likesCount: 0,
            heartsCount: 0,
            liked: false,
            hearted: false,
            repostsCount: 0,
            reposted: false,
            sharesToStoryCount: 0,
            comments: [],
            mine: true
        };

        io.emit("new_post", { ...responsePost, mine: false });

        return res.status(201).json({
            success: true,
            ok: true,
            message: "Đăng bài viết thành công.",
            post: responsePost
        });

    } catch (error) {
        console.error("[CREATE POST]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể đăng bài viết."
        });
    }
}

async function handleGetPosts(req, res) {
    try {
        const limit = Math.min(
            Math.max(Number.parseInt(req.query.limit, 10) || 25, 1),
            100
        );

        const before = Number(req.query.before);

        let result;

        if (Number.isFinite(before) && before > 0) {
            result = await pool.query(`
                SELECT
                    p.id,
                    p.author_key,
                    p.author_username,
                    p.author_avatar,
                    p.content,
                    p.image,
                    COALESCE(p.video, '') AS video,
                    p.created_at,
                    COALESCE(NULLIF(u.avatar, ''), p.author_avatar, '') AS current_avatar,
                    COALESCE(u.verified, FALSE) AS author_verified,
                    COALESCE(u.badges, '[]') AS author_badges,
                    COALESCE(u.nitro_tier, 'none') AS author_nitro_tier,
                    COALESCE(u.nitro_months, 0) AS author_nitro_months,
                    COALESCE(u.nitro_expires_at, 0) AS author_nitro_expires_at,
                    COALESCE(u.avatar_frame, 'none') AS author_avatar_frame
                FROM posts p
                LEFT JOIN users u ON u.username_key = p.author_key
                WHERE p.created_at < $1
                ORDER BY p.created_at DESC
                LIMIT $2
            `, [before, limit]);
        } else {
            result = await pool.query(`
                SELECT
                    p.id,
                    p.author_key,
                    p.author_username,
                    p.author_avatar,
                    p.content,
                    p.image,
                    COALESCE(p.video, '') AS video,
                    p.created_at,
                    COALESCE(NULLIF(u.avatar, ''), p.author_avatar, '') AS current_avatar,
                    COALESCE(u.verified, FALSE) AS author_verified,
                    COALESCE(u.badges, '[]') AS author_badges,
                    COALESCE(u.nitro_tier, 'none') AS author_nitro_tier,
                    COALESCE(u.nitro_months, 0) AS author_nitro_months,
                    COALESCE(u.nitro_expires_at, 0) AS author_nitro_expires_at,
                    COALESCE(u.avatar_frame, 'none') AS author_avatar_frame
                FROM posts p
                LEFT JOIN users u ON u.username_key = p.author_key
                ORDER BY p.created_at DESC
                LIMIT $1
            `, [limit]);
        }

        const currentKey = req.user.usernameKey;

        const basePosts = result.rows.map(row => {
            const nitro = resolveNitroState(
                row.author_nitro_tier,
                row.author_nitro_expires_at,
                row.author_avatar_frame,
                row.author_nitro_months
            );
            return {
                id: row.id,
                username: row.author_username,
                avatar: row.current_avatar || "",
                verified: parseUserBadges(row.author_badges, Boolean(row.author_verified)).includes("verified"),
                badges: parseUserBadges(row.author_badges, Boolean(row.author_verified)),
                nitroTier: nitro.nitroTier,
                nitroMonths: nitro.nitroMonths,
                avatarFrame: nitro.avatarFrame,
                content: row.content || "",
                image: row.image || "",
                video: row.video || "",
                time: Number(row.created_at),
                createdAt: Number(row.created_at),
                mine: row.author_key === currentKey
            };
        });

        const posts = await attachPostMeta(basePosts, currentKey);

        return res.json({
            success: true,
            ok: true,
            posts
        });

    } catch (error) {
        console.error("[GET POSTS]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể tải bảng tin."
        });
    }
}

app.post("/api/posts", requireAuth, handleCreatePost);
app.get("/api/posts", requireAuth, handleGetPosts);
app.get("/api/feed", requireAuth, handleGetPosts);

/* REACT TO POST (6 EMOTIONS, TOGGLE/SWITCH) */

app.post("/api/posts/:id/react", requireAuth, async (req, res) => {
    const client = await pool.connect();

    try {
        const postId = String(req.params.id || "").slice(0, 150);
        const requestedType = String(req.body?.type || "like").toLowerCase();
        const type = VALID_REACTIONS.includes(requestedType) ? requestedType : "like";
        const userKey = req.user.usernameKey;

        const postExists = await client.query(
            `SELECT id FROM posts WHERE id = $1 LIMIT 1`,
            [postId]
        );

        if (!postExists.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy bài viết."
            });
        }

        await client.query("BEGIN");

        const existingSame = await client.query(`
            SELECT id
            FROM post_reactions
            WHERE post_id = $1 AND user_key = $2 AND type = $3
            LIMIT 1
        `, [postId, userKey, type]);

        let myReaction = null;

        if (existingSame.rows.length) {
            await client.query(
                `DELETE FROM post_reactions WHERE post_id = $1 AND user_key = $2`,
                [postId, userKey]
            );
            myReaction = null;
        } else {
            await client.query(
                `DELETE FROM post_reactions WHERE post_id = $1 AND user_key = $2`,
                [postId, userKey]
            );
            await client.query(`
                INSERT INTO post_reactions (
                    id,
                    post_id,
                    user_key,
                    type,
                    created_at
                )
                VALUES ($1,$2,$3,$4,$5)
            `, [createID(), postId, userKey, type, now()]);
            myReaction = type;
        }

        const countsRes = await client.query(`
            SELECT type, COUNT(*)::int AS cnt
            FROM post_reactions
            WHERE post_id = $1
            GROUP BY type
        `, [postId]);

        await client.query("COMMIT");

        const reactionCounts = emptyReactionCounts();
        let reactionsTotal = 0;

        for (const row of countsRes.rows) {
            const k = VALID_REACTIONS.includes(row.type) ? row.type : "like";
            reactionCounts[k] += Number(row.cnt);
            reactionsTotal += Number(row.cnt);
        }

        const payload = {
            postId,
            myReaction,
            byUser: req.user.username,
            reactionCounts,
            reactionsTotal,
            likesCount: reactionCounts.like,
            heartsCount: reactionCounts.heart
        };

        io.emit("post_reacted", payload);

        return res.json({
            ok: true,
            success: true,
            ...payload
        });

    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch {}

        console.error("[POST REACT]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể cập nhật cảm xúc bài viết."
        });
    } finally {
        client.release();
    }
});

/* REPOST (TIKTOK-STYLE) */

app.post("/api/posts/:id/repost", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);
        const userKey = req.user.usernameKey;

        const postExists = await pool.query(
            `SELECT id FROM posts WHERE id = $1 LIMIT 1`,
            [postId]
        );

        if (!postExists.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy bài viết."
            });
        }

        const existing = await pool.query(`
            SELECT id
            FROM post_reposts
            WHERE post_id = $1 AND user_key = $2
            LIMIT 1
        `, [postId, userKey]);

        let reposted = false;

        if (existing.rows.length) {
            await pool.query(
                `DELETE FROM post_reposts WHERE id = $1`,
                [existing.rows[0].id]
            );
            reposted = false;
        } else {
            await pool.query(`
                INSERT INTO post_reposts (
                    id,
                    post_id,
                    user_key,
                    username,
                    created_at
                )
                VALUES ($1,$2,$3,$4,$5)
            `, [createID(), postId, userKey, req.user.username, now()]);
            reposted = true;
        }

        const countRes = await pool.query(
            `SELECT COUNT(*)::int AS cnt FROM post_reposts WHERE post_id = $1`,
            [postId]
        );

        const repostsCount = Number(countRes.rows[0].cnt);

        io.emit("post_reposted", {
            postId,
            byUser: req.user.username,
            reposted,
            repostsCount
        });

        return res.json({
            ok: true,
            success: true,
            postId,
            reposted,
            repostsCount
        });

    } catch (error) {
        console.error("[POST REPOST]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể đăng lại bài viết."
        });
    }
});

/* POST COMMENTS + NESTED REPLIES */

app.get("/api/posts/:id/comments", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);

        const rows = await pool.query(`
            SELECT
                c.id,
                c.post_id,
                c.author_key,
                c.author_username,
                COALESCE(NULLIF(u.avatar, ''), c.author_avatar, '') AS avatar,
                COALESCE(u.verified, FALSE) AS verified,
                COALESCE(u.badges, '[]') AS badges,
                COALESCE(u.nitro_tier, 'none') AS nitro_tier,
                COALESCE(u.nitro_months, 0) AS nitro_months,
                COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
                COALESCE(u.avatar_frame, 'none') AS avatar_frame,
                COALESCE(ru.verified, FALSE) AS reply_to_verified,
                COALESCE(ru.badges, '[]') AS reply_to_badges,
                c.content,
                c.parent_id,
                c.reply_to_username,
                c.created_at
            FROM post_comments c
            LEFT JOIN users u ON u.username_key = c.author_key
            LEFT JOIN users ru ON ru.username_key = LOWER(TRIM(c.reply_to_username))
            WHERE c.post_id = $1
            ORDER BY c.created_at ASC
        `, [postId]);

        return res.json({
            ok: true,
            success: true,
            comments: rows.rows.map(c => {
                const cNitro = resolveNitroState(c.nitro_tier, c.nitro_expires_at, c.avatar_frame, c.nitro_months);
                return {
                    id: c.id,
                    postId: c.post_id,
                    username: c.author_username,
                    avatar: c.avatar || "",
                    verified: parseUserBadges(c.badges, Boolean(c.verified)).includes("verified"),
                    badges: parseUserBadges(c.badges, Boolean(c.verified)),
                    nitroTier: cNitro.nitroTier,
                    nitroMonths: cNitro.nitroMonths,
                    avatarFrame: cNitro.avatarFrame,
                    content: c.content || "",
                    parentId: c.parent_id || null,
                    replyToUsername: c.reply_to_username || "",
                    replyToVerified: parseUserBadges(c.reply_to_badges, Boolean(c.reply_to_verified)).includes("verified"),
                    replyToBadges: parseUserBadges(c.reply_to_badges, Boolean(c.reply_to_verified)),
                    createdAt: Number(c.created_at) || 0,
                    mine: c.author_key === req.user.usernameKey
                };
            })
        });

    } catch (error) {
        console.error("[GET COMMENTS]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể tải bình luận."
        });
    }
});

app.post("/api/posts/:id/comments", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);
        const content = cleanText(req.body?.content ?? req.body?.text, 2000);
        const parentId = req.body?.parentId
            ? String(req.body.parentId).slice(0, 150)
            : null;
        const replyToUsername = cleanUsername(req.body?.replyToUsername || "");

        if (!content) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Nội dung bình luận trống."
            });
        }

        const postExists = await pool.query(
            `SELECT id FROM posts WHERE id = $1 LIMIT 1`,
            [postId]
        );

        if (!postExists.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy bài viết."
            });
        }

        const replyTargetUser = replyToUsername ? await getUser(replyToUsername) : null;
        const comment = {
            id: createID(),
            postId,
            username: req.user.username,
            avatar: req.user.avatar || "",
            verified: Boolean(req.user.verified),
            nitroTier: req.user.nitroTier,
            nitroMonths: req.user.nitroMonths,
            avatarFrame: req.user.avatarFrame,
            content,
            parentId,
            replyToUsername,
            replyToVerified: Boolean(replyTargetUser?.verified),
            createdAt: now(),
            mine: true
        };

        await pool.query(`
            INSERT INTO post_comments (
                id,
                post_id,
                author_key,
                author_username,
                author_avatar,
                content,
                parent_id,
                reply_to_username,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        `, [
            comment.id,
            postId,
            req.user.usernameKey,
            req.user.username,
            req.user.avatar || "",
            content,
            parentId,
            replyToUsername,
            comment.createdAt
        ]);

        io.emit("post_commented", { ...comment, mine: false });

        return res.status(201).json({
            ok: true,
            success: true,
            comment
        });

    } catch (error) {
        console.error("[POST COMMENT]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể gửi bình luận."
        });
    }
});

app.delete("/api/posts/:id/comments/:commentId", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);
        const commentId = String(req.params.commentId || "").slice(0, 150);
        const userKey = req.user.usernameKey;

        const commentRes = await pool.query(`
            SELECT c.id, c.author_key, p.author_key AS post_owner_key
            FROM post_comments c
            LEFT JOIN posts p ON p.id = c.post_id
            WHERE c.id = $1 AND c.post_id = $2
            LIMIT 1
        `, [commentId, postId]);

        if (!commentRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy bình luận."
            });
        }

        const row = commentRes.rows[0];
        if (row.author_key !== userKey && row.post_owner_key !== userKey) {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Bạn không có quyền xóa bình luận này."
            });
        }

        await pool.query(
            `DELETE FROM post_comments WHERE id = $1 OR parent_id = $1`,
            [commentId]
        );

        io.emit("post_comment_deleted", {
            postId,
            commentId
        });

        return res.json({
            ok: true,
            success: true,
            postId,
            commentId
        });

    } catch (error) {
        console.error("[DELETE COMMENT]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể xóa bình luận."
        });
    }
});

app.delete("/api/posts/:id", requireAuth, async (req, res) => {
    const client = await pool.connect();

    try {
        const postId = String(req.params.id || "").slice(0, 150);

        if (!postId) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Thiếu ID bài viết."
            });
        }

        await client.query("BEGIN");

        const result = await client.query(`
            DELETE FROM posts
            WHERE id = $1 AND author_key = $2
            RETURNING id
        `, [postId, req.user.usernameKey]);

        if (!result.rows.length) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                ok: false,
                message: "Không tìm thấy bài viết hoặc bạn không có quyền xóa."
            });
        }

        await client.query(`DELETE FROM post_reactions WHERE post_id = $1`, [postId]);
        await client.query(`DELETE FROM post_comments WHERE post_id = $1`, [postId]);
        await client.query(`DELETE FROM post_reposts WHERE post_id = $1`, [postId]);

        await client.query("COMMIT");

        io.emit("post_deleted", { id: postId });

        return res.json({
            success: true,
            ok: true,
            message: "Đã xóa bài viết.",
            id: postId
        });

    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch {}

        console.error("[DELETE POST]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể xóa bài viết."
        });
    } finally {
        client.release();
    }
});

/* =========================================================
   STORIES (24H) + SHARE POST TO STORY + LIKE + DELETE
========================================================= */

app.post("/api/stories", requireAuth, async (req, res) => {
    try {
        const sharedPostId = req.body?.sharedPostId
            ? String(req.body.sharedPostId).slice(0, 150)
            : null;
        let text = cleanText(req.body?.caption || req.body?.text, 2000);
        let image = typeof req.body?.image === "string"
            ? req.body.image
            : "";
        let video = typeof req.body?.video === "string"
            ? req.body.video
            : "";
        const bgColor = cleanText(req.body?.bgColor, 40);

        if (image && !validImage(image, 20 * 1024 * 1024)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Ảnh Story không hợp lệ hoặc quá lớn."
            });
        }

        if (video && !validVideo(video, 70 * 1024 * 1024)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Video Story không hợp lệ hoặc quá lớn."
            });
        }

        if (sharedPostId) {
            const postRes = await pool.query(
                `SELECT id, author_username, content, image, COALESCE(video, '') AS video FROM posts WHERE id = $1 LIMIT 1`,
                [sharedPostId]
            );

            if (!postRes.rows.length) {
                return res.status(404).json({
                    ok: false,
                    success: false,
                    message: "Bài viết chia sẻ không tồn tại."
                });
            }

            const p = postRes.rows[0];
            if (!text) {
                text = p.content
                    ? `Chia sẻ từ ${p.author_username}: ${p.content}`
                    : `Chia sẻ bài viết từ ${p.author_username}`;
            }
            if (!image && p.image) {
                image = p.image;
            }
            if (!video && p.video) {
                video = p.video;
            }
        }

        if (!text && !image && !video) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Story cần có nội dung, hình ảnh hoặc video."
            });
        }

        const createdAt = now();

        const story = {
            id: createID(),
            username: req.user.username,
            avatar: req.user.avatar || "",
            nitroTier: req.user.nitroTier,
            nitroMonths: req.user.nitroMonths,
            avatarFrame: req.user.avatarFrame,
            caption: text,
            text,
            image,
            video,
            bgColor,
            sharedPostId,
            createdAt,
            expiresAt: createdAt + STORY_TTL_MS,
            likesCount: 0,
            liked: false,
            mine: true
        };

        await pool.query(`
            INSERT INTO stories (
                id,
                author_key,
                author_username,
                author_avatar,
                text,
                image,
                video,
                bg_color,
                shared_post_id,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        `, [
            story.id,
            req.user.usernameKey,
            req.user.username,
            req.user.avatar || "",
            story.text,
            story.image,
            story.video,
            story.bgColor,
            story.sharedPostId,
            story.createdAt
        ]);

        story.verified = Boolean(req.user.verified);
        story.badges = Array.isArray(req.user.badges) ? req.user.badges : [];
        io.emit("new_story", { ...story, mine: false });

        if (sharedPostId) {
            const shareCountRes = await pool.query(
                `SELECT COUNT(*)::int AS share_count FROM stories WHERE shared_post_id = $1`,
                [sharedPostId]
            );
            io.emit("post_shared_to_story", {
                postId: sharedPostId,
                storyId: story.id,
                byUser: req.user.username,
                sharesToStoryCount: shareCountRes.rows[0].share_count
            });
        }

        return res.status(201).json({
            ok: true,
            success: true,
            message: "Đã đăng Story 24h.",
            story
        });

    } catch (error) {
        console.error("[CREATE STORY]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể đăng Story."
        });
    }
});

app.get("/api/stories", requireAuth, async (req, res) => {
    try {
        const userKey = req.user.usernameKey;
        const cutoff = now() - STORY_TTL_MS;

        const rows = await pool.query(`
            SELECT
                s.id,
                s.author_key,
                s.author_username,
                COALESCE(NULLIF(u.avatar, ''), s.author_avatar, '') AS avatar,
                COALESCE(u.verified, FALSE) AS verified,
                COALESCE(u.badges, '[]') AS badges,
                COALESCE(u.nitro_tier, 'none') AS nitro_tier,
                COALESCE(u.nitro_months, 0) AS nitro_months,
                COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
                COALESCE(u.avatar_frame, 'none') AS avatar_frame,
                s.text,
                s.image,
                COALESCE(s.video, '') AS video,
                COALESCE(s.bg_color, '') AS bg_color,
                s.shared_post_id,
                s.created_at,
                COUNT(sl.id)::int AS likes_count,
                BOOL_OR(sl.user_key = $1) AS liked
            FROM stories s
            LEFT JOIN users u ON u.username_key = s.author_key
            LEFT JOIN story_likes sl ON sl.story_id = s.id
            WHERE s.created_at > $2
            GROUP BY s.id, u.avatar, u.verified, u.badges, u.nitro_tier, u.nitro_months, u.nitro_expires_at, u.avatar_frame
            ORDER BY s.created_at DESC
            LIMIT 100
        `, [userKey, cutoff]);

        return res.json({
            ok: true,
            success: true,
            stories: rows.rows.map(r => {
                const createdAt = Number(r.created_at);
                const sNitro = resolveNitroState(r.nitro_tier, r.nitro_expires_at, r.avatar_frame, r.nitro_months);
                return {
                    id: r.id,
                    username: r.author_username,
                    avatar: r.avatar || "",
                    verified: parseUserBadges(r.badges, Boolean(r.verified)).includes("verified"),
                    badges: parseUserBadges(r.badges, Boolean(r.verified)),
                    nitroTier: sNitro.nitroTier,
                    nitroMonths: sNitro.nitroMonths,
                    avatarFrame: sNitro.avatarFrame,
                    caption: r.text || "",
                    text: r.text || "",
                    image: r.image || "",
                    video: r.video || "",
                    bgColor: r.bg_color || "",
                    sharedPostId: r.shared_post_id || null,
                    createdAt,
                    expiresAt: createdAt + STORY_TTL_MS,
                    likesCount: Number(r.likes_count),
                    liked: !!r.liked,
                    mine: r.author_key === userKey
                };
            })
        });

    } catch (error) {
        console.error("[GET STORIES]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể tải danh sách Story."
        });
    }
});

app.post("/api/stories/:id/like", requireAuth, async (req, res) => {
    try {
        const storyId = String(req.params.id || "").slice(0, 150);
        const userKey = req.user.usernameKey;

        const storyExists = await pool.query(
            `SELECT id FROM stories WHERE id = $1 LIMIT 1`,
            [storyId]
        );

        if (!storyExists.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy Story."
            });
        }

        const existing = await pool.query(`
            SELECT id
            FROM story_likes
            WHERE story_id = $1 AND user_key = $2
            LIMIT 1
        `, [storyId, userKey]);

        let liked = false;

        if (existing.rows.length) {
            await pool.query(
                `DELETE FROM story_likes WHERE id = $1`,
                [existing.rows[0].id]
            );
            liked = false;
        } else {
            await pool.query(`
                INSERT INTO story_likes (
                    id,
                    story_id,
                    user_key,
                    created_at
                )
                VALUES ($1,$2,$3,$4)
            `, [createID(), storyId, userKey, now()]);
            liked = true;
        }

        const countRes = await pool.query(
            `SELECT COUNT(*)::int AS likes_count FROM story_likes WHERE story_id = $1`,
            [storyId]
        );

        const payload = {
            storyId,
            liked,
            byUser: req.user.username,
            likesCount: countRes.rows[0].likes_count
        };

        io.emit("story_liked", payload);

        return res.json({
            ok: true,
            success: true,
            ...payload
        });

    } catch (error) {
        console.error("[LIKE STORY]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể thích Story."
        });
    }
});

app.delete("/api/stories/:id", requireAuth, async (req, res) => {
    try {
        const storyId = String(req.params.id || "").slice(0, 150);

        const delRes = await pool.query(`
            DELETE FROM stories
            WHERE id = $1 AND author_key = $2
            RETURNING id
        `, [storyId, req.user.usernameKey]);

        if (!delRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy Story hoặc bạn không có quyền xóa."
            });
        }

        await pool.query(`DELETE FROM story_likes WHERE story_id = $1`, [storyId]);

        io.emit("story_deleted", { id: storyId });

        return res.json({
            ok: true,
            success: true,
            id: storyId
        });

    } catch (error) {
        console.error("[DELETE STORY]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể xóa Story."
        });
    }
});

/* =========================================================
   FRIENDS
========================================================= */

async function hasFriend(userA, userB) {
    const a = normalizeUsername(userA);
    const b = normalizeUsername(userB);

    const result = await pool.query(`
        SELECT 1
        FROM friendships
        WHERE
            (user_a = $1 AND user_b = $2)
            OR
            (user_a = $2 AND user_b = $1)
        LIMIT 1
    `, [a, b]);

    return result.rows.length > 0;
}

async function addFriendship(userA, userB) {

    const a = normalizeUsername(userA);
    const b = normalizeUsername(userB);

    if (!a || !b || a === b) return false;

    if (await hasFriend(a, b)) return true;

    await pool.query(`
        INSERT INTO friendships (
            id,
            user_a,
            user_b,
            created_at
        )
        VALUES ($1,$2,$3,$4)
        ON CONFLICT DO NOTHING
    `, [createID(), a, b, now()]);

    return true;
}

async function hasPendingRequest(from, to) {
    const result = await pool.query(`
        SELECT 1
        FROM friend_requests
        WHERE
            from_key = $1
            AND to_key = $2
            AND status = 'pending'
        LIMIT 1
    `, [
        normalizeUsername(from),
        normalizeUsername(to)
    ]);

    return result.rows.length > 0;
}

/* FRIEND COUNT */

app.get("/api/friends/count/:username", requireAuth, async (req, res) => {
    try {
        const key = normalizeUsername(req.params.username);

        const user = await getUser(key);

        if (!user) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy tài khoản."
            });
        }

        const count = await getFriendCount(key);

        return res.json({
            ok: true,
            username: user.username,
            friendCount: count,
            count
        });

    } catch (error) {
        console.error("[FRIEND COUNT]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể đếm bạn bè."
        });
    }
});

/* FRIEND LIST */

app.get("/api/friends/:username", requireAuth, async (req, res) => {
    try {
        const username = normalizeUsername(req.params.username);

        if (username !== req.user.usernameKey) {
            return res.status(403).json({
                ok: false,
                message: "Không được xem danh sách bạn của tài khoản khác."
            });
        }

        const result = await pool.query(`
            SELECT
                CASE
                    WHEN f.user_a = $1 THEN f.user_b
                    ELSE f.user_a
                END AS friend_key
            FROM friendships f
            WHERE f.user_a = $1 OR f.user_b = $1
            ORDER BY f.created_at DESC
        `, [username]);

        const friends = [];

        for (const row of result.rows) {
            const user = await getUser(row.friend_key);

            if (!user) continue;

            friends.push({
                username: user.username,
                avatar: user.avatar,
                verified: Boolean(user.verified),
                badges: Array.isArray(user.badges) ? user.badges : [],
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                avatarFrame: user.avatarFrame,
                online: isUserOnline(user.username)
            });
        }

        return res.json({
            ok: true,
            friends,
            friendCount: friends.length,
            count: friends.length
        });

    } catch (error) {
        console.error("[FRIENDS]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải danh sách bạn."
        });
    }
});

/* FRIEND REQUEST LIST */

app.get("/api/friend-requests/:username", requireAuth, async (req, res) => {
    try {
        const username = normalizeUsername(req.params.username);

        if (username !== req.user.usernameKey) {
            return res.status(403).json({
                ok: false,
                message: "Không hợp lệ."
            });
        }

        const incoming = await pool.query(`
            SELECT
                id,
                from_key AS "from",
                to_key AS "to",
                from_username AS "fromUsername",
                to_username AS "toUsername",
                status,
                created_at AS "createdAt"
            FROM friend_requests
            WHERE to_key = $1 AND status = 'pending'
            ORDER BY created_at DESC
        `, [username]);

        const outgoing = await pool.query(`
            SELECT
                id,
                from_key AS "from",
                to_key AS "to",
                from_username AS "fromUsername",
                to_username AS "toUsername",
                status,
                created_at AS "createdAt"
            FROM friend_requests
            WHERE from_key = $1 AND status = 'pending'
            ORDER BY created_at DESC
        `, [username]);

        return res.json({
            ok: true,
            incoming: incoming.rows,
            outgoing: outgoing.rows
        });

    } catch (error) {
        console.error("[FRIEND REQUESTS]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải lời mời kết bạn."
        });
    }
});

/* REMOVE FRIEND */

app.delete("/api/friends/:username", requireAuth, async (req, res) => {
    try {
        const friendKey = normalizeUsername(req.params.username);
        const myKey = req.user.usernameKey;

        if (!friendKey || friendKey === myKey) {
            return res.status(400).json({
                ok: false,
                message: "Tài khoản không hợp lệ."
            });
        }

        const result = await pool.query(`
            DELETE FROM friendships
            WHERE
                (user_a = $1 AND user_b = $2)
                OR
                (user_a = $2 AND user_b = $1)
            RETURNING id
        `, [myKey, friendKey]);

        if (!result.rows.length) {
            return res.status(404).json({
                ok: false,
                message: "Hai tài khoản chưa kết bạn."
            });
        }

        const myCount = await getFriendCount(myKey);
        const theirCount = await getFriendCount(friendKey);

        sendToUser(req.user.username, "friend_removed", {
            username: friendKey,
            friendCount: myCount
        });

        const friend = await getUser(friendKey);

        if (friend) {
            sendToUser(friend.username, "friend_removed", {
                username: req.user.username,
                friendCount: theirCount
            });
        }

        return res.json({
            ok: true,
            success: true,
            friendCount: myCount,
            message: "Đã hủy kết bạn."
        });

    } catch (error) {
        console.error("[REMOVE FRIEND]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể hủy kết bạn."
        });
    }
});

/* =========================================================
   GROUPS API + ROLES + MEMBER AVATARS + GROUP CHAT
========================================================= */

async function getGroupMemberCount(groupId) {
    const result = await pool.query(`
        SELECT COUNT(*)::int AS count
        FROM group_members
        WHERE group_id = $1
    `, [groupId]);

    return result.rows[0].count;
}

async function getGroupMemberRole(groupId, usernameKey) {
    const result = await pool.query(`
        SELECT role
        FROM group_members
        WHERE group_id = $1 AND user_key = $2
        LIMIT 1
    `, [groupId, usernameKey]);

    return result.rows.length ? result.rows[0].role : null;
}

async function isGroupMember(groupId, usernameKey) {
    return (await getGroupMemberRole(groupId, usernameKey)) !== null;
}

async function getGroupMemberAvatarsMap(groupIds) {
    const map = new Map();
    if (!groupIds.length) return map;

    const result = await pool.query(`
        SELECT
            gm.group_id,
            gm.username,
            COALESCE(u.avatar, '') AS avatar
        FROM group_members gm
        LEFT JOIN users u ON u.username_key = gm.user_key
        WHERE gm.group_id = ANY($1::text[])
        ORDER BY
            CASE
                WHEN gm.role = 'owner' THEN 0
                WHEN gm.role = 'admin' THEN 1
                WHEN gm.role = 'moderator' THEN 2
                ELSE 3
            END,
            gm.joined_at ASC
    `, [groupIds]);

    for (const row of result.rows) {
        if (!map.has(row.group_id)) map.set(row.group_id, []);
        const list = map.get(row.group_id);
        if (list.length < 15) {
            list.push({
                username: row.username,
                avatar: row.avatar || ""
            });
        }
    }

    return map;
}

async function getGroupMessages(groupId, limit = 100) {
    const result = await pool.query(`
        SELECT
            gm.id,
            gm.group_id,
            gm.sender_username AS username,
            COALESCE(NULLIF(u.avatar, ''), gm.sender_avatar, '') AS avatar,
            COALESCE(u.verified, FALSE) AS verified,
            COALESCE(u.badges, '[]') AS badges,
            COALESCE(u.nitro_tier, 'none') AS nitro_tier,
            COALESCE(u.nitro_months, 0) AS nitro_months,
            COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
            COALESCE(u.avatar_frame, 'none') AS avatar_frame,
            gm.text,
            gm.image,
            gm.message_time AS time
        FROM group_messages gm
        LEFT JOIN users u ON u.username_key = gm.sender_key
        WHERE gm.group_id = $1
        ORDER BY gm.message_time ASC
        LIMIT $2
    `, [groupId, limit]);

    return result.rows.map(r => {
        const nitro = resolveNitroState(
            r.nitro_tier,
            r.nitro_expires_at,
            r.avatar_frame,
            r.nitro_months
        );
        return {
            id: r.id,
            groupId: r.group_id,
            username: r.username,
            avatar: r.avatar || "",
            verified: parseUserBadges(r.badges, Boolean(r.verified)).includes("verified"),
            badges: parseUserBadges(r.badges, Boolean(r.verified)),
            nitroTier: nitro.nitroTier,
            nitroMonths: nitro.nitroMonths,
            avatarFrame: nitro.avatarFrame,
            text: r.text || "",
            image: r.image || "",
            time: Number(r.time)
        };
    });
}

async function getGroupData(groupId, userKey) {

    const result = await pool.query(`
        SELECT
            g.*,
            COUNT(gm.id)::int AS member_count
        FROM social_groups g
        LEFT JOIN group_members gm ON gm.group_id = g.id
        WHERE g.id = $1
        GROUP BY g.id
        LIMIT 1
    `, [groupId]);

    if (!result.rows.length) return null;

    const row = result.rows[0];
    const role = await getGroupMemberRole(groupId, userKey);
    const member = role !== null;
    const isOwner = row.owner_key === userKey;
    const avatarsMap = await getGroupMemberAvatarsMap([groupId]);
    const memberAvatars = avatarsMap.get(groupId) || [];

    if (row.privacy === "private" && !member) {
        return {
            id: row.id,
            name: row.name,
            description: row.description || "",
            avatar: row.avatar || "",
            cover: row.cover || "",
            owner: row.owner_username,
            privacy: row.privacy,
            memberCount: Number(row.member_count),
            memberAvatars: [],
            myRole: null,
            isMember: false,
            isOwner: false,
            restricted: true,
            createdAt: Number(row.created_at)
        };
    }

    return {
        id: row.id,
        name: row.name,
        description: row.description || "",
        avatar: row.avatar || "",
        cover: row.cover || "",
        owner: row.owner_username,
        privacy: row.privacy,
        memberCount: Number(row.member_count),
        memberAvatars,
        myRole: isOwner ? "owner" : (role || null),
        isMember: member,
        isOwner,
        createdAt: Number(row.created_at)
    };
}

/* CREATE GROUP */

app.post("/api/groups", requireAuth, async (req, res) => {
    try {
        const name = cleanText(req.body?.name, 80);
        const description = cleanText(req.body?.description, 1000);
        const avatar = typeof req.body?.avatar === "string"
            ? req.body.avatar
            : "";
        const cover = typeof req.body?.cover === "string"
            ? req.body.cover
            : "";
        const privacy = isValidPrivacy(req.body?.privacy)
            ? req.body.privacy
            : "public";

        if (name.length < 2) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Tên nhóm phải có ít nhất 2 ký tự."
            });
        }

        if (avatar && !validImage(avatar)) {
            return res.status(400).json({
                ok: false,
                message: "Ảnh nhóm không hợp lệ."
            });
        }

        if (cover && !validImage(cover, 20 * 1024 * 1024)) {
            return res.status(400).json({
                ok: false,
                message: "Ảnh bìa nhóm không hợp lệ."
            });
        }

        const user = req.user;
        const groupId = createID();
        const createdAt = now();

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            await client.query(`
                INSERT INTO social_groups (
                    id,
                    name,
                    description,
                    avatar,
                    cover,
                    owner_key,
                    owner_username,
                    privacy,
                    created_at
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
            `, [
                groupId,
                name,
                description,
                avatar,
                cover,
                user.usernameKey,
                user.username,
                privacy,
                createdAt
            ]);

            await client.query(`
                INSERT INTO group_members (
                    id,
                    group_id,
                    user_key,
                    username,
                    role,
                    joined_at
                )
                VALUES ($1,$2,$3,$4,'owner',$5)
            `, [
                createID(),
                groupId,
                user.usernameKey,
                user.username,
                createdAt
            ]);

            await client.query("COMMIT");

        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }

        const group = await getGroupData(groupId, user.usernameKey);

        io.emit("group_created", {
            ...group,
            isMember: false,
            isOwner: false,
            myRole: null
        });

        return res.status(201).json({
            ok: true,
            success: true,
            message: "Tạo nhóm thành công.",
            group
        });

    } catch (error) {
        console.error("[CREATE GROUP]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể tạo nhóm."
        });
    }
});

/* UPDATE GROUP PROFILE - OWNER OR ADMIN */

async function handleUpdateGroup(req, res) {
    try {
        const groupId = String(req.params.id || "").slice(0, 150);

        const groupRes = await pool.query(`
            SELECT *
            FROM social_groups
            WHERE id = $1
            LIMIT 1
        `, [groupId]);

        if (!groupRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy nhóm."
            });
        }

        const currentGroup = groupRes.rows[0];
        const myRole = currentGroup.owner_key === req.user.usernameKey
            ? "owner"
            : await getGroupMemberRole(groupId, req.user.usernameKey);

        if (myRole !== "owner" && myRole !== "admin") {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Chỉ chủ nhóm hoặc quản trị viên mới được chỉnh sửa hồ sơ nhóm."
            });
        }

        const name = req.body?.name !== undefined
            ? cleanText(req.body.name, 80)
            : currentGroup.name;

        const description = req.body?.description !== undefined
            ? cleanText(req.body.description, 1000)
            : currentGroup.description;

        const avatar = req.body?.avatar !== undefined
            ? String(req.body.avatar)
            : currentGroup.avatar;

        const cover = req.body?.cover !== undefined
            ? String(req.body.cover)
            : currentGroup.cover;

        const privacy = req.body?.privacy !== undefined
            ? (isValidPrivacy(req.body.privacy) ? req.body.privacy : currentGroup.privacy)
            : currentGroup.privacy;

        if (name.length < 2) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Tên nhóm phải có ít nhất 2 ký tự."
            });
        }

        if (avatar && !validImage(avatar)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Ảnh đại diện nhóm không hợp lệ."
            });
        }

        if (cover && !validImage(cover, 20 * 1024 * 1024)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Ảnh bìa nhóm không hợp lệ."
            });
        }

        await pool.query(`
            UPDATE social_groups
            SET
                name = $1,
                description = $2,
                avatar = $3,
                cover = $4,
                privacy = $5
            WHERE id = $6
        `, [name, description, avatar, cover, privacy, groupId]);

        const updatedGroup = await getGroupData(groupId, req.user.usernameKey);

        io.emit("group_updated", {
            id: updatedGroup.id,
            name: updatedGroup.name,
            description: updatedGroup.description,
            avatar: updatedGroup.avatar,
            cover: updatedGroup.cover,
            privacy: updatedGroup.privacy,
            memberCount: updatedGroup.memberCount,
            memberAvatars: updatedGroup.memberAvatars
        });

        return res.json({
            ok: true,
            success: true,
            message: "Đã cập nhật hồ sơ nhóm.",
            group: updatedGroup
        });

    } catch (error) {
        console.error("[UPDATE GROUP]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể cập nhật hồ sơ nhóm."
        });
    }
}

app.patch("/api/groups/:id", requireAuth, handleUpdateGroup);
app.post("/api/groups/:id/update", requireAuth, handleUpdateGroup);

/* LIST GROUPS */

app.get("/api/groups", requireAuth, async (req, res) => {
    try {
        const userKey = req.user.usernameKey;

        const result = await pool.query(`
            SELECT
                g.id,
                g.name,
                g.description,
                g.avatar,
                g.cover,
                g.owner_key,
                g.owner_username,
                g.privacy,
                g.created_at,
                COUNT(gm.id)::int AS member_count,
                BOOL_OR(gm.user_key = $1) AS is_member,
                MAX(CASE WHEN gm.user_key = $1 THEN gm.role ELSE NULL END) AS my_role
            FROM social_groups g
            LEFT JOIN group_members gm ON gm.group_id = g.id
            WHERE
                g.privacy = 'public'
                OR EXISTS (
                    SELECT 1
                    FROM group_members mine
                    WHERE mine.group_id = g.id
                    AND mine.user_key = $1
                )
            GROUP BY g.id
            ORDER BY g.created_at DESC
            LIMIT 100
        `, [userKey]);

        const groupIds = result.rows.map(r => r.id);
        const avatarsMap = await getGroupMemberAvatarsMap(groupIds);

        const groups = result.rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description || "",
            avatar: row.avatar || "",
            cover: row.cover || "",
            owner: row.owner_username,
            privacy: row.privacy,
            memberCount: Number(row.member_count),
            memberAvatars: avatarsMap.get(row.id) || [],
            myRole: row.owner_key === userKey ? "owner" : (row.my_role || null),
            isMember: !!row.is_member,
            isOwner: row.owner_key === userKey,
            createdAt: Number(row.created_at)
        }));

        return res.json({
            ok: true,
            success: true,
            groups
        });

    } catch (error) {
        console.error("[GET GROUPS]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải danh sách nhóm."
        });
    }
});

/* MY GROUPS */

app.get("/api/my-groups", requireAuth, async (req, res) => {
    try {
        const userKey = req.user.usernameKey;

        const result = await pool.query(`
            SELECT
                g.id,
                g.name,
                g.description,
                g.avatar,
                g.cover,
                g.owner_key,
                g.owner_username,
                g.privacy,
                g.created_at,
                mine.role AS my_role,
                COUNT(all_members.id)::int AS member_count
            FROM group_members mine
            JOIN social_groups g ON g.id = mine.group_id
            LEFT JOIN group_members all_members
                ON all_members.group_id = g.id
            WHERE mine.user_key = $1
            GROUP BY g.id, mine.role
            ORDER BY g.created_at DESC
        `, [userKey]);

        const groupIds = result.rows.map(r => r.id);
        const avatarsMap = await getGroupMemberAvatarsMap(groupIds);

        const groups = result.rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description || "",
            avatar: row.avatar || "",
            cover: row.cover || "",
            owner: row.owner_username,
            privacy: row.privacy,
            memberCount: Number(row.member_count),
            memberAvatars: avatarsMap.get(row.id) || [],
            myRole: row.owner_key === userKey ? "owner" : (row.my_role || "member"),
            isMember: true,
            isOwner: row.owner_key === userKey,
            createdAt: Number(row.created_at)
        }));

        return res.json({
            ok: true,
            success: true,
            groups
        });

    } catch (error) {
        console.error("[MY GROUPS]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải nhóm của bạn."
        });
    }
});

/* GROUP DETAIL */

app.get("/api/groups/:id", requireAuth, async (req, res) => {
    try {
        const group = await getGroupData(
            String(req.params.id).slice(0, 150),
            req.user.usernameKey
        );

        if (!group) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy nhóm."
            });
        }

        if (group.restricted) {
            return res.status(403).json({
                ok: false,
                message: "Đây là nhóm riêng tư.",
                group
            });
        }

        return res.json({
            ok: true,
            success: true,
            group
        });

    } catch (error) {
        console.error("[GROUP DETAIL]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải nhóm."
        });
    }
});

/* GROUP MEMBERS */

app.get("/api/groups/:id/members", requireAuth, async (req, res) => {
    try {
        const groupId = String(req.params.id).slice(0, 150);

        const group = await pool.query(`
            SELECT id, privacy
            FROM social_groups
            WHERE id = $1
        `, [groupId]);

        if (!group.rows.length) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy nhóm."
            });
        }

        const member = await isGroupMember(
            groupId,
            req.user.usernameKey
        );

        if (group.rows[0].privacy === "private" && !member) {
            return res.status(403).json({
                ok: false,
                message: "Bạn không có quyền xem thành viên nhóm."
            });
        }

        const result = await pool.query(`
            SELECT
                gm.username,
                gm.role,
                gm.joined_at,
                u.avatar,
                COALESCE(u.verified, FALSE) AS verified,
                COALESCE(u.nitro_tier, 'none') AS nitro_tier,
                COALESCE(u.nitro_months, 0) AS nitro_months,
                COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
                COALESCE(u.avatar_frame, 'none') AS avatar_frame
            FROM group_members gm
            LEFT JOIN users u ON u.username_key = gm.user_key
            WHERE gm.group_id = $1
            ORDER BY
                CASE
                    WHEN gm.role = 'owner' THEN 0
                    WHEN gm.role = 'admin' THEN 1
                    WHEN gm.role = 'moderator' THEN 2
                    ELSE 3
                END,
                gm.joined_at ASC
        `, [groupId]);

        const members = result.rows.map(row => {
            const mNitro = resolveNitroState(row.nitro_tier, row.nitro_expires_at, row.avatar_frame, row.nitro_months);
            return {
                username: row.username,
                avatar: row.avatar || "",
                verified: parseUserBadges(row.badges, Boolean(row.verified)).includes("verified"),
                badges: parseUserBadges(row.badges, Boolean(row.verified)),
                nitroTier: mNitro.nitroTier,
                nitroMonths: mNitro.nitroMonths,
                avatarFrame: mNitro.avatarFrame,
                role: row.role,
                joinedAt: Number(row.joined_at),
                online: isUserOnline(row.username)
            };
        });

        return res.json({
            ok: true,
            members,
            count: members.length
        });

    } catch (error) {
        console.error("[GROUP MEMBERS]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải thành viên nhóm."
        });
    }
});

/* ASSIGN / UPDATE GROUP MEMBER ROLE */

app.post("/api/groups/:id/members/:username/role", requireAuth, async (req, res) => {
    try {
        const groupId = String(req.params.id || "").slice(0, 150);
        const targetKey = normalizeUsername(req.params.username);
        const newRole = String(req.body?.role || "").toLowerCase();

        if (!VALID_GROUP_ROLES.includes(newRole)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Role không hợp lệ."
            });
        }

        const groupRes = await pool.query(
            `SELECT id, owner_key FROM social_groups WHERE id = $1 LIMIT 1`,
            [groupId]
        );

        if (!groupRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy nhóm."
            });
        }

        const ownerKey = groupRes.rows[0].owner_key;
        const actorKey = req.user.usernameKey;

        if (targetKey === ownerKey || targetKey === actorKey) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Không thể thay đổi role của chủ nhóm hoặc chính bạn."
            });
        }

        const actorRole = actorKey === ownerKey
            ? "owner"
            : await getGroupMemberRole(groupId, actorKey);

        if (actorRole !== "owner" && actorRole !== "admin") {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Bạn không có quyền cấp role trong nhóm này."
            });
        }

        const targetRole = await getGroupMemberRole(groupId, targetKey);
        if (!targetRole) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Người dùng không phải thành viên nhóm."
            });
        }

        if (actorRole === "admin" && (targetRole === "admin" || newRole === "admin")) {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Chỉ chủ nhóm mới được cấp hoặc gỡ quyền Quản trị viên."
            });
        }

        const updated = await pool.query(`
            UPDATE group_members
            SET role = $1
            WHERE group_id = $2 AND user_key = $3
            RETURNING username, role
        `, [newRole, groupId, targetKey]);

        const payload = {
            groupId,
            username: updated.rows[0].username,
            role: updated.rows[0].role
        };

        io.emit("group_member_role_updated", payload);

        return res.json({
            ok: true,
            success: true,
            ...payload
        });

    } catch (error) {
        console.error("[GROUP MEMBER ROLE]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể cập nhật role thành viên."
        });
    }
});

/* GROUP CHAT HISTORY */

app.get("/api/groups/:id/messages", requireAuth, async (req, res) => {
    try {
        const groupId = String(req.params.id || "").slice(0, 150);

        const groupRes = await pool.query(
            `SELECT id, privacy FROM social_groups WHERE id = $1 LIMIT 1`,
            [groupId]
        );

        if (!groupRes.rows.length) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy nhóm."
            });
        }

        const member = await isGroupMember(groupId, req.user.usernameKey);
        if (groupRes.rows[0].privacy === "private" && !member) {
            return res.status(403).json({
                ok: false,
                message: "Bạn chưa tham gia nhóm riêng tư này."
            });
        }

        const messages = await getGroupMessages(groupId, 150);

        return res.json({
            ok: true,
            success: true,
            messages
        });

    } catch (error) {
        console.error("[GROUP MESSAGES]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tải tin nhắn nhóm."
        });
    }
});

/* JOIN GROUP */

app.post("/api/groups/:id/join", requireAuth, async (req, res) => {
    try {
        const groupId = String(req.params.id).slice(0, 150);

        const groupResult = await pool.query(`
            SELECT *
            FROM social_groups
            WHERE id = $1
        `, [groupId]);

        if (!groupResult.rows.length) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy nhóm."
            });
        }

        const group = groupResult.rows[0];

        if (group.privacy === "private") {
            return res.status(403).json({
                ok: false,
                message: "Nhóm riêng tư chưa hỗ trợ gửi yêu cầu tham gia."
            });
        }

        if (await isGroupMember(groupId, req.user.usernameKey)) {
            return res.json({
                ok: true,
                message: "Bạn đã là thành viên nhóm."
            });
        }

        await pool.query(`
            INSERT INTO group_members (
                id,
                group_id,
                user_key,
                username,
                role,
                joined_at
            )
            VALUES ($1,$2,$3,$4,'member',$5)
            ON CONFLICT (group_id, user_key) DO NOTHING
        `, [
            createID(),
            groupId,
            req.user.usernameKey,
            req.user.username,
            now()
        ]);

        const memberCount = await getGroupMemberCount(groupId);
        const avatarsMap = await getGroupMemberAvatarsMap([groupId]);

        const data = {
            groupId,
            username: req.user.username,
            memberCount,
            memberAvatars: avatarsMap.get(groupId) || []
        };

        io.emit("group_member_joined", data);

        return res.json({
            ok: true,
            success: true,
            message: "Đã tham gia nhóm.",
            memberCount
        });

    } catch (error) {
        console.error("[JOIN GROUP]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể tham gia nhóm."
        });
    }
});

/* LEAVE GROUP */

app.post("/api/groups/:id/leave", requireAuth, async (req, res) => {
    try {
        const groupId = String(req.params.id).slice(0, 150);

        const groupResult = await pool.query(`
            SELECT owner_key
            FROM social_groups
            WHERE id = $1
        `, [groupId]);

        if (!groupResult.rows.length) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy nhóm."
            });
        }

        if (groupResult.rows[0].owner_key === req.user.usernameKey) {
            return res.status(400).json({
                ok: false,
                message: "Chủ nhóm không thể rời nhóm. Hãy xóa nhóm hoặc chuyển quyền quản lý trước."
            });
        }

        const result = await pool.query(`
            DELETE FROM group_members
            WHERE group_id = $1 AND user_key = $2
            RETURNING id
        `, [groupId, req.user.usernameKey]);

        if (!result.rows.length) {
            return res.status(404).json({
                ok: false,
                message: "Bạn chưa tham gia nhóm này."
            });
        }

        const memberCount = await getGroupMemberCount(groupId);
        const avatarsMap = await getGroupMemberAvatarsMap([groupId]);

        io.emit("group_member_left", {
            groupId,
            username: req.user.username,
            memberCount,
            memberAvatars: avatarsMap.get(groupId) || []
        });

        return res.json({
            ok: true,
            success: true,
            message: "Đã rời nhóm.",
            memberCount
        });

    } catch (error) {
        console.error("[LEAVE GROUP]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể rời nhóm."
        });
    }
});

/* DELETE GROUP - OWNER ONLY */

app.delete("/api/groups/:id", requireAuth, async (req, res) => {
    const client = await pool.connect();

    try {
        const groupId = String(req.params.id).slice(0, 150);

        await client.query("BEGIN");

        const group = await client.query(`
            SELECT id, owner_key
            FROM social_groups
            WHERE id = $1
            FOR UPDATE
        `, [groupId]);

        if (!group.rows.length) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy nhóm."
            });
        }

        if (group.rows[0].owner_key !== req.user.usernameKey) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                ok: false,
                message: "Chỉ chủ nhóm mới được xóa nhóm."
            });
        }

        await client.query(`
            DELETE FROM group_messages
            WHERE group_id = $1
        `, [groupId]);

        await client.query(`
            DELETE FROM group_members
            WHERE group_id = $1
        `, [groupId]);

        await client.query(`
            DELETE FROM social_groups
            WHERE id = $1
        `, [groupId]);

        await client.query("COMMIT");

        io.emit("group_deleted", { id: groupId });

        return res.json({
            ok: true,
            success: true,
            message: "Đã xóa nhóm."
        });

    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch {}

        console.error("[DELETE GROUP]", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể xóa nhóm."
        });

    } finally {
        client.release();
    }
});

/* =========================================================
   SOCKET AUTH
========================================================= */

function getCookieToken(socket) {

    const authToken = socket.handshake.auth?.token;
    if (authToken) return authToken;

    const cookie = socket.handshake.headers?.cookie || "";

    const match = cookie.match(
        /(?:^|;\s*)m4_token=([^;]+)/
    );

    return match ? decodeURIComponent(match[1]) : "";
}

async function authenticateSocket(socket) {
    const payload = verifyToken(getCookieToken(socket));

    if (!payload?.username) return null;

    return getUser(payload.username);
}

/* =========================================================
   SOCKET.IO
========================================================= */

io.on("connection", socket => {

    console.log("[SOCKET] Connected:", socket.id);

    let socketUsername = "";

    /* USER ONLINE */

    socket.on("user_online", async () => {
        try {
            const user = await authenticateSocket(socket);

            if (!user) {
                socket.emit("auth_error", {
                    error: "Bạn chưa đăng nhập."
                });
                return;
            }

            if (user.banned) {
                const reasonText = user.banReason || "Vi phạm chính sách cộng đồng M4 Chat.";
                socket.emit("account_banned", {
                    username: user.username,
                    banned: true,
                    banReason: reasonText,
                    bannedAt: user.bannedAt,
                    message: `Tài khoản của bạn đã bị khóa vĩnh viễn. Lý do: ${reasonText}`
                });
                socket.emit("auth_error", {
                    error: `Tài khoản của bạn đã bị khóa vĩnh viễn. Lý do: ${reasonText}`,
                    banned: true,
                    banReason: reasonText
                });
                socket.disconnect(true);
                return;
            }

            socketUsername = user.username;

            socket.join("user:" + normalizeUsername(user.username));

            addOnlineUser(user.username, socket.id);

            socket.emit("current_user", {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                verified: Boolean(user.verified),
                badges: Array.isArray(user.badges) ? user.badges : [],
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                avatarFrame: user.avatarFrame,
                language: user.language || "vi",
                online: true
            });

            const pendingCalls = await pool.query(`
                SELECT
                    id,
                    call_id AS "callId",
                    from_username AS "from",
                    from_avatar AS "fromAvatar",
                    to_username AS "to",
                    call_type AS "callType",
                    status,
                    is_read AS "isRead",
                    created_at AS "createdAt"
                FROM call_notifications
                WHERE to_key = $1 AND is_read = FALSE
                ORDER BY created_at DESC
                LIMIT 20
            `, [user.usernameKey]);

            if (pendingCalls.rows.length) {
                socket.emit("pending_call_notifications", {
                    notifications: pendingCalls.rows.map(r => ({
                        ...r,
                        createdAt: Number(r.createdAt) || 0
                    }))
                });
            }

            console.log("[ONLINE]", user.username);

        } catch (error) {
            console.error("[SOCKET AUTH]", error);

            socket.emit("auth_error", {
                error: "Lỗi xác thực."
            });
        }
    });

    /* HISTORY */

    socket.on("get_messages", async data => {
        try {
            if (!socketUsername) {
                socket.emit("message_error", {
                    error: "Bạn chưa đăng nhập."
                });
                return;
            }

            const withUser = cleanUsername(
                data && (data.with || data.username)
            );

            if (!withUser) return;

            const otherUser = await getUser(withUser);

            if (!otherUser) return;

            const messages = await getConversation(
                socketUsername,
                otherUser.username
            );

            socket.emit("message_history", {
                username: otherUser.username,
                messages
            });

        } catch (error) {
            console.error("[SOCKET HISTORY]", error);
        }
    });

    /* PRIVATE MESSAGE */

    socket.on("private_message", async data => {
        try {
            if (!socketUsername) {
                socket.emit("message_error", {
                    error: "Bạn chưa đăng nhập."
                });
                return;
            }

            const from = socketUsername;
            const to = cleanUsername(data?.to);

            if (!to || normalizeUsername(from) === normalizeUsername(to)) {
                return;
            }

            const receiver = await getUser(to);

            if (!receiver) {
                socket.emit("message_error", {
                    error: "Không tìm thấy người nhận."
                });
                return;
            }

            const text = typeof data?.text === "string"
                ? data.text.slice(0, 5000)
                : "";

            const image = typeof data?.image === "string"
                ? data.image
                : "";

            if (image.length > 20 * 1024 * 1024) {
                socket.emit("message_error", {
                    error: "Ảnh quá lớn."
                });
                return;
            }

            if (image && !validImage(image, 20 * 1024 * 1024)) {
                socket.emit("message_error", {
                    error: "Định dạng ảnh không hợp lệ."
                });
                return;
            }

            const sharedPost = data?.sharedPost && typeof data.sharedPost === "object"
                ? {
                    id: String(data.sharedPost.id || "").slice(0, 150),
                    username: cleanUsername(data.sharedPost.username),
                    content: String(data.sharedPost.content || "").slice(0, 500),
                    image: validImage(data.sharedPost.image, 20 * 1024 * 1024)
                        ? data.sharedPost.image
                        : "",
                    video: ""
                }
                : null;

            if (!text && !image && !sharedPost) return;

            const sender = await getUser(from);

            const message = {
                id: typeof data?.id === "string"
                    ? data.id.slice(0, 100)
                    : createID(),

                username: sender.username,
                avatar: sender.avatar,
                verified: Boolean(sender.verified),
                badges: Array.isArray(sender.badges) ? sender.badges : [],
                nitroTier: sender.nitroTier,
                nitroMonths: sender.nitroMonths,
                avatarFrame: sender.avatarFrame,
                text,
                image,

                time: Number.isFinite(Number(data?.time))
                    ? Number(data.time)
                    : now(),

                reply: data?.reply && typeof data.reply === "object"
                    ? {
                        username: cleanUsername(data.reply.username),
                        text: String(data.reply.text || "").slice(0, 1000)
                    }
                    : null,

                sharedPost
            };

            await storeMessage(from, receiver.username, message);

            socket.emit("message_saved", {
                id: message.id,
                to: receiver.username,
                message
            });

            sendToUser(receiver.username, "private_message", {
                ...message,
                from,
                to: receiver.username,
                mine: false
            });

        } catch (error) {
            console.error("[PRIVATE MESSAGE]", error);

            socket.emit("message_error", {
                error: "Không thể gửi tin nhắn."
            });
        }
    });

    /* GROUP CHAT ROOMS & MESSAGES */

    socket.on("join_group_chat", async data => {
        try {
            if (!socketUsername) return;
            const groupId = String(data?.groupId || "").slice(0, 150);
            if (!groupId) return;

            const groupRes = await pool.query(
                `SELECT id, privacy FROM social_groups WHERE id = $1 LIMIT 1`,
                [groupId]
            );
            if (!groupRes.rows.length) return;

            const member = await isGroupMember(groupId, normalizeUsername(socketUsername));
            if (groupRes.rows[0].privacy === "private" && !member) return;

            socket.join(`group:${groupId}`);

            const messages = await getGroupMessages(groupId, 150);
            socket.emit("group_chat_joined", {
                groupId,
                messages
            });
        } catch (error) {
            console.error("[JOIN GROUP CHAT]", error);
        }
    });

    socket.on("leave_group_chat", data => {
        const groupId = String(data?.groupId || "").slice(0, 150);
        if (!groupId) return;
        socket.leave(`group:${groupId}`);
    });

    socket.on("group_message", async data => {
        try {
            if (!socketUsername) return;
            const groupId = String(data?.groupId || "").slice(0, 150);
            if (!groupId) return;

            const senderKey = normalizeUsername(socketUsername);
            const member = await isGroupMember(groupId, senderKey);
            if (!member) {
                socket.emit("message_error", {
                    error: "Bạn phải tham gia nhóm để nhắn tin."
                });
                return;
            }

            const text = typeof data?.text === "string"
                ? data.text.trim().slice(0, 2000)
                : "";
            const image = typeof data?.image === "string"
                ? data.image
                : "";

            if (image && !validImage(image, 20 * 1024 * 1024)) {
                socket.emit("message_error", {
                    error: "Ảnh nhóm không hợp lệ hoặc quá lớn."
                });
                return;
            }

            if (!text && !image) return;

            const sender = await getUser(socketUsername);
            if (!sender) return;

            const msg = {
                id: typeof data?.id === "string" ? data.id.slice(0, 100) : createID(),
                groupId,
                username: sender.username,
                avatar: sender.avatar || "",
                verified: Boolean(sender.verified),
                badges: Array.isArray(sender.badges) ? sender.badges : [],
                nitroTier: sender.nitroTier,
                nitroMonths: sender.nitroMonths,
                avatarFrame: sender.avatarFrame,
                text,
                image,
                time: Number.isFinite(Number(data?.time)) ? Number(data.time) : now()
            };

            await pool.query(`
                INSERT INTO group_messages (
                    id,
                    group_id,
                    sender_key,
                    sender_username,
                    sender_avatar,
                    text,
                    image,
                    message_time
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                ON CONFLICT (id) DO NOTHING
            `, [
                msg.id,
                groupId,
                sender.usernameKey,
                sender.username,
                sender.avatar || "",
                msg.text,
                msg.image,
                msg.time
            ]);

            io.to(`group:${groupId}`).emit("group_message", msg);
        } catch (error) {
            console.error("[GROUP MESSAGE]", error);
        }
    });

    socket.on("group_typing", data => {
        if (!socketUsername) return;
        const groupId = String(data?.groupId || "").slice(0, 150);
        if (!groupId) return;

        socket.to(`group:${groupId}`).emit("group_typing", {
            groupId,
            username: socketUsername,
            stopped: data?.stopped === true
        });
    });

    /* TYPING */

    socket.on("typing", data => {
        if (!socketUsername) return;

        const to = cleanUsername(data?.to);
        if (!to) return;

        sendToUser(to, "typing", {
            username: socketUsername,
            to,
            stopped: data?.stopped === true
        });
    });

    /* FRIEND REQUEST */

    socket.on("friend_request", async data => {
        try {
            if (!socketUsername) {
                socket.emit("friend_request_error", {
                    error: "Bạn chưa đăng nhập."
                });
                return;
            }

            const from = socketUsername;
            const to = cleanUsername(data?.to || data?.username);

            if (!to) return;

            if (normalizeUsername(from) === normalizeUsername(to)) {
                socket.emit("friend_request_error", {
                    error: "Không thể kết bạn với chính mình."
                });
                return;
            }

            const receiver = await getUser(to);

            if (!receiver) {
                socket.emit("friend_request_error", {
                    error: "Không tìm thấy tài khoản."
                });
                return;
            }

            if (await hasFriend(from, to)) {
                socket.emit("friend_request_error", {
                    error: "Hai người đã là bạn."
                });
                return;
            }

            if (await hasPendingRequest(from, to)) {
                socket.emit("friend_request_error", {
                    error: "Bạn đã gửi lời mời trước đó."
                });
                return;
            }

            const reverse = await pool.query(`
                SELECT *
                FROM friend_requests
                WHERE
                    from_key = $1
                    AND to_key = $2
                    AND status = 'pending'
                LIMIT 1
            `, [
                normalizeUsername(to),
                normalizeUsername(from)
            ]);

            if (reverse.rows.length) {
                const request = reverse.rows[0];

                await pool.query(`
                    UPDATE friend_requests
                    SET status = 'accepted'
                    WHERE id = $1
                `, [request.id]);

                await addFriendship(from, to);

                const fromCount = await getFriendCount(normalizeUsername(from));
                const toCount = await getFriendCount(normalizeUsername(to));

                socket.emit("friend_request_accepted", {
                    username: receiver.username,
                    friendCount: fromCount
                });

                sendToUser(receiver.username, "friend_request_accepted", {
                    username: from,
                    friendCount: toCount
                });

                return;
            }

            const request = {
                id: createID(),
                from: normalizeUsername(from),
                to: normalizeUsername(to),
                fromUsername: from,
                toUsername: receiver.username,
                status: "pending",
                createdAt: now()
            };

            await pool.query(`
                INSERT INTO friend_requests (
                    id,
                    from_key,
                    to_key,
                    from_username,
                    to_username,
                    status,
                    created_at
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7)
            `, [
                request.id,
                request.from,
                request.to,
                request.fromUsername,
                request.toUsername,
                request.status,
                request.createdAt
            ]);

            socket.emit("friend_request_sent", {
                id: request.id,
                username: receiver.username,
                message: "Đã gửi lời mời kết bạn."
            });

            sendToUser(receiver.username, "friend_request", {
                id: request.id,
                username: from,
                from,
                to: receiver.username,
                createdAt: request.createdAt
            });

        } catch (error) {
            console.error("[FRIEND REQUEST]", error);

            socket.emit("friend_request_error", {
                error: "Không thể gửi lời mời."
            });
        }
    });

    /* ACCEPT FRIEND */

    socket.on("accept_friend_request", async data => {
        try {
            if (!socketUsername) return;

            const result = await pool.query(`
                SELECT *
                FROM friend_requests
                WHERE id = $1 AND status = 'pending'
                LIMIT 1
            `, [data?.id]);

            if (!result.rows.length) return;

            const request = result.rows[0];

            if (request.to_key !== normalizeUsername(socketUsername)) {
                return;
            }

            await pool.query(`
                UPDATE friend_requests
                SET status = 'accepted'
                WHERE id = $1
            `, [request.id]);

            await addFriendship(
                request.from_username,
                socketUsername
            );

            const myCount = await getFriendCount(
                normalizeUsername(socketUsername)
            );

            const senderCount = await getFriendCount(
                request.from_key
            );

            socket.emit("friend_request_accepted", {
                username: request.from_username,
                friendCount: myCount
            });

            sendToUser(request.from_username, "friend_request_accepted", {
                username: socketUsername,
                friendCount: senderCount
            });

        } catch (error) {
            console.error("[ACCEPT FRIEND]", error);
        }
    });

    /* REJECT FRIEND */

    socket.on("reject_friend_request", async data => {
        try {
            if (!socketUsername) return;

            const result = await pool.query(`
                SELECT *
                FROM friend_requests
                WHERE id = $1 AND status = 'pending'
                LIMIT 1
            `, [data?.id]);

            if (!result.rows.length) return;

            const request = result.rows[0];

            if (request.to_key !== normalizeUsername(socketUsername)) {
                return;
            }

            await pool.query(`
                UPDATE friend_requests
                SET status = 'rejected'
                WHERE id = $1
            `, [request.id]);

            socket.emit("friend_request_rejected", {
                username: request.from_username
            });

        } catch (error) {
            console.error("[REJECT FRIEND]", error);
        }
    });

    /* UPDATE AVATAR */

    socket.on("update_avatar", async data => {
        try {
            if (!socketUsername) {
                socket.emit("avatar_error", { message: "Bạn chưa đăng nhập." });
                return;
            }

            const avatar = sanitizeImageInput(
                typeof data?.avatar === "string" ? data.avatar : ""
            );

            if (!avatar || !validImage(avatar)) {
                socket.emit("avatar_error", {
                    message: "Ảnh đại diện không hợp lệ hoặc quá lớn."
                });
                return;
            }

            const userKey = normalizeUsername(socketUsername);
            const storedAvatar = await persistUserAvatarRecord(userKey, socketUsername, avatar);

            await pool.query(`
                UPDATE users
                SET avatar = $1
                WHERE username_key = $2
            `, [
                storedAvatar,
                userKey
            ]);

            await syncUserAvatarInBackground(userKey, storedAvatar);
            const fresh = await getUser(socketUsername);

            io.emit("user_avatar", {
                username: fresh ? fresh.username : socketUsername,
                avatar: fresh ? fresh.avatar : avatar
            });

            io.emit("profile_updated", {
                username: fresh ? fresh.username : socketUsername,
                avatar: fresh ? fresh.avatar : avatar,
                bio: fresh ? fresh.bio : "",
                cover: fresh ? fresh.cover : ""
            });

            socket.emit("avatar_updated", {
                success: true,
                username: fresh ? fresh.username : socketUsername,
                avatar: fresh ? fresh.avatar : avatar
            });

        } catch (error) {
            console.error("[AVATAR]", error);
            socket.emit("avatar_error", { message: "Không thể lưu ảnh đại diện." });
        }
    });

    socket.on("set_language", async data => {
        try {
            if (!socketUsername) return;
            const lang = normalizeLanguage(data?.language || "vi");
            await pool.query(
                `UPDATE users SET language = $1 WHERE username_key = $2`,
                [lang, normalizeUsername(socketUsername)]
            );
            socket.emit("language_updated", { language: lang });
        } catch (error) {
            console.error("[SOCKET SET LANGUAGE]", error);
        }
    });

    /* UPDATE PROFILE THROUGH SOCKET */

    socket.on("update_profile", async data => {
        try {
            if (!socketUsername) return;

            const bio = cleanText(data?.bio, 500);
            const rawAvatar = sanitizeImageInput(
                typeof data?.avatar === "string" ? data.avatar : ""
            );
            const rawCover = sanitizeImageInput(
                typeof data?.cover === "string" ? data.cover : ""
            );

            if (rawAvatar && !validImage(rawAvatar)) {
                socket.emit("profile_error", { message: "Ảnh đại diện không hợp lệ." });
                return;
            }
            if (rawCover && !validImage(rawCover, 35 * 1024 * 1024)) {
                socket.emit("profile_error", { message: "Ảnh bìa không hợp lệ." });
                return;
            }

            const userKey = normalizeUsername(socketUsername);
            const storedAvatar = rawAvatar
                ? await persistUserAvatarRecord(userKey, socketUsername, rawAvatar)
                : "";

            const result = await pool.query(`
                UPDATE users
                SET
                    bio = $1,
                    avatar = COALESCE(NULLIF($2, ''), avatar),
                    cover = COALESCE(NULLIF($3, ''), cover)
                WHERE username_key = $4
                RETURNING username, avatar, bio, cover
            `, [
                bio,
                storedAvatar,
                rawCover,
                userKey
            ]);

            if (!result.rows.length) return;

            const user = result.rows[0];

            if (rawAvatar) {
                await syncUserAvatarInBackground(userKey, user.avatar);
                io.emit("user_avatar", {
                    username: user.username,
                    avatar: user.avatar
                });
            }

            io.emit("profile_updated", user);

            socket.emit("profile_saved", {
                success: true,
                user
            });

        } catch (error) {
            console.error("[SOCKET PROFILE]", error);
        }
    });

    /* VOICE CALL SIGNALING & NOTIFICATIONS */

    socket.on("voice_call_offer", async data => {
        try {
            if (!socketUsername) return;

            const to = cleanUsername(data?.to);
            if (!to || normalizeUsername(to) === normalizeUsername(socketUsername)) {
                return;
            }

            const receiver = await getUser(to);
            if (!receiver) {
                socket.emit("voice_call_error", {
                    message: "Không tìm thấy người dùng."
                });
                return;
            }

            const caller = await getUser(socketUsername);
            const callerInfo = caller || { username: socketUsername, avatar: "" };
            const callId = typeof data?.callId === "string" && data.callId.trim()
                ? data.callId.trim().slice(0, 150)
                : createID();
            const callType = data?.callType === "video" ? "video" : "audio";

            if (!isUserOnline(receiver.username)) {
                await saveCallNotification({
                    callId,
                    fromUser: callerInfo,
                    toUser: receiver,
                    callType,
                    status: "missed"
                });

                socket.emit("voice_call_unavailable", {
                    callId,
                    to: receiver.username,
                    callType,
                    message: `${receiver.username} hiện đang ngoại tuyến.`
                });
                return;
            }

            const callerKey = normalizeUsername(callerInfo.username);
            const receiverKey = receiver.usernameKey;

            if (userActiveCall.has(receiverKey)) {
                await saveCallNotification({
                    callId,
                    fromUser: callerInfo,
                    toUser: receiver,
                    callType,
                    status: "missed"
                });

                socket.emit("voice_call_busy", {
                    callId,
                    to: receiver.username,
                    message: `${receiver.username} đang trong một cuộc gọi khác.`
                });
                return;
            }

            const prevCallId = userActiveCall.get(callerKey);
            if (prevCallId) {
                cleanupCall(prevCallId);
            }

            const timeoutTimer = setTimeout(async () => {
                const expiredCall = cleanupCall(callId);
                if (!expiredCall || expiredCall.status !== "ringing") return;

                await saveCallNotification({
                    callId,
                    fromUser: callerInfo,
                    toUser: receiver,
                    callType,
                    status: "missed"
                });

                sendToUser(callerInfo.username, "voice_call_end", {
                    callId,
                    from: receiver.username,
                    reason: "missed"
                });

                sendToUser(receiver.username, "voice_call_end", {
                    callId,
                    from: callerInfo.username,
                    reason: "missed"
                });
            }, CALL_RING_TIMEOUT_MS);

            activeCalls.set(callId, {
                callId,
                from: callerInfo.username,
                fromKey: callerKey,
                to: receiver.username,
                toKey: receiverKey,
                callType,
                status: "ringing",
                startedAt: now(),
                answeredAt: 0,
                timeoutTimer
            });
            userActiveCall.set(callerKey, callId);
            userActiveCall.set(receiverKey, callId);

            const offerPayload = {
                callId,
                callType,
                from: callerInfo.username,
                fromAvatar: callerInfo.avatar || "",
                fromVerified: Boolean(callerInfo.verified),
                fromBadges: Array.isArray(callerInfo.badges) ? callerInfo.badges : [],
                fromNitroTier: callerInfo.nitroTier || "none",
                fromAvatarFrame: callerInfo.avatarFrame || "none",
                offer: data?.offer || null,
                timestamp: now()
            };

            sendToUser(receiver.username, "voice_call_offer", offerPayload);
            sendToUser(receiver.username, "call_notification", {
                id: callId,
                callId,
                from: callerInfo.username,
                fromAvatar: callerInfo.avatar || "",
                to: receiver.username,
                callType,
                status: "incoming",
                isRead: false,
                createdAt: now()
            });

            socket.emit("voice_call_ringing", {
                callId,
                to: receiver.username,
                callType
            });
        } catch (error) {
            console.error("[VOICE OFFER]", error);
        }
    });

    socket.on("voice_call_ringing", data => {
        if (!socketUsername) return;
        const to = cleanUsername(data?.to);
        if (!to) return;

        sendToUser(to, "voice_call_ringing", {
            callId: data?.callId || userActiveCall.get(normalizeUsername(socketUsername)) || "",
            from: socketUsername,
            callType: data?.callType === "video" ? "video" : "audio"
        });
    });

    socket.on("voice_call_answer", data => {
        if (!socketUsername) return;
        const to = cleanUsername(data?.to);
        if (!to) return;

        const myKey = normalizeUsername(socketUsername);
        const callId = (typeof data?.callId === "string" && data.callId) || userActiveCall.get(myKey) || "";
        const call = callId ? activeCalls.get(callId) : null;

        if (call) {
            if (call.timeoutTimer) {
                clearTimeout(call.timeoutTimer);
                call.timeoutTimer = null;
            }
            call.status = "active";
            call.answeredAt = now();
        }

        sendToUser(to, "voice_call_answer", {
            callId,
            from: socketUsername,
            answer: data?.answer || null
        });

        sendToOtherSockets(socketUsername, socket.id, "voice_call_handled", {
            callId,
            action: "answered",
            by: socketUsername
        });
    });

    socket.on("voice_ice_candidate", data => {
        if (!socketUsername) return;
        const to = cleanUsername(data?.to);
        if (!to || !data?.candidate) return;

        sendToUser(to, "voice_ice_candidate", {
            callId: data?.callId || "",
            from: socketUsername,
            candidate: data.candidate
        });
    });

    socket.on("voice_call_end", async data => {
        if (!socketUsername) return;
        const to = cleanUsername(data?.to);
        if (!to) return;

        const reason = cleanText(data?.reason || "ended", 40);
        const myKey = normalizeUsername(socketUsername);
        const callId = (typeof data?.callId === "string" && data.callId) || userActiveCall.get(myKey) || "";
        const call = callId ? cleanupCall(callId) : null;

        if (call && call.status === "ringing" && ["cancelled", "missed", "timeout"].includes(reason)) {
            const caller = await getUser(call.from);
            const receiver = await getUser(call.to);
            if (caller && receiver) {
                await saveCallNotification({
                    callId: call.callId,
                    fromUser: caller,
                    toUser: receiver,
                    callType: call.callType,
                    status: "missed"
                });
            }
        }

        sendToUser(to, "voice_call_end", {
            callId,
            from: socketUsername,
            reason
        });

        sendToOtherSockets(socketUsername, socket.id, "voice_call_handled", {
            callId,
            action: "ended",
            reason
        });
    });

    /* LOGOUT */

    socket.on("logout", async () => {
        if (!socketUsername) return;

        const username = socketUsername;
        const key = normalizeUsername(username);

        removeOnlineUser(username, socket.id);

        if (!isUserOnline(username)) {
            const callId = userActiveCall.get(key);
            if (callId) {
                const call = cleanupCall(callId);
                if (call) {
                    const peer = call.fromKey === key ? call.to : call.from;
                    sendToUser(peer, "voice_call_end", {
                        callId: call.callId,
                        from: username,
                        reason: "disconnected"
                    });
                }
            }
        }

        socket.leave("user:" + key);

        socketUsername = "";
    });

    /* DISCONNECT */

    socket.on("disconnect", reason => {
        console.log("[SOCKET] Disconnected:", socket.id, reason);

        if (socketUsername) {
            const username = socketUsername;
            const key = normalizeUsername(username);
            removeOnlineUser(username, socket.id);

            if (!isUserOnline(username)) {
                const callId = userActiveCall.get(key);
                if (callId) {
                    const call = cleanupCall(callId);
                    if (call) {
                        const peer = call.fromKey === key ? call.to : call.from;
                        sendToUser(peer, "voice_call_end", {
                            callId: call.callId,
                            from: username,
                            reason: "disconnected"
                        });
                    }
                }
            }
        }
    });
});

/* =========================================================
   ROOT
========================================================= */

app.get("/", (req, res) => {
    return res.sendFile(
        path.join(PUBLIC_DIR, "index.html")
    );
});

app.get("/admin", (req, res) => {
    return res.sendFile(
        path.join(PUBLIC_DIR, "admin.html")
    );
});

app.get("/ban", (req, res) => {
    return res.sendFile(
        path.join(PUBLIC_DIR, "ban.html")
    );
});

/* =========================================================
   ADMIN PANEL API (QUẢN LÝ TÀI KHOẢN, TÍCH XANH, SỐ DƯ & NITRO)
========================================================= */

app.get("/api/admin/me", requireAdmin, (req, res) => {
    return res.json({
        ok: true,
        success: true,
        authenticated: true
    });
});

app.post("/api/admin/login", (req, res) => {
    const ip = getClientIp(req);
    const limitCheck = checkAdminRateLimit(ip);
    if (limitCheck.blocked) {
        return res.status(429).json({
            ok: false,
            success: false,
            error: `Nhập sai quá nhiều lần. Vui lòng thử lại sau ${limitCheck.waitMinutes} phút.`,
            message: `Nhập sai quá nhiều lần. Vui lòng thử lại sau ${limitCheck.waitMinutes} phút.`
        });
    }

    const password = typeof req.body?.password === "string"
        ? req.body.password
        : "";

    if (!password || !safeCompareSecret(password, ADMIN_PASSWORD)) {
        recordAdminFailedAttempt(ip);
        return res.status(401).json({
            ok: false,
            success: false,
            error: "Sai mật khẩu Admin.",
            message: "Sai mật khẩu Admin."
        });
    }

    adminLoginAttempts.delete(ip);
    const adminToken = createAdminToken();
    setAdminCookie(res, adminToken);

    return res.json({
        ok: true,
        success: true,
        adminToken,
        message: "Đăng nhập Admin thành công."
    });
});

app.post("/api/admin/logout", (req, res) => {
    clearAdminCookie(res);
    return res.json({
        ok: true,
        success: true
    });
});

app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                u.username,
                u.avatar,
                u.bio,
                COALESCE(u.verified, FALSE) AS verified,
                COALESCE(u.badges, '[]') AS badges,
                COALESCE(u.balance, 0) AS balance,
                COALESCE(u.nitro_tier, 'none') AS nitro_tier,
                COALESCE(u.nitro_months, 0) AS nitro_months,
                COALESCE(u.nitro_expires_at, 0) AS nitro_expires_at,
                COALESCE(u.avatar_frame, 'none') AS avatar_frame,
                COALESCE(u.banned, FALSE) AS banned,
                COALESCE(u.ban_reason, '') AS ban_reason,
                COALESCE(u.banned_at, 0) AS banned_at,
                u.created_at,
                (
                    SELECT COUNT(*)::int
                    FROM friendships f
                    WHERE f.user_a = u.username_key OR f.user_b = u.username_key
                ) AS friend_count,
                (
                    SELECT COUNT(*)::int
                    FROM posts p
                    WHERE p.author_key = u.username_key
                ) AS post_count
            FROM users u
            ORDER BY COALESCE(u.verified, FALSE) DESC, u.created_at DESC
        `);

        const users = result.rows.map(row => {
            const nitro = resolveNitroState(
                row.nitro_tier,
                row.nitro_expires_at,
                row.avatar_frame,
                row.nitro_months
            );
            return {
                username: row.username,
                avatar: row.avatar || "",
                bio: row.bio || "",
                verified: parseUserBadges(row.badges, Boolean(row.verified)).includes("verified"),
                badges: parseUserBadges(row.badges, Boolean(row.verified)),
                balance: Number(row.balance) || 0,
                nitroTier: nitro.nitroTier,
                nitroMonths: nitro.nitroMonths,
                nitroExpiresAt: nitro.nitroExpiresAt,
                avatarFrame: nitro.avatarFrame,
                banned: Boolean(row.banned),
                banReason: row.ban_reason || "",
                bannedAt: Number(row.banned_at) || 0,
                online: row.banned ? false : isUserOnline(row.username),
                createdAt: Number(row.created_at) || 0,
                friendCount: Number(row.friend_count) || 0,
                postCount: Number(row.post_count) || 0
            };
        });

        return res.json({
            ok: true,
            success: true,
            users
        });
    } catch (error) {
        console.error("[ADMIN GET USERS]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            error: "Không thể tải danh sách tài khoản.",
            message: "Không thể tải danh sách tài khoản."
        });
    }
});

app.post("/api/admin/users/:username/verify", requireAdmin, async (req, res) => {
    try {
        const key = normalizeUsername(req.params.username);
        if (!key) {
            return res.status(400).json({
                ok: false,
                success: false,
                error: "Username không hợp lệ.",
                message: "Username không hợp lệ."
            });
        }

        const existingRes = await pool.query(`
            SELECT username, avatar, bio, COALESCE(verified, FALSE) AS verified, COALESCE(badges, '[]') AS badges, created_at
            FROM users
            WHERE username_key = $1
            LIMIT 1
        `, [key]);

        if (!existingRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                error: "Không tìm thấy tài khoản.",
                message: "Không tìm thấy tài khoản."
            });
        }

        const verified = Boolean(req.body?.verified);
        const currentBadges = parseUserBadges(
            existingRes.rows[0].badges,
            Boolean(existingRes.rows[0].verified)
        );
        const set = new Set(currentBadges);
        if (verified) {
            set.add("verified");
        } else {
            set.delete("verified");
        }
        const nextBadges = VALID_BADGES.filter(id => set.has(id));

        const result = await pool.query(`
            UPDATE users
            SET verified = $1, badges = $2
            WHERE username_key = $3
            RETURNING username, avatar, bio, COALESCE(verified, FALSE) AS verified, COALESCE(badges, '[]') AS badges, created_at
        `, [verified, JSON.stringify(nextBadges), key]);

        const row = result.rows[0];
        const updatedUser = {
            username: row.username,
            avatar: row.avatar || "",
            bio: row.bio || "",
            verified: Boolean(row.verified),
            badges: nextBadges,
            online: isUserOnline(row.username),
            createdAt: Number(row.created_at) || 0
        };

        io.emit("user_verified", {
            username: updatedUser.username,
            verified: updatedUser.verified,
            badges: updatedUser.badges
        });

        io.emit("user_badges_updated", {
            username: updatedUser.username,
            verified: updatedUser.verified,
            badges: updatedUser.badges
        });

        return res.json({
            ok: true,
            success: true,
            user: updatedUser
        });
    } catch (error) {
        console.error("[ADMIN VERIFY USER]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            error: "Không thể cập nhật trạng thái tích xanh.",
            message: "Không thể cập nhật trạng thái tích xanh."
        });
    }
});

app.post("/api/admin/users/:username/badges", requireAdmin, async (req, res) => {
    try {
        const key = normalizeUsername(req.params.username);
        if (!key) {
            return res.status(400).json({
                ok: false,
                success: false,
                error: "Username không hợp lệ.",
                message: "Username không hợp lệ."
            });
        }

        const existingRes = await pool.query(`
            SELECT username, avatar, bio, COALESCE(verified, FALSE) AS verified, COALESCE(badges, '[]') AS badges, created_at
            FROM users
            WHERE username_key = $1
            LIMIT 1
        `, [key]);

        if (!existingRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                error: "Không tìm thấy tài khoản.",
                message: "Không tìm thấy tài khoản."
            });
        }

        let nextBadges = [];
        if (Array.isArray(req.body?.badges)) {
            nextBadges = parseUserBadges(req.body.badges, false);
        } else if (typeof req.body?.badge === "string") {
            const singleKey = req.body.badge.trim().toLowerCase();
            if (!VALID_BADGES.includes(singleKey)) {
                return res.status(400).json({
                    ok: false,
                    success: false,
                    error: "Loại huy hiệu không hợp lệ.",
                    message: "Loại huy hiệu không hợp lệ."
                });
            }
            const currentBadges = parseUserBadges(
                existingRes.rows[0].badges,
                Boolean(existingRes.rows[0].verified)
            );
            const set = new Set(currentBadges);
            if (req.body.enabled) {
                set.add(singleKey);
            } else {
                set.delete(singleKey);
            }
            nextBadges = VALID_BADGES.filter(id => set.has(id));
        } else {
            return res.status(400).json({
                ok: false,
                success: false,
                error: "Dữ liệu huy hiệu không hợp lệ.",
                message: "Dữ liệu huy hiệu không hợp lệ."
            });
        }

        const nextVerified = nextBadges.includes("verified");

        const result = await pool.query(`
            UPDATE users
            SET verified = $1, badges = $2
            WHERE username_key = $3
            RETURNING username, avatar, bio, COALESCE(verified, FALSE) AS verified, COALESCE(badges, '[]') AS badges, created_at
        `, [nextVerified, JSON.stringify(nextBadges), key]);

        const row = result.rows[0];
        const updatedUser = {
            username: row.username,
            avatar: row.avatar || "",
            bio: row.bio || "",
            verified: nextVerified,
            badges: nextBadges,
            online: isUserOnline(row.username),
            createdAt: Number(row.created_at) || 0
        };

        io.emit("user_verified", {
            username: updatedUser.username,
            verified: updatedUser.verified,
            badges: updatedUser.badges
        });

        io.emit("user_badges_updated", {
            username: updatedUser.username,
            verified: updatedUser.verified,
            badges: updatedUser.badges
        });

        return res.json({
            ok: true,
            success: true,
            message: `Đã cập nhật huy hiệu cho ${updatedUser.username}.`,
            user: updatedUser
        });
    } catch (error) {
        console.error("[ADMIN BADGES USER]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            error: "Không thể cập nhật huy hiệu tài khoản.",
            message: "Không thể cập nhật huy hiệu tài khoản."
        });
    }
});

app.post("/api/admin/users/:username/ban", requireAdmin, async (req, res) => {
    try {
        const key = normalizeUsername(req.params.username);
        if (!key) {
            return res.status(400).json({
                ok: false,
                success: false,
                error: "Username không hợp lệ.",
                message: "Username không hợp lệ."
            });
        }

        const banned = Boolean(req.body?.banned);
        const rawReason = cleanText(req.body?.reason, 300);
        const banReason = banned
            ? (rawReason || "Vi phạm chính sách cộng đồng M4 Chat.")
            : "";
        const bannedAt = banned ? now() : 0;

        const result = await pool.query(`
            UPDATE users
            SET
                banned = $1,
                ban_reason = $2,
                banned_at = $3
            WHERE username_key = $4
            RETURNING
                username,
                avatar,
                bio,
                COALESCE(verified, FALSE) AS verified,
                COALESCE(banned, FALSE) AS banned,
                COALESCE(ban_reason, '') AS ban_reason,
                COALESCE(banned_at, 0) AS banned_at,
                created_at
        `, [banned, banReason, bannedAt, key]);

        if (!result.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                error: "Không tìm thấy tài khoản.",
                message: "Không tìm thấy tài khoản."
            });
        }

        const row = result.rows[0];
        const updatedUser = {
            username: row.username,
            avatar: row.avatar || "",
            bio: row.bio || "",
            verified: Boolean(row.verified),
            banned: Boolean(row.banned),
            banReason: row.ban_reason || "",
            bannedAt: Number(row.banned_at) || 0,
            online: row.banned ? false : isUserOnline(row.username),
            createdAt: Number(row.created_at) || 0
        };

        if (updatedUser.banned) {
            disconnectBannedUserSockets(
                updatedUser.username,
                updatedUser.banReason,
                updatedUser.bannedAt
            );
        }

        io.emit("user_banned", {
            username: updatedUser.username,
            banned: updatedUser.banned,
            banReason: updatedUser.banReason,
            bannedAt: updatedUser.bannedAt
        });

        return res.json({
            ok: true,
            success: true,
            message: updatedUser.banned
                ? `Đã khóa tài khoản ${updatedUser.username}.`
                : `Đã mở khóa tài khoản ${updatedUser.username}.`,
            user: updatedUser
        });
    } catch (error) {
        console.error("[ADMIN BAN USER]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            error: "Không thể cập nhật trạng thái khóa tài khoản.",
            message: "Không thể cập nhật trạng thái khóa tài khoản."
        });
    }
});

/* =========================================================
   WALLET BALANCE + NITRO + DISCORD AVATAR FRAMES
========================================================= */

/* Lấy số dư + trạng thái Nitro + lịch sử giao dịch */
app.get("/api/wallet", requireAuth, async (req, res) => {
    try {
        const user = req.user;
        const txRes = await pool.query(`
            SELECT
                id,
                from_username AS "fromUsername",
                to_username AS "toUsername",
                tx_type AS "type",
                amount,
                nitro_tier AS "nitroTier",
                note,
                created_at AS "createdAt"
            FROM wallet_transactions
            WHERE to_key = $1 OR from_key = $1
            ORDER BY created_at DESC
            LIMIT 40
        `, [user.usernameKey]);

        return res.json({
            ok: true,
            success: true,
            isAdmin: hasValidAdminSession(req),
            wallet: {
                username: user.username,
                avatar: user.avatar,
                verified: user.verified,
                isAdmin: hasValidAdminSession(req),
                balance: user.balance,
                nitroTier: user.nitroTier,
                nitroMonths: user.nitroMonths,
                nitroExpiresAt: user.nitroExpiresAt,
                avatarFrame: user.avatarFrame
            },
            transactions: txRes.rows.map(r => ({
                ...r,
                amount: Number(r.amount) || 0,
                createdAt: Number(r.createdAt) || 0
            }))
        });
    } catch (error) {
        console.error("[GET WALLET]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể tải dữ liệu ví & Nitro."
        });
    }
});

/* Đổi hiệu ứng viền quanh avatar */
app.post("/api/avatar-frame", requireAuth, async (req, res) => {
    try {
        const frame = String(req.body?.frame || "none").trim();
        if (!isValidAvatarFrame(frame)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Hiệu ứng hoặc link khung avatar không hợp lệ."
            });
        }

        if (frame !== "none" && req.user.nitroTier === "none") {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Tài khoản cần có Nitro để lưu khung hiệu ứng."
            });
        }

        await pool.query(`
            UPDATE users
            SET avatar_frame = $1
            WHERE username_key = $2
        `, [frame, req.user.usernameKey]);

        io.emit("user_nitro_updated", {
            username: req.user.username,
            nitroTier: req.user.nitroTier,
            nitroMonths: req.user.nitroMonths,
            nitroExpiresAt: req.user.nitroExpiresAt,
            avatarFrame: frame
        });

        return res.json({
            ok: true,
            success: true,
            avatarFrame: frame
        });
    } catch (error) {
        console.error("[AVATAR FRAME]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể cập nhật khung avatar."
        });
    }
});

/* Người dùng tự kích hoạt hoặc tặng Nitro cho người khác bằng số dư */
app.post("/api/nitro/grant", requireAuth, async (req, res) => {
    const client = await pool.connect();
    try {
        const targetRaw = cleanUsername(req.body?.targetUsername || req.user.username);
        const rawTier = String(req.body?.tier || "boost").toLowerCase();
        const tier = rawTier === "max" ? "ultra" : rawTier;
        const months = Math.min(Math.max(parseInt(req.body?.months, 10) || 1, 1), 120);
        const requestedFrame = String(req.body?.frame || "discord_nitro").trim();
        const defaultFrame = isValidAvatarFrame(requestedFrame) && requestedFrame !== "none"
            ? requestedFrame
            : "discord_nitro";

        if (!VALID_NITRO_TIERS[tier] || tier === "none") {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Gói Nitro không hợp lệ."
            });
        }

        const targetUser = await getUser(targetRaw);
        if (!targetUser) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy người nhận."
            });
        }

        const totalCost = VALID_NITRO_TIERS[tier].pricePerMonth * months;

        await client.query("BEGIN");

        const senderRes = await client.query(`
            SELECT balance FROM users WHERE username_key = $1 FOR UPDATE
        `, [req.user.usernameKey]);

        const currentBalance = Number(senderRes.rows[0]?.balance) || 0;
        if (currentBalance < totalCost) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                ok: false,
                success: false,
                message: `Số dư không đủ (cần ${totalCost.toLocaleString("vi-VN")}đ).`
            });
        }

        const storedMonths = tier === "ultra"
            ? Math.max(months, 72)
            : (tier === "boost" ? Math.max(months, 12) : months);

        const baseTime = targetUser.nitroExpiresAt > now()
            ? targetUser.nitroExpiresAt
            : now();
        const effectiveMonthsForExp = tier === "ultra" ? Math.max(months, 72) : months;
        const newExpiresAt = baseTime + effectiveMonthsForExp * 30 * 24 * 60 * 60 * 1000;

        await client.query(`
            UPDATE users
            SET balance = balance - $1
            WHERE username_key = $2
        `, [totalCost, req.user.usernameKey]);

        await client.query(`
            UPDATE users
            SET
                nitro_tier = $1,
                nitro_months = $2,
                nitro_expires_at = $3,
                avatar_frame = CASE
                    WHEN COALESCE(avatar_frame, 'none') = 'none' THEN $4
                    ELSE avatar_frame
                END
            WHERE username_key = $5
        `, [tier, storedMonths, newExpiresAt, defaultFrame, targetUser.usernameKey]);

        const isSelf = req.user.usernameKey === targetUser.usernameKey;

        await client.query(`
            INSERT INTO wallet_transactions (
                id, from_key, from_username, to_key, to_username,
                tx_type, amount, nitro_tier, note, created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        `, [
            createID(),
            req.user.usernameKey,
            req.user.username,
            targetUser.usernameKey,
            targetUser.username,
            isSelf ? "nitro_self" : "nitro_gift",
            -totalCost,
            tier,
            isSelf
                ? `Kích hoạt ${VALID_NITRO_TIERS[tier].label} (${months} tháng)`
                : `Cấp ${VALID_NITRO_TIERS[tier].label} (${months} tháng) cho @${targetUser.username}`,
            now()
        ]);

        await client.query("COMMIT");

        const updatedTarget = await getUser(targetUser.username);
        const updatedSender = await getUser(req.user.username);

        io.emit("user_nitro_updated", {
            username: updatedTarget.username,
            nitroTier: updatedTarget.nitroTier,
            nitroMonths: updatedTarget.nitroMonths,
            nitroExpiresAt: updatedTarget.nitroExpiresAt,
            avatarFrame: updatedTarget.avatarFrame
        });

        sendToUser(targetUser.username, "wallet_updated", {
            balance: updatedTarget.balance,
            nitroTier: updatedTarget.nitroTier,
            nitroMonths: updatedTarget.nitroMonths
        });

        return res.json({
            ok: true,
            success: true,
            message: isSelf
                ? `Đã kích hoạt ${VALID_NITRO_TIERS[tier].label}!`
                : `Đã cấp ${VALID_NITRO_TIERS[tier].label} cho @${targetUser.username}!`,
            balance: updatedSender.balance,
            target: {
                username: updatedTarget.username,
                nitroTier: updatedTarget.nitroTier,
                nitroMonths: updatedTarget.nitroMonths,
                nitroExpiresAt: updatedTarget.nitroExpiresAt,
                avatarFrame: updatedTarget.avatarFrame
            }
        });
    } catch (error) {
        try { await client.query("ROLLBACK"); } catch {}
        console.error("[GRANT NITRO]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            message: "Lỗi xử lý cấp Nitro."
        });
    } finally {
        client.release();
    }
});

/* Admin cấp số dư & cấp Nitro trực tiếp cho bất kỳ tài khoản nào */
app.post("/api/admin/users/:username/grant", requireAdmin, async (req, res) => {
    const client = await pool.connect();
    try {
        const target = await getUser(req.params.username);
        if (!target) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy tài khoản."
            });
        }

        const addBalance = Number(req.body?.addBalance) || 0;
        const rawTier = req.body?.nitroTier ? String(req.body.nitroTier).toLowerCase() : "";
        const nitroTier = rawTier === "max" ? "ultra" : rawTier;
        const days = Number(req.body?.days);
        const requestedMonths = Number(req.body?.months) || 0;
        const avatarFrame = String(req.body?.avatarFrame || "").trim();

        await client.query("BEGIN");

        if (addBalance !== 0) {
            await client.query(`
                UPDATE users
                SET balance = GREATEST(0, COALESCE(balance, 0) + $1)
                WHERE username_key = $2
            `, [Math.trunc(addBalance), target.usernameKey]);

            await client.query(`
                INSERT INTO wallet_transactions (
                    id, from_key, from_username, to_key, to_username,
                    tx_type, amount, nitro_tier, note, created_at
                )
                VALUES ($1,'admin','ADMIN',$2,$3,'admin_topup',$4,'',$5,$6)
            `, [
                createID(),
                target.usernameKey,
                target.username,
                Math.trunc(addBalance),
                addBalance > 0
                    ? `Admin cộng ${addBalance.toLocaleString("vi-VN")}đ vào số dư`
                    : `Admin điều chỉnh ${addBalance.toLocaleString("vi-VN")}đ`,
                now()
            ]);
        }

        if (nitroTier && VALID_NITRO_TIERS[nitroTier]) {
            const frameToSet = nitroTier === "none"
                ? "none"
                : (isValidAvatarFrame(avatarFrame) && avatarFrame !== "none" ? avatarFrame : "discord_nitro");

            let monthsToSet = 0;
            if (nitroTier !== "none") {
                if (nitroTier === "ultra") {
                    monthsToSet = Math.max(requestedMonths, 72);
                } else if (requestedMonths > 0) {
                    monthsToSet = requestedMonths;
                } else if (Number.isFinite(days) && days >= 30) {
                    monthsToSet = Math.round(days / 30);
                } else if (nitroTier === "boost") {
                    monthsToSet = 12;
                } else {
                    monthsToSet = 1;
                }
            }

            let expiresAt = 0;
            if (nitroTier !== "none" && Number.isFinite(days) && days > 0) {
                const effectiveDays = nitroTier === "ultra" ? Math.max(days, 72 * 30) : days;
                expiresAt = now() + effectiveDays * 86400000;
            }

            await client.query(`
                UPDATE users
                SET
                    nitro_tier = $1,
                    nitro_months = $2,
                    nitro_expires_at = $3,
                    avatar_frame = $4
                WHERE username_key = $5
            `, [nitroTier, monthsToSet, expiresAt, frameToSet, target.usernameKey]);

            await client.query(`
                INSERT INTO wallet_transactions (
                    id, from_key, from_username, to_key, to_username,
                    tx_type, amount, nitro_tier, note, created_at
                )
                VALUES ($1,'admin','ADMIN',$2,$3,'admin_nitro',0,$4,$5,$6)
            `, [
                createID(),
                target.usernameKey,
                target.username,
                nitroTier,
                nitroTier === "none"
                    ? "Admin thu hồi gói Nitro"
                    : `Admin cấp ${VALID_NITRO_TIERS[nitroTier].label} (${days > 0 ? days + " ngày" : "Vĩnh viễn"})`,
                now()
            ]);
        }

        await client.query("COMMIT");

        const fresh = await getUser(target.username);

        io.emit("user_nitro_updated", {
            username: fresh.username,
            nitroTier: fresh.nitroTier,
            nitroMonths: fresh.nitroMonths,
            nitroExpiresAt: fresh.nitroExpiresAt,
            avatarFrame: fresh.avatarFrame
        });

        sendToUser(fresh.username, "wallet_updated", {
            balance: fresh.balance,
            nitroTier: fresh.nitroTier,
            nitroMonths: fresh.nitroMonths
        });

        return res.json({
            ok: true,
            success: true,
            user: {
                username: fresh.username,
                balance: fresh.balance,
                nitroTier: fresh.nitroTier,
                nitroMonths: fresh.nitroMonths,
                nitroExpiresAt: fresh.nitroExpiresAt,
                avatarFrame: fresh.avatarFrame
            }
        });
    } catch (error) {
        try { await client.query("ROLLBACK"); } catch {}
        console.error("[ADMIN GRANT]", error);
        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể thực hiện lệnh cấp phát."
        });
    } finally {
        client.release();
    }
});

/* =========================================================
   GOOGLE DRIVE AUTO BACKUP & AUTO RESTORE (TỐI ƯU 512MB RAM)
========================================================= */

const M4_GDRIVE_CONFIG = {
    webhookUrl: (process.env.GDRIVE_BACKUP_URL || "").trim(),
    secret: (process.env.GDRIVE_BACKUP_SECRET || "").trim(),
    intervalHours: Math.max(1, Number(process.env.GDRIVE_BACKUP_HOURS) || 2)
};

const M4_BACKUP_TABLES = [
    "users",
    "user_avatars",
    "call_notifications",
    "wallet_transactions",
    "messages",
    "friend_requests",
    "friendships",
    "posts",
    "social_groups",
    "group_members",
    "group_messages",
    "post_reactions",
    "post_comments",
    "post_reposts",
    "stories",
    "story_likes"
];

let m4IsBackingUp = false;
let m4BackupDebounceTimer = null;

function m4ScheduleBackupToDrive(reason = "change", delayMs = 5000) {
    if (!m4IsDriveConfigured()) return;
    if (m4BackupDebounceTimer) clearTimeout(m4BackupDebounceTimer);
    m4BackupDebounceTimer = setTimeout(() => {
        m4BackupDebounceTimer = null;
        m4RunBackupToDrive(reason).catch(() => {});
    }, delayMs);
}

function m4IsDriveConfigured() {
    return Boolean(M4_GDRIVE_CONFIG.webhookUrl && M4_GDRIVE_CONFIG.secret);
}

async function m4GetTableColumnsMeta(tableName) {
    const res = await pool.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1
         ORDER BY ordinal_position ASC`,
        [tableName]
    );
    return res.rows;
}

async function m4GetTableColumns(tableName) {
    const meta = await m4GetTableColumnsMeta(tableName);
    return meta.map(r => r.column_name);
}

async function m4BuildBackupSnapshot() {
    const snapshot = {
        app: "M4 Chat",
        exportedAt: new Date().toISOString(),
        tables: {}
    };
    for (const table of M4_BACKUP_TABLES) {
        const colsMeta = await m4GetTableColumnsMeta(table);
        if (!colsMeta.length) continue;

        const columns = colsMeta.map(c => c.column_name);
        const selectExprs = colsMeta.map(c => {
            const col = c.column_name;
            if (c.data_type === "text" || c.data_type === "character varying") {
                if (table === "user_avatars" && col === "data_url") {
                    return `CASE WHEN LENGTH("${col}") > 2500000 THEN '' ELSE "${col}" END AS "${col}"`;
                }
                if (table === "users" && (col === "avatar" || col === "cover")) {
                    return `CASE WHEN LENGTH("${col}") > 2500000 THEN '' ELSE "${col}" END AS "${col}"`;
                }
                if (col === "shared_post") {
                    return `CASE WHEN LENGTH("${col}") > 150000 THEN '' ELSE "${col}" END AS "${col}"`;
                }
                return `CASE WHEN LENGTH("${col}") > 150000 AND "${col}" LIKE 'data:%' THEN '' ELSE "${col}" END AS "${col}"`;
            }
            return `"${col}"`;
        });

        const { rows } = await pool.query(`SELECT ${selectExprs.join(", ")} FROM "${table}"`);
        snapshot.tables[table] = { columns, rows };
    }
    return snapshot;
}

async function m4ApplyBackupSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object" || !snapshot.tables) {
        throw new Error("Dữ liệu sao lưu từ Google Drive không hợp lệ.");
    }
    const summary = {};
    for (const table of M4_BACKUP_TABLES) {
        const block = snapshot.tables[table];
        if (!block || !Array.isArray(block.rows) || !block.rows.length) {
            summary[table] = 0;
            continue;
        }
        const targetCols = await m4GetTableColumns(table);
        const validCols = (block.columns || Object.keys(block.rows[0])).filter(c =>
            targetCols.includes(c)
        );
        if (!validCols.length) {
            summary[table] = 0;
            continue;
        }

        const colSql = validCols.map(c => `"${c}"`).join(", ");
        const paramSql = validCols.map((_, idx) => `$${idx + 1}`).join(", ");
        const insertSql = `INSERT INTO "${table}" (${colSql}) VALUES (${paramSql}) ON CONFLICT DO NOTHING`;

        let inserted = 0;
        for (const row of block.rows) {
            if (table === "user_avatars" && !String(row.data_url || "").trim()) {
                continue;
            }
            const values = validCols.map(c => (row[c] === undefined ? null : row[c]));
            const r = await pool.query(insertSql, values);
            inserted += r.rowCount || 0;
        }
        summary[table] = inserted;
    }
    return summary;
}

async function m4RunBackupToDrive(reason = "scheduled") {
    if (!m4IsDriveConfigured()) {
        return { ok: false, error: "Chưa cấu hình GDRIVE_BACKUP_URL hoặc GDRIVE_BACKUP_SECRET." };
    }
    if (m4IsBackingUp) {
        return { ok: true, skipped: true, reason: "already_running" };
    }
    m4IsBackingUp = true;
    try {
        const userCheck = await pool.query("SELECT COUNT(*)::int AS total FROM users");
        const userCount = userCheck.rows[0]?.total || 0;
        if (userCount === 0) {
            console.log(`[GDRIVE BACKUP] Bỏ qua (${reason}) vì bảng users đang trống.`);
            return { ok: true, skipped: true };
        }

        const snapshot = await m4BuildBackupSnapshot();
        const bodyStr = JSON.stringify({
            secret: M4_GDRIVE_CONFIG.secret,
            snapshot
        });
        const sizeMB = (Buffer.byteLength(bodyStr, "utf8") / 1024 / 1024).toFixed(2);

        const res = await fetch(M4_GDRIVE_CONFIG.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: bodyStr,
            redirect: "follow"
        });

        const data = await res.json();
        if (!data.ok) {
            throw new Error(data.error || "Apps Script trả về lỗi.");
        }

        console.log(`[GDRIVE BACKUP] Đã lưu lên Google Drive thành công (${userCount} users, ${sizeMB} MB, lý do: ${reason}).`);
        return { ok: true, users: userCount, sizeMB, savedAt: data.savedAt };
    } catch (err) {
        console.error("[GDRIVE BACKUP ERROR]", err.message || err);
        return { ok: false, error: err.message };
    } finally {
        m4IsBackingUp = false;
    }
}

async function m4FetchSnapshotFromDrive() {
    const url = `${M4_GDRIVE_CONFIG.webhookUrl}?secret=${encodeURIComponent(M4_GDRIVE_CONFIG.secret)}`;
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    const data = await res.json();
    if (data && data.ok === false) {
        throw new Error(data.error || "Không đọc được file backup trên Drive.");
    }
    return data;
}

async function m4AutoRestoreFromDriveIfEmpty() {
    if (!m4IsDriveConfigured()) return;
    try {
        const check = await pool.query("SELECT COUNT(*)::int AS total FROM users");
        const currentUsers = check.rows[0]?.total || 0;
        if (currentUsers > 0) return;

        console.log("[GDRIVE RESTORE] SQL mới đang trống -> Đang tải m4_chat_latest.json từ Google Drive...");
        const snapshot = await m4FetchSnapshotFromDrive();
        const summary = await m4ApplyBackupSnapshot(snapshot);
        console.log("[GDRIVE RESTORE] Đã khôi phục toàn bộ dữ liệu từ Google Drive:", summary);
    } catch (err) {
        console.error("[GDRIVE AUTO RESTORE ERROR]", err.message || err);
    }
}

function m4StartDriveBackupScheduler() {
    if (!m4IsDriveConfigured()) {
        console.log("[GDRIVE BACKUP] Chưa cấu hình GDRIVE_BACKUP_URL / GDRIVE_BACKUP_SECRET.");
        return;
    }
    setTimeout(() => m4RunBackupToDrive("startup"), 30 * 1000);
    setInterval(() => m4RunBackupToDrive("interval"), M4_GDRIVE_CONFIG.intervalHours * 60 * 60 * 1000);
}

app.get("/admin/backup", (req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>M4 Chat • Google Drive Backup</title>
  <style>
    body{margin:0;padding:24px;background:#07090f;color:#eef2ff;font-family:system-ui,sans-serif}
    .box{max-width:560px;margin:0 auto;background:#101522;border:1px solid #26314a;border-radius:16px;padding:22px}
    h2{margin:0 0 8px;font-size:20px}
    p{color:#9aa7c7;font-size:14px;line-height:1.5}
    .btn{display:inline-block;padding:11px 16px;border-radius:10px;border:none;font-weight:600;cursor:pointer;text-decoration:none;font-size:14px;margin:6px 6px 0 0}
    .btn-cyan{background:#00d2ff;color:#041019}
    .btn-green{background:#22c55e;color:#04130a}
    pre{background:#070a12;padding:12px;border-radius:10px;font-size:12px;overflow:auto;color:#7dd3fc;margin-top:14px}
  </style>
</head>
<body>
  <div class="box">
    <h2>Sao lưu & Khôi phục qua Google Drive</h2>
    <p>Đăng nhập trang <b>/admin</b> trước khi bấm nút. Chu kỳ tự động hiện tại: <b>${M4_GDRIVE_CONFIG.intervalHours} giờ/lần</b>.</p>
    <button class="btn btn-cyan" onclick="callApi('/api/admin/gdrive/backup-now')">Sao lưu lên Drive ngay</button>
    <button class="btn btn-green" onclick="callApi('/api/admin/gdrive/restore-now')">Khôi phục từ Drive vào SQL hiện tại</button>
    <pre id="log">Sẵn sàng...</pre>
  </div>
  <script>
    async function callApi(url) {
      document.getElementById("log").textContent = "Đang xử lý...";
      const r = await fetch(url, { method: "POST" });
      document.getElementById("log").textContent = JSON.stringify(await r.json(), null, 2);
    }
  </script>
</body>
</html>`);
});

app.post("/api/admin/gdrive/backup-now", requireAdmin, async (req, res) => {
    const result = await m4RunBackupToDrive("manual");
    return res.status(result.ok ? 200 : 500).json(result);
});

app.post("/api/admin/gdrive/restore-now", requireAdmin, async (req, res) => {
    try {
        const snapshot = await m4FetchSnapshotFromDrive();
        const summary = await m4ApplyBackupSnapshot(snapshot);
        return res.json({ ok: true, restored: summary, exportedAt: snapshot.exportedAt });
    } catch (err) {
        return res.status(500).json({ ok: false, error: err.message });
    }
});

/* =========================================================
   API 404
========================================================= */

app.use("/api", (req, res) => {
    return res.status(404).json({
        ok: false,
        success: false,
        message: "API endpoint không tồn tại."
    });
});

/* =========================================================
   ERROR
========================================================= */

app.use((err, req, res, next) => {
    console.error("[EXPRESS ERROR]", err);

    if (res.headersSent) {
        return next(err);
    }

    return res.status(500).json({
        ok: false,
        success: false,
        message: "Internal server error."
    });
});

/* =========================================================
   START SERVER
========================================================= */

async function startServer() {
    try {
        await initDatabase();
        await m4AutoRestoreFromDriveIfEmpty();
        m4StartDriveBackupScheduler();

        server.listen(PORT, "0.0.0.0", () => {
            console.log("");
            console.log("======================================");
            console.log("       M4 CHAT SERVER ONLINE");
            console.log("======================================");
            console.log("PORT:", PORT);
            console.log("DATABASE: PostgreSQL (Persistent)");
            console.log("SOCIAL POSTS & VIDEO: ENABLED");
            console.log("6 POST REACTIONS: ENABLED");
            console.log("NESTED COMMENTS: ENABLED");
            console.log("TIKTOK REPOSTS: ENABLED");
            console.log("24H STORIES & VIDEO: ENABLED");
            console.log("SOCIAL GROUPS, ROLES & GROUP CHAT: ENABLED");
            console.log("WALLET & NITRO ENGINE: ENABLED");
            console.log("GOOGLE DRIVE AUTO BACKUP:", m4IsDriveConfigured() ? "ENABLED" : "STANDBY");
            console.log("======================================");
            console.log("");
        });

    } catch (error) {
        console.error("");
        console.error("======================================");
        console.error("M4 CHAT SERVER FAILED TO START");
        console.error("======================================");
        console.error(error);
        console.error("");

        process.exit(1);
    }
}

/* =========================================================
   SHUTDOWN
========================================================= */

async function shutdown(signal) {
    console.log(`[SERVER] ${signal} received.`);

    try {
        await new Promise(resolve => {
            server.close(resolve);
        });

        await m4RunBackupToDrive("shutdown");
        await pool.end();

        console.log("[SERVER] Closed.");
        process.exit(0);

    } catch (error) {
        console.error("[SERVER] Shutdown error:", error);
        process.exit(1);
    }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();
