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

const PUBLIC_DIR = path.join(__dirname, "public");
const DATABASE_URL = process.env.DATABASE_URL || "";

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
        methods: ["GET", "POST", "PATCH", "DELETE"]
    },
    maxHttpBufferSize: 30 * 1024 * 1024
});

/* =========================================================
   EXPRESS
========================================================= */

app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({
    extended: true,
    limit: "30mb"
}));
app.use(cookieParser());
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

function validImage(value, max = 7 * 1024 * 1024) {
    return (
        typeof value === "string" &&
        value.length > 0 &&
        value.length <= max &&
        /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(value)
    );
}

function validVideo(value, max = 25 * 1024 * 1024) {
    return (
        typeof value === "string" &&
        value.length > 0 &&
        value.length <= max &&
        (
            /^data:video\/(mp4|webm|ogg|quicktime);base64,/i.test(value) ||
            /^https?:\/\/\S+/i.test(value)
        )
    );
}

function isValidPrivacy(value) {
    return ["public", "private", "friends"].includes(value);
}

function isValidReactionType(value) {
    return ["like", "heart", "haha"].includes(value);
}

function isValidGroupRole(value) {
    return ["member", "mod", "admin"].includes(value);
}

/* =========================================================
   DATABASE INIT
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
            video TEXT DEFAULT '',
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

    /* POST REPOSTS (TIKTOK STYLE) */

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
        CREATE INDEX IF NOT EXISTS idx_group_members_group
        ON group_members(group_id, joined_at)
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_group_members_user
        ON group_members(user_key)
    `);

    /* POST REACTIONS (LIKE, HEART, HAHA) */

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
        CREATE INDEX IF NOT EXISTS idx_post_reactions_post
        ON post_reactions(post_id)
    `);

    /* POST COMMENTS + REPLIES */

    await pool.query(`
        CREATE TABLE IF NOT EXISTS post_comments (
            id VARCHAR(150) PRIMARY KEY,
            post_id VARCHAR(150) NOT NULL,
            parent_id VARCHAR(150) DEFAULT NULL,
            author_key VARCHAR(30) NOT NULL,
            author_username VARCHAR(30) NOT NULL,
            author_avatar TEXT DEFAULT '',
            content TEXT NOT NULL,
            created_at BIGINT NOT NULL
        )
    `);

    await pool.query(`
        ALTER TABLE post_comments
        ADD COLUMN IF NOT EXISTS parent_id VARCHAR(150) DEFAULT NULL
    `);

    await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_post_comments_post
        ON post_comments(post_id, created_at ASC)
    `);

    /* STORIES & STORY LIKES */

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
            created_at,
            last_login
        FROM users
        WHERE username_key = $1
        LIMIT 1
    `, [key]);

    if (!result.rows.length) return null;

    const row = result.rows[0];

    return {
        username: row.username,
        usernameKey: row.username_key,
        passwordHash: row.password_hash,
        avatar: row.avatar || "",
        bio: row.bio || "",
        cover: row.cover || "",
        createdAt: Number(row.created_at),
        lastLogin: row.last_login
            ? Number(row.last_login)
            : null
    };
}

async function createUser(username, password) {

    const clean = cleanUsername(username);
    const key = normalizeUsername(clean);
    const passwordHash = await bcrypt.hash(password, 12);
    const createdAt = now();
    const avatar = clean.charAt(0).toUpperCase();

    const result = await pool.query(`
        INSERT INTO users (
            username_key,
            username,
            password_hash,
            avatar,
            created_at
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
    `, [
        key,
        clean,
        passwordHash,
        avatar,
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
            UPDATE post_reposts
            SET
                user_key = $1,
                username = $2
            WHERE user_key = $3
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

        const updated = await client.query(`
            UPDATE users
            SET username_key = $1, username = $2
            WHERE username_key = $3
            RETURNING *
        `, [newKey, newClean, oldKey]);

        if (!updated.rows.length) {
            throw new Error("USER_UPDATE_FAILED");
        }

        await client.query("COMMIT");

        const row = updated.rows[0];

        return {
            username: row.username,
            usernameKey: row.username_key,
            avatar: row.avatar || "",
            bio: row.bio || "",
            cover: row.cover || "",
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
    return req.cookies?.m4_token || "";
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

function setAuthCookie(res, token) {
    res.cookie("m4_token", token, {
        httpOnly: true,
        sameSite: process.env.NODE_ENV === "production"
            ? "none"
            : "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 30 * 24 * 60 * 60 * 1000,
        path: "/"
    });
}

function clearAuthCookie(res) {
    res.clearCookie("m4_token", {
        httpOnly: true,
        sameSite: process.env.NODE_ENV === "production"
            ? "none"
            : "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/"
    });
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

    if (!sockets) return false;

    for (const id of sockets) {
        io.to(id).emit(event, data);
    }

    return true;
}

/* =========================================================
   REGISTER / LOGIN / ME / USERNAME / LOGOUT / HEALTH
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

        const user = await createUser(username, password);
        setAuthCookie(res, createToken(user));

        return res.json({
            success: true,
            ok: true,
            message: "Tạo tài khoản thành công.",
            user: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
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

        const loginTime = now();

        await pool.query(`
            UPDATE users
            SET last_login = $1
            WHERE username_key = $2
        `, [loginTime, user.usernameKey]);

        user.lastLogin = loginTime;
        setAuthCookie(res, createToken(user));

        return res.json({
            success: true,
            ok: true,
            message: "Đăng nhập thành công.",
            user: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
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

app.get("/api/me", requireAuth, async (req, res) => {

    const user = req.user;

    const count = await getFriendCount(user.usernameKey);

    return res.json({
        success: true,
        ok: true,
        authenticated: true,
        user: {
            username: user.username,
            avatar: user.avatar,
            bio: user.bio,
            cover: user.cover,
            friendCount: count,
            online: isUserOnline(user.username),
            createdAt: user.createdAt
        }
    });
});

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

        setAuthCookie(res, createToken(updatedUser));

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
            message: "Đổi username thành công.",
            user: {
                username: updatedUser.username,
                avatar: updatedUser.avatar,
                bio: updatedUser.bio,
                cover: updatedUser.cover,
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

app.post("/api/logout", (req, res) => {
    clearAuthCookie(res);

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
   PROFILE API (OWN POSTS + REPOSTS + LIKED VIDEOS)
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

        const friendCount = await getFriendCount(user.usernameKey);

        const postCountResult = await pool.query(`
            SELECT COUNT(*)::int AS count
            FROM posts
            WHERE author_key = $1
        `, [user.usernameKey]);

        const storyCountResult = await pool.query(`
            SELECT COUNT(*)::int AS count
            FROM stories
            WHERE author_key = $1
        `, [user.usernameKey]);

        const recentPostsRes = await pool.query(`
            SELECT
                p.*,
                COALESCE(u.avatar, p.author_avatar, '') AS current_avatar
            FROM posts p
            LEFT JOIN users u ON u.username_key = p.author_key
            WHERE p.author_key = $1
            ORDER BY p.created_at DESC
            LIMIT 30
        `, [user.usernameKey]);

        const repostedRowsRes = await pool.query(`
            SELECT
                p.*,
                COALESCE(u.avatar, p.author_avatar, '') AS current_avatar,
                pr.created_at AS reposted_at,
                pr.username AS reposted_by
            FROM post_reposts pr
            JOIN posts p ON p.id = pr.post_id
            LEFT JOIN users u ON u.username_key = p.author_key
            WHERE pr.user_key = $1
            ORDER BY pr.created_at DESC
            LIMIT 30
        `, [user.usernameKey]);

        const likedVideosRes = await pool.query(`
            SELECT
                p.*,
                COALESCE(u.avatar, p.author_avatar, '') AS current_avatar
            FROM post_reactions pr
            JOIN posts p ON p.id = pr.post_id
            LEFT JOIN users u ON u.username_key = p.author_key
            WHERE pr.user_key = $1
              AND pr.type = 'like'
              AND COALESCE(p.video, '') <> ''
            ORDER BY pr.created_at DESC
            LIMIT 30
        `, [user.usernameKey]);

        const viewerKey = req.user.usernameKey;

        const mapRawPost = row => ({
            id: row.id,
            username: row.author_username,
            avatar: row.current_avatar || "",
            content: row.content || "",
            image: row.image || "",
            video: row.video || "",
            time: Number(row.created_at),
            createdAt: Number(row.created_at),
            mine: row.author_key === viewerKey
        });

        const [posts, repostedPosts, likedVideos] = await Promise.all([
            attachPostMeta(recentPostsRes.rows.map(mapRawPost), viewerKey),
            attachPostMeta(
                repostedRowsRes.rows.map(r => ({
                    ...mapRawPost(r),
                    repostedAt: Number(r.reposted_at),
                    repostedBy: r.reposted_by || user.username
                })),
                viewerKey
            ),
            attachPostMeta(likedVideosRes.rows.map(mapRawPost), viewerKey)
        ]);

        const isMine =
            normalizeUsername(req.user.username) === user.usernameKey;

        const [isFriend, hasOutgoingRequest, hasIncomingRequest] = await Promise.all([
            isMine ? Promise.resolve(false) : hasFriend(req.user.usernameKey, user.usernameKey),
            isMine ? Promise.resolve(false) : hasPendingRequest(req.user.usernameKey, user.usernameKey),
            isMine ? Promise.resolve(false) : hasPendingRequest(user.usernameKey, req.user.usernameKey)
        ]);

        return res.json({
            success: true,
            ok: true,
            profile: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                friendCount,
                postCount: postCountResult.rows[0].count,
                storyCount: storyCountResult.rows[0].count,
                repostCount: repostedPosts.length,
                likedVideoCount: likedVideos.length,
                online: isUserOnline(user.username),
                createdAt: user.createdAt,
                mine: isMine,
                isFriend,
                hasOutgoingRequest,
                hasIncomingRequest,
                posts,
                repostedPosts,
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

app.post("/api/profile", requireAuth, async (req, res) => {
    try {
        const bio = cleanText(req.body?.bio, 500);
        const avatar = typeof req.body?.avatar === "string"
            ? req.body.avatar
            : undefined;
        const cover = typeof req.body?.cover === "string"
            ? req.body.cover
            : undefined;

        if (avatar !== undefined && avatar !== "" && !validImage(avatar)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh đại diện không hợp lệ hoặc quá lớn."
            });
        }

        if (cover !== undefined && cover !== "" && !validImage(cover, 10 * 1024 * 1024)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh bìa không hợp lệ hoặc quá lớn."
            });
        }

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
            avatar === undefined ? null : avatar,
            cover === undefined ? null : cover,
            req.user.usernameKey
        ]);

        if (!result.rows.length) {
            return res.status(404).json({
                success: false,
                ok: false,
                message: "Không tìm thấy tài khoản."
            });
        }

        const user = result.rows[0];

        if (avatar !== undefined && avatar !== "") {
            io.emit("user_avatar", {
                username: user.username,
                avatar: user.avatar
            });
        }

        io.emit("profile_updated", {
            username: user.username,
            avatar: user.avatar,
            bio: user.bio,
            cover: user.cover
        });

        return res.json({
            success: true,
            ok: true,
            message: "Đã cập nhật hồ sơ.",
            user
        });

    } catch (error) {
        console.error("[UPDATE PROFILE]", error);

        return res.status(500).json({
            success: false,
            ok: false,
            message: "Không thể cập nhật hồ sơ."
        });
    }
});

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

        const friendCount = await getFriendCount(user.usernameKey);

        return res.json({
            ok: true,
            user: {
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                cover: user.cover,
                friendCount,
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
            id,
            sender_username AS username,
            sender_avatar AS avatar,
            receiver_key,
            text,
            image,
            message_time AS time,
            reply_username,
            reply_text
        FROM messages
        WHERE conversation_key = $1
        ORDER BY message_time ASC
        LIMIT 5000
    `, [key]);

    return result.rows.map(row => ({
        id: row.id,
        username: row.username,
        avatar: row.avatar || "",
        text: row.text || "",
        image: row.image || "",
        time: Number(row.time),
        reply: row.reply_username || row.reply_text
            ? {
                username: row.reply_username || "",
                text: row.reply_text || ""
            }
            : null
    }));
}

async function storeMessage(from, to, message) {

    const conversation = conversationKey(from, to);
    const sender = await getUser(from);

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
            reply_text
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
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
        message.reply?.text || ""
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
   SOCIAL POSTS + REACTIONS (LIKE/HEART/HAHA) + COMMENTS + REPOST
========================================================= */

async function attachPostMeta(posts, currentUserKey) {
    if (!posts.length) return [];

    const postIds = posts.map(p => p.id);

    const reactionsRes = await pool.query(`
        SELECT post_id, user_key, type
        FROM post_reactions
        WHERE post_id = ANY($1::text[])
    `, [postIds]);

    const commentsRes = await pool.query(`
        SELECT
            c.id,
            c.post_id,
            c.parent_id,
            c.author_key,
            c.author_username,
            COALESCE(u.avatar, c.author_avatar, '') AS avatar,
            c.content,
            c.created_at
        FROM post_comments c
        LEFT JOIN users u ON u.username_key = c.author_key
        WHERE c.post_id = ANY($1::text[])
        ORDER BY c.created_at ASC
    `, [postIds]);

    const storyShareRes = await pool.query(`
        SELECT shared_post_id, COUNT(*)::int AS share_count
        FROM stories
        WHERE shared_post_id = ANY($1::text[])
        GROUP BY shared_post_id
    `, [postIds]);

    const repostRes = await pool.query(`
        SELECT post_id, user_key
        FROM post_reposts
        WHERE post_id = ANY($1::text[])
    `, [postIds]);

    const reactionMap = new Map();
    for (const r of reactionsRes.rows) {
        if (!reactionMap.has(r.post_id)) {
            reactionMap.set(r.post_id, {
                likes: 0,
                hearts: 0,
                hahas: 0,
                liked: false,
                hearted: false,
                hahaed: false
            });
        }
        const item = reactionMap.get(r.post_id);
        if (r.type === "like") {
            item.likes += 1;
            if (r.user_key === currentUserKey) item.liked = true;
        } else if (r.type === "heart") {
            item.hearts += 1;
            if (r.user_key === currentUserKey) item.hearted = true;
        } else if (r.type === "haha") {
            item.hahas += 1;
            if (r.user_key === currentUserKey) item.hahaed = true;
        }
    }

    const commentMap = new Map();
    for (const c of commentsRes.rows) {
        if (!commentMap.has(c.post_id)) commentMap.set(c.post_id, []);
        commentMap.get(c.post_id).push({
            id: c.id,
            postId: c.post_id,
            parentId: c.parent_id || null,
            username: c.author_username,
            avatar: c.avatar || "",
            content: c.content,
            createdAt: Number(c.created_at),
            mine: c.author_key === currentUserKey
        });
    }

    const shareMap = new Map();
    for (const s of storyShareRes.rows) {
        shareMap.set(s.shared_post_id, Number(s.share_count));
    }

    const repostMap = new Map();
    for (const rp of repostRes.rows) {
        if (!repostMap.has(rp.post_id)) {
            repostMap.set(rp.post_id, { count: 0, reposted: false });
        }
        const info = repostMap.get(rp.post_id);
        info.count += 1;
        if (rp.user_key === currentUserKey) info.reposted = true;
    }

    return posts.map(p => {
        const meta = reactionMap.get(p.id) || {
            likes: 0,
            hearts: 0,
            hahas: 0,
            liked: false,
            hearted: false,
            hahaed: false
        };
        const rpInfo = repostMap.get(p.id) || { count: 0, reposted: false };
        return {
            ...p,
            video: p.video || "",
            likesCount: meta.likes,
            heartsCount: meta.hearts,
            hahasCount: meta.hahas,
            liked: meta.liked,
            hearted: meta.hearted,
            hahaed: meta.hahaed,
            repostsCount: rpInfo.count,
            reposted: rpInfo.reposted,
            sharesToStoryCount: shareMap.get(p.id) || 0,
            comments: commentMap.get(p.id) || []
        };
    });
}

app.post("/api/posts", requireAuth, async (req, res) => {
    try {
        const content = cleanText(req.body?.content, 10000);
        const image = typeof req.body?.image === "string"
            ? req.body.image
            : "";
        const video = typeof req.body?.video === "string"
            ? req.body.video
            : "";

        if (!content && !image && !video) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Bài viết cần có nội dung, hình ảnh hoặc video."
            });
        }

        if (image && !validImage(image, 10 * 1024 * 1024)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Ảnh bài viết không hợp lệ hoặc quá lớn."
            });
        }

        if (video && !validVideo(video, 25 * 1024 * 1024)) {
            return res.status(400).json({
                success: false,
                ok: false,
                message: "Video bài viết không hợp lệ hoặc quá lớn."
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
            content: post.content,
            image: post.image,
            video: post.video,
            time: post.created_at,
            createdAt: post.created_at,
            likesCount: 0,
            heartsCount: 0,
            hahasCount: 0,
            liked: false,
            hearted: false,
            hahaed: false,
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
});

app.get("/api/posts", requireAuth, async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(Number.parseInt(req.query.limit, 10) || 30, 1),
            100
        );

        const before = Number(req.query.before);

        let result;

        if (Number.isFinite(before) && before > 0) {
            result = await pool.query(`
                SELECT
                    p.*,
                    COALESCE(u.avatar, p.author_avatar, '') AS current_avatar
                FROM posts p
                LEFT JOIN users u ON u.username_key = p.author_key
                WHERE p.created_at < $1
                ORDER BY p.created_at DESC
                LIMIT $2
            `, [before, limit]);
        } else {
            result = await pool.query(`
                SELECT
                    p.*,
                    COALESCE(u.avatar, p.author_avatar, '') AS current_avatar
                FROM posts p
                LEFT JOIN users u ON u.username_key = p.author_key
                ORDER BY p.created_at DESC
                LIMIT $1
            `, [limit]);
        }

        const currentKey = req.user.usernameKey;

        const basePosts = result.rows.map(row => ({
            id: row.id,
            username: row.author_username,
            avatar: row.current_avatar || "",
            content: row.content || "",
            image: row.image || "",
            video: row.video || "",
            time: Number(row.created_at),
            createdAt: Number(row.created_at),
            mine: row.author_key === currentKey
        }));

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
});

/* REPOST POST (TIKTOK STYLE) */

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
            `SELECT COUNT(*)::int AS reposts_count FROM post_reposts WHERE post_id = $1`,
            [postId]
        );

        const payload = {
            postId,
            reposted,
            byUser: req.user.username,
            repostsCount: countRes.rows[0].reposts_count
        };

        io.emit("post_reposted", payload);

        return res.json({
            ok: true,
            success: true,
            ...payload
        });

    } catch (error) {
        console.error("[REPOST POST]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể đăng lại bài viết."
        });
    }
});

/* SHARE POST TO FRIEND VIA DIRECT MESSAGE */

app.post("/api/posts/:id/share-dm", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);
        const targetUsername = cleanUsername(req.body?.to || req.body?.username);
        const note = cleanText(req.body?.note, 500);

        if (!targetUsername) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Thiếu người nhận."
            });
        }

        const receiver = await getUser(targetUsername);
        if (!receiver) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy người nhận."
            });
        }

        const postRes = await pool.query(
            `SELECT id, author_username, content, image, video FROM posts WHERE id = $1 LIMIT 1`,
            [postId]
        );

        if (!postRes.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Không tìm thấy bài viết."
            });
        }

        const p = postRes.rows[0];
        const summary = [
            `[Chia sẻ bài viết của ${p.author_username}]`,
            note ? `Lời nhắn: ${note}` : "",
            p.content ? p.content.slice(0, 400) : (p.video ? "[Video]" : "[Ảnh]")
        ].filter(Boolean).join("\n");

        const msg = {
            id: createID(),
            username: req.user.username,
            avatar: req.user.avatar || "",
            text: summary,
            image: p.image || "",
            time: now(),
            reply: null
        };

        await storeMessage(req.user.username, receiver.username, msg);

        sendToUser(receiver.username, "private_message", {
            ...msg,
            from: req.user.username,
            to: receiver.username,
            mine: false
        });

        return res.json({
            ok: true,
            success: true,
            message: `Đã chia sẻ bài viết cho ${receiver.username}.`
        });

    } catch (error) {
        console.error("[SHARE DM]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể chia sẻ bài viết."
        });
    }
});

/* POST REACT (LIKE / HEART / HAHA) */

app.post("/api/posts/:id/react", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);
        const type = isValidReactionType(req.body?.type) ? req.body.type : "like";
        const actorUsername = req.body?.asPeer && typeof req.body?.peerName === "string"
            ? cleanUsername(req.body.peerName)
            : req.user.username;
        const userKey = normalizeUsername(actorUsername) || req.user.usernameKey;
        const forceSet = req.body?.forceAdd === true;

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
            FROM post_reactions
            WHERE post_id = $1 AND user_key = $2 AND type = $3
            LIMIT 1
        `, [postId, userKey, type]);

        let active = false;

        if (existing.rows.length && !forceSet) {
            await pool.query(
                `DELETE FROM post_reactions WHERE id = $1`,
                [existing.rows[0].id]
            );
            active = false;
        } else if (!existing.rows.length) {
            await pool.query(`
                INSERT INTO post_reactions (
                    id,
                    post_id,
                    user_key,
                    type,
                    created_at
                )
                VALUES ($1,$2,$3,$4,$5)
            `, [createID(), postId, userKey, type, now()]);
            active = true;
        } else {
            active = true;
        }

        const counts = await pool.query(`
            SELECT
                COUNT(*) FILTER (WHERE type = 'like')::int AS likes_count,
                COUNT(*) FILTER (WHERE type = 'heart')::int AS hearts_count,
                COUNT(*) FILTER (WHERE type = 'haha')::int AS hahas_count
            FROM post_reactions
            WHERE post_id = $1
        `, [postId]);

        const payload = {
            postId,
            type,
            active,
            byUser: actorUsername || req.user.username,
            likesCount: counts.rows[0].likes_count,
            heartsCount: counts.rows[0].hearts_count,
            hahasCount: counts.rows[0].hahas_count
        };

        io.emit("post_reacted", payload);

        return res.json({
            ok: true,
            success: true,
            ...payload
        });

    } catch (error) {
        console.error("[POST REACT]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể cập nhật cảm xúc bài viết."
        });
    }
});

/* POST COMMENTS & REPLIES */

app.get("/api/posts/:id/comments", requireAuth, async (req, res) => {
    try {
        const postId = String(req.params.id || "").slice(0, 150);

        const rows = await pool.query(`
            SELECT
                c.id,
                c.post_id,
                c.parent_id,
                c.author_key,
                c.author_username,
                COALESCE(u.avatar, c.author_avatar, '') AS avatar,
                c.content,
                c.created_at
            FROM post_comments c
            LEFT JOIN users u ON u.username_key = c.author_key
            WHERE c.post_id = $1
            ORDER BY c.created_at ASC
        `, [postId]);

        return res.json({
            ok: true,
            success: true,
            comments: rows.rows.map(c => ({
                id: c.id,
                postId: c.post_id,
                parentId: c.parent_id || null,
                username: c.author_username,
                avatar: c.avatar || "",
                content: c.content,
                createdAt: Number(c.created_at),
                mine: c.author_key === req.user.usernameKey
            }))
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
        const content = cleanText(req.body?.content, 2000);
        const parentId = req.body?.parentId
            ? String(req.body.parentId).slice(0, 150)
            : null;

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

        if (parentId) {
            const parentRes = await pool.query(
                `SELECT id FROM post_comments WHERE id = $1 AND post_id = $2 LIMIT 1`,
                [parentId, postId]
            );
            if (!parentRes.rows.length) {
                return res.status(404).json({
                    ok: false,
                    success: false,
                    message: "Không tìm thấy bình luận gốc để trả lời."
                });
            }
        }

        const comment = {
            id: createID(),
            postId,
            parentId,
            username: req.user.username,
            avatar: req.user.avatar || "",
            content,
            createdAt: now(),
            mine: true
        };

        await pool.query(`
            INSERT INTO post_comments (
                id,
                post_id,
                parent_id,
                author_key,
                author_username,
                author_avatar,
                content,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `, [
            comment.id,
            postId,
            parentId,
            req.user.usernameKey,
            req.user.username,
            req.user.avatar || "",
            content,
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
   STORIES + SHARE POST TO STORY + LIKE STORY
========================================================= */

app.post("/api/stories", requireAuth, async (req, res) => {
    try {
        const sharedPostId = req.body?.sharedPostId
            ? String(req.body.sharedPostId).slice(0, 150)
            : null;
        let text = cleanText(req.body?.text, 2000);
        let image = typeof req.body?.image === "string"
            ? req.body.image
            : "";

        if (image && !validImage(image, 10 * 1024 * 1024)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Ảnh Story không hợp lệ hoặc quá lớn."
            });
        }

        if (sharedPostId) {
            const postRes = await pool.query(
                `SELECT id, author_username, content, image FROM posts WHERE id = $1 LIMIT 1`,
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
        }

        if (!text && !image) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Story cần có nội dung hoặc hình ảnh."
            });
        }

        const story = {
            id: createID(),
            username: req.user.username,
            avatar: req.user.avatar || "",
            text,
            image,
            sharedPostId,
            createdAt: now(),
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
                shared_post_id,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `, [
            story.id,
            req.user.usernameKey,
            req.user.username,
            req.user.avatar || "",
            story.text,
            story.image,
            story.sharedPostId,
            story.createdAt
        ]);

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
            message: "Đã đăng Story.",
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

        const rows = await pool.query(`
            SELECT
                s.id,
                s.author_key,
                s.author_username,
                COALESCE(u.avatar, s.author_avatar, '') AS avatar,
                s.text,
                s.image,
                s.shared_post_id,
                s.created_at,
                COUNT(sl.id)::int AS likes_count,
                BOOL_OR(sl.user_key = $1) AS liked
            FROM stories s
            LEFT JOIN users u ON u.username_key = s.author_key
            LEFT JOIN story_likes sl ON sl.story_id = s.id
            GROUP BY s.id, u.avatar
            ORDER BY s.created_at DESC
            LIMIT 100
        `, [userKey]);

        return res.json({
            ok: true,
            success: true,
            stories: rows.rows.map(r => ({
                id: r.id,
                username: r.author_username,
                avatar: r.avatar || "",
                text: r.text || "",
                image: r.image || "",
                sharedPostId: r.shared_post_id || null,
                createdAt: Number(r.created_at),
                likesCount: Number(r.likes_count),
                liked: !!r.liked,
                mine: r.author_key === userKey
            }))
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
   GROUPS API + ROLE MANAGEMENT + GROUP PROFILE EDIT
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

    return result.rows[0]?.role || null;
}

async function isGroupMember(groupId, usernameKey) {
    return Boolean(await getGroupMemberRole(groupId, usernameKey));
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
    const member = Boolean(role);

    if (row.privacy === "private" && !member) {
        return {
            id: row.id,
            name: row.name,
            description: row.description || "",
            avatar: row.avatar || "",
            cover: row.cover || "",
            owner: row.owner_username,
            myRole: null,
            privacy: row.privacy,
            memberCount: Number(row.member_count),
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
        myRole: role || (row.owner_key === userKey ? "owner" : null),
        privacy: row.privacy,
        memberCount: Number(row.member_count),
        isMember: member,
        isOwner: row.owner_key === userKey,
        createdAt: Number(row.created_at)
    };
}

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

        if (cover && !validImage(cover, 10 * 1024 * 1024)) {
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

        io.emit("group_created", group);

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
        const memberRole = await getGroupMemberRole(groupId, req.user.usernameKey);
        const canEdit = currentGroup.owner_key === req.user.usernameKey || memberRole === "admin";

        if (!canEdit) {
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

        if (cover && !validImage(cover, 10 * 1024 * 1024)) {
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

        io.emit("group_updated", updatedGroup);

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

/* ASSIGN GROUP MEMBER ROLE - OWNER OR ADMIN */

app.post("/api/groups/:id/members/:username/role", requireAuth, async (req, res) => {
    try {
        const groupId = String(req.params.id || "").slice(0, 150);
        const targetKey = normalizeUsername(req.params.username);
        const nextRole = String(req.body?.role || "").trim().toLowerCase();

        if (!isValidGroupRole(nextRole)) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Role không hợp lệ (chỉ hỗ trợ admin, mod, member)."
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

        const group = groupRes.rows[0];
        const actorRole = await getGroupMemberRole(groupId, req.user.usernameKey);
        const isOwner = group.owner_key === req.user.usernameKey;

        if (!isOwner && actorRole !== "admin") {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Bạn không có quyền cấp role trong nhóm này."
            });
        }

        if (targetKey === group.owner_key) {
            return res.status(400).json({
                ok: false,
                success: false,
                message: "Không thể thay đổi role của chủ nhóm."
            });
        }

        const targetMember = await pool.query(
            `SELECT id, username, role FROM group_members WHERE group_id = $1 AND user_key = $2 LIMIT 1`,
            [groupId, targetKey]
        );

        if (!targetMember.rows.length) {
            return res.status(404).json({
                ok: false,
                success: false,
                message: "Thành viên không tồn tại trong nhóm."
            });
        }

        if (!isOwner && (targetMember.rows[0].role === "admin" || nextRole === "admin")) {
            return res.status(403).json({
                ok: false,
                success: false,
                message: "Chỉ chủ nhóm mới có thể cấp hoặc thu hồi quyền admin."
            });
        }

        await pool.query(
            `UPDATE group_members SET role = $1 WHERE group_id = $2 AND user_key = $3`,
            [nextRole, groupId, targetKey]
        );

        const payload = {
            groupId,
            username: targetMember.rows[0].username,
            role: nextRole,
            byUser: req.user.username
        };

        io.emit("group_member_role_updated", payload);

        return res.json({
            ok: true,
            success: true,
            message: `Đã cấp role ${nextRole} cho ${targetMember.rows[0].username}.`,
            ...payload
        });

    } catch (error) {
        console.error("[GROUP ROLE]", error);

        return res.status(500).json({
            ok: false,
            success: false,
            message: "Không thể cập nhật role thành viên."
        });
    }
});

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
                BOOL_OR(gm.user_key = $1) AS is_member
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

        const groups = result.rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description || "",
            avatar: row.avatar || "",
            cover: row.cover || "",
            owner: row.owner_username,
            privacy: row.privacy,
            memberCount: Number(row.member_count),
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

app.get("/api/my-groups", requireAuth, async (req, res) => {
    try {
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
                COUNT(all_members.id)::int AS member_count
            FROM group_members mine
            JOIN social_groups g ON g.id = mine.group_id
            LEFT JOIN group_members all_members
                ON all_members.group_id = g.id
            WHERE mine.user_key = $1
            GROUP BY g.id
            ORDER BY g.created_at DESC
        `, [req.user.usernameKey]);

        const groups = result.rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description || "",
            avatar: row.avatar || "",
            cover: row.cover || "",
            owner: row.owner_username,
            privacy: row.privacy,
            memberCount: Number(row.member_count),
            isMember: true,
            isOwner: row.owner_key === req.user.usernameKey,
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
                u.avatar
            FROM group_members gm
            LEFT JOIN users u ON u.username_key = gm.user_key
            WHERE gm.group_id = $1
            ORDER BY
                CASE
                    WHEN gm.role = 'owner' THEN 0
                    WHEN gm.role = 'admin' THEN 1
                    WHEN gm.role = 'mod' THEN 2
                    ELSE 3
                END,
                gm.joined_at ASC
        `, [groupId]);

        const members = result.rows.map(row => ({
            username: row.username,
            avatar: row.avatar || "",
            role: row.role,
            joinedAt: Number(row.joined_at),
            online: isUserOnline(row.username)
        }));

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

        const data = {
            groupId,
            username: req.user.username,
            memberCount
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

        io.emit("group_member_left", {
            groupId,
            username: req.user.username,
            memberCount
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
   SOCKET AUTH & EVENTS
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

io.on("connection", socket => {

    console.log("[SOCKET] Connected:", socket.id);

    let socketUsername = "";

    socket.on("user_online", async () => {
        try {
            const user = await authenticateSocket(socket);

            if (!user) {
                socket.emit("auth_error", {
                    error: "Bạn chưa đăng nhập."
                });
                return;
            }

            socketUsername = user.username;

            socket.join("user:" + normalizeUsername(user.username));

            addOnlineUser(user.username, socket.id);

            socket.emit("current_user", {
                username: user.username,
                avatar: user.avatar,
                online: true
            });

            console.log("[ONLINE]", user.username);

        } catch (error) {
            console.error("[SOCKET AUTH]", error);

            socket.emit("auth_error", {
                error: "Lỗi xác thực."
            });
        }
    });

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

            if (image.length > 10 * 1024 * 1024) {
                socket.emit("message_error", {
                    error: "Ảnh quá lớn."
                });
                return;
            }

            if (image && !validImage(image, 10 * 1024 * 1024)) {
                socket.emit("message_error", {
                    error: "Định dạng ảnh không hợp lệ."
                });
                return;
            }

            if (!text && !image) return;

            const sender = await getUser(from);

            const message = {
                id: typeof data?.id === "string"
                    ? data.id.slice(0, 100)
                    : createID(),

                username: sender.username,
                avatar: sender.avatar,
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
                    : null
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

    socket.on("update_avatar", async data => {
        try {
            if (!socketUsername) return;

            const avatar = typeof data?.avatar === "string"
                ? data.avatar
                : "";

            if (!validImage(avatar)) return;

            await pool.query(`
                UPDATE users
                SET avatar = $1
                WHERE username_key = $2
            `, [
                avatar,
                normalizeUsername(socketUsername)
            ]);

            io.emit("user_avatar", {
                username: socketUsername,
                avatar
            });

            socket.emit("avatar_updated", {
                username: socketUsername,
                avatar
            });

        } catch (error) {
            console.error("[AVATAR]", error);
        }
    });

    socket.on("update_profile", async data => {
        try {
            if (!socketUsername) return;

            const bio = cleanText(data?.bio, 500);
            const avatar = typeof data?.avatar === "string"
                ? data.avatar
                : undefined;
            const cover = typeof data?.cover === "string"
                ? data.cover
                : undefined;

            if (avatar && !validImage(avatar)) return;
            if (cover && !validImage(cover, 10 * 1024 * 1024)) return;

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
                RETURNING username, avatar, bio, cover
            `, [
                bio,
                avatar === undefined ? null : avatar,
                cover === undefined ? null : cover,
                normalizeUsername(socketUsername)
            ]);

            if (!result.rows.length) return;

            const user = result.rows[0];

            io.emit("profile_updated", user);

            socket.emit("profile_saved", {
                success: true,
                user
            });

        } catch (error) {
            console.error("[SOCKET PROFILE]", error);
        }
    });

    socket.on("logout", () => {
        if (!socketUsername) return;

        const username = socketUsername;

        removeOnlineUser(username, socket.id);

        socket.leave("user:" + normalizeUsername(username));

        socketUsername = "";
    });

    socket.on("disconnect", reason => {
        console.log("[SOCKET] Disconnected:", socket.id, reason);

        if (socketUsername) {
            removeOnlineUser(socketUsername, socket.id);
        }
    });
});

/* =========================================================
   ROOT / 404 / ERROR
========================================================= */

app.get("/", (req, res) => {
    return res.sendFile(
        path.join(PUBLIC_DIR, "index.html")
    );
});

app.use("/api", (req, res) => {
    return res.status(404).json({
        ok: false,
        success: false,
        message: "API endpoint không tồn tại."
    });
});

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
   START SERVER & SHUTDOWN
========================================================= */

async function startServer() {
    try {
        await initDatabase();

        server.listen(PORT, "0.0.0.0", () => {
            console.log("");
            console.log("======================================");
            console.log("       M4 CHAT SERVER ONLINE");
            console.log("======================================");
            console.log("PORT:", PORT);
            console.log("DATABASE: PostgreSQL");
            console.log("SOCIAL POSTS, VIDEO, REPOST, REACTIONS, COMMENTS: ENABLED");
            console.log("STORIES & STORY LIKES: ENABLED");
            console.log("SOCIAL GROUPS, EDIT PROFILE & ROLES: ENABLED");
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

async function shutdown(signal) {
    console.log(`[SERVER] ${signal} received.`);

    try {
        await new Promise(resolve => {
            server.close(resolve);
        });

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
