"use strict";

/* =========================================================
   M4 CHAT + M4 SOCIAL - APP.JS
   - Giữ nguyên chức năng M4 Chat gốc
   - Đăng bài viết ảnh + video, xem trước media, bảng tin, xóa bài viết
   - Đa cảm xúc bài viết (Thích, Yêu thích, Haha, Wow, Buồn, Phẫn nộ) real-time
   - Bình luận & trả lời bình luận lồng nhau real-time
   - Chia sẻ bài viết đến bạn bè (qua tin nhắn), lên Story 24h, hoặc Đăng lại kiểu TikTok
   - Trang cá nhân có 3 tab: Bài viết / Đã đăng lại / Video đã thích
   - Bấm vào Avatar / Tên ở mọi nơi để kiểm tra hồ sơ, kết bạn / hủy kết bạn / nhắn tin
   - Đồng bộ avatar tròn 1:1 và căn thẳng hàng bài viết giữa Bảng tin & Hồ sơ
   - Tạo nhóm, chỉnh sửa hồ sơ nhóm (tên, mô tả, quyền riêng tư, avatar, ảnh bìa),
     cấp role cho thành viên (Quản trị viên, Kiểm duyệt viên, Thành viên),
     dải avatar thành viên & phòng chat chung nhóm real-time
   - Story 24h (đăng ảnh/video/chữ, xem story, thích story, xóa story)
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* =====================================================
       ELEMENTS
    ===================================================== */

    const $ = id => document.getElementById(id);

    const usernameText = $("usernameText");
    const userAvatar = $("userAvatar");

    const friendsList = $("friendsList");
    const defaultFriends = $("defaultFriends");
    const friendRequests = $("friendRequests");
    const friendSearch = $("friendSearch");

    const messages = $("messages");
    const welcome = $("welcome");

    const channelName = $("channelName");
    const channelTopic = $("channelTopic");
    const chatUserAvatar = $("chatUserAvatar");

    const privateUsername = $("privateUsername");
    const privateStatus = $("privateStatus");
    const privateAvatar = $("privateAvatar");

    const messageInput = $("messageInput");
    const sendButton = $("sendButton");

    const imageButton = $("imageButton");
    const imageInput = $("imageInput");
    const emojiButton = $("emojiButton");

    const typingBox = $("typing");

    const replyBar = $("replyBar");
    const replyUsername = $("replyUsername");
    const replyPreview = $("replyPreview");
    const cancelReply = $("cancelReply");

    const addFriendModal = $("addFriendModal");
    const openAddFriend = $("openAddFriend");
    const closeAddFriend = $("closeAddFriend");

    const friendUsername = $("friendUsername");
    const sendFriendRequest = $("sendFriendRequest");
    const friendMessage = $("friendMessage");

    const settingsModal = $("settingsModal");
    const settingsButton = $("settingsButton");
    const closeSettings = $("closeSettings");
    const logoutButton = $("logoutButton");

    const accountUsername = $("accountUsername");
    const accountAvatar = $("accountAvatar");

    const newUsername = $("newUsername");
    const changeUsernameButton = $("changeUsernameButton");
    const usernameMessage = $("usernameMessage");

    const settingsAvatar = $("settingsAvatar");
    const avatarUpload = $("avatarUpload");

    const soundButton = $("soundButton");
    const soundToggle = $("soundToggle");

    const darkToggle = $("darkToggle");

    /* M4 SOCIAL */

    const socialSidebarName = $("socialSidebarName");
    const socialSidebarAvatar = $("socialSidebarAvatar");
    const socialGlobalSearch = $("socialGlobalSearch");

    const socialPostText = $("socialPostText");
    const socialPostMedia = $("socialPostMedia");
    const socialPostPreview = $("socialPostPreview");
    const publishPostButton = $("publishPostButton");
    const postFeedback = $("postFeedback");
    const socialFeedList = $("socialFeedList");
    const composerAvatar = $("composerAvatar");

    const socialProfileCover = $("socialProfileCover");
    const socialProfileAvatar = $("socialProfileAvatar");
    const socialProfileName = $("socialProfileName");
    const socialProfileBio = $("socialProfileBio");
    const socialProfileFriendCount = $("socialProfileFriendCount");
    const editProfileButton = $("editProfileButton");
    const socialProfilePosts = $("socialProfilePosts");

    const friendProfileSearch = $("friendProfileSearch");
    const findProfileButton = $("findProfileButton");
    const searchedProfile = $("searchedProfile");
    const socialFriendsList = $("socialFriendsList");

    /* M4 SOCIAL GROUPS */

    const createGroupButton = $("createGroupButton");
    const socialGroupsList = $("socialGroupsList");
    const socialGroupDetail = $("socialGroupDetail");
    const socialGroupHeader = $("socialGroupHeader");
    const socialGroupMembers = $("socialGroupMembers");
    const socialGroupPosts = $("socialGroupPosts");

    /* M4 SOCIAL STORIES */

    const publishStoryButton = $("publishStoryButton");
    const storyFeedback = $("storyFeedback");
    const socialStoriesList = $("socialStoriesList") || $("storiesList");
    const storyCaptionInput = $("storyCaption") || $("socialStoryText");
    const storyMediaInput = $("storyMedia") || $("socialStoryMedia");

    /* =====================================================
       CONSTANTS
    ===================================================== */

    const REACTION_META = {
        like: { emoji: "👍", label: "Thích", color: "#5865f2" },
        heart: { emoji: "❤️", label: "Yêu thích", color: "#ef4444" },
        haha: { emoji: "😆", label: "Haha", color: "#f59e0b" },
        wow: { emoji: "😮", label: "Wow", color: "#eab308" },
        sad: { emoji: "😢", label: "Buồn", color: "#60a5fa" },
        angry: { emoji: "😡", label: "Phẫn nộ", color: "#f97316" }
    };

    const GROUP_ROLE_LABELS = {
        owner: "Chủ nhóm",
        admin: "Quản trị viên",
        moderator: "Kiểm duyệt viên",
        member: "Thành viên"
    };

    /* =====================================================
       STATE
    ===================================================== */

    let socket = null;

    let currentUser = null;
    let currentChatUser = null;

    let friends = [];
    let friendRequestData = [];

    let replyingTo = null;
    let typingTimer = null;

    let soundEnabled = true;
    let initialized = false;

    let mobileChatOpen = false;

    /* SOCIAL STATE */

    let selectedPostImage = "";
    let selectedPostVideo = "";
    let socialPosts = [];
    let socialFeedLoading = false;

    /* PROFILE TABS STATE */

    let activeProfileTab = "posts"; // "posts" | "reposts" | "liked_videos"
    let profileReposts = [];
    let profileLikedVideos = [];

    /* COMMENT REPLY & OPEN STATE */

    const openCommentsPostIds = new Set();
    const replyingCommentMap = new Map(); // postId -> { id, username }

    /* STORIES STATE */

    let socialStories = [];
    let selectedStoryImage = "";
    let selectedStoryVideo = "";
    let storyViewerModalEl = null;

    /* GROUPS STATE */

    let allGroups = [];
    let myGroups = [];
    let activeGroup = null;
    let activeGroupMembers = [];
    let activeGroupMessages = [];
    let activeGroupChatId = null;
    let groupTypingTimer = null;
    let groupsLoading = false;
    let createGroupModalEl = null;
    let editGroupModalEl = null;
    let editProfileModalEl = null;

    /* USER PROFILE & SHARE MODALS */

    let userProfileModalEl = null;
    let inspectedProfileUsername = "";
    let sharePostModalEl = null;

    /* =====================================================
       WEBRTC VOICE CALL (SYNCED WITH SERVER.JS)
    ===================================================== */

    const avatarCache = new Map();

    const VOICE_ICE_SERVERS = [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" }
    ];

    const voiceCallState = {
        callId: "",
        status: "idle", // idle | outgoing | incoming | connecting | connected
        peerUsername: "",
        peerAvatar: "",
        pc: null,
        localStream: null,
        remoteStream: null,
        pendingOffer: null,
        pendingCandidates: [],
        muted: false,
        speakerMuted: false,
        startedAt: 0,
        timerInterval: null,
        noAnswerTimeout: null,
        ringtoneInterval: null
    };

    let voiceCallButtonEl = null;
    let voiceCallModalEl = null;
    let remoteAudioEl = null;

    function formatCallDuration(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    function requestCallNotificationPermission() {
        try {
            if ("Notification" in window && Notification.permission === "default") {
                Notification.requestPermission().catch(() => {});
            }
        } catch {}
    }

    function showDesktopCallNotification(title, body) {
        try {
            if (!("Notification" in window) || Notification.permission !== "granted") return;
            const n = new Notification(title, {
                body,
                tag: "m4-call-notification",
                renotify: true
            });
            n.onclick = () => {
                try { window.focus(); } catch {}
                n.close();
            };
        } catch {}
    }

    function stopVoiceRingtone() {
        if (voiceCallState.ringtoneInterval) {
            clearInterval(voiceCallState.ringtoneInterval);
            voiceCallState.ringtoneInterval = null;
        }
    }

    function playVoiceToneBurst(freqA = 440, freqB = 480, durationSec = 0.38) {
        if (!soundEnabled) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;

            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = "sine";
            osc2.type = "sine";
            osc1.frequency.setValueAtTime(freqA, now);
            osc2.frequency.setValueAtTime(freqB, now);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.055, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + durationSec + 0.02);
            osc2.stop(now + durationSec + 0.02);

            setTimeout(() => {
                ctx.close().catch(() => {});
            }, Math.ceil((durationSec + 0.1) * 1000));
        } catch {}
    }

    function startVoiceRingtone(mode) {
        stopVoiceRingtone();
        if (mode === "incoming") {
            playVoiceToneBurst(523.25, 659.25, 0.42);
            voiceCallState.ringtoneInterval = setInterval(() => {
                playVoiceToneBurst(523.25, 659.25, 0.42);
            }, 1800);
        } else if (mode === "outgoing") {
            playVoiceToneBurst(425, 425, 0.45);
            voiceCallState.ringtoneInterval = setInterval(() => {
                playVoiceToneBurst(425, 425, 0.45);
            }, 2600);
        }
    }

    function ensureVoiceCallUI() {
        if (!remoteAudioEl) {
            remoteAudioEl = document.getElementById("m4RemoteAudio");
            if (!remoteAudioEl) {
                remoteAudioEl = document.createElement("audio");
                remoteAudioEl.id = "m4RemoteAudio";
                remoteAudioEl.autoplay = true;
                remoteAudioEl.playsInline = true;
                document.body.appendChild(remoteAudioEl);
            }
        }

        if (!voiceCallButtonEl) {
            voiceCallButtonEl = document.getElementById("voiceCallButton");
            if (!voiceCallButtonEl) {
                const header = document.querySelector(".chat-header");
                const switchBtn = document.getElementById("switchToSocialTop");
                if (header) {
                    const btn = document.createElement("button");
                    btn.id = "voiceCallButton";
                    btn.type = "button";
                    btn.className = "m4-voice-call-btn";
                    btn.title = "Gọi thoại";
                    btn.disabled = true;
                    btn.innerHTML = `
                        <svg viewBox="0 0 24 24">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                        </svg>
                        <span>Gọi thoại</span>
                    `;
                    btn.addEventListener("click", () => {
                        if (!currentChatUser?.username) return;
                        startVoiceCall(currentChatUser);
                    });

                    if (switchBtn && switchBtn.parentNode === header) {
                        header.insertBefore(btn, switchBtn);
                    } else {
                        header.appendChild(btn);
                    }
                    voiceCallButtonEl = btn;
                }
            }
        }

        if (!voiceCallModalEl) {
            voiceCallModalEl = document.getElementById("m4VoiceCallModal");
            if (!voiceCallModalEl) {
                const modal = document.createElement("div");
                modal.id = "m4VoiceCallModal";
                modal.innerHTML = `
                    <div class="m4-call-card">
                        <div id="m4CallAvatar" class="m4-call-avatar-wrap">?</div>
                        <div id="m4CallPeerName" class="m4-call-peer-name">Người dùng</div>
                        <div id="m4CallStatus" class="m4-call-status">Đang kết nối...</div>
                        <div id="m4CallActions" class="m4-call-actions"></div>
                    </div>
                `;
                document.body.appendChild(modal);
                voiceCallModalEl = modal;
            }
        }
    }

    function updateVoiceCallButtonState() {
        ensureVoiceCallUI();
        if (!voiceCallButtonEl) return;

        if (!currentChatUser?.username) {
            voiceCallButtonEl.disabled = true;
            voiceCallButtonEl.title = "Chọn một người để gọi thoại";
            return;
        }

        voiceCallButtonEl.disabled = false;
        voiceCallButtonEl.title = currentChatUser.online
            ? `Gọi thoại cho ${currentChatUser.username}`
            : `${currentChatUser.username} đang ngoại tuyến`;
    }

    function renderVoiceCallModal() {
        ensureVoiceCallUI();
        if (!voiceCallModalEl) return;

        if (voiceCallState.status === "idle") {
            voiceCallModalEl.classList.remove("active");
            return;
        }

        voiceCallModalEl.classList.add("active");

        const avatarEl = document.getElementById("m4CallAvatar");
        const nameEl = document.getElementById("m4CallPeerName");
        const statusEl = document.getElementById("m4CallStatus");
        const actionsEl = document.getElementById("m4CallActions");

        const peerName = voiceCallState.peerUsername || "Người dùng";
        const verified = isUserVerified(peerName);

        if (avatarEl) {
            const isRinging =
                voiceCallState.status === "outgoing" ||
                voiceCallState.status === "incoming";
            avatarEl.classList.toggle("ringing", isRinging);
            setAvatarElement(
                avatarEl,
                voiceCallState.peerAvatar || getInitial(peerName),
                peerName
            );
        }

        if (nameEl) {
            nameEl.innerHTML = renderUsernameWithBadge(peerName, verified);
        }

        if (statusEl) {
            statusEl.classList.toggle("connected", voiceCallState.status === "connected");
            if (voiceCallState.status === "outgoing") {
                statusEl.textContent = "Đang đổ chuông...";
            } else if (voiceCallState.status === "incoming") {
                statusEl.textContent = "Cuộc gọi thoại đến...";
            } else if (voiceCallState.status === "connecting") {
                statusEl.textContent = "Đang kết nối âm thanh...";
            } else if (voiceCallState.status === "connected") {
                const elapsed = voiceCallState.startedAt
                    ? Math.max(0, Math.floor((Date.now() - voiceCallState.startedAt) / 1000))
                    : 0;
                statusEl.textContent = formatCallDuration(elapsed);
            }
        }

        if (!actionsEl) return;

        if (voiceCallState.status === "incoming") {
            actionsEl.innerHTML = `
                <div class="m4-call-action-item">
                    <button type="button" class="m4-call-action-btn hangup" data-call-reject title="Từ chối">
                        <svg viewBox="0 0 24 24">
                            <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/>
                            <line x1="22" y1="2" x2="2" y2="22"/>
                        </svg>
                    </button>
                    <span class="m4-call-action-label">Từ chối</span>
                </div>
                <div class="m4-call-action-item">
                    <button type="button" class="m4-call-action-btn accept" data-call-accept title="Nghe máy">
                        <svg viewBox="0 0 24 24">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                        </svg>
                    </button>
                    <span class="m4-call-action-label">Nghe máy</span>
                </div>
            `;

            actionsEl.querySelector("[data-call-reject]")?.addEventListener("click", () => {
                endVoiceCall("rejected", true);
            });

            actionsEl.querySelector("[data-call-accept]")?.addEventListener("click", () => {
                acceptIncomingVoiceCall();
            });
            return;
        }

        actionsEl.innerHTML = `
            <div class="m4-call-action-item">
                <button type="button" class="m4-call-action-btn ${voiceCallState.muted ? "active-toggle" : ""}" data-call-mute title="${voiceCallState.muted ? "Bật mic" : "Tắt mic"}">
                    ${voiceCallState.muted
                        ? `<svg viewBox="0 0 24 24"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`
                        : `<svg viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`
                    }
                </button>
                <span class="m4-call-action-label">${voiceCallState.muted ? "Đã tắt mic" : "Micro"}</span>
            </div>
            <div class="m4-call-action-item">
                <button type="button" class="m4-call-action-btn hangup" data-call-end title="Kết thúc">
                    <svg viewBox="0 0 24 24">
                        <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/>
                        <line x1="22" y1="2" x2="2" y2="22"/>
                    </svg>
                </button>
                <span class="m4-call-action-label">Kết thúc</span>
            </div>
            <div class="m4-call-action-item">
                <button type="button" class="m4-call-action-btn ${voiceCallState.speakerMuted ? "active-toggle" : ""}" data-call-speaker title="${voiceCallState.speakerMuted ? "Bật loa" : "Tắt loa"}">
                    ${voiceCallState.speakerMuted
                        ? `<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
                        : `<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`
                    }
                </button>
                <span class="m4-call-action-label">${voiceCallState.speakerMuted ? "Đã tắt loa" : "Âm thanh"}</span>
            </div>
        `;

        actionsEl.querySelector("[data-call-mute]")?.addEventListener("click", () => {
            voiceCallState.muted = !voiceCallState.muted;
            if (voiceCallState.localStream) {
                voiceCallState.localStream.getAudioTracks().forEach(track => {
                    track.enabled = !voiceCallState.muted;
                });
            }
            renderVoiceCallModal();
        });

        actionsEl.querySelector("[data-call-speaker]")?.addEventListener("click", () => {
            voiceCallState.speakerMuted = !voiceCallState.speakerMuted;
            if (remoteAudioEl) {
                remoteAudioEl.muted = voiceCallState.speakerMuted;
            }
            renderVoiceCallModal();
        });

        actionsEl.querySelector("[data-call-end]")?.addEventListener("click", () => {
            const reason = voiceCallState.status === "outgoing" ? "cancelled" : "ended";
            endVoiceCall(reason, true);
        });
    }

    function startVoiceCallTimer() {
        if (voiceCallState.timerInterval) return;
        voiceCallState.startedAt = Date.now();
        renderVoiceCallModal();
        voiceCallState.timerInterval = setInterval(() => {
            if (voiceCallState.status !== "connected") return;
            const statusEl = document.getElementById("m4CallStatus");
            if (statusEl) {
                const elapsed = Math.max(0, Math.floor((Date.now() - voiceCallState.startedAt) / 1000));
                statusEl.textContent = formatCallDuration(elapsed);
            }
        }, 1000);
    }

    async function getMicrophoneStream() {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Trình duyệt không hỗ trợ gọi thoại hoặc trang chưa chạy HTTPS.");
        }
        try {
            return await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                },
                video: false
            });
        } catch (err) {
            if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
                throw new Error("Bạn chưa cấp quyền truy cập Micro.");
            }
            if (err?.name === "NotFoundError") {
                throw new Error("Không tìm thấy thiết bị Micro.");
            }
            throw new Error("Không thể khởi động Micro cho cuộc gọi.");
        }
    }

    function createVoicePeerConnection(peerUsername) {
        const pc = new RTCPeerConnection({ iceServers: VOICE_ICE_SERVERS });

        pc.onicecandidate = event => {
            if (event.candidate && socket?.connected && peerUsername) {
                socket.emit("voice_ice_candidate", {
                    callId: voiceCallState.callId,
                    to: peerUsername,
                    candidate: event.candidate
                });
            }
        };

        pc.ontrack = event => {
            ensureVoiceCallUI();
            const stream = event.streams?.[0] || new MediaStream([event.track]);
            voiceCallState.remoteStream = stream;
            if (remoteAudioEl) {
                remoteAudioEl.srcObject = stream;
                remoteAudioEl.muted = voiceCallState.speakerMuted;
                remoteAudioEl.play().catch(() => {});
            }
        };

        pc.onconnectionstatechange = () => {
            const state = pc.connectionState;
            if (state === "connected") {
                stopVoiceRingtone();
                if (voiceCallState.noAnswerTimeout) {
                    clearTimeout(voiceCallState.noAnswerTimeout);
                    voiceCallState.noAnswerTimeout = null;
                }
                voiceCallState.status = "connected";
                startVoiceCallTimer();
            } else if (state === "failed") {
                showToast("Kết nối âm thanh bị gián đoạn.", "error");
                endVoiceCall("failed", true);
            }
        };

        return pc;
    }

    async function flushPendingVoiceIceCandidates() {
        const pc = voiceCallState.pc;
        if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) return;
        while (voiceCallState.pendingCandidates.length > 0) {
            const candidate = voiceCallState.pendingCandidates.shift();
            try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
                console.warn("[VOICE ICE FLUSH]", err);
            }
        }
    }

    function endVoiceCall(reason = "ended", notifyPeer = true) {
        const peer = voiceCallState.peerUsername;

        if (notifyPeer && peer && socket?.connected) {
            socket.emit("voice_call_end", {
                callId: voiceCallState.callId,
                to: peer,
                reason
            });
        }

        stopVoiceRingtone();

        if (voiceCallState.timerInterval) {
            clearInterval(voiceCallState.timerInterval);
            voiceCallState.timerInterval = null;
        }

        if (voiceCallState.noAnswerTimeout) {
            clearTimeout(voiceCallState.noAnswerTimeout);
            voiceCallState.noAnswerTimeout = null;
        }

        if (voiceCallState.localStream) {
            voiceCallState.localStream.getTracks().forEach(track => {
                try { track.stop(); } catch {}
            });
            voiceCallState.localStream = null;
        }

        if (voiceCallState.pc) {
            try {
                voiceCallState.pc.onicecandidate = null;
                voiceCallState.pc.ontrack = null;
                voiceCallState.pc.onconnectionstatechange = null;
                voiceCallState.pc.close();
            } catch {}
            voiceCallState.pc = null;
        }

        if (remoteAudioEl) {
            remoteAudioEl.srcObject = null;
        }

        voiceCallState.callId = "";
        voiceCallState.status = "idle";
        voiceCallState.peerUsername = "";
        voiceCallState.peerAvatar = "";
        voiceCallState.remoteStream = null;
        voiceCallState.pendingOffer = null;
        voiceCallState.pendingCandidates = [];
        voiceCallState.muted = false;
        voiceCallState.speakerMuted = false;
        voiceCallState.startedAt = 0;

        renderVoiceCallModal();
    }

    async function startVoiceCall(targetUser) {
        if (!currentUser) {
            showToast("Bạn chưa đăng nhập.", "warning");
            return;
        }

        if (!socket?.connected) {
            showToast("Mất kết nối máy chủ.", "error");
            return;
        }

        const targetUsername = typeof targetUser === "string"
            ? targetUser.trim()
            : String(targetUser?.username || "").trim();

        if (!targetUsername || normalize(targetUsername) === normalize(currentUser.username)) {
            return;
        }

        if (voiceCallState.status !== "idle") {
            showToast("Bạn đang trong một cuộc gọi khác.", "warning");
            return;
        }

        const targetAvatar = typeof targetUser === "object"
            ? (targetUser.avatar || avatarCache.get(normalize(targetUsername)) || getInitial(targetUsername))
            : (avatarCache.get(normalize(targetUsername)) || getInitial(targetUsername));

        requestCallNotificationPermission();
        try {
            const localStream = await getMicrophoneStream();

            voiceCallState.callId = createClientID();
            voiceCallState.status = "outgoing";
            voiceCallState.peerUsername = targetUsername;
            voiceCallState.peerAvatar = targetAvatar;
            voiceCallState.localStream = localStream;
            voiceCallState.pendingOffer = null;
            voiceCallState.pendingCandidates = [];
            voiceCallState.muted = false;
            voiceCallState.speakerMuted = false;
            voiceCallState.startedAt = 0;

            const pc = createVoicePeerConnection(targetUsername);
            voiceCallState.pc = pc;

            localStream.getTracks().forEach(track => {
                pc.addTrack(track, localStream);
            });

            const offer = await pc.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: false
            });
            await pc.setLocalDescription(offer);

            socket.emit("voice_call_offer", {
                callId: voiceCallState.callId,
                callType: "audio",
                to: targetUsername,
                offer: pc.localDescription
            });

            renderVoiceCallModal();
            startVoiceRingtone("outgoing");

            voiceCallState.noAnswerTimeout = setTimeout(() => {
                if (voiceCallState.status === "outgoing") {
                    showToast(`${targetUsername} không trả lời.`, "info");
                    endVoiceCall("no_answer", true);
                }
            }, 45000);

        } catch (error) {
            console.error("[START VOICE CALL]", error);
            showToast(error?.message || "Không thể bắt đầu cuộc gọi.", "error");
            endVoiceCall("failed", false);
        }
    }

    async function acceptIncomingVoiceCall() {
        if (voiceCallState.status !== "incoming" || !voiceCallState.pendingOffer) {
            return;
        }

        const callerUsername = voiceCallState.peerUsername;
        const offer = voiceCallState.pendingOffer;

        stopVoiceRingtone();

        try {
            const localStream = await getMicrophoneStream();

            voiceCallState.status = "connecting";
            voiceCallState.localStream = localStream;
            voiceCallState.muted = false;
            voiceCallState.speakerMuted = false;

            renderVoiceCallModal();

            const pc = createVoicePeerConnection(callerUsername);
            voiceCallState.pc = pc;

            localStream.getTracks().forEach(track => {
                pc.addTrack(track, localStream);
            });

            await pc.setRemoteDescription(new RTCSessionDescription(offer));
            await flushPendingVoiceIceCandidates();

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            socket.emit("voice_call_answer", {
                callId: voiceCallState.callId,
                to: callerUsername,
                answer: pc.localDescription
            });

            voiceCallState.status = "connected";
            startVoiceCallTimer();

        } catch (error) {
            console.error("[ACCEPT VOICE CALL]", error);
            showToast(error?.message || "Không thể kết nối cuộc gọi.", "error");
            endVoiceCall("failed", true);
        }
    }

    /* =====================================================
       TOAST NOTIFICATION (NO BLOCKING ALERT)
    ===================================================== */

    function showToast(message, type = "info") {
        if (!message) return;

        let container = document.getElementById("m4ToastContainer");
        if (!container) {
            container = document.createElement("div");
            container.id = "m4ToastContainer";
            container.style.cssText =
                "position:fixed;bottom:20px;right:20px;z-index:20000;display:flex;flex-direction:column;gap:8px;max-width:340px;pointer-events:none;";
            document.body.appendChild(container);
        }

        const toast = document.createElement("div");
        const bg =
            type === "error" ? "#ef4444" :
            type === "success" ? "#10b981" :
            "#1e1f22";

        toast.style.cssText =
            `padding:10px 14px;border-radius:10px;background:${bg};color:#fff;font-size:13px;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.14);pointer-events:auto;transition:opacity .25s ease,transform .25s ease;opacity:0;transform:translateY(8px);`;
        toast.textContent = message;

        container.appendChild(toast);
        requestAnimationFrame(() => {
            toast.style.opacity = "1";
            toast.style.transform = "translateY(0)";
        });

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(8px)";
            setTimeout(() => toast.remove(), 260);
        }, 3200);
    }

    /* =====================================================
       SYNC AVATAR 1:1 & POST ALIGNMENT (FEED <-> PROFILE)
    ===================================================== */

    function injectProfileFeedSyncStyles() {
        if (document.getElementById("m4ProfileFeedSyncStyles")) return;

        const style = document.createElement("style");
        style.id = "m4ProfileFeedSyncStyles";
        style.textContent = `
            .avatar-image {
                width: 100% !important;
                height: 100% !important;
                max-width: 100% !important;
                max-height: 100% !important;
                border-radius: 50% !important;
                object-fit: cover !important;
                object-position: center !important;
                display: block !important;
                flex-shrink: 0 !important;
            }
            .avatar-letter {
                width: 100% !important;
                height: 100% !important;
                max-width: 100% !important;
                max-height: 100% !important;
                border-radius: 50% !important;
                display: flex;
                align-items: center !important;
                justify-content: center !important;
                line-height: 1 !important;
                overflow: hidden !important;
                flex-shrink: 0 !important;
            }
            .avatar-letter[style*="display: none"],
            .avatar-letter[style*="display:none"] {
                display: none !important;
            }
            :where(#userAvatar, #chatUserAvatar, #socialSidebarAvatar, #socialMyAvatar, #composerAvatar, .message-avatar, .dm-avatar) {
                width: 38px;
                height: 38px;
            }
            :where(#privateAvatar, #accountAvatar, #settingsAvatar) {
                width: 64px;
                height: 64px;
            }
            #userAvatar,
            #chatUserAvatar,
            #privateAvatar,
            #accountAvatar,
            #settingsAvatar,
            #socialSidebarAvatar,
            #socialMyAvatar,
            #composerAvatar,
            [data-m4-social-avatar],
            .message-avatar {
                overflow: hidden !important;
                border-radius: 50% !important;
                aspect-ratio: 1 / 1 !important;
                flex-shrink: 0 !important;
                padding: 0 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
            }
            .dm-avatar {
                position: relative !important;
                aspect-ratio: 1 / 1 !important;
                border-radius: 50% !important;
                flex-shrink: 0 !important;
                padding: 0 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                box-sizing: border-box !important;
            }
            /* =====================================================
               M4 VOICE CALL UI & HEADER BUTTON
            ===================================================== */
            .m4-voice-call-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                height: 36px;
                padding: 0 13px;
                margin-right: 8px;
                border-radius: 11px;
                border: 1px solid rgba(56, 189, 248, 0.35);
                background: linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(99, 102, 241, 0.18));
                color: #e0f2fe;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s ease;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .m4-voice-call-btn:hover:not(:disabled) {
                background: linear-gradient(135deg, rgba(14, 165, 233, 0.34), rgba(99, 102, 241, 0.34));
                border-color: rgba(56, 189, 248, 0.65);
                transform: translateY(-1px);
                box-shadow: 0 6px 18px rgba(14, 165, 233, 0.25);
            }
            .m4-voice-call-btn:disabled {
                opacity: 0.42;
                cursor: not-allowed;
                transform: none;
                box-shadow: none;
            }
            .m4-voice-call-btn svg {
                width: 16px;
                height: 16px;
                stroke: currentColor;
                fill: none;
                stroke-width: 2;
                stroke-linecap: round;
                stroke-linejoin: round;
            }
            @media (max-width: 640px) {
                .m4-voice-call-btn {
                    padding: 0 10px;
                    margin-right: 6px;
                }
                .m4-voice-call-btn span {
                    display: none;
                }
            }
            #m4VoiceCallModal {
                position: fixed;
                inset: 0;
                z-index: 99999;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
                background: rgba(5, 8, 18, 0.78);
                backdrop-filter: blur(14px);
                -webkit-backdrop-filter: blur(14px);
            }
            #m4VoiceCallModal.active {
                display: flex;
            }
            .m4-call-card {
                width: 100%;
                max-width: 360px;
                border-radius: 24px;
                padding: 28px 22px 24px;
                background: linear-gradient(160deg, rgba(17, 24, 39, 0.96), rgba(10, 14, 28, 0.98));
                border: 1px solid rgba(56, 189, 248, 0.28);
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), 0 0 36px rgba(56, 189, 248, 0.14);
                text-align: center;
                color: #f8fafc;
                position: relative;
                overflow: hidden;
            }
            .m4-call-avatar-wrap {
                position: relative;
                width: 92px;
                height: 92px;
                min-width: 92px;
                min-height: 92px;
                max-width: 92px;
                max-height: 92px;
                aspect-ratio: 1 / 1;
                flex-shrink: 0;
                padding: 0;
                margin: 0 auto 16px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(135deg, #0ea5e9, #6366f1);
                font-size: 34px;
                font-weight: 700;
                color: #fff;
                box-shadow: 0 10px 28px rgba(14, 165, 233, 0.32);
            }
            .m4-call-avatar-wrap.ringing::before,
            .m4-call-avatar-wrap.ringing::after {
                content: "";
                position: absolute;
                inset: -8px;
                border-radius: 50%;
                border: 2px solid rgba(56, 189, 248, 0.55);
                animation: m4CallPulse 1.8s ease-out infinite;
                pointer-events: none;
            }
            .m4-call-avatar-wrap.ringing::after {
                animation-delay: 0.9s;
            }
            @keyframes m4CallPulse {
                0% { transform: scale(0.95); opacity: 0.85; }
                100% { transform: scale(1.42); opacity: 0; }
            }
            .m4-call-peer-name {
                font-size: 20px;
                font-weight: 700;
                margin-bottom: 6px;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
            }
            .m4-call-status {
                font-size: 13.5px;
                color: #94a3b8;
                margin-bottom: 26px;
                min-height: 20px;
                font-variant-numeric: tabular-nums;
            }
            .m4-call-status.connected {
                color: #38bdf8;
                font-weight: 600;
            }
            .m4-call-actions {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 16px;
            }
            .m4-call-action-btn {
                width: 56px;
                height: 56px;
                border-radius: 50%;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background: rgba(255, 255, 255, 0.08);
                color: #f8fafc;
                display: inline-flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: all 0.2s ease;
            }
            .m4-call-action-btn:hover {
                transform: translateY(-2px);
                background: rgba(255, 255, 255, 0.15);
            }
            .m4-call-action-btn.active-toggle {
                background: rgba(245, 158, 11, 0.22);
                border-color: rgba(245, 158, 11, 0.6);
                color: #fcd34d;
            }
            .m4-call-action-btn.accept {
                width: 62px;
                height: 62px;
                background: linear-gradient(135deg, #10b981, #059669);
                border-color: rgba(52, 211, 153, 0.6);
                box-shadow: 0 10px 24px rgba(16, 185, 129, 0.38);
            }
            .m4-call-action-btn.hangup {
                width: 62px;
                height: 62px;
                background: linear-gradient(135deg, #ef4444, #dc2626);
                border-color: rgba(248, 113, 113, 0.6);
                box-shadow: 0 10px 24px rgba(239, 68, 68, 0.38);
            }
            .m4-call-action-btn svg {
                width: 22px;
                height: 22px;
                stroke: currentColor;
                fill: none;
                stroke-width: 2;
                stroke-linecap: round;
                stroke-linejoin: round;
            }
            .m4-call-action-label {
                font-size: 11px;
                color: #94a3b8;
                margin-top: 6px;
            }
            .m4-call-action-item {
                display: flex;
                flex-direction: column;
                align-items: center;
            }
            .social-post-avatar,
            #socialFeedList .social-post-avatar,
            #socialProfilePosts .social-post-avatar,
            #m4UserProfileModal .social-post-avatar {
                width: 40px !important;
                height: 40px !important;
                min-width: 40px !important;
                min-height: 40px !important;
                max-width: 40px !important;
                max-height: 40px !important;
                aspect-ratio: 1 / 1 !important;
                border-radius: 50% !important;
                overflow: hidden !important;
                flex-shrink: 0 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 0 !important;
            }
            #socialProfileAvatar,
            #m4UserProfileModal [data-up-avatar] {
                width: 76px !important;
                height: 76px !important;
                min-width: 76px !important;
                min-height: 76px !important;
                max-width: 76px !important;
                max-height: 76px !important;
                aspect-ratio: 1 / 1 !important;
                border-radius: 50% !important;
                overflow: hidden !important;
                flex-shrink: 0 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 0 !important;
            }
            #socialProfilePosts,
            .m4-profile-posts-list,
            #m4UserProfileModal [data-up-posts] {
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: stretch !important;
                gap: 14px !important;
                box-sizing: border-box !important;
            }
            #socialProfilePosts .social-post-card,
            .m4-profile-posts-list .social-post-card,
            #m4UserProfileModal [data-up-posts] .social-post-card {
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
            }
            #m4UserProfileModal .social-post-header,
            #socialProfilePosts .social-post-header {
                display: flex !important;
                align-items: center !important;
                gap: 10px !important;
                width: 100% !important;
                box-sizing: border-box !important;
            }
            #m4UserProfileModal .social-post-author,
            #socialProfilePosts .social-post-author {
                display: flex !important;
                flex-direction: column !important;
                min-width: 0 !important;
                flex: 1 !important;
                text-align: left !important;
            }
            #m4UserProfileModal .social-post-image,
            #m4UserProfileModal .social-post-video,
            #socialProfilePosts .social-post-image,
            #socialProfilePosts .social-post-video {
                width: 100% !important;
                max-width: 100% !important;
                border-radius: 10px !important;
                display: block !important;
            }
        `;
        document.head.appendChild(style);
    }

    injectProfileFeedSyncStyles();
    ensureVoiceCallUI();

    /* =====================================================
       VERIFIED & CUSTOM BADGES (TÍCH XANH + 9 HUY HIỆU)
    ===================================================== */

    
const M4_BADGE_CATALOG = [
    {
        id: "verified",
        label: "Tích xanh",
        desc: "Tài khoản đã xác minh chính chủ",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 24 24" width="16" height="16" aria-label="Tích xanh" title="Tài khoản đã xác minh"><path fill="#1877F2" d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484z"/><path fill="#ffffff" d="M10.4 15.8l-3.1-3.1a.9.9 0 0 1 1.27-1.27l2.38 2.38 4.88-5.38a.9.9 0 1 1 1.33 1.21l-5.5 6.06a.9.9 0 0 1-1.26 0z"/></svg>`
    },
    {
        id: "ceo",
        label: "CEO",
        desc: "Huy hiệu CEO đỏ pixel",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 48 24" width="30" height="15" aria-label="CEO" title="CEO"><path fill="#b71c1c" d="M4 2h40v2h2v16h-2v2H4v-2H2V4h2V2z"/><path fill="#ff1e27" d="M4 1h40v2h2v15h-2v2H4v-2H2V3h2V1z"/><path fill="#ff5252" d="M5 2h38v2H5z"/><path fill="#ffffff" d="M8 6h8v2h-6v7h6v2H8V6zm11 0h8v2h-6v2.5h5v2h-5V15h6v2h-8V6zm11 0h8v11h-8V6zm2 2v7h4V8h-4z"/></svg>`
    },
    {
        id: "scam",
        label: "SCAM",
        desc: "Con dấu cảnh báo SCAM",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 52 28" width="31" height="17" aria-label="SCAM" title="Cảnh báo SCAM"><g transform="rotate(-6 26 14)"><rect x="2" y="3" width="48" height="22" rx="2.5" fill="rgba(255,23,38,0.12)" stroke="#ff1726" stroke-width="2.2"/><rect x="4.5" y="5.5" width="43" height="17" rx="1.2" fill="none" stroke="#ff1726" stroke-width="0.8" stroke-dasharray="3 1.5"/><text x="26" y="18.5" text-anchor="middle" fill="#ff1726" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="13" letter-spacing="1.2">SCAM</text><circle cx="9" cy="7" r="0.8" fill="#0d1117"/><circle cx="42" cy="20" r="0.9" fill="#0d1117"/><circle cx="29" cy="6" r="0.7" fill="#0d1117"/></g></svg>`
    },
    {
        id: "ff",
        label: "Free Fire",
        desc: "Huy hiệu lục giác Free Fire vàng đen",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 36 40" width="16" height="18" aria-label="Free Fire" title="Free Fire"><defs><linearGradient id="m4_ff_gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe082"/><stop offset="50%" stop-color="#f5b942"/><stop offset="100%" stop-color="#b27a18"/></linearGradient></defs><polygon points="18,1.5 33.5,10.5 33.5,29.5 18,38.5 2.5,29.5 2.5,10.5" fill="#121316" stroke="url(#m4_ff_gold)" stroke-width="2.6"/><polygon points="18,4.8 30.5,12 30.5,28 18,35.2 5.5,28 5.5,12" fill="none" stroke="#6b4e16" stroke-width="0.8"/><path fill="url(#m4_ff_gold)" d="M13.5 10h12.5l-1.5 4.2h-6.8l-1.1 3.3h6.2l-1.4 4h-6.1L13.1 29H8.8l4.7-19z"/><path fill="#ffd54f" d="M11 11.5h1.5l-1.2 4.5H9.8zm-1.4 6h1.5l-1.1 4H8.5z"/></svg>`
    },
    {
        id: "v_badge",
        label: "V-Badge",
        desc: "Huy hiệu Đối tác V-Badge đỏ vàng",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 46 40" width="20" height="17" aria-label="V-Badge" title="Đối tác V-Badge"><defs><linearGradient id="m4_vb_red" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff3d2e"/><stop offset="100%" stop-color="#9e0b0f"/></linearGradient><linearGradient id="m4_vb_gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff176"/><stop offset="50%" stop-color="#fbc02d"/><stop offset="100%" stop-color="#c67c00"/></linearGradient></defs><path fill="url(#m4_vb_gold)" d="M9 10c-4 3-5.5 9-3.5 15 1.8 5 6.5 8.5 12 9.5l1-2.5c-4.2-1-7.8-3.8-9.2-7.8-1.4-4-.4-8.5 2.5-11.2L9 10zm28 0c4 3 5.5 9 3.5 15-1.8 5-6.5 8.5-12 9.5l-1-2.5c4.2-1 7.8-3.8 9.2-7.8 1.4-4 .4-8.5-2.5-11.2L37 10z"/><polygon points="23,4 35,11 35,25 23,34 11,25 11,11" fill="url(#m4_vb_red)" stroke="url(#m4_vb_gold)" stroke-width="2.2"/><path fill="url(#m4_vb_gold)" d="M16.5 11.5h4.2l2.3 9.2 2.3-9.2h4.2l-4.5 15h-4l-4.5-15z"/></svg>`
    },
    {
        id: "cr7",
        label: "CR7",
        desc: "Huy hiệu vương miện CR7 vàng kim",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 48 44" width="20" height="18" aria-label="CR7" title="CR7"><defs><linearGradient id="m4_cr7_g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffe57f"/><stop offset="50%" stop-color="#e6a82e"/><stop offset="100%" stop-color="#9e6412"/></linearGradient></defs><path fill="url(#m4_cr7_g)" d="M9 17L6 7l10 6 8-10 8 10 10-6-3 10H9z"/><rect x="6" y="17" width="36" height="18" rx="4" fill="#2c1b08" stroke="url(#m4_cr7_g)" stroke-width="2.4"/><polygon points="24,39 16,35 32,35" fill="url(#m4_cr7_g)"/><text x="24" y="30.5" text-anchor="middle" fill="url(#m4_cr7_g)" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="13" letter-spacing="0.5">CR7</text></svg>`
    },
    {
        id: "csharp",
        label: "C#",
        desc: "Huy hiệu lập trình C# tím",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 44 48" width="16" height="18" aria-label="C#" title="C# Developer"><polygon points="22,2 41,13 41,35 22,46 3,35 3,13" fill="#68217a"/><polygon points="22,2 41,13 22,24 3,13" fill="#9b4f96"/><polygon points="41,13 41,35 22,46 22,24" fill="#390091" opacity="0.55"/><path fill="#ffffff" d="M22 12c-6.6 0-12 5.4-12 12s5.4 12 12 12c4.4 0 8.2-2.4 10.3-5.9l-5.2-3c-1 1.7-2.9 2.9-5.1 2.9-3.3 0-6-2.7-6-6s2.7-6 6-6c2.2 0 4.1 1.2 5.1 2.9l5.2-3C30.2 14.4 26.4 12 22 12z"/><path fill="#ffffff" d="M31 19h1.6v2.2h1.8V19H36v2.2h1.5v1.5H36v2.4h1.5v1.5H36V29h-1.6v-2.4h-1.8V29H31v-2.4h-1.5v-1.5H31v-2.4h-1.5v-1.5H31V19zm1.6 3.7v2.4h1.8v-2.4h-1.8z"/></svg>`
    },
    {
        id: "paypal",
        label: "PayPal",
        desc: "Huy hiệu thanh toán PayPal",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 44 48" width="16" height="17" aria-label="PayPal" title="PayPal"><path fill="#003087" d="M34.5 11.2c-.8-4.7-4.9-7.2-11.2-7.2H11.5c-.9 0-1.7.7-1.9 1.6L4.5 38.2c-.1.7.4 1.3 1.1 1.3h8.2l2.1-13.1-.1.4c.2-.9 1-1.6 1.9-1.6h3.9c7.7 0 13.7-3.1 15.5-12.1.1-.4.1-.7.2-1.1-.4-.3-.8-.6-2.8-.8z"/><path fill="#0079c1" d="M37.3 12c-.2 1.1-.4 2.3-.8 3.6-1.9 7.8-7.4 10.6-14.8 10.6h-3.7c-.9 0-1.7.7-1.8 1.6l-2.4 15.2c-.1.6.4 1.2 1 1.2h7c.8 0 1.5-.6 1.6-1.4l.1-.4 1.3-8.2.1-.5c.1-.8.8-1.4 1.6-1.4h1c6.6 0 11.8-2.7 13.3-10.5.6-3.2.3-5.9-1.5-7.8-.5-.5-1.2-.9-2-1.2z"/><path fill="#001c64" d="M35.3 11.4c-.5-.2-1-.3-1.6-.4-.6-.1-1.2-.2-1.9-.2h-9.7c-.8 0-1.5.6-1.6 1.4l-2.1 13-.1.4c.2-.9 1-1.6 1.9-1.6h3.9c7.7 0 13.7-3.1 15.5-12.1.1-.4.1-.7.2-1.1-.9-.5-2.1-.9-4.5-1.4z"/></svg>`
    },
    {
        id: "tiktok",
        label: "TikTok",
        desc: "Huy hiệu TikTok",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 44 44" width="16" height="16" aria-label="TikTok" title="TikTok"><rect x="2" y="2" width="40" height="40" rx="10" fill="#050505" stroke="#26262b" stroke-width="1.5"/><path fill="#25f4ee" d="M25.5 10h3.7c.3 2.5 1.8 4.4 4.3 4.8v3.7c-1.7.1-3.3-.4-4.6-1.2v8.2c0 4.6-3.7 8.3-8.3 8.3-4.6 0-8.3-3.7-8.3-8.3s3.7-8.3 8.3-8.3c.4 0 .8 0 1.2.1v3.9c-.4-.1-.8-.2-1.2-.2-2.4 0-4.4 2-4.4 4.4s2 4.4 4.4 4.4 4.4-2 4.4-4.4V10h.5z" transform="translate(-1.3 -1.1)"/><path fill="#fe2c55" d="M25.5 10h3.7c.3 2.5 1.8 4.4 4.3 4.8v3.7c-1.7.1-3.3-.4-4.6-1.2v8.2c0 4.6-3.7 8.3-8.3 8.3-4.6 0-8.3-3.7-8.3-8.3s3.7-8.3 8.3-8.3c.4 0 .8 0 1.2.1v3.9c-.4-.1-.8-.2-1.2-.2-2.4 0-4.4 2-4.4 4.4s2 4.4 4.4 4.4 4.4-2 4.4-4.4V10h.5z" transform="translate(1.3 1.1)"/><path fill="#ffffff" d="M25.5 10h3.7c.3 2.5 1.8 4.4 4.3 4.8v3.7c-1.7.1-3.3-.4-4.6-1.2v8.2c0 4.6-3.7 8.3-8.3 8.3-4.6 0-8.3-3.7-8.3-8.3s3.7-8.3 8.3-8.3c.4 0 .8 0 1.2.1v3.9c-.4-.1-.8-.2-1.2-.2-2.4 0-4.4 2-4.4 4.4s2 4.4 4.4 4.4 4.4-2 4.4-4.4V10h.5z"/></svg>`
    },
    {
        id: "vip",
        label: "VIP",
        desc: "Huy hiệu chữ VIP vàng ánh kim",
        svg: `<svg class="m4-badge-icon" viewBox="0 0 46 20" width="28" height="13" aria-label="VIP" title="VIP"><defs><linearGradient id="m4_vip_gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff099"/><stop offset="45%" stop-color="#f5c042"/><stop offset="100%" stop-color="#b87b14"/></linearGradient></defs><text x="23" y="16" text-anchor="middle" fill="url(#m4_vip_gold)" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-style="italic" font-size="17" letter-spacing="1.5">VIP</text></svg>`
    }
];


    const M4_BADGE_MAP = new Map(M4_BADGE_CATALOG.map(b => [b.id, b]));
    const verifiedUsersMap = new Map();
    const userBadgesMap = new Map();

    function normalizeBadgesArray(rawBadges, verifiedFlag = undefined) {
        const set = new Set();
        if (Array.isArray(rawBadges)) {
            for (const id of rawBadges) {
                const k = String(id || "").trim().toLowerCase();
                if (M4_BADGE_MAP.has(k)) set.add(k);
            }
        }
        if (verifiedFlag === true) {
            set.add("verified");
        }
        return M4_BADGE_CATALOG.map(b => b.id).filter(id => set.has(id));
    }

    function setUserBadgesState(username, badges, verifiedFlag = undefined) {
        const key = normalize(username);
        if (!key) return;
        const normalized = normalizeBadgesArray(badges, verifiedFlag);
        userBadgesMap.set(key, normalized);
        verifiedUsersMap.set(key, normalized.includes("verified"));
    }

    function setUserVerifiedState(username, verified) {
        const key = normalize(username);
        if (!key || typeof verified !== "boolean") return;
        verifiedUsersMap.set(key, verified);
        const existing = userBadgesMap.get(key) || [];
        const set = new Set(existing);
        if (verified) {
            set.add("verified");
        } else {
            set.delete("verified");
        }
        userBadgesMap.set(key, M4_BADGE_CATALOG.map(b => b.id).filter(id => set.has(id)));
    }

    function isUserVerified(username, explicitFlag = undefined) {
        if (typeof explicitFlag === "boolean") {
            setUserVerifiedState(username, explicitFlag);
            return explicitFlag;
        }
        const key = normalize(username);
        return key ? Boolean(verifiedUsersMap.get(key)) : false;
    }

    function getUserBadgesList(username, explicitFlag = undefined, explicitBadges = undefined) {
        const key = normalize(username);
        if (Array.isArray(explicitBadges)) {
            setUserBadgesState(username, explicitBadges, typeof explicitFlag === "boolean" ? explicitFlag : undefined);
            return key ? (userBadgesMap.get(key) || []) : normalizeBadgesArray(explicitBadges, explicitFlag);
        }
        if (typeof explicitFlag === "boolean") {
            setUserVerifiedState(username, explicitFlag);
        }
        if (key && userBadgesMap.has(key)) {
            return userBadgesMap.get(key) || [];
        }
        return isUserVerified(username, explicitFlag) ? ["verified"] : [];
    }

    function getVerifiedBadgeHTML(username, explicitFlag = undefined, explicitBadges = undefined) {
        const badges = getUserBadgesList(username, explicitFlag, explicitBadges);
        if (!badges.length) return "";
        const svgs = badges
            .map(id => {
                const item = M4_BADGE_MAP.get(id);
                if (!item) return "";
                return item.svg.replace(
                    'class="m4-badge-icon"',
                    'class="m4-verified-badge m4-badge-icon" style="vertical-align:-3px;margin-left:4px;display:inline-block;flex-shrink:0;"'
                );
            })
            .filter(Boolean)
            .join("");
        return svgs ? `<span class="m4-user-badges-inline" style="display:inline-flex;align-items:center;gap:3px;vertical-align:middle;margin-left:2px;">${svgs}</span>` : "";
    }

    function renderUsernameWithBadge(username, explicitFlag = undefined, explicitBadges = undefined) {
        const safeName = escapeHTML(username || "User");
        return `${safeName}${getVerifiedBadgeHTML(username, explicitFlag, explicitBadges)}`;
    }

    function refreshAllVisibleVerifiedBadges() {
        if (currentUser) {
            updateCurrentUserUI();
        }
        if (currentChatUser) {
            updateChatHeader();
            updateProfile();
        }
        renderFriends();
        renderSocialFriendsList();
        renderFriendRequests();
        renderSocialFeed();
        renderOwnProfilePosts();
        renderStoriesBar();
        renderGroupsLists();
        if (activeGroup) {
            renderGroupDetailView(activeGroup, activeGroupMembers);
        }
    }

    /* =====================================================
       HELPERS
    ===================================================== */

    function normalize(value) {
        return String(value || "").trim().toLowerCase();
    }

    function escapeHTML(value) {
        const div = document.createElement("div");
        div.textContent = String(value ?? "");
        return div.innerHTML;
    }

    function getInitial(username) {
        const value = String(username || "?").trim();
        return value.charAt(0).toUpperCase() || "?";
    }

    function setMessage(element, text) {
        if (element) element.textContent = text || "";
    }

    function isCurrentUser(username) {
        return !!currentUser &&
            normalize(currentUser.username) === normalize(username);
    }

    function createClientID() {
        return Date.now().toString(36) + "-" +
            Math.random().toString(36).slice(2, 12);
    }

    function formatTime(timestamp) {
        if (timestamp === undefined || timestamp === null) return "";

        let value = Number(timestamp);

        if (Number.isFinite(value) && value < 100000000000) {
            value *= 1000;
        }

        if (!Number.isFinite(value)) return "";

        try {
            return new Date(value).toLocaleString("vi-VN", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });
        } catch {
            return "";
        }
    }

    function formatRemainingHours(expiresAt) {
        const target = Number(expiresAt || 0);
        if (!target) return "24h";
        const diff = Math.max(0, target - Date.now());
        const hours = Math.floor(diff / (60 * 60 * 1000));
        const mins = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
        if (hours > 0) return `Còn ${hours}h ${mins}m`;
        return `Còn ${Math.max(1, mins)}m`;
    }

    function readImageDataURL(file, maxBytes, onSuccess, onError) {
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            onError?.("Vui lòng chọn file ảnh.");
            return;
        }

        if (file.size > maxBytes) {
            const mb = Math.round(maxBytes / (1024 * 1024));
            onError?.(`Ảnh quá lớn. Dung lượng tối đa ${mb}MB.`);
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            const result = String(reader.result || "");
            if (!result.startsWith("data:image/")) {
                onError?.("Không thể đọc ảnh.");
                return;
            }
            onSuccess?.(result);
        };

        reader.onerror = () => {
            onError?.("Không đọc được ảnh.");
        };

        reader.readAsDataURL(file);
    }

    function readVideoDataURL(file, maxBytes, onSuccess, onError) {
        if (!file) return;

        if (!file.type.startsWith("video/")) {
            onError?.("Vui lòng chọn file video.");
            return;
        }

        if (file.size > maxBytes) {
            const mb = Math.round(maxBytes / (1024 * 1024));
            onError?.(`Video quá lớn. Dung lượng tối đa ${mb}MB.`);
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            const result = String(reader.result || "");
            if (!result.startsWith("data:video/")) {
                onError?.("Không thể đọc video.");
                return;
            }
            onSuccess?.(result);
        };

        reader.onerror = () => {
            onError?.("Không đọc được video.");
        };

        reader.readAsDataURL(file);
    }

    /* =====================================================
       AVATAR
    ===================================================== */

    const M4_RENDER_ORIGIN = (
        typeof window !== "undefined" &&
        (window.M4_API_BASE || window.API_BASE ||
            ((location.hostname.endsWith(".web.app") || location.hostname.endsWith(".firebaseapp.com"))
                ? "https://m4chat-site.onrender.com"
                : ""))
    ).replace(/\/+$/, "");

    function resolveAvatarUrl(value) {
        const raw = String(value || "").trim();
        if (!raw) return "";
        if (M4_RENDER_ORIGIN && raw.startsWith("/api/")) {
            return M4_RENDER_ORIGIN + raw;
        }
        return raw;
    }

    function isImageAvatar(value) {
        if (!value) return false;

        const avatar = String(value).trim();

        return (
            avatar.startsWith("data:image/") ||
            avatar.startsWith("blob:") ||
            avatar.startsWith("https://") ||
            avatar.startsWith("http://") ||
            avatar.startsWith("/")
        );
    }

    function renderAvatar(value, username = "") {
        const cached = username ? avatarCache.get(normalize(username)) : "";
        const avatar = String(
            value || cached || getInitial(username)
        ).trim();
        const initial = escapeHTML(getInitial(username));

        if (isImageAvatar(avatar)) {
            const resolvedSrc = resolveAvatarUrl(avatar);
            return `
                <img
                    class="avatar-image"
                    src="${escapeHTML(resolvedSrc)}"
                    alt="${escapeHTML(username || "Avatar")}"
                    loading="lazy"
                    style="width:100%;height:100%;max-width:100%;max-height:100%;object-fit:cover;object-position:center;border-radius:50%;display:block;"
                    onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.setProperty('display','flex','important');"
                ><span class="avatar-letter" style="display:none;">${initial}</span>
            `;
        }

        return `
            <span class="avatar-letter">
                ${escapeHTML(avatar || initial)}
            </span>
        `;
    }

    function setAvatarElement(element, avatar, username) {
        if (!element) return;
        element.innerHTML = renderAvatar(avatar, username);
    }

    function avatarValue(user) {
        if (!user) return "";
        return user.avatar || getInitial(user.username);
    }

    /* =====================================================
       CLICK AVATAR / USERNAME -> INSPECT PROFILE MODAL
    ===================================================== */

    function ensureUserProfileModal() {
        if (userProfileModalEl) return userProfileModalEl;

        const modal = document.createElement("div");
        modal.id = "m4UserProfileModal";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:10050;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.72);padding:16px;box-sizing:border-box;";

        modal.innerHTML = `
            <div style="width:100%;max-width:560px;max-height:88vh;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;background:var(--panel, #1e1f22);color:var(--text, #fff);border-radius:14px;box-shadow:0 18px 44px rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.12);">
                <div data-up-cover style="height:130px;background:linear-gradient(135deg,#5865f2,#313338);position:relative;">
                    <button type="button" data-close-up-modal style="position:absolute;top:10px;right:12px;width:32px;height:32px;border-radius:50%;border:none;background:rgba(0,0,0,.55);color:#fff;font-size:20px;cursor:pointer;line-height:1;">×</button>
                </div>
                <div style="padding:0 18px 18px;margin-top:-38px;position:relative;box-sizing:border-box;width:100%;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
                        <div data-up-avatar style="width:76px;height:76px;min-width:76px;min-height:76px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;flex-shrink:0;border:4px solid var(--panel, #1e1f22);background:#313338;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;"></div>
                        <div data-up-actions style="display:flex;gap:8px;flex-wrap:wrap;padding-top:44px;"></div>
                    </div>
                    <div style="margin-top:10px;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <h3 data-up-username style="margin:0;font-size:19px;"></h3>
                            <span data-up-status style="font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.1);"></span>
                        </div>
                        <p data-up-bio style="margin:6px 0 10px;font-size:13px;opacity:.85;white-space:pre-wrap;word-break:break-word;"></p>
                        <div data-up-stats style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;opacity:.85;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.1);"></div>
                    </div>
                    <div data-up-tabs style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0;"></div>
                    <div data-up-posts style="width:100%;max-width:100%;margin:0;padding:0;display:flex;flex-direction:column;align-items:stretch;gap:14px;box-sizing:border-box;"></div>
                </div>
            </div>
        `;

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-close-up-modal]")) {
                modal.style.display = "none";
                inspectedProfileUsername = "";
            }
        });

        document.body.appendChild(modal);
        userProfileModalEl = modal;
        return modal;
    }

    async function openUserProfileModal(username) {
        const clean = String(username || "").trim();
        if (!clean || !currentUser) return;

        inspectedProfileUsername = clean;
        const modal = ensureUserProfileModal();

        const coverEl = modal.querySelector("[data-up-cover]");
        const avatarEl = modal.querySelector("[data-up-avatar]");
        const usernameEl = modal.querySelector("[data-up-username]");
        const statusEl = modal.querySelector("[data-up-status]");
        const bioEl = modal.querySelector("[data-up-bio]");
        const statsEl = modal.querySelector("[data-up-stats]");
        const actionsEl = modal.querySelector("[data-up-actions]");
        const tabsEl = modal.querySelector("[data-up-tabs]");
        const postsEl = modal.querySelector("[data-up-posts]");

        if (usernameEl) usernameEl.innerHTML = renderUsernameWithBadge(clean);
        if (bioEl) bioEl.textContent = "Đang tải hồ sơ...";
        if (actionsEl) actionsEl.innerHTML = "";
        if (tabsEl) tabsEl.innerHTML = "";
        if (postsEl) postsEl.innerHTML = "";
        if (avatarEl) avatarEl.innerHTML = renderAvatar("", clean);
        if (coverEl) coverEl.style.backgroundImage = "";

        modal.style.display = "flex";

        try {
            const res = await requestJSON(`/api/profile/${encodeURIComponent(clean)}`);
            const p = res?.profile;
            if (!p) throw new Error("Không tìm thấy hồ sơ.");

            if (coverEl) {
                if (p.cover && isImageAvatar(p.cover)) {
                    coverEl.style.backgroundImage = `url("${p.cover.replace(/"/g, "")}")`;
                    coverEl.style.backgroundSize = "cover";
                    coverEl.style.backgroundPosition = "center";
                } else {
                    coverEl.style.backgroundImage = "";
                }
            }

            if (Array.isArray(p.badges)) { setUserBadgesState(p.username, p.badges, p.verified); } else if (typeof p.verified === "boolean") { setUserVerifiedState(p.username, p.verified); }
            if (avatarEl) avatarEl.innerHTML = renderAvatar(p.avatar, p.username);
            if (usernameEl) usernameEl.innerHTML = renderUsernameWithBadge(p.username, p.verified);
            if (statusEl) {
                statusEl.textContent = p.online ? "● Đang hoạt động" : "Offline";
                statusEl.style.color = p.online ? "#4ade80" : "#9ca3af";
            }
            if (bioEl) bioEl.textContent = p.bio || "Chưa có tiểu sử.";

            const postsList = Array.isArray(p.posts) ? p.posts : [];
            const repostsList = Array.isArray(p.reposts) ? p.reposts : [];
            const likedVideosList = Array.isArray(p.likedVideos) ? p.likedVideos : [];

            if (statsEl) {
                statsEl.innerHTML = `
                    <span><strong>${Number(p.friendCount || 0)}</strong> bạn bè</span>
                    <span><strong>${Number(p.postCount ?? postsList.length)}</strong> bài viết</span>
                    <span><strong>${repostsList.length}</strong> đã đăng lại</span>
                    <span><strong>${likedVideosList.length}</strong> video đã thích</span>
                `;
            }

            const isSelf = Boolean(p.mine || isCurrentUser(p.username));
            const alreadyFriend = Boolean(
                p.isFriend ||
                friends.some(f => normalize(f.username) === normalize(p.username))
            );
            const incomingReq = friendRequestData.find(
                r => normalize(r.fromUsername || r.from) === normalize(p.username)
            );

            if (actionsEl) {
                if (isSelf) {
                    actionsEl.innerHTML = `
                        <button type="button" data-up-edit-self style="padding:7px 13px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:inherit;font-size:13px;font-weight:600;cursor:pointer;">Chỉnh sửa hồ sơ</button>
                    `;
                    actionsEl.querySelector("[data-up-edit-self]")?.addEventListener("click", () => {
                        modal.style.display = "none";
                        ensureEditProfileModal().openWithCurrent();
                    });
                } else {
                    let friendBtnHtml = "";
                    if (alreadyFriend) {
                        friendBtnHtml = `<button type="button" data-up-unfriend style="padding:7px 13px;border-radius:8px;border:none;background:#ef4444;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">✖ Hủy kết bạn</button>`;
                    } else if (incomingReq || p.hasIncomingRequest) {
                        friendBtnHtml = `<button type="button" data-up-accept style="padding:7px 13px;border-radius:8px;border:none;background:#10b981;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">✓ Chấp nhận kết bạn</button>`;
                    } else if (p.hasOutgoingRequest) {
                        friendBtnHtml = `<button type="button" disabled style="padding:7px 13px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;opacity:.7;font-size:13px;">⏳ Đã gửi lời mời</button>`;
                    } else {
                        friendBtnHtml = `<button type="button" data-up-addfriend style="padding:7px 13px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">➕ Kết bạn</button>`;
                    }

                    actionsEl.innerHTML = `
                        ${friendBtnHtml}
                        <button type="button" data-up-chat style="padding:7px 13px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:inherit;font-size:13px;font-weight:600;cursor:pointer;">💬 Nhắn tin</button>
                        <button type="button" data-up-call style="padding:7px 13px;border-radius:8px;border:1px solid rgba(56,189,248,.38);background:rgba(14,165,233,.18);color:#e0f2fe;font-size:13px;font-weight:600;cursor:pointer;">📞 Gọi thoại</button>
                    `;

                    actionsEl.querySelector("[data-up-chat]")?.addEventListener("click", () => {
                        modal.style.display = "none";
                        window.M4SocialUI?.openChat?.();
                        openChat({
                            username: p.username,
                            avatar: p.avatar,
                            online: p.online
                        });
                    });

                    actionsEl.querySelector("[data-up-call]")?.addEventListener("click", () => {
                        modal.style.display = "none";
                        window.M4SocialUI?.openChat?.();
                        openChat({
                            username: p.username,
                            avatar: p.avatar,
                            online: p.online
                        });
                        startVoiceCall({
                            username: p.username,
                            avatar: p.avatar,
                            online: p.online
                        });
                    });

                    actionsEl.querySelector("[data-up-addfriend]")?.addEventListener("click", e => {
                        const btn = e.currentTarget;
                        if (!socket?.connected) {
                            showToast("Chưa kết nối máy chủ.", "error");
                            return;
                        }
                        btn.disabled = true;
                        btn.textContent = "⏳ Đã gửi lời mời";
                        socket.emit("friend_request", {
                            username: p.username,
                            to: p.username
                        });
                        showToast(`Đã gửi lời mời kết bạn tới ${p.username}`, "success");
                    });

                    actionsEl.querySelector("[data-up-accept]")?.addEventListener("click", async () => {
                        if (!socket?.connected) {
                            showToast("Chưa kết nối máy chủ.", "error");
                            return;
                        }
                        if (incomingReq?.id) {
                            socket.emit("accept_friend_request", { id: incomingReq.id });
                            showToast(`Đã trở thành bạn bè với ${p.username}`, "success");
                            setTimeout(() => {
                                loadFriends();
                                loadFriendRequests();
                                openUserProfileModal(p.username);
                            }, 300);
                        }
                    });

                    actionsEl.querySelector("[data-up-unfriend]")?.addEventListener("click", async e => {
                        if (!window.confirm(`Hủy kết bạn với ${p.username}?`)) return;
                        const btn = e.currentTarget;
                        btn.disabled = true;
                        btn.textContent = "Đang xóa...";
                        try {
                            const delRes = await requestJSON(
                                `/api/friends/${encodeURIComponent(p.username)}`,
                                { method: "DELETE" }
                            );
                            if (typeof delRes?.friendCount === "number" && currentUser) {
                                currentUser.friendCount = delRes.friendCount;
                            }
                            await loadFriends();
                            showToast(`Đã hủy kết bạn với ${p.username}.`, "info");
                            openUserProfileModal(p.username);
                        } catch (err) {
                            btn.disabled = false;
                            btn.textContent = "✖ Hủy kết bạn";
                            showToast(err.message || "Không thể hủy kết bạn.", "error");
                        }
                    });
                }
            }

            let modalTab = "posts";
            const renderModalTab = () => {
                if (!tabsEl || !postsEl) return;
                const tabItems = [
                    { key: "posts", label: `Bài viết (${postsList.length})` },
                    { key: "reposts", label: `Đã đăng lại (${repostsList.length})` },
                    { key: "liked_videos", label: `Video đã thích (${likedVideosList.length})` }
                ];

                tabsEl.innerHTML = tabItems.map(t => `
                    <button
                        type="button"
                        data-up-tab="${t.key}"
                        style="padding:6px 11px;border-radius:8px;border:1px solid ${modalTab === t.key ? "#5865f2" : "rgba(255,255,255,.15)"};background:${modalTab === t.key ? "rgba(88,101,242,.25)" : "transparent"};color:inherit;font-size:12px;font-weight:600;cursor:pointer;"
                    >${t.label}</button>
                `).join("");

                tabsEl.querySelectorAll("[data-up-tab]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        modalTab = btn.dataset.upTab;
                        renderModalTab();
                    });
                });

                postsEl.innerHTML = "";
                const items =
                    modalTab === "reposts" ? repostsList :
                    modalTab === "liked_videos" ? likedVideosList :
                    postsList;

                if (!items.length) {
                    postsEl.innerHTML = `<div style="font-size:13px;opacity:.7;text-align:center;padding:16px 0;">Chưa có nội dung trong mục này.</div>`;
                    return;
                }

                items.forEach(item => {
                    renderSocialPost(item, postsEl, {
                        repostedBadge: modalTab === "reposts" ? `🔁 ${p.username} đã đăng lại` : ""
                    });
                });
            };

            renderModalTab();

        } catch (error) {
            if (bioEl) bioEl.textContent = error.message || "Không thể tải hồ sơ.";
        }
    }

    document.addEventListener("click", event => {
        const trigger = event.target.closest("[data-profile-username]");
        if (!trigger) return;
        const uname = trigger.dataset.profileUsername;
        if (!uname) return;
        event.preventDefault();
        event.stopPropagation();
        openUserProfileModal(uname);
    });

    /* =====================================================
       M4 SOCIAL ACCOUNT BRIDGE & PROFILE
    ===================================================== */

    function syncM4SocialAccount() {
        if (!currentUser || !currentUser.username) return;

        const friendCount = Number(currentUser.friendCount ?? friends.length ?? 0);

        const socialUser = {
            username: String(currentUser.username),
            avatar: String(
                currentUser.avatar ||
                getInitial(currentUser.username)
            ),
            bio: String(currentUser.bio || ""),
            cover: String(currentUser.cover || ""),
            friendCount,
            verified: Boolean(currentUser.verified)
        };

        window.M4Auth = Object.freeze(socialUser);

        window.dispatchEvent(
            new CustomEvent("m4:auth-ready", {
                detail: socialUser
            })
        );

        if (socialSidebarName) {
            socialSidebarName.innerHTML = renderUsernameWithBadge(
                socialUser.username,
                currentUser.verified
            );
        }

        if (socialSidebarAvatar) {
            socialSidebarAvatar.innerHTML = renderAvatar(
                socialUser.avatar,
                socialUser.username
            );
        }

        const socialName = $("socialMyName");
        const socialUsername = $("socialMyUsername");
        const socialAvatar = $("socialMyAvatar");

        if (socialName) {
            socialName.innerHTML = renderUsernameWithBadge(
                socialUser.username,
                currentUser.verified
            );
        }

        if (socialUsername) {
            socialUsername.textContent = "@" + socialUser.username;
        }

        if (socialAvatar) {
            socialAvatar.innerHTML = renderAvatar(
                socialUser.avatar,
                socialUser.username
            );
        }

        document.querySelectorAll("[data-m4-social-username]")
            .forEach(element => {
                element.innerHTML = renderUsernameWithBadge(
                    socialUser.username,
                    currentUser.verified
                );
            });

        document.querySelectorAll("[data-m4-social-avatar]")
            .forEach(element => {
                element.innerHTML = renderAvatar(
                    socialUser.avatar,
                    socialUser.username
                );
            });

        setAvatarElement(
            composerAvatar,
            socialUser.avatar,
            socialUser.username
        );

        updateSocialProfile();
    }

    function clearM4SocialAccount() {
        window.M4Auth = null;

        window.dispatchEvent(
            new CustomEvent("m4:auth-logout")
        );

        if (socialSidebarName) {
            socialSidebarName.textContent = "Tài khoản của bạn";
        }
        if (socialSidebarAvatar) {
            socialSidebarAvatar.innerHTML = renderAvatar("", "M");
        }
    }

    function updateSocialProfile() {
        if (!currentUser) return;

        const friendCount = Number(currentUser.friendCount ?? friends.length ?? 0);

        setAvatarElement(
            socialProfileAvatar,
            currentUser.avatar,
            currentUser.username
        );

        if (socialProfileName) {
            socialProfileName.innerHTML = renderUsernameWithBadge(
                currentUser.username,
                currentUser.verified
            );
        }

        if (socialProfileBio) {
            socialProfileBio.textContent =
                currentUser.bio || "Chào mừng đến M4 Social.";
        }

        if (socialProfileFriendCount) {
            socialProfileFriendCount.textContent = `${friendCount} bạn bè`;
        }

        if (socialProfileCover) {
            if (currentUser.cover && isImageAvatar(currentUser.cover)) {
                socialProfileCover.style.backgroundImage = `url("${currentUser.cover.replace(/"/g, "")}")`;
                socialProfileCover.style.backgroundSize = "cover";
                socialProfileCover.style.backgroundPosition = "center";
            } else {
                socialProfileCover.style.backgroundImage = "";
            }
        }

        renderOwnProfilePosts();
    }

    async function refreshProfileFromServer(username = currentUser?.username) {
        if (!username) return;
        try {
            const res = await requestJSON(
                `/api/profile/${encodeURIComponent(username)}`
            );
            if (res?.profile && currentUser && normalize(res.profile.username) === normalize(currentUser.username)) {
                const nextProfileAvatar =
                    !isImageAvatar(res.profile.avatar) && isImageAvatar(currentUser.avatar)
                        ? currentUser.avatar
                        : (res.profile.avatar || currentUser.avatar);
                currentUser = {
                    ...currentUser,
                    username: res.profile.username,
                    avatar: nextProfileAvatar,
                    bio: res.profile.bio || "",
                    cover: res.profile.cover || "",
                    friendCount: Number(res.profile.friendCount ?? currentUser.friendCount ?? 0),
                    verified: typeof res.profile.verified === "boolean"
                        ? res.profile.verified
                        : Boolean(currentUser.verified)
                };
                setUserVerifiedState(currentUser.username, currentUser.verified);
                profileReposts = Array.isArray(res.profile.reposts) ? res.profile.reposts : [];
                profileLikedVideos = Array.isArray(res.profile.likedVideos) ? res.profile.likedVideos : [];
                updateCurrentUserUI();
            }
        } catch (error) {
            console.error("[PROFILE]", error);
        }
    }

    function ensureEditProfileModal() {
        if (editProfileModalEl) return editProfileModalEl;

        const modal = document.createElement("div");
        modal.id = "m4EditProfileModal";
        modal.className = "modal hidden";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:16px;";

        let tempCover = currentUser?.cover || "";

        modal.innerHTML = `
            <div style="width:100%;max-width:440px;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:20px;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.45);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                    <h3 style="margin:0;font-size:18px;">Chỉnh sửa hồ sơ</h3>
                    <button type="button" data-close-edit-profile style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;">×</button>
                </div>
                <form data-edit-profile-form style="display:flex;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Tiểu sử (Bio)</label>
                        <textarea name="bio" rows="3" maxlength="500" placeholder="Viết vài dòng về bạn..." style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;resize:vertical;"></textarea>
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Ảnh bìa (tùy chọn)</label>
                        <input type="file" name="coverFile" accept="image/*" style="font-size:12px;">
                    </div>
                    <div data-edit-profile-msg style="font-size:13px;min-height:18px;color:#f87171;"></div>
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                        <button type="button" data-close-edit-profile style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Hủy</button>
                        <button type="submit" style="padding:8px 16px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Lưu hồ sơ</button>
                    </div>
                </form>
            </div>
        `;

        const bioInput = modal.querySelector('textarea[name="bio"]');
        const coverInput = modal.querySelector('input[name="coverFile"]');
        const msgEl = modal.querySelector("[data-edit-profile-msg]");

        const closeModal = () => {
            modal.classList.add("hidden");
            modal.style.display = "none";
            setMessage(msgEl, "");
        };

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-close-edit-profile]")) {
                closeModal();
            }
        });

        coverInput?.addEventListener("change", () => {
            const file = coverInput.files?.[0];
            if (!file) return;
            readImageDataURL(
                file,
                10 * 1024 * 1024,
                url => {
                    tempCover = url;
                    setMessage(msgEl, "Đã chọn ảnh bìa.");
                },
                err => {
                    coverInput.value = "";
                    setMessage(msgEl, err);
                }
            );
        });

        modal.querySelector("[data-edit-profile-form]")?.addEventListener("submit", async e => {
            e.preventDefault();
            const submitBtn = modal.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "Đang lưu...";
            }
            setMessage(msgEl, "");

            try {
                const payload = {
                    bio: String(bioInput?.value || "").trim()
                };
                if (tempCover && tempCover !== currentUser?.cover) {
                    payload.cover = tempCover;
                }

                const res = await requestJSON("/api/profile", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });

                if (res?.user && currentUser) {
                    currentUser = {
                        ...currentUser,
                        bio: res.user.bio ?? payload.bio,
                        cover: res.user.cover ?? currentUser.cover,
                        avatar: res.user.avatar ?? currentUser.avatar
                    };
                    updateCurrentUserUI();
                }
                closeModal();
                showToast("Đã lưu hồ sơ.", "success");
            } catch (error) {
                setMessage(msgEl, error.message || "Không thể lưu hồ sơ.");
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "Lưu hồ sơ";
                }
            }
        });

        modal.openWithCurrent = () => {
            tempCover = currentUser?.cover || "";
            if (bioInput) bioInput.value = currentUser?.bio || "";
            if (coverInput) coverInput.value = "";
            modal.classList.remove("hidden");
            modal.style.display = "flex";
        };

        document.body.appendChild(modal);
        editProfileModalEl = modal;
        return modal;
    }

    editProfileButton?.addEventListener("click", () => {
        if (!currentUser) return;
        ensureEditProfileModal().openWithCurrent();
    });

    /* =====================================================
       M4 SOCIAL - POST MEDIA PREVIEW (IMAGE + VIDEO)
    ===================================================== */

    if (socialPostMedia) {
        socialPostMedia.setAttribute("accept", "image/*,video/mp4,video/webm,video/ogg,video/quicktime");
    }

    function removeSocialPreview() {
        if (socialPostPreview) {
            socialPostPreview.innerHTML = "";
        }
    }

    function showSocialPreview({ image = "", video = "" }) {
        if (!socialPostPreview) return;

        socialPostPreview.innerHTML = "";

        if (!image && !video) return;

        const wrap = document.createElement("div");
        wrap.className = "social-post-preview";
        wrap.style.cssText = "position:relative;display:inline-block;max-width:320px;";

        if (video) {
            const vid = document.createElement("video");
            vid.src = video;
            vid.controls = true;
            vid.style.cssText = "max-width:100%;max-height:220px;border-radius:10px;display:block;";
            wrap.appendChild(vid);
        } else if (image) {
            const img = document.createElement("img");
            img.src = image;
            img.alt = "Ảnh xem trước bài viết";
            img.style.cssText = "max-width:100%;max-height:220px;border-radius:10px;display:block;";
            wrap.appendChild(img);
        }

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.className = "social-preview-remove";
        removeButton.setAttribute("aria-label", "Bỏ tệp đính kèm");

        removeButton.addEventListener("click", () => {
            selectedPostImage = "";
            selectedPostVideo = "";

            if (socialPostMedia) {
                socialPostMedia.value = "";
            }

            removeSocialPreview();
            setMessage(postFeedback, "Đã bỏ tệp đính kèm.");
        });

        wrap.appendChild(removeButton);
        socialPostPreview.appendChild(wrap);
    }

    function readSocialMedia(file) {
        if (!file) return;

        selectedPostImage = "";
        selectedPostVideo = "";

        if (file.type.startsWith("video/")) {
            setMessage(postFeedback, "Đang đọc video...");
            readVideoDataURL(
                file,
                30 * 1024 * 1024,
                result => {
                    selectedPostVideo = result;
                    showSocialPreview({ video: result });
                    setMessage(postFeedback, "Đã chọn video. Bạn có thể đăng bài.");
                },
                errMsg => {
                    if (socialPostMedia) socialPostMedia.value = "";
                    setMessage(postFeedback, errMsg);
                }
            );
            return;
        }

        setMessage(postFeedback, "Đang đọc ảnh...");
        readImageDataURL(
            file,
            10 * 1024 * 1024,
            result => {
                selectedPostImage = result;
                showSocialPreview({ image: result });
                setMessage(postFeedback, "Đã chọn ảnh. Bạn có thể đăng bài.");
            },
            errMsg => {
                if (socialPostMedia) socialPostMedia.value = "";
                setMessage(postFeedback, errMsg);
            }
        );
    }

    socialPostMedia?.addEventListener("change", () => {
        const file = socialPostMedia.files?.[0];
        if (file) {
            readSocialMedia(file);
        }
    });

    /* =====================================================
       M4 SOCIAL - SHARE POST MODAL (FRIENDS / TIKTOK REPOST / STORY / COPY)
    ===================================================== */

    function ensureSharePostModal() {
        if (sharePostModalEl) return sharePostModalEl;

        const modal = document.createElement("div");
        modal.id = "m4SharePostModal";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:10060;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.72);padding:16px;";

        modal.innerHTML = `
            <div style="width:100%;max-width:440px;max-height:85vh;overflow-y:auto;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:18px;border-radius:14px;box-shadow:0 16px 40px rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.12);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:17px;">Chia sẻ bài viết</h3>
                    <button type="button" data-close-share-modal style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;line-height:1;">×</button>
                </div>
                <div data-share-preview style="padding:10px;border-radius:10px;background:rgba(255,255,255,.05);font-size:13px;margin-bottom:12px;"></div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
                    <button type="button" data-share-repost style="padding:10px 12px;border-radius:10px;border:1px solid rgba(250,204,21,.45);background:rgba(250,204,21,.16);color:#facc15;font-weight:700;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;">
                        🔁 Đăng lại
                    </button>
                    <button type="button" data-share-story style="padding:10px 12px;border-radius:10px;border:1px solid rgba(88,101,242,.45);background:rgba(88,101,242,.2);color:#fff;font-weight:600;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;">
                        📖 Lên Story 24h
                    </button>
                </div>

                <div style="margin-bottom:12px;">
                    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">Gửi trực tiếp cho bạn bè</div>
                    <input type="text" data-share-friend-search placeholder="Tìm tên bạn bè..." style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;margin-bottom:8px;font-size:13px;">
                    <div data-share-friends-list style="max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;"></div>
                </div>

                <button type="button" data-share-copy style="width:100%;padding:9px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;font-size:13px;cursor:pointer;">📋 Sao chép nội dung bài viết</button>
            </div>
        `;

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-close-share-modal]")) {
                modal.style.display = "none";
            }
        });

        document.body.appendChild(modal);
        sharePostModalEl = modal;
        return modal;
    }

    async function toggleRepostPost(post) {
        if (!currentUser || !post?.id) return;

        try {
            const res = await requestJSON(
                `/api/posts/${encodeURIComponent(post.id)}/repost`,
                { method: "POST" }
            );

            const reposted = Boolean(res?.reposted);
            const repostsCount = Number(res?.repostsCount ?? post.repostsCount ?? 0);

            const patch = item => String(item.id) === String(post.id)
                ? { ...item, reposted, repostsCount }
                : item;

            socialPosts = socialPosts.map(patch);
            profileReposts = profileReposts.map(patch);
            profileLikedVideos = profileLikedVideos.map(patch);

            if (reposted) {
                if (!profileReposts.some(item => String(item.id) === String(post.id))) {
                    profileReposts.unshift({
                        ...post,
                        reposted: true,
                        repostsCount,
                        repostedBy: currentUser.username,
                        repostedAt: Date.now()
                    });
                }
                showToast("Đã đăng lại lên trang cá nhân của bạn!", "success");
            } else {
                profileReposts = profileReposts.filter(
                    item => String(item.id) !== String(post.id)
                );
                showToast("Đã gỡ bài đăng lại.", "info");
            }

            renderSocialFeed();
            renderOwnProfilePosts();
            return { reposted, repostsCount };
        } catch (error) {
            showToast(error.message || "Không thể đăng lại bài viết.", "error");
            return null;
        }
    }

    function openSharePostModal(post) {
        if (!currentUser || !post) return;
        const modal = ensureSharePostModal();

        const previewEl = modal.querySelector("[data-share-preview]");
        const repostBtn = modal.querySelector("[data-share-repost]");
        const storyBtn = modal.querySelector("[data-share-story]");
        const copyBtn = modal.querySelector("[data-share-copy]");
        const searchInput = modal.querySelector("[data-share-friend-search]");
        const listEl = modal.querySelector("[data-share-friends-list]");

        if (previewEl) {
            const snippet = post.content
                ? escapeHTML(post.content.slice(0, 140)) + (post.content.length > 140 ? "..." : "")
                : (post.video ? "[Video]" : "[Hình ảnh]");
            previewEl.innerHTML = `
                <div style="font-weight:700;margin-bottom:3px;">@${renderUsernameWithBadge(post.username, post.verified)}</div>
                <div style="opacity:.85;">${snippet}</div>
            `;
        }

        const updateRepostBtnLabel = isReposted => {
            if (!repostBtn) return;
            repostBtn.innerHTML = isReposted ? "🔁 Đã đăng lại (Hủy)" : "🔁 Đăng lại";
            repostBtn.style.background = isReposted
                ? "rgba(250,204,21,.32)"
                : "rgba(250,204,21,.16)";
        };

        updateRepostBtnLabel(Boolean(post.reposted));

        if (repostBtn) {
            repostBtn.onclick = async () => {
                repostBtn.disabled = true;
                const result = await toggleRepostPost(post);
                repostBtn.disabled = false;
                if (result) {
                    post.reposted = result.reposted;
                    post.repostsCount = result.repostsCount;
                    updateRepostBtnLabel(result.reposted);
                }
            };
        }

        if (storyBtn) {
            storyBtn.onclick = async () => {
                storyBtn.disabled = true;
                storyBtn.textContent = "Đang chia sẻ...";
                try {
                    const res = await requestJSON("/api/stories", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            sharedPostId: post.id,
                            text: post.content
                                ? `Chia sẻ từ @${post.username}: ${post.content.slice(0, 200)}`
                                : `Chia sẻ bài viết của @${post.username}`
                        })
                    });
                    if (res?.story && !socialStories.some(s => String(s.id) === String(res.story.id))) {
                        socialStories.unshift(res.story);
                        renderStoriesBar();
                    }
                    showToast("Đã chia sẻ bài viết lên Story 24h!", "success");
                    modal.style.display = "none";
                } catch (err) {
                    showToast(err.message || "Không thể chia sẻ lên Story.", "error");
                } finally {
                    storyBtn.disabled = false;
                    storyBtn.innerHTML = "📖 Lên Story 24h";
                }
            };
        }

        if (copyBtn) {
            copyBtn.onclick = async () => {
                const textToCopy = `${post.username}: ${post.content || window.location.href}`;
                try {
                    await navigator.clipboard.writeText(textToCopy);
                    showToast("Đã sao chép nội dung bài viết!", "success");
                } catch {
                    showToast("Không thể sao chép tự động.", "error");
                }
            };
        }

        const renderShareFriends = () => {
            if (!listEl) return;
            const q = normalize(searchInput?.value);
            const filtered = friends.filter(f => !q || normalize(f.username).includes(q));

            if (!filtered.length) {
                listEl.innerHTML = `<div style="font-size:12px;opacity:.7;padding:8px 0;">${friends.length ? "Không tìm thấy bạn bè." : "Bạn chưa có bạn bè để gửi."}</div>`;
                return;
            }

            listEl.innerHTML = "";
            filtered.forEach(friend => {
                const row = document.createElement("div");
                row.style.cssText =
                    "display:flex;justify-content:space-between;align-items:center;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,.04);";

                row.innerHTML = `
                    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                        <div style="width:30px;height:30px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);flex-shrink:0;">
                            ${renderAvatar(friend.avatar, friend.username)}
                        </div>
                        <span style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(friend.username)}</span>
                    </div>
                    <button type="button" style="padding:5px 11px;border-radius:7px;border:none;background:#5865f2;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">Gửi</button>
                `;

                const sendBtn = row.querySelector("button");
                sendBtn?.addEventListener("click", () => {
                    if (!socket?.connected) {
                        showToast("Chưa kết nối máy chủ.", "error");
                        return;
                    }
                    const shareText = `🔗 Đã chia sẻ bài viết của @${post.username}${post.content ? `:\n"${post.content.slice(0, 300)}"` : ""}`;
                    socket.emit("private_message", {
                        id: createClientID(),
                        to: friend.username,
                        text: shareText,
                        image: post.image || "",
                        sharedPost: {
                            id: post.id,
                            username: post.username,
                            content: String(post.content || "").slice(0, 500),
                            image: post.image || "",
                            video: post.video || ""
                        },
                        time: Date.now()
                    });
                    sendBtn.disabled = true;
                    sendBtn.textContent = "Đã gửi ✓";
                    sendBtn.style.background = "#10b981";
                    showToast(`Đã gửi bài viết cho ${friend.username}!`, "success");
                });

                listEl.appendChild(row);
            });
        };

        if (searchInput) {
            searchInput.value = "";
            searchInput.oninput = renderShareFriends;
        }
        renderShareFriends();
        modal.style.display = "flex";
    }

    /* =====================================================
       M4 SOCIAL - REACTIONS & COMMENTS HELPERS
    ===================================================== */

    function getReactionSummaryHTML(post) {
        const counts = post.reactionCounts || {
            like: Number(post.likesCount || 0),
            heart: Number(post.heartsCount || 0),
            haha: 0,
            wow: 0,
            sad: 0,
            angry: 0
        };

        const activeTypes = Object.keys(REACTION_META).filter(
            type => Number(counts[type] || 0) > 0
        );
        const total = activeTypes.reduce(
            (sum, type) => sum + Number(counts[type] || 0),
            0
        );

        if (!total) {
            return `<span style="font-size:12px;opacity:.65;">Chưa có cảm xúc</span>`;
        }

        const icons = activeTypes
            .sort((a, b) => Number(counts[b] || 0) - Number(counts[a] || 0))
            .map(type => `<span title="${REACTION_META[type].label}: ${counts[type]}">${REACTION_META[type].emoji}</span>`)
            .join("");

        return `
            <span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;">
                <span style="display:inline-flex;align-items:center;letter-spacing:-1px;">${icons}</span>
                <strong>${total}</strong>
            </span>
        `;
    }

    async function sendPostReaction(postId, type) {
        if (!currentUser || !postId) return;

        try {
            const res = await requestJSON(
                `/api/posts/${encodeURIComponent(postId)}/react`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ type })
                }
            );

            applyPostReactionUpdate({
                postId,
                myReaction: res.myReaction,
                byUser: currentUser.username,
                reactionCounts: res.reactionCounts,
                reactionsTotal: res.reactionsTotal,
                likesCount: res.likesCount,
                heartsCount: res.heartsCount
            }, true);

            const targetPost = socialPosts.find(p => String(p.id) === String(postId));
            if (targetPost?.video) {
                if (res.myReaction) {
                    if (!profileLikedVideos.some(v => String(v.id) === String(postId))) {
                        profileLikedVideos.unshift({
                            ...targetPost,
                            myReaction: res.myReaction,
                            reactionCounts: res.reactionCounts,
                            reactionsTotal: res.reactionsTotal
                        });
                    }
                } else {
                    profileLikedVideos = profileLikedVideos.filter(
                        v => String(v.id) !== String(postId)
                    );
                }
                if (activeProfileTab === "liked_videos") {
                    renderOwnProfilePosts();
                }
            }
        } catch (error) {
            showToast(error.message || "Không thể thả cảm xúc.", "error");
        }
    }

    function applyPostReactionUpdate(data, isSelfAction = false) {
        if (!data?.postId) return;
        const postId = String(data.postId);

        const patch = post => {
            if (String(post.id) !== postId) return post;
            const isMineEvent = isSelfAction || (data.byUser && isCurrentUser(data.byUser));
            return {
                ...post,
                ...(data.reactionCounts ? { reactionCounts: data.reactionCounts } : {}),
                ...(typeof data.reactionsTotal === "number" ? { reactionsTotal: data.reactionsTotal } : {}),
                ...(typeof data.likesCount === "number" ? { likesCount: data.likesCount } : {}),
                ...(typeof data.heartsCount === "number" ? { heartsCount: data.heartsCount } : {}),
                ...(isMineEvent && data.myReaction !== undefined ? { myReaction: data.myReaction } : {})
            };
        };

        socialPosts = socialPosts.map(patch);
        profileReposts = profileReposts.map(patch);
        profileLikedVideos = profileLikedVideos.map(patch);

        document.querySelectorAll(`.social-post-card[data-post-id="${CSS.escape(postId)}"]`).forEach(card => {
            const updatedPost =
                socialPosts.find(p => String(p.id) === postId) ||
                profileReposts.find(p => String(p.id) === postId) ||
                profileLikedVideos.find(p => String(p.id) === postId);
            if (!updatedPost) return;

            const summaryEl = card.querySelector("[data-reaction-summary]");
            if (summaryEl) {
                summaryEl.innerHTML = getReactionSummaryHTML(updatedPost);
            }

            const mainReactBtn = card.querySelector("[data-main-react-btn]");
            if (mainReactBtn) {
                const activeMeta = updatedPost.myReaction && REACTION_META[updatedPost.myReaction];
                mainReactBtn.innerHTML = activeMeta
                    ? `${activeMeta.emoji} ${activeMeta.label}`
                    : "👍 Thích";
                mainReactBtn.style.color = activeMeta ? activeMeta.color : "inherit";
                mainReactBtn.style.fontWeight = activeMeta ? "700" : "500";
            }
        });
    }

    function renderCommentsTree(post, commentsContainer) {
        if (!commentsContainer) return;

        const allComments = Array.isArray(post.comments) ? post.comments : [];
        const commentById = new Map(allComments.map(c => [String(c.id), c]));

        const topLevel = [];
        const repliesByRoot = new Map();

        allComments.forEach(c => {
            if (!c.parentId || !commentById.has(String(c.parentId))) {
                topLevel.push(c);
            } else {
                let root = commentById.get(String(c.parentId));
                let guard = 0;
                while (root?.parentId && commentById.has(String(root.parentId)) && guard < 10) {
                    root = commentById.get(String(root.parentId));
                    guard++;
                }
                const rootId = String(root.id);
                if (!repliesByRoot.has(rootId)) repliesByRoot.set(rootId, []);
                repliesByRoot.get(rootId).push(c);
            }
        });

        const buildSingleCommentHTML = (c, isReply = false) => {
            const canDel = Boolean(c.mine || isCurrentUser(c.username));
            if (Array.isArray(c.badges)) { setUserBadgesState(c.username, c.badges, c.verified); } else if (typeof c.verified === "boolean") { setUserVerifiedState(c.username, c.verified); }
            const replyTag = c.replyToUsername
                ? `<span style="color:#818cf8;font-weight:600;margin-right:4px;">@${renderUsernameWithBadge(c.replyToUsername, c.replyToVerified)}</span>`
                : "";

            return `
                <div data-comment-id="${escapeHTML(c.id)}" style="display:flex;gap:8px;align-items:flex-start;margin-top:8px;${isReply ? "margin-left:32px;padding-left:10px;border-left:2px solid rgba(255,255,255,.12);" : ""}">
                    <div
                        data-profile-username="${escapeHTML(c.username)}"
                        title="Xem hồ sơ ${escapeHTML(c.username)}"
                        style="width:${isReply ? "24px" : "28px"};height:${isReply ? "24px" : "28px"};min-width:${isReply ? "24px" : "28px"};aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);flex-shrink:0;cursor:pointer;"
                    >
                        ${renderAvatar(c.avatar, c.username)}
                    </div>
                    <div style="flex:1;min-width:0;">
                        <div style="background:rgba(255,255,255,.06);padding:7px 10px;border-radius:10px;display:inline-block;max-width:100%;">
                            <strong
                                data-profile-username="${escapeHTML(c.username)}"
                                style="font-size:12px;cursor:pointer;display:inline-flex;align-items:center;margin-bottom:2px;"
                            >${renderUsernameWithBadge(c.username, c.verified)}</strong>
                            <div style="font-size:13px;white-space:pre-wrap;word-break:break-word;">${replyTag}${escapeHTML(c.content)}</div>
                        </div>
                        <div style="display:flex;gap:10px;align-items:center;font-size:11px;opacity:.75;margin-top:3px;padding-left:4px;">
                            <span>${escapeHTML(formatTime(c.createdAt))}</span>
                            <button type="button" data-reply-comment-id="${escapeHTML(c.id)}" data-reply-comment-user="${escapeHTML(c.username)}" style="background:none;border:none;color:inherit;font-weight:600;cursor:pointer;padding:0;font-size:11px;">Trả lời</button>
                            ${canDel ? `<button type="button" data-delete-comment-id="${escapeHTML(c.id)}" style="background:none;border:none;color:#f87171;cursor:pointer;padding:0;font-size:11px;">Xóa</button>` : ""}
                        </div>
                    </div>
                </div>
            `;
        };

        if (!topLevel.length) {
            commentsContainer.innerHTML = `<div style="font-size:12px;opacity:.65;padding:6px 0;">Chưa có bình luận nào. Hãy là người đầu tiên bình luận!</div>`;
            return;
        }

        commentsContainer.innerHTML = topLevel.map(c => {
            const children = repliesByRoot.get(String(c.id)) || [];
            return buildSingleCommentHTML(c, false) +
                children.map(r => buildSingleCommentHTML(r, true)).join("");
        }).join("");
    }

    /* =====================================================
       M4 SOCIAL - RENDER POSTS (VIDEO + REACTIONS + COMMENTS + SHARE/REPOST)
    ===================================================== */

    function renderSocialPost(post, target = socialFeedList, options = {}) {
        if (!target || !post) return;

        const article = document.createElement("article");
        article.className = "social-post-card";
        article.dataset.postId = String(post.id || "");
        article.style.cssText = "width:100%;max-width:100%;margin:0;box-sizing:border-box;";

        const username = String(post.username || "User");
        const avatar = post.avatar || getInitial(username);
        const content = String(post.content || "");
        const image = String(post.image || "");
        const video = String(post.video || "");
        const time = formatTime(post.createdAt || post.time);
        const commentsList = Array.isArray(post.comments) ? post.comments : [];

        if (options.repostedBadge) {
            const badge = document.createElement("div");
            badge.style.cssText =
                "font-size:12px;font-weight:600;color:#facc15;margin-bottom:8px;display:flex;align-items:center;gap:5px;";
            badge.textContent = options.repostedBadge;
            article.appendChild(badge);
        }

        const header = document.createElement("div");
        header.className = "social-post-header";
        header.style.cssText = "display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;";

        const avatarBox = document.createElement("div");
        avatarBox.className = "social-post-avatar";
        avatarBox.dataset.profileUsername = username;
        avatarBox.title = `Xem hồ sơ ${username}`;
        avatarBox.style.cssText =
            "width:40px;height:40px;min-width:40px;min-height:40px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);cursor:pointer;";
        avatarBox.innerHTML = renderAvatar(avatar, username);

        const authorBox = document.createElement("div");
        authorBox.className = "social-post-author";
        authorBox.style.cssText = "display:flex;flex-direction:column;min-width:0;flex:1;";

        if (Array.isArray(post.badges)) { setUserBadgesState(username, post.badges, post.verified); } else if (typeof post.verified === "boolean") { setUserVerifiedState(username, post.verified); }
        const authorName = document.createElement("strong");
        authorName.innerHTML = renderUsernameWithBadge(username, post.verified);
        authorName.dataset.profileUsername = username;
        authorName.title = `Xem hồ sơ ${username}`;
        authorName.style.cursor = "pointer";

        const timeText = document.createElement("small");
        timeText.textContent = time;

        authorBox.appendChild(authorName);
        authorBox.appendChild(timeText);

        header.appendChild(avatarBox);
        header.appendChild(authorBox);

        article.appendChild(header);

        if (content) {
            const contentBox = document.createElement("div");
            contentBox.className = "social-post-content";
            contentBox.textContent = content;
            article.appendChild(contentBox);
        }

        if (video) {
            const videoBox = document.createElement("div");
            videoBox.className = "social-post-video-wrap";
            videoBox.style.cssText = "margin-top:8px;";

            const vid = document.createElement("video");
            vid.className = "social-post-video";
            vid.src = video;
            vid.controls = true;
            vid.playsInline = true;
            vid.preload = "metadata";
            vid.style.cssText = "width:100%;max-height:420px;border-radius:10px;background:#000;display:block;";

            videoBox.appendChild(vid);
            article.appendChild(videoBox);
        }

        if (image) {
            const imageBox = document.createElement("div");
            imageBox.className = "social-post-image-wrap";

            const img = document.createElement("img");
            img.className = "social-post-image";
            img.src = image;
            img.alt = "Ảnh bài viết";
            img.loading = "lazy";

            imageBox.appendChild(img);
            article.appendChild(imageBox);
        }

        /* STATS BAR (REACTIONS SUMMARY + COMMENT & REPOST COUNT) */
        const statsBar = document.createElement("div");
        statsBar.style.cssText =
            "display:flex;justify-content:space-between;align-items:center;padding:8px 0 6px;margin-top:8px;border-top:1px solid rgba(255,255,255,.08);font-size:12px;opacity:.85;";

        const reactionSummaryEl = document.createElement("div");
        reactionSummaryEl.dataset.reactionSummary = "1";
        reactionSummaryEl.innerHTML = getReactionSummaryHTML(post);

        const rightCounters = document.createElement("div");
        rightCounters.style.cssText = "display:flex;gap:12px;";
        rightCounters.innerHTML = `
            <span data-comment-count>${commentsList.length} bình luận</span>
            <span data-repost-count>${Number(post.repostsCount || 0)} đăng lại</span>
        `;

        statsBar.appendChild(reactionSummaryEl);
        statsBar.appendChild(rightCounters);
        article.appendChild(statsBar);

        /* INTERACTION BAR: REACTIONS (LIKE/HAHA/HEART/...) + COMMENT + TIKTOK REPOST + SHARE */
        const interactionBar = document.createElement("div");
        interactionBar.style.cssText =
            "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 0;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08);flex-wrap:wrap;position:relative;";

        const reactWrap = document.createElement("div");
        reactWrap.style.cssText = "position:relative;display:inline-flex;align-items:center;";

        const activeMeta = post.myReaction && REACTION_META[post.myReaction];
        const mainReactBtn = document.createElement("button");
        mainReactBtn.type = "button";
        mainReactBtn.dataset.mainReactBtn = "1";
        mainReactBtn.style.cssText =
            `padding:6px 10px;border-radius:8px;border:none;background:rgba(255,255,255,.06);color:${activeMeta ? activeMeta.color : "inherit"};font-size:13px;font-weight:${activeMeta ? "700" : "500"};cursor:pointer;display:inline-flex;align-items:center;gap:5px;`;
        mainReactBtn.innerHTML = activeMeta
            ? `${activeMeta.emoji} ${activeMeta.label}`
            : "👍 Thích";

        const pickerTriggerBtn = document.createElement("button");
        pickerTriggerBtn.type = "button";
        pickerTriggerBtn.title = "Chọn cảm xúc (Haha, Yêu thích, Wow, Buồn, Phẫn nộ)";
        pickerTriggerBtn.textContent = "▾";
        pickerTriggerBtn.style.cssText =
            "padding:6px 7px;margin-left:2px;border-radius:8px;border:none;background:rgba(255,255,255,.06);color:inherit;font-size:12px;cursor:pointer;";

        const pickerTray = document.createElement("div");
        pickerTray.style.cssText =
            "position:absolute;bottom:100%;left:0;margin-bottom:6px;padding:6px 8px;border-radius:999px;background:#18191c;border:1px solid rgba(255,255,255,.16);box-shadow:0 8px 24px rgba(0,0,0,.55);display:none;gap:6px;z-index:50;";

        Object.entries(REACTION_META).forEach(([type, meta]) => {
            const emoBtn = document.createElement("button");
            emoBtn.type = "button";
            emoBtn.title = meta.label;
            emoBtn.textContent = meta.emoji;
            emoBtn.style.cssText =
                "background:none;border:none;font-size:20px;cursor:pointer;padding:2px 4px;transition:transform .12s ease;";
            emoBtn.addEventListener("mouseenter", () => {
                emoBtn.style.transform = "scale(1.25)";
            });
            emoBtn.addEventListener("mouseleave", () => {
                emoBtn.style.transform = "scale(1)";
            });
            emoBtn.addEventListener("click", e => {
                e.stopPropagation();
                pickerTray.style.display = "none";
                sendPostReaction(post.id, type);
            });
            pickerTray.appendChild(emoBtn);
        });

        let hidePickerTimer = null;
        const showPicker = () => {
            clearTimeout(hidePickerTimer);
            pickerTray.style.display = "flex";
        };
        const hidePicker = () => {
            hidePickerTimer = setTimeout(() => {
                pickerTray.style.display = "none";
            }, 220);
        };

        reactWrap.addEventListener("mouseenter", showPicker);
        reactWrap.addEventListener("mouseleave", hidePicker);

        mainReactBtn.addEventListener("click", () => {
            const nextType = post.myReaction || "like";
            sendPostReaction(post.id, nextType);
        });

        pickerTriggerBtn.addEventListener("click", e => {
            e.stopPropagation();
            pickerTray.style.display = pickerTray.style.display === "flex" ? "none" : "flex";
        });

        reactWrap.appendChild(pickerTray);
        reactWrap.appendChild(mainReactBtn);
        reactWrap.appendChild(pickerTriggerBtn);

        const commentToggleBtn = document.createElement("button");
        commentToggleBtn.type = "button";
        commentToggleBtn.style.cssText =
            "padding:6px 10px;border-radius:8px;border:none;background:rgba(255,255,255,.06);color:inherit;font-size:13px;cursor:pointer;";
        commentToggleBtn.textContent = "💬 Bình luận";

        const repostBtn = document.createElement("button");
        repostBtn.type = "button";
        repostBtn.style.cssText =
            `padding:6px 10px;border-radius:8px;border:none;background:${post.reposted ? "rgba(250,204,21,.2)" : "rgba(255,255,255,.06)"};color:${post.reposted ? "#facc15" : "inherit"};font-size:13px;font-weight:${post.reposted ? "700" : "500"};cursor:pointer;`;
        repostBtn.textContent = post.reposted ? "🔁 Đã đăng lại" : "🔁 Đăng lại";
        repostBtn.addEventListener("click", async () => {
            repostBtn.disabled = true;
            await toggleRepostPost(post);
            repostBtn.disabled = false;
        });

        const shareBtn = document.createElement("button");
        shareBtn.type = "button";
        shareBtn.style.cssText =
            "padding:6px 10px;border-radius:8px;border:none;background:rgba(255,255,255,.06);color:inherit;font-size:13px;cursor:pointer;";
        shareBtn.textContent = "↗ Chia sẻ";
        shareBtn.addEventListener("click", () => {
            openSharePostModal(post);
        });

        interactionBar.appendChild(reactWrap);
        interactionBar.appendChild(commentToggleBtn);
        interactionBar.appendChild(repostBtn);
        interactionBar.appendChild(shareBtn);
        article.appendChild(interactionBar);

        /* COMMENTS & REPLY SECTION */
        const commentsSection = document.createElement("div");
        commentsSection.style.cssText =
            `margin-top:8px;display:${openCommentsPostIds.has(String(post.id)) || commentsList.length > 0 ? "block" : "none"};`;

        const commentsListEl = document.createElement("div");
        commentsListEl.dataset.commentsList = "1";
        renderCommentsTree(post, commentsListEl);

        const replyIndicator = document.createElement("div");
        replyIndicator.style.cssText =
            "display:none;align-items:center;justify-content:space-between;padding:4px 8px;margin-top:8px;border-radius:6px;background:rgba(88,101,242,.18);font-size:12px;";

        const commentForm = document.createElement("form");
        commentForm.style.cssText = "display:flex;gap:6px;margin-top:8px;";
        commentForm.innerHTML = `
            <input type="text" maxlength="2000" placeholder="Viết bình luận..." style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.22);color:inherit;font-size:13px;">
            <button type="submit" style="padding:7px 12px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">Gửi</button>
        `;

        const commentInput = commentForm.querySelector("input");

        const syncReplyIndicator = () => {
            const activeReply = replyingCommentMap.get(String(post.id));
            if (activeReply) {
                replyIndicator.style.display = "flex";
                replyIndicator.innerHTML = `
                    <span>Đang trả lời <strong>@${escapeHTML(activeReply.username)}</strong></span>
                    <button type="button" data-cancel-comment-reply style="background:none;border:none;color:inherit;cursor:pointer;font-size:14px;">×</button>
                `;
                if (commentInput) {
                    commentInput.placeholder = `Trả lời @${activeReply.username}...`;
                }
            } else {
                replyIndicator.style.display = "none";
                replyIndicator.innerHTML = "";
                if (commentInput) {
                    commentInput.placeholder = "Viết bình luận...";
                }
            }
        };

        syncReplyIndicator();

        replyIndicator.addEventListener("click", e => {
            if (e.target.closest("[data-cancel-comment-reply]")) {
                replyingCommentMap.delete(String(post.id));
                syncReplyIndicator();
            }
        });

        commentsListEl.addEventListener("click", async e => {
            const replyTrigger = e.target.closest("[data-reply-comment-id]");
            if (replyTrigger) {
                replyingCommentMap.set(String(post.id), {
                    id: replyTrigger.dataset.replyCommentId,
                    username: replyTrigger.dataset.replyCommentUser
                });
                syncReplyIndicator();
                commentInput?.focus();
                return;
            }

            const delTrigger = e.target.closest("[data-delete-comment-id]");
            if (delTrigger) {
                const commentId = delTrigger.dataset.deleteCommentId;
                if (!commentId) return;
                try {
                    await requestJSON(
                        `/api/posts/${encodeURIComponent(post.id)}/comments/${encodeURIComponent(commentId)}`,
                        { method: "DELETE" }
                    );
                    post.comments = (post.comments || []).filter(
                        c => String(c.id) !== String(commentId)
                    );
                    renderCommentsTree(post, commentsListEl);
                    const countEl = article.querySelector("[data-comment-count]");
                    if (countEl) countEl.textContent = `${post.comments.length} bình luận`;
                } catch (err) {
                    showToast(err.message || "Không thể xóa bình luận.", "error");
                }
            }
        });

        commentToggleBtn.addEventListener("click", () => {
            const isHidden = commentsSection.style.display === "none";
            commentsSection.style.display = isHidden ? "block" : "none";
            if (isHidden) {
                openCommentsPostIds.add(String(post.id));
                commentInput?.focus();
            } else {
                openCommentsPostIds.delete(String(post.id));
            }
        });

        commentForm.addEventListener("submit", async e => {
            e.preventDefault();
            const text = String(commentInput?.value || "").trim();
            if (!text) return;

            const activeReply = replyingCommentMap.get(String(post.id)) || null;
            const submitBtn = commentForm.querySelector('button[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;

            try {
                const res = await requestJSON(
                    `/api/posts/${encodeURIComponent(post.id)}/comments`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            content: text,
                            parentId: activeReply?.id || null,
                            replyToUsername: activeReply?.username || ""
                        })
                    }
                );

                if (res?.comment) {
                    if (!Array.isArray(post.comments)) post.comments = [];
                    if (!post.comments.some(c => String(c.id) === String(res.comment.id))) {
                        post.comments.push(res.comment);
                    }
                    renderCommentsTree(post, commentsListEl);
                    const countEl = article.querySelector("[data-comment-count]");
                    if (countEl) countEl.textContent = `${post.comments.length} bình luận`;
                }

                if (commentInput) commentInput.value = "";
                replyingCommentMap.delete(String(post.id));
                syncReplyIndicator();
            } catch (err) {
                showToast(err.message || "Không thể gửi bình luận.", "error");
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });

        commentsSection.appendChild(commentsListEl);
        commentsSection.appendChild(replyIndicator);
        commentsSection.appendChild(commentForm);
        article.appendChild(commentsSection);

        /* DELETE POST BUTTON (FOR AUTHOR) */
        const canDelete = Boolean(
            post.mine ||
            (currentUser && normalize(post.username) === normalize(currentUser.username))
        );

        if (canDelete) {
            const actions = document.createElement("div");
            actions.className = "social-post-actions";
            actions.style.marginTop = "8px";

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-post-button";
            deleteButton.textContent = "Xóa bài viết";

            deleteButton.addEventListener("click", async () => {
                const confirmed = window.confirm(
                    "Bạn có chắc muốn xóa bài viết này?"
                );

                if (!confirmed) return;

                deleteButton.disabled = true;
                deleteButton.textContent = "Đang xóa...";

                try {
                    await requestJSON(
                        `/api/posts/${encodeURIComponent(post.id)}`,
                        { method: "DELETE" }
                    );

                    socialPosts = socialPosts.filter(
                        item => String(item.id) !== String(post.id)
                    );
                    profileReposts = profileReposts.filter(
                        item => String(item.id) !== String(post.id)
                    );
                    profileLikedVideos = profileLikedVideos.filter(
                        item => String(item.id) !== String(post.id)
                    );

                    article.remove();

                    if (socialFeedList && !socialFeedList.children.length) {
                        socialFeedList.textContent = "Chưa có bài viết.";
                    }

                    if (socialProfilePosts) {
                        renderOwnProfilePosts();
                    }

                    setMessage(postFeedback, "Đã xóa bài viết.");
                } catch (error) {
                    deleteButton.disabled = false;
                    deleteButton.textContent = "Xóa bài viết";
                    showToast(error.message || "Không thể xóa bài viết.", "error");
                }
            });

            actions.appendChild(deleteButton);
            article.appendChild(actions);
        }

        target.appendChild(article);
    }

    function getFilteredSocialPosts() {
        const q = normalize(socialGlobalSearch?.value);
        if (!q) return socialPosts;
        return socialPosts.filter(post =>
            normalize(post.username).includes(q) ||
            normalize(post.content).includes(q)
        );
    }

    function renderSocialFeed() {
        if (!socialFeedList) return;

        socialFeedList.innerHTML = "";

        const list = getFilteredSocialPosts();

        if (!list.length) {
            socialFeedList.textContent = socialGlobalSearch?.value?.trim()
                ? "Không tìm thấy bài viết phù hợp."
                : "Chưa có bài viết.";
            return;
        }

        list.forEach(post => {
            renderSocialPost(post, socialFeedList);
        });
    }

    function renderOwnProfilePosts() {
        if (!socialProfilePosts) return;

        socialProfilePosts.innerHTML = "";

        const ownPosts = socialPosts.filter(post =>
            normalize(post.username) === normalize(currentUser?.username)
        );

        const tabBar = document.createElement("div");
        tabBar.style.cssText =
            "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.12);";

        const tabs = [
            { key: "posts", label: `📝 Bài viết (${ownPosts.length})` },
            { key: "reposts", label: `🔁 Bài đăng đã đăng lại (${profileReposts.length})` },
            { key: "liked_videos", label: `❤️ Video đã thích (${profileLikedVideos.length})` }
        ];

        tabs.forEach(tab => {
            const btn = document.createElement("button");
            btn.type = "button";
            const isActive = activeProfileTab === tab.key;
            btn.textContent = tab.label;
            btn.style.cssText =
                `padding:7px 13px;border-radius:9px;border:1px solid ${isActive ? "#5865f2" : "rgba(255,255,255,.16)"};background:${isActive ? "rgba(88,101,242,.26)" : "rgba(255,255,255,.04)"};color:inherit;font-size:13px;font-weight:${isActive ? "700" : "500"};cursor:pointer;`;
            btn.addEventListener("click", () => {
                activeProfileTab = tab.key;
                renderOwnProfilePosts();
            });
            tabBar.appendChild(btn);
        });

        socialProfilePosts.appendChild(tabBar);

        const listContainer = document.createElement("div");
        listContainer.className = "m4-profile-posts-list";
        listContainer.style.cssText =
            "width:100%;max-width:100%;margin:0;padding:0;display:flex;flex-direction:column;align-items:stretch;gap:14px;box-sizing:border-box;";
        socialProfilePosts.appendChild(listContainer);

        if (activeProfileTab === "reposts") {
            if (!profileReposts.length) {
                const empty = document.createElement("div");
                empty.style.cssText = "opacity:.75;font-size:13px;padding:12px 0;";
                empty.textContent = "Bạn chưa đăng lại bài viết hoặc video nào.";
                listContainer.appendChild(empty);
                return;
            }
            profileReposts.forEach(post => {
                renderSocialPost(post, listContainer, {
                    repostedBadge: "🔁 Bạn đã đăng lại"
                });
            });
            return;
        }

        if (activeProfileTab === "liked_videos") {
            if (!profileLikedVideos.length) {
                const empty = document.createElement("div");
                empty.style.cssText = "opacity:.75;font-size:13px;padding:12px 0;";
                empty.textContent = "Bạn chưa thích video nào.";
                listContainer.appendChild(empty);
                return;
            }
            profileLikedVideos.forEach(post => {
                renderSocialPost(post, listContainer);
            });
            return;
        }

        if (!ownPosts.length) {
            const empty = document.createElement("div");
            empty.style.cssText = "opacity:.75;font-size:13px;padding:12px 0;";
            empty.textContent = "Bạn chưa có bài viết nào.";
            listContainer.appendChild(empty);
            return;
        }

        ownPosts.forEach(post => {
            renderSocialPost(post, listContainer);
        });
    }

    socialGlobalSearch?.addEventListener("input", () => {
        renderSocialFeed();
        renderStoriesBar();
        renderGroupsLists();
    });

    /* =====================================================
       M4 SOCIAL - LOAD FEED & PUBLISH POST
    ===================================================== */

    async function loadSocialFeed() {
        if (!currentUser || socialFeedLoading) return;

        socialFeedLoading = true;

        if (socialFeedList && !socialPosts.length) {
            socialFeedList.textContent = "Đang tải bài viết...";
        }

        try {
            const data = await requestJSON("/api/posts?limit=50");

            socialPosts = Array.isArray(data.posts)
                ? data.posts
                : [];

            renderSocialFeed();
            renderOwnProfilePosts();

        } catch (error) {
            console.error("[SOCIAL FEED]", error);

            if (socialFeedList) {
                socialFeedList.textContent =
                    error.message || "Không thể tải bảng tin.";
            }
        } finally {
            socialFeedLoading = false;
        }
    }

    async function publishSocialPost() {
        if (!currentUser) {
            setMessage(postFeedback, "Bạn cần đăng nhập trước.");
            return;
        }

        const content = socialPostText?.value?.trim() || "";

        if (!content && !selectedPostImage && !selectedPostVideo) {
            setMessage(postFeedback, "Hãy nhập nội dung, chọn ảnh hoặc video.");
            socialPostText?.focus();
            return;
        }

        if (publishPostButton) {
            publishPostButton.disabled = true;
            publishPostButton.textContent = "Đang đăng...";
        }

        setMessage(postFeedback, "Đang gửi bài viết lên máy chủ...");

        try {
            const data = await requestJSON("/api/posts", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    content,
                    image: selectedPostImage,
                    video: selectedPostVideo
                })
            });

            if (data.post) {
                const exists = socialPosts.some(
                    post => String(post.id) === String(data.post.id)
                );

                if (!exists) {
                    socialPosts.unshift(data.post);
                }
            }

            if (socialPostText) socialPostText.value = "";
            if (socialPostMedia) socialPostMedia.value = "";

            selectedPostImage = "";
            selectedPostVideo = "";
            removeSocialPreview();

            renderSocialFeed();
            renderOwnProfilePosts();

            setMessage(
                postFeedback,
                data.message || "Đăng bài thành công!"
            );

        } catch (error) {
            console.error("[PUBLISH POST]", error);

            setMessage(
                postFeedback,
                error.message || "Không thể đăng bài viết."
            );
        } finally {
            if (publishPostButton) {
                publishPostButton.disabled = false;
                publishPostButton.textContent = "Đăng bài";
            }
        }
    }

    publishPostButton?.addEventListener(
        "click",
        publishSocialPost
    );

    socialPostText?.addEventListener("keydown", event => {
        if (
            event.key === "Enter" &&
            (event.ctrlKey || event.metaKey)
        ) {
            event.preventDefault();
            publishSocialPost();
        }
    });

    /* =====================================================
       M4 SOCIAL STORIES (24H)
    ===================================================== */

    function getOrCreateStoriesContainer() {
        if (socialStoriesList) return socialStoriesList;
        if (!socialFeedList || !socialFeedList.parentElement) return null;

        let wrap = document.getElementById("m4StoriesSection");
        if (!wrap) {
            wrap = document.createElement("section");
            wrap.id = "m4StoriesSection";
            wrap.style.cssText =
                "margin-bottom:14px;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03);";
            wrap.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                    <strong style="font-size:14px;">Story 24h</strong>
                    <button type="button" id="m4OpenCreateStoryBtn" style="padding:5px 11px;border-radius:7px;border:none;background:#5865f2;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">+ Đăng Story</button>
                </div>
                <div id="m4StoriesTrack" style="display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;"></div>
                <div id="m4StoryInlineMsg" style="font-size:12px;margin-top:6px;opacity:.85;"></div>
            `;
            socialFeedList.parentElement.insertBefore(wrap, socialFeedList);
            wrap.querySelector("#m4OpenCreateStoryBtn")?.addEventListener("click", openCreateStoryPromptModal);
        }
        return wrap.querySelector("#m4StoriesTrack");
    }

    function ensureStoryViewerModal() {
        if (storyViewerModalEl) return storyViewerModalEl;

        const modal = document.createElement("div");
        modal.id = "m4StoryViewerModal";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.82);padding:16px;";

        modal.innerHTML = `
            <div data-story-box style="width:100%;max-width:420px;border-radius:14px;overflow:hidden;background:#18181b;color:#fff;box-shadow:0 16px 40px rgba(0,0,0,.6);">
                <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:rgba(0,0,0,.35);">
                    <div data-story-author style="font-size:13px;font-weight:700;cursor:pointer;"></div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <button type="button" data-story-like style="padding:4px 9px;border-radius:6px;border:1px solid rgba(255,255,255,.22);background:transparent;color:#fff;font-size:12px;cursor:pointer;">❤️ 0</button>
                        <button type="button" data-story-delete style="display:none;padding:4px 9px;border-radius:6px;border:none;background:#ef4444;color:#fff;font-size:12px;cursor:pointer;">Xóa</button>
                        <button type="button" data-story-close style="background:none;border:none;color:#fff;font-size:22px;cursor:pointer;line-height:1;">×</button>
                    </div>
                </div>
                <div data-story-body style="min-height:280px;max-height:65vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;text-align:center;gap:12px;"></div>
            </div>
        `;

        const closeViewer = () => {
            modal.style.display = "none";
            const vid = modal.querySelector("video");
            if (vid) vid.pause();
        };

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-story-close]")) {
                closeViewer();
            }
        });

        modal.openStory = story => {
            if (!story) return;
            const authorEl = modal.querySelector("[data-story-author]");
            const bodyEl = modal.querySelector("[data-story-body]");
            const likeBtn = modal.querySelector("[data-story-like]");
            const delBtn = modal.querySelector("[data-story-delete]");

            if (authorEl) {
                authorEl.dataset.profileUsername = story.username;
                authorEl.innerHTML = `${renderUsernameWithBadge(story.username, story.verified)} · ${formatRemainingHours(story.expiresAt || (Number(story.createdAt || Date.now()) + 24 * 60 * 60 * 1000))}`;
            }

            if (likeBtn) {
                likeBtn.textContent = `${story.liked ? "❤️" : "🤍"} ${Number(story.likesCount || 0)}`;
                likeBtn.onclick = async () => {
                    try {
                        const res = await requestJSON(
                            `/api/stories/${encodeURIComponent(story.id)}/like`,
                            { method: "POST" }
                        );
                        story.liked = Boolean(res.liked);
                        story.likesCount = Number(res.likesCount || 0);
                        likeBtn.textContent = `${story.liked ? "❤️" : "🤍"} ${story.likesCount}`;
                    } catch (err) {
                        showToast(err.message || "Không thể thích story.", "error");
                    }
                };
            }

            const captionText = story.caption || story.text || "";

            if (bodyEl) {
                bodyEl.style.background = story.bgColor || "#18181b";
                let mediaHtml = "";
                if (story.video) {
                    mediaHtml = `<video src="${escapeHTML(story.video)}" controls autoplay playsinline style="max-width:100%;max-height:360px;border-radius:10px;"></video>`;
                } else if (story.image) {
                    mediaHtml = `<img src="${escapeHTML(story.image)}" alt="Story" style="max-width:100%;max-height:360px;border-radius:10px;object-fit:contain;">`;
                }
                const capHtml = captionText
                    ? `<div style="font-size:16px;font-weight:600;white-space:pre-wrap;">${escapeHTML(captionText)}</div>`
                    : "";
                bodyEl.innerHTML = mediaHtml + capHtml;
            }

            const canDel = Boolean(story.mine || isCurrentUser(story.username));
            if (delBtn) {
                delBtn.style.display = canDel ? "inline-block" : "none";
                delBtn.onclick = async () => {
                    if (!window.confirm("Xóa story này?")) return;
                    try {
                        await requestJSON(`/api/stories/${encodeURIComponent(story.id)}`, { method: "DELETE" });
                        socialStories = socialStories.filter(s => String(s.id) !== String(story.id));
                        renderStoriesBar();
                        closeViewer();
                    } catch (err) {
                        showToast(err.message || "Không thể xóa story.", "error");
                    }
                };
            }

            modal.style.display = "flex";
        };

        document.body.appendChild(modal);
        storyViewerModalEl = modal;
        return modal;
    }

    function openCreateStoryPromptModal() {
        if (!currentUser) return;
        const existing = document.getElementById("m4CreateStoryModal");
        if (existing) existing.remove();

        const modal = document.createElement("div");
        modal.id = "m4CreateStoryModal";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:16px;";

        let tempImg = "";
        let tempVid = "";

        modal.innerHTML = `
            <div style="width:100%;max-width:420px;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:20px;border-radius:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:17px;">Đăng Story (tự xóa sau 24h)</h3>
                    <button type="button" data-close-story-create style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;">×</button>
                </div>
                <form data-story-create-form style="display:flex;flex-direction:column;gap:10px;">
                    <textarea name="caption" rows="3" maxlength="300" placeholder="Nội dung story..." style="width:100%;padding:9px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;"></textarea>
                    <label style="font-size:12px;">Ảnh hoặc Video story (tối đa 30MB video):
                        <input type="file" name="media" accept="image/*,video/mp4,video/webm,video/ogg,video/quicktime" style="display:block;margin-top:4px;font-size:12px;">
                    </label>
                    <div data-story-create-msg style="font-size:12px;color:#f87171;min-height:16px;"></div>
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                        <button type="button" data-close-story-create style="padding:7px 13px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Hủy</button>
                        <button type="submit" style="padding:7px 15px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Đăng Story</button>
                    </div>
                </form>
            </div>
        `;

        const msgEl = modal.querySelector("[data-story-create-msg]");
        const closeFn = () => modal.remove();

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-close-story-create]")) closeFn();
        });

        modal.querySelector('input[name="media"]')?.addEventListener("change", e => {
            const file = e.target.files?.[0];
            tempImg = "";
            tempVid = "";
            if (!file) return;
            if (file.type.startsWith("video/")) {
                readVideoDataURL(file, 30 * 1024 * 1024, v => { tempVid = v; }, err => setMessage(msgEl, err));
            } else {
                readImageDataURL(file, 10 * 1024 * 1024, img => { tempImg = img; }, err => setMessage(msgEl, err));
            }
        });

        modal.querySelector("[data-story-create-form]")?.addEventListener("submit", async e => {
            e.preventDefault();
            const caption = String(modal.querySelector('textarea[name="caption"]')?.value || "").trim();
            await submitStory({ caption, image: tempImg, video: tempVid }, err => setMessage(msgEl, err), closeFn);
        });

        document.body.appendChild(modal);
    }

    async function submitStory({ caption = "", image = "", video = "" }, onError, onDone) {
        if (!currentUser) return;
        if (!caption && !image && !video) {
            onError?.("Hãy nhập chữ, chọn ảnh hoặc video cho story.");
            return;
        }
        try {
            const res = await requestJSON("/api/stories", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    caption,
                    text: caption,
                    image,
                    video
                })
            });
            if (res?.story && !socialStories.some(s => String(s.id) === String(res.story.id))) {
                socialStories.unshift(res.story);
                renderStoriesBar();
            }
            setMessage(storyFeedback, res?.message || "Đã đăng story 24h.");
            setMessage(document.getElementById("m4StoryInlineMsg"), res?.message || "Đã đăng story 24h.");
            onDone?.();
        } catch (error) {
            onError?.(error.message || "Không thể đăng story.");
            setMessage(storyFeedback, error.message || "Không thể đăng story.");
        }
    }

    function renderStoriesBar() {
        const container = getOrCreateStoriesContainer();
        if (!container) return;

        const nowMs = Date.now();
        socialStories = socialStories.filter(s => {
            const exp = Number(s.expiresAt || (Number(s.createdAt || nowMs) + 24 * 60 * 60 * 1000));
            return exp > nowMs;
        });

        const q = normalize(socialGlobalSearch?.value);
        const list = q
            ? socialStories.filter(s =>
                normalize(s.username).includes(q) ||
                normalize(s.caption || s.text).includes(q)
            )
            : socialStories;

        container.innerHTML = "";
        if (!list.length) {
            container.innerHTML = `<div style="font-size:12px;opacity:.7;padding:8px 0;">Chưa có story nào trong 24h qua.</div>`;
            return;
        }

        list.forEach(story => {
            const card = document.createElement("button");
            card.type = "button";
            card.style.cssText =
                "min-width:96px;max-width:110px;padding:8px;border-radius:10px;border:1.5px solid #5865f2;background:rgba(88,101,242,.12);color:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0;";

            card.innerHTML = `
                <div style="width:42px;height:42px;min-width:42px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);flex-shrink:0;">
                    ${renderAvatar(story.avatar, story.username)}
                </div>
                <strong style="font-size:12px;max-width:96px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:inline-flex;align-items:center;justify-content:center;">${renderUsernameWithBadge(story.username, story.verified)}</strong>
                <small style="font-size:10px;opacity:.75;">${story.video ? "Video" : story.image ? "Ảnh" : "Chữ"}</small>
            `;

            card.addEventListener("click", () => {
                ensureStoryViewerModal().openStory(story);
            });

            container.appendChild(card);
        });
    }

    async function loadStories() {
        if (!currentUser) return;
        try {
            const res = await requestJSON("/api/stories");
            socialStories = Array.isArray(res?.stories) ? res.stories : [];
            renderStoriesBar();
        } catch (error) {
            console.error("[STORIES]", error);
        }
    }

    storyMediaInput?.addEventListener("change", () => {
        const file = storyMediaInput.files?.[0];
        selectedStoryImage = "";
        selectedStoryVideo = "";
        if (!file) return;
        if (file.type.startsWith("video/")) {
            readVideoDataURL(file, 30 * 1024 * 1024, v => { selectedStoryVideo = v; }, err => setMessage(storyFeedback, err));
        } else {
            readImageDataURL(file, 10 * 1024 * 1024, img => { selectedStoryImage = img; }, err => setMessage(storyFeedback, err));
        }
    });

    publishStoryButton?.addEventListener("click", async () => {
        const caption = String(storyCaptionInput?.value || "").trim();
        await submitStory(
            { caption, image: selectedStoryImage, video: selectedStoryVideo },
            err => setMessage(storyFeedback, err),
            () => {
                if (storyCaptionInput) storyCaptionInput.value = "";
                if (storyMediaInput) storyMediaInput.value = "";
                selectedStoryImage = "";
                selectedStoryVideo = "";
            }
        );
    });

    /* =====================================================
       M4 SOCIAL - VIEW NAVIGATION HOOKS
    ===================================================== */

    document.querySelectorAll('[data-social-view="feed"]').forEach(button => {
        button.addEventListener("click", () => {
            loadSocialFeed();
            loadStories();
        });
    });

    document.querySelectorAll('[data-social-view="profile"]').forEach(button => {
        button.addEventListener("click", () => {
            refreshProfileFromServer();
            updateSocialProfile();
            loadSocialFeed();
        });
    });

    document.querySelectorAll('[data-social-view="friends"]').forEach(button => {
        button.addEventListener("click", () => {
            loadFriends();
            loadFriendRequests();
        });
    });

    document.querySelectorAll('[data-social-view="groups"]').forEach(button => {
        button.addEventListener("click", () => {
            closeGroupDetailPanel();
            loadGroupsData();
        });
    });

    /* =====================================================
       M4 SOCIAL GROUPS - EDIT GROUP PROFILE + ROLES + AVATAR STRIP + GROUP CHAT
    ===================================================== */

    function renderAvatarStripHTML(memberAvatars = [], maxShow = 8) {
        if (!Array.isArray(memberAvatars) || !memberAvatars.length) {
            return "";
        }
        const shown = memberAvatars.slice(0, maxShow);
        const extra = memberAvatars.length - shown.length;

        const items = shown.map(m => `
            <span
                data-profile-username="${escapeHTML(m.username || "")}"
                title="${escapeHTML(m.username || "")}"
                style="width:26px;height:26px;min-width:26px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:#374151;color:#fff;font-size:11px;font-weight:700;border:2px solid var(--panel, #1e1f22);margin-left:-6px;flex-shrink:0;cursor:pointer;"
            >
                ${renderAvatar(m.avatar, m.username)}
            </span>
        `).join("");

        const extraBadge = extra > 0
            ? `<span style="width:26px;height:26px;min-width:26px;aspect-ratio:1/1;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:rgba(88,101,242,.35);color:#fff;font-size:10px;font-weight:700;border:2px solid var(--panel, #1e1f22);margin-left:-6px;">+${extra}</span>`
            : "";

        return `<div style="display:inline-flex;align-items:center;padding-left:6px;">${items}${extraBadge}</div>`;
    }

    function ensureCreateGroupModal() {
        if (createGroupModalEl) return createGroupModalEl;

        const modal = document.createElement("div");
        modal.id = "m4CreateGroupModal";
        modal.className = "modal hidden";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:16px;";

        let tempGroupAvatar = "";

        modal.innerHTML = `
            <div style="width:100%;max-width:440px;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:20px;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.45);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                    <h3 style="margin:0;font-size:18px;">Tạo nhóm mới</h3>
                    <button type="button" data-close-group-create style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;">×</button>
                </div>
                <form data-group-create-form style="display:flex;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Tên nhóm *</label>
                        <input type="text" name="name" required maxlength="80" placeholder="Ví dụ: Cộng đồng M4" style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Quyền riêng tư</label>
                        <select name="privacy" style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:var(--panel, #1e1f22);color:inherit;box-sizing:border-box;">
                            <option value="public">Công khai (Public)</option>
                            <option value="private">Riêng tư (Private)</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Mô tả</label>
                        <textarea name="description" rows="3" maxlength="1000" placeholder="Mô tả ngắn về nhóm..." style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;resize:vertical;"></textarea>
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Ảnh đại diện nhóm (tùy chọn)</label>
                        <input type="file" name="avatarFile" accept="image/*" style="font-size:12px;">
                    </div>
                    <div data-group-create-msg style="font-size:13px;min-height:18px;color:#f87171;"></div>
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                        <button type="button" data-close-group-create style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Hủy</button>
                        <button type="submit" style="padding:8px 16px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Tạo nhóm</button>
                    </div>
                </form>
            </div>
        `;

        const form = modal.querySelector("[data-group-create-form]");
        const nameInput = form?.querySelector('input[name="name"]');
        const privacySelect = form?.querySelector('select[name="privacy"]');
        const descInput = form?.querySelector('textarea[name="description"]');
        const avatarFileInput = form?.querySelector('input[name="avatarFile"]');
        const msgBox = modal.querySelector("[data-group-create-msg]");

        const closeModal = () => {
            modal.classList.add("hidden");
            modal.style.display = "none";
            tempGroupAvatar = "";
            if (avatarFileInput) avatarFileInput.value = "";
            setMessage(msgBox, "");
        };

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-close-group-create]")) {
                closeModal();
            }
        });

        avatarFileInput?.addEventListener("change", () => {
            const file = avatarFileInput.files?.[0];
            if (!file) {
                tempGroupAvatar = "";
                return;
            }
            readImageDataURL(
                file,
                10 * 1024 * 1024,
                url => {
                    tempGroupAvatar = url;
                    setMessage(msgBox, "");
                },
                err => {
                    avatarFileInput.value = "";
                    tempGroupAvatar = "";
                    setMessage(msgBox, err);
                }
            );
        });

        form?.addEventListener("submit", async e => {
            e.preventDefault();
            const name = String(nameInput?.value || "").trim();
            const privacy = String(privacySelect?.value || "public");
            const description = String(descInput?.value || "").trim();
            const submitBtn = form.querySelector('button[type="submit"]');

            if (name.length < 2) {
                setMessage(msgBox, "Tên nhóm phải có ít nhất 2 ký tự.");
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "Đang tạo...";
            }
            setMessage(msgBox, "");

            try {
                await requestJSON("/api/groups", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name,
                        privacy,
                        description,
                        avatar: tempGroupAvatar
                    })
                });

                form.reset();
                closeModal();
                await loadGroupsData();
                showToast("Đã tạo nhóm thành công!", "success");
            } catch (error) {
                setMessage(msgBox, error.message || "Không thể tạo nhóm.");
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "Tạo nhóm";
                }
            }
        });

        modal.openModal = () => {
            modal.classList.remove("hidden");
            modal.style.display = "flex";
            setTimeout(() => nameInput?.focus(), 50);
        };

        document.body.appendChild(modal);
        createGroupModalEl = modal;
        return modal;
    }

    function ensureEditGroupModal() {
        if (editGroupModalEl) return editGroupModalEl;

        const modal = document.createElement("div");
        modal.id = "m4EditGroupModal";
        modal.className = "modal hidden";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:10010;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.7);padding:16px;";

        let editingGroup = null;
        let tempAvatar = "";
        let tempCover = "";

        modal.innerHTML = `
            <div style="width:100%;max-width:460px;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:20px;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.45);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                    <h3 style="margin:0;font-size:18px;">Chỉnh sửa hồ sơ nhóm</h3>
                    <button type="button" data-close-group-edit style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;">×</button>
                </div>
                <form data-group-edit-form style="display:flex;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Tên nhóm *</label>
                        <input type="text" name="name" required maxlength="80" style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Quyền riêng tư</label>
                        <select name="privacy" style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:var(--panel, #1e1f22);color:inherit;box-sizing:border-box;">
                            <option value="public">Công khai (Public)</option>
                            <option value="private">Riêng tư (Private)</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Mô tả nhóm</label>
                        <textarea name="description" rows="3" maxlength="1000" style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;resize:vertical;"></textarea>
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Ảnh đại diện nhóm mới (tùy chọn)</label>
                        <input type="file" name="avatarFile" accept="image/*" style="font-size:12px;">
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Ảnh bìa nhóm mới (tùy chọn)</label>
                        <input type="file" name="coverFile" accept="image/*" style="font-size:12px;">
                    </div>
                    <div data-group-edit-msg style="font-size:13px;min-height:18px;color:#f87171;"></div>
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                        <button type="button" data-close-group-edit style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Hủy</button>
                        <button type="submit" style="padding:8px 16px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Lưu thay đổi</button>
                    </div>
                </form>
            </div>
        `;

        const form = modal.querySelector("[data-group-edit-form]");
        const nameInput = form?.querySelector('input[name="name"]');
        const privacySelect = form?.querySelector('select[name="privacy"]');
        const descInput = form?.querySelector('textarea[name="description"]');
        const avatarInput = form?.querySelector('input[name="avatarFile"]');
        const coverInput = form?.querySelector('input[name="coverFile"]');
        const msgBox = modal.querySelector("[data-group-edit-msg]");

        const closeModal = () => {
            modal.classList.add("hidden");
            modal.style.display = "none";
            editingGroup = null;
            tempAvatar = "";
            tempCover = "";
            setMessage(msgBox, "");
        };

        modal.addEventListener("click", e => {
            if (e.target === modal || e.target.closest("[data-close-group-edit]")) {
                closeModal();
            }
        });

        avatarInput?.addEventListener("change", () => {
            const file = avatarInput.files?.[0];
            if (!file) return;
            readImageDataURL(
                file,
                10 * 1024 * 1024,
                url => {
                    tempAvatar = url;
                    setMessage(msgBox, "Đã chọn ảnh đại diện nhóm.");
                },
                err => {
                    avatarInput.value = "";
                    setMessage(msgBox, err);
                }
            );
        });

        coverInput?.addEventListener("change", () => {
            const file = coverInput.files?.[0];
            if (!file) return;
            readImageDataURL(
                file,
                10 * 1024 * 1024,
                url => {
                    tempCover = url;
                    setMessage(msgBox, "Đã chọn ảnh bìa nhóm.");
                },
                err => {
                    coverInput.value = "";
                    setMessage(msgBox, err);
                }
            );
        });

        form?.addEventListener("submit", async e => {
            e.preventDefault();
            if (!editingGroup?.id) return;

            const name = String(nameInput?.value || "").trim();
            const privacy = String(privacySelect?.value || "public");
            const description = String(descInput?.value || "").trim();
            const submitBtn = form.querySelector('button[type="submit"]');

            if (name.length < 2) {
                setMessage(msgBox, "Tên nhóm phải có ít nhất 2 ký tự.");
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "Đang lưu...";
            }
            setMessage(msgBox, "");

            try {
                const payload = { name, privacy, description };
                if (tempAvatar) payload.avatar = tempAvatar;
                if (tempCover) payload.cover = tempCover;

                let res;
                try {
                    res = await requestJSON(`/api/groups/${encodeURIComponent(editingGroup.id)}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(payload)
                    });
                } catch {
                    res = await requestJSON(`/api/groups/${encodeURIComponent(editingGroup.id)}/update`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(payload)
                    });
                }

                if (res?.group) {
                    const patch = g => String(g.id) === String(res.group.id) ? { ...g, ...res.group } : g;
                    allGroups = allGroups.map(patch);
                    myGroups = myGroups.map(patch);
                    renderGroupsLists();
                    if (activeGroup && String(activeGroup.id) === String(res.group.id)) {
                        activeGroup = { ...activeGroup, ...res.group };
                        renderGroupDetailView(activeGroup, activeGroupMembers);
                    }
                }

                closeModal();
                showToast("Đã cập nhật hồ sơ nhóm!", "success");
            } catch (error) {
                setMessage(msgBox, error.message || "Không thể cập nhật hồ sơ nhóm.");
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "Lưu thay đổi";
                }
            }
        });

        modal.openWithGroup = group => {
            editingGroup = group;
            tempAvatar = "";
            tempCover = "";
            if (nameInput) nameInput.value = group.name || "";
            if (privacySelect) privacySelect.value = group.privacy || "public";
            if (descInput) descInput.value = group.description || "";
            if (avatarInput) avatarInput.value = "";
            if (coverInput) coverInput.value = "";
            setMessage(msgBox, "");
            modal.classList.remove("hidden");
            modal.style.display = "flex";
        };

        document.body.appendChild(modal);
        editGroupModalEl = modal;
        return modal;
    }

    createGroupButton?.addEventListener("click", () => {
        if (!currentUser) {
            showToast("Bạn cần đăng nhập trước.", "error");
            return;
        }
        ensureCreateGroupModal().openModal();
    });

    function closeGroupDetailPanel() {
        if (activeGroupChatId && socket?.connected) {
            socket.emit("leave_group_chat", { groupId: activeGroupChatId });
        }
        activeGroup = null;
        activeGroupMembers = [];
        activeGroupMessages = [];
        activeGroupChatId = null;
        if (socialGroupDetail) {
            socialGroupDetail.hidden = true;
        }
        if (socialGroupHeader) socialGroupHeader.innerHTML = "";
        if (socialGroupMembers) socialGroupMembers.innerHTML = "";
        if (socialGroupPosts) socialGroupPosts.innerHTML = "";
    }

    function createGroupItemElement(group) {
        const card = document.createElement("div");
        card.className = "social-group-card";
        card.dataset.groupId = String(group.id || "");
        card.style.cssText =
            "border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;";

        const isOwner = Boolean(
            group.isOwner ||
            (currentUser && normalize(group.owner) === normalize(currentUser.username))
        );

        let actionHtml = "";
        if (isOwner) {
            actionHtml = `<button type="button" data-group-delete="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:none;background:#ef4444;color:#fff;cursor:pointer;">Xóa</button>`;
        } else if (group.isMember) {
            actionHtml = `<button type="button" data-group-leave="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer;">Rời nhóm</button>`;
        } else if (group.privacy !== "private") {
            actionHtml = `<button type="button" data-group-join="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Tham gia</button>`;
        }

        const avatarsStrip = renderAvatarStripHTML(group.memberAvatars || [], 6);

        card.innerHTML = `
            <div data-group-open="${escapeHTML(group.id)}" style="display:flex;gap:10px;align-items:center;min-width:0;flex:1;cursor:pointer;">
                <div style="width:42px;height:42px;min-width:42px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);flex-shrink:0;">
                    ${renderAvatar(group.avatar, group.name)}
                </div>
                <div style="min-width:0;">
                    <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(group.name)}</div>
                    <small style="opacity:.75;display:block;">
                        ${group.privacy === "private" ? "Riêng tư" : "Công khai"} · ${Number(group.memberCount || 0)} thành viên · Chủ: ${renderUsernameWithBadge(group.owner || "", group.ownerVerified)}
                    </small>
                    ${avatarsStrip ? `<div style="margin-top:4px;">${avatarsStrip}</div>` : ""}
                </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
                <button type="button" data-group-open="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Vào nhóm</button>
                ${actionHtml}
            </div>
        `;

        return card;
    }

    function renderGroupsLists() {
        if (!socialGroupsList) return;

        const q = normalize(socialGlobalSearch?.value);
        const mergedMap = new Map();
        [...myGroups, ...allGroups].forEach(g => {
            if (g?.id) mergedMap.set(String(g.id), g);
        });

        let list = Array.from(mergedMap.values());
        if (q) {
            list = list.filter(g =>
                normalize(g.name).includes(q) ||
                normalize(g.description).includes(q) ||
                normalize(g.owner).includes(q)
            );
        }

        socialGroupsList.innerHTML = "";
        if (!list.length) {
            socialGroupsList.innerHTML = `<div class="feed-placeholder">Chưa có nhóm nào. Hãy bấm "+ Tạo nhóm" để bắt đầu.</div>`;
            return;
        }

        list.forEach(group => {
            socialGroupsList.appendChild(createGroupItemElement(group));
        });
    }

    function renderGroupChatMessages() {
        const listEl = document.getElementById("m4GroupChatMessages");
        if (!listEl) return;

        if (!activeGroupMessages.length) {
            listEl.innerHTML = `<div style="opacity:.65;font-size:13px;text-align:center;padding:16px 0;">Chưa có tin nhắn nào trong nhóm. Hãy gửi lời chào!</div>`;
            return;
        }

        listEl.innerHTML = activeGroupMessages.map(msg => {
            const mine = isCurrentUser(msg.username);
            return `
                <div style="display:flex;gap:8px;align-items:flex-start;justify-content:${mine ? "flex-end" : "flex-start"};margin-bottom:8px;">
                    ${!mine ? `<div data-profile-username="${escapeHTML(msg.username)}" title="Xem hồ sơ ${escapeHTML(msg.username)}" style="width:28px;height:28px;min-width:28px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);flex-shrink:0;cursor:pointer;">${renderAvatar(msg.avatar, msg.username)}</div>` : ""}
                    <div style="max-width:78%;padding:8px 11px;border-radius:10px;background:${mine ? "#5865f2" : "rgba(255,255,255,.08)"};color:#fff;">
                        <div data-profile-username="${escapeHTML(msg.username)}" style="font-size:11px;opacity:.85;margin-bottom:2px;cursor:pointer;">${renderUsernameWithBadge(msg.username, msg.verified)} · ${escapeHTML(formatTime(msg.time))}</div>
                        ${msg.text ? `<div style="font-size:13px;white-space:pre-wrap;word-break:break-word;">${escapeHTML(msg.text)}</div>` : ""}
                        ${msg.image ? `<img src="${escapeHTML(msg.image)}" alt="Ảnh nhóm" style="max-width:220px;border-radius:8px;margin-top:6px;display:block;">` : ""}
                    </div>
                </div>
            `;
        }).join("");

        listEl.scrollTop = listEl.scrollHeight;
    }

    async function updateMemberGroupRole(groupId, targetUsername, newRole) {
        if (!groupId || !targetUsername || !newRole) return;
        try {
            const res = await requestJSON(
                `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(targetUsername)}/role`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ role: newRole })
                }
            );
            activeGroupMembers = activeGroupMembers.map(m =>
                normalize(m.username) === normalize(targetUsername)
                    ? { ...m, role: res?.role || newRole }
                    : m
            );
            if (activeGroup) {
                renderGroupDetailView(activeGroup, activeGroupMembers);
            }
            showToast(`Đã cập nhật quyền của ${targetUsername} thành ${GROUP_ROLE_LABELS[newRole] || newRole}.`, "success");
        } catch (err) {
            showToast(err.message || "Không thể cấp role cho thành viên.", "error");
            if (activeGroup) {
                renderGroupDetailView(activeGroup, activeGroupMembers);
            }
        }
    }

    function renderGroupDetailView(group, members = []) {
        if (!socialGroupDetail || !group) return;

        socialGroupDetail.hidden = false;

        const isOwner = Boolean(
            group.isOwner ||
            (currentUser && normalize(group.owner) === normalize(currentUser.username))
        );

        const myMemberRecord = members.find(m => isCurrentUser(m.username));
        const myRole = isOwner ? "owner" : (group.myRole || myMemberRecord?.role || "member");
        const canEditGroup = isOwner || myRole === "admin";

        let actionButtons = "";
        if (canEditGroup) {
            actionButtons += `<button type="button" data-group-edit="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:inherit;font-weight:600;cursor:pointer;">✏️ Chỉnh sửa nhóm</button>`;
        }
        if (isOwner) {
            actionButtons += `<button type="button" data-group-delete="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:none;background:#ef4444;color:#fff;cursor:pointer;">Xóa nhóm</button>`;
        } else if (group.isMember) {
            actionButtons += `<button type="button" data-group-leave="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer;">Rời nhóm</button>`;
        } else if (group.privacy !== "private") {
            actionButtons += `<button type="button" data-group-join="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Tham gia nhóm</button>`;
        }

        const avatarsStrip = renderAvatarStripHTML(group.memberAvatars || members, 12);
        const coverStyle = group.cover && isImageAvatar(group.cover)
            ? `height:110px;border-radius:8px;margin-bottom:10px;background:url("${group.cover.replace(/"/g, "")}") center/cover no-repeat;`
            : "";

        if (socialGroupHeader) {
            socialGroupHeader.innerHTML = `
                <div style="border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:14px;margin-top:14px;">
                    ${coverStyle ? `<div style="${coverStyle}"></div>` : ""}
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
                        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                            <div style="width:44px;height:44px;min-width:44px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);flex-shrink:0;">
                                ${renderAvatar(group.avatar, group.name)}
                            </div>
                            <strong style="font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(group.name)}</strong>
                        </div>
                        <button type="button" data-close-group-detail style="padding:5px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Đóng</button>
                    </div>
                    <p style="margin:0 0 10px;opacity:.85;">${escapeHTML(group.description || "Chưa có mô tả.")}</p>
                    <small style="display:block;opacity:.75;margin-bottom:8px;">
                        Chủ nhóm: <span data-profile-username="${escapeHTML(group.owner || "")}" style="cursor:pointer;text-decoration:underline;">${renderUsernameWithBadge(group.owner || "—", group.ownerVerified)}</span> · ${group.privacy === "private" ? "Riêng tư" : "Công khai"} · ${Number(group.memberCount || members.length || 0)} thành viên
                    </small>
                    ${avatarsStrip ? `<div style="margin-bottom:10px;">${avatarsStrip}</div>` : ""}
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">${actionButtons}</div>
                </div>
            `;
        }

        if (socialGroupMembers) {
            const rows = members.length
                ? members.map(m => {
                    const roleKey = m.role || "member";
                    const roleLabel = GROUP_ROLE_LABELS[roleKey] || roleKey;
                    const isMemberOwner = roleKey === "owner" || normalize(m.username) === normalize(group.owner);
                    const canAssignRole =
                        !isMemberOwner &&
                        !isCurrentUser(m.username) &&
                        (isOwner || (myRole === "admin" && roleKey !== "admin"));

                    const roleSelectorHTML = canAssignRole
                        ? `<select data-member-role-select data-group-id="${escapeHTML(group.id)}" data-username="${escapeHTML(m.username)}" style="padding:4px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:var(--panel, #1e1f22);color:inherit;font-size:12px;cursor:pointer;">
                            <option value="member" ${roleKey === "member" ? "selected" : ""}>Thành viên</option>
                            <option value="moderator" ${roleKey === "moderator" ? "selected" : ""}>Kiểm duyệt viên</option>
                            ${isOwner ? `<option value="admin" ${roleKey === "admin" ? "selected" : ""}>Quản trị viên</option>` : ""}
                        </select>`
                        : "";

                    return `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.08);flex-wrap:wrap;">
                            <span style="display:inline-flex;align-items:center;gap:8px;">
                                <span data-profile-username="${escapeHTML(m.username)}" title="Xem hồ sơ ${escapeHTML(m.username)}" style="width:28px;height:28px;min-width:28px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);flex-shrink:0;cursor:pointer;">${renderAvatar(m.avatar, m.username)}</span>
                                <strong data-profile-username="${escapeHTML(m.username)}" style="cursor:pointer;">${renderUsernameWithBadge(m.username, m.verified)}</strong>
                                <span style="font-size:11px;padding:2px 7px;border-radius:999px;background:${isMemberOwner ? "rgba(250,204,21,.2)" : roleKey === "admin" ? "rgba(88,101,242,.25)" : "rgba(255,255,255,.08)"};color:${isMemberOwner ? "#facc15" : "inherit"};">${escapeHTML(roleLabel)}</span>
                            </span>
                            <div style="display:flex;align-items:center;gap:8px;">
                                ${roleSelectorHTML}
                                <small style="opacity:.75;">${m.online ? "● Online" : "Offline"}</small>
                            </div>
                        </div>
                    `;
                }).join("")
                : `<div style="opacity:.7;">Chưa có thành viên.</div>`;

            socialGroupMembers.innerHTML = `
                <div style="border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;margin-top:10px;">
                    <div style="font-weight:600;margin-bottom:6px;">Thành viên (${members.length})</div>
                    ${rows}
                </div>
            `;

            socialGroupMembers.querySelectorAll("[data-member-role-select]").forEach(sel => {
                sel.addEventListener("change", () => {
                    updateMemberGroupRole(sel.dataset.groupId, sel.dataset.username, sel.value);
                });
            });
        }

        if (socialGroupPosts) {
            socialGroupPosts.innerHTML = `
                <div style="border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:12px;margin-top:12px;">
                    <div style="font-weight:700;margin-bottom:8px;">Chat chung nhóm</div>
                    <div id="m4GroupChatMessages" style="max-height:280px;overflow-y:auto;padding:8px;border-radius:8px;background:rgba(0,0,0,.2);margin-bottom:8px;"></div>
                    <div id="m4GroupChatTyping" style="font-size:12px;opacity:.75;min-height:16px;margin-bottom:6px;"></div>
                    ${group.isMember
                        ? `<form id="m4GroupChatForm" style="display:flex;gap:8px;">
                            <input id="m4GroupChatInput" type="text" maxlength="2000" placeholder="Nhập tin nhắn vào nhóm..." style="flex:1;padding:8px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.25);color:inherit;">
                            <button type="submit" style="padding:8px 14px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Gửi</button>
                        </form>`
                        : `<div style="font-size:12px;opacity:.75;">Tham gia nhóm để nhắn tin vào phòng chat chung.</div>`
                    }
                </div>
            `;

            renderGroupChatMessages();

            const chatForm = document.getElementById("m4GroupChatForm");
            const chatInput = document.getElementById("m4GroupChatInput");

            chatInput?.addEventListener("input", () => {
                if (!socket?.connected || !activeGroup?.id) return;
                socket.emit("group_typing", { groupId: activeGroup.id, stopped: false });
                clearTimeout(groupTypingTimer);
                groupTypingTimer = setTimeout(() => {
                    socket?.emit("group_typing", { groupId: activeGroup.id, stopped: true });
                }, 1200);
            });

            chatForm?.addEventListener("submit", e => {
                e.preventDefault();
                const text = String(chatInput?.value || "").trim();
                if (!text || !socket?.connected || !activeGroup?.id) return;

                socket.emit("group_message", {
                    id: createClientID(),
                    groupId: activeGroup.id,
                    text,
                    image: "",
                    time: Date.now()
                });
                if (chatInput) chatInput.value = "";
            });
        }
    }

    async function loadGroupsData() {
        if (!currentUser || groupsLoading) return;
        groupsLoading = true;

        try {
            const [publicRes, mineRes] = await Promise.all([
                requestJSON("/api/groups"),
                requestJSON("/api/my-groups")
            ]);

            allGroups = Array.isArray(publicRes.groups) ? publicRes.groups : [];
            myGroups = Array.isArray(mineRes.groups) ? mineRes.groups : [];
            renderGroupsLists();
        } catch (error) {
            console.error("[GROUPS]", error);
        } finally {
            groupsLoading = false;
        }
    }

    async function openGroupDetail(groupId) {
        if (!groupId) return;
        try {
            const [detailRes, membersRes, messagesRes] = await Promise.all([
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}`),
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}/members`).catch(() => ({ members: [] })),
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}/messages`).catch(() => ({ messages: [] }))
            ]);

            if (activeGroupChatId && activeGroupChatId !== groupId && socket?.connected) {
                socket.emit("leave_group_chat", { groupId: activeGroupChatId });
            }

            activeGroup = detailRes.group || null;
            activeGroupChatId = activeGroup ? String(activeGroup.id) : null;
            activeGroupMembers = Array.isArray(membersRes.members) ? membersRes.members : [];
            activeGroupMessages = Array.isArray(messagesRes.messages) ? messagesRes.messages : [];

            if (activeGroup) {
                renderGroupDetailView(activeGroup, activeGroupMembers);
                if (socket?.connected) {
                    socket.emit("join_group_chat", { groupId: activeGroup.id });
                }
            }
        } catch (error) {
            showToast(error.message || "Không thể mở chi tiết nhóm.", "error");
        }
    }

    async function joinGroupById(groupId) {
        if (!groupId) return;
        try {
            await requestJSON(`/api/groups/${encodeURIComponent(groupId)}/join`, {
                method: "POST"
            });
            await loadGroupsData();
            if (activeGroup && String(activeGroup.id) === String(groupId)) {
                await openGroupDetail(groupId);
            }
            showToast("Đã tham gia nhóm.", "success");
        } catch (error) {
            showToast(error.message || "Không thể tham gia nhóm.", "error");
        }
    }

    async function leaveGroupById(groupId) {
        if (!groupId) return;
        try {
            await requestJSON(`/api/groups/${encodeURIComponent(groupId)}/leave`, {
                method: "POST"
            });
            await loadGroupsData();
            if (activeGroup && String(activeGroup.id) === String(groupId)) {
                await openGroupDetail(groupId);
            }
            showToast("Đã rời nhóm.", "info");
        } catch (error) {
            showToast(error.message || "Không thể rời nhóm.", "error");
        }
    }

    async function deleteGroupById(groupId) {
        if (!groupId) return;
        if (!window.confirm("Bạn có chắc muốn xóa nhóm này không?")) return;

        try {
            await requestJSON(`/api/groups/${encodeURIComponent(groupId)}`, {
                method: "DELETE"
            });
            allGroups = allGroups.filter(g => String(g.id) !== String(groupId));
            myGroups = myGroups.filter(g => String(g.id) !== String(groupId));
            renderGroupsLists();
            if (activeGroup && String(activeGroup.id) === String(groupId)) {
                closeGroupDetailPanel();
            }
            showToast("Đã xóa nhóm.", "info");
        } catch (error) {
            showToast(error.message || "Không thể xóa nhóm.", "error");
        }
    }

    document.addEventListener("click", event => {
        if (event.target.closest("[data-close-group-detail]")) {
            event.preventDefault();
            closeGroupDetailPanel();
            return;
        }

        const editTrigger = event.target.closest("[data-group-edit]");
        if (editTrigger) {
            event.preventDefault();
            const gid = editTrigger.dataset.groupEdit;
            const targetGroup =
                (activeGroup && String(activeGroup.id) === String(gid) ? activeGroup : null) ||
                myGroups.find(g => String(g.id) === String(gid)) ||
                allGroups.find(g => String(g.id) === String(gid));
            if (targetGroup) {
                ensureEditGroupModal().openWithGroup(targetGroup);
            }
            return;
        }

        const openTrigger = event.target.closest("[data-group-open]");
        if (openTrigger) {
            event.preventDefault();
            openGroupDetail(openTrigger.dataset.groupOpen);
            return;
        }

        const joinTrigger = event.target.closest("[data-group-join]");
        if (joinTrigger) {
            event.preventDefault();
            joinGroupById(joinTrigger.dataset.groupJoin);
            return;
        }

        const leaveTrigger = event.target.closest("[data-group-leave]");
        if (leaveTrigger) {
            event.preventDefault();
            leaveGroupById(leaveTrigger.dataset.groupLeave);
            return;
        }

        const deleteTrigger = event.target.closest("[data-group-delete]");
        if (deleteTrigger) {
            event.preventDefault();
            deleteGroupById(deleteTrigger.dataset.groupDelete);
        }
    });

    /* =====================================================
       RESPONSIVE HELPERS
    ===================================================== */

    function isMobile() {
        return window.matchMedia("(max-width: 768px)").matches;
    }

    function rootElement() {
        return document.documentElement;
    }

    function bodyElement() {
        return document.body;
    }

    function addClass(element, className) {
        element?.classList.add(className);
    }

    function removeClass(element, className) {
        element?.classList.remove(className);
    }

    function toggleClass(element, className, state) {
        element?.classList.toggle(className, state);
    }

    const mobileMenuButton = document.querySelector(
        "#mobileMenuButton, #menuButton, .mobile-menu-button, .menu-button, [data-mobile-menu]"
    );

    const sidebar = document.querySelector(
        "#sidebar, .sidebar, .chat-sidebar, .left-sidebar"
    );

    const mobileBackButton = document.querySelector(
        "#mobileBackButton, #backButton, .mobile-back-button, .chat-back-button, [data-mobile-back]"
    );

    const chatMain = document.querySelector(
        "#chatMain, .chat-main, .main-chat, .chat-container"
    );

    function setMobileMenu(open) {
        if (!isMobile()) open = false;

        toggleClass(sidebar, "mobile-open", open);
        toggleClass(bodyElement(), "sidebar-open", open);
    }

    function openMobileChat() {
        if (!isMobile()) return;

        mobileChatOpen = true;

        addClass(bodyElement(), "mobile-chat-open");
        removeClass(sidebar, "mobile-open");
        removeClass(bodyElement(), "sidebar-open");
        addClass(chatMain, "mobile-active");
    }

    function closeMobileChat() {
        if (!isMobile()) return;

        mobileChatOpen = false;

        removeClass(bodyElement(), "mobile-chat-open");
        removeClass(chatMain, "mobile-active");

        setMobileMenu(false);

        currentChatUser = null;
        updateVoiceCallButtonState();

        if (channelName) channelName.textContent = "M4 CHAT";
        if (channelTopic) channelTopic.textContent = "Chọn một người để bắt đầu chat";
        if (privateUsername) privateUsername.textContent = "";
        if (typingBox) typingBox.textContent = "";

        clearMessages();

        if (welcome) welcome.style.display = "";

        document.querySelectorAll(".dm-user").forEach(element => {
            element.classList.remove("active");
        });
    }

    mobileMenuButton?.addEventListener("click", event => {
        event.preventDefault();

        if (!isMobile()) return;

        const open = !sidebar?.classList.contains("mobile-open");
        setMobileMenu(open);
    });

    mobileBackButton?.addEventListener("click", event => {
        event.preventDefault();
        closeMobileChat();
    });

    document.addEventListener("click", event => {
        if (!isMobile()) return;

        if (!sidebar || !sidebar.classList.contains("mobile-open")) return;

        const target = event.target;

        if (
            sidebar.contains(target) ||
            mobileMenuButton?.contains(target)
        ) return;

        setMobileMenu(false);
    });

    /* =====================================================
       MOBILE VIEWPORT
    ===================================================== */

    function updateMobileViewport() {
        if (!window.visualViewport) return;

        const viewport = window.visualViewport;

        rootElement().style.setProperty(
            "--m4-viewport-height",
            `${viewport.height}px`
        );

        if (isMobile() && messageInput) {
            requestAnimationFrame(() => {
                if (document.activeElement === messageInput) {
                    setTimeout(() => {
                        try {
                            messageInput.scrollIntoView({
                                block: "nearest",
                                inline: "nearest"
                            });
                        } catch {}
                    }, 50);
                }
            });
        }
    }

    window.visualViewport?.addEventListener("resize", updateMobileViewport);
    window.visualViewport?.addEventListener("scroll", updateMobileViewport);

    window.addEventListener("resize", () => {
        updateMobileViewport();

        if (!isMobile()) {
            removeClass(bodyElement(), "mobile-chat-open");
            removeClass(bodyElement(), "sidebar-open");
            removeClass(sidebar, "mobile-open");
            removeClass(chatMain, "mobile-active");
            mobileChatOpen = false;
        } else if (currentChatUser && mobileChatOpen) {
            addClass(bodyElement(), "mobile-chat-open");
            addClass(chatMain, "mobile-active");
        }
    });

    updateMobileViewport();

    /* =====================================================
       LOADING
    ===================================================== */

    function showLoadingState() {
        if (usernameText) usernameText.textContent = "Đang xác thực...";
        if (accountUsername) accountUsername.textContent = "Đang xác thực...";
        if (messageInput) messageInput.disabled = true;
        if (sendButton) sendButton.disabled = true;
    }

    function showLoggedOut() {
        if (usernameText) usernameText.textContent = "Chưa đăng nhập";
        if (accountUsername) accountUsername.textContent = "Chưa đăng nhập";
        if (messageInput) messageInput.disabled = true;
        if (sendButton) sendButton.disabled = true;

        if (socialPostText) socialPostText.disabled = true;
        if (socialPostMedia) socialPostMedia.disabled = true;
        if (publishPostButton) publishPostButton.disabled = true;

        clearM4SocialAccount();
    }

    /* =====================================================
       CURRENT USER UI
    ===================================================== */

    function updateCurrentUserUI() {
        if (!currentUser) return;

        const username = currentUser.username || "User";
        const avatar = avatarValue(currentUser);

        if (usernameText) {
            usernameText.innerHTML = renderUsernameWithBadge(username, currentUser.verified);
        }
        if (accountUsername) {
            accountUsername.innerHTML = renderUsernameWithBadge(username, currentUser.verified);
        }

        setAvatarElement(userAvatar, avatar, username);
        setAvatarElement(accountAvatar, avatar, username);
        setAvatarElement(settingsAvatar, avatar, username);

        syncM4SocialAccount();
    }

    /* =====================================================
       REQUEST JSON
    ===================================================== */

    async function requestJSON(url, options = {}) {
        const response = await fetch(url, {
            credentials: "include",
            ...options
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (!response.ok) {
            throw new Error(
                data.error ||
                data.message ||
                `HTTP ${response.status}`
            );
        }

        return data;
    }

    /* =====================================================
       AUTH
    ===================================================== */

    async function loadCurrentUser() {
        try {
            const data = await requestJSON("/api/me", {
                method: "GET"
            });

            if (
                !data ||
                !data.success ||
                !data.user ||
                !data.user.username
            ) {
                throw new Error("Bạn chưa đăng nhập.");
            }

            const rawServerAvatar = String(data.user.avatar || "").trim();
            const normUser = normalize(data.user.username);
            const avatarStorageKey = `m4_avatar_${normUser}`;
            const avatarDataStorageKey = `m4_avatar_data_${normUser}`;
            let localSavedAvatar = "";
            let localSavedDataAvatar = "";
            try {
                localSavedAvatar = String(localStorage.getItem(avatarStorageKey) || "").trim();
                localSavedDataAvatar = String(localStorage.getItem(avatarDataStorageKey) || "").trim();
            } catch {}

            const fallbackLocalAvatar = isImageAvatar(localSavedDataAvatar)
                ? localSavedDataAvatar
                : (isImageAvatar(localSavedAvatar) ? localSavedAvatar : "");

            const resolvedAvatar = isImageAvatar(rawServerAvatar)
                ? rawServerAvatar
                : (fallbackLocalAvatar || getInitial(data.user.username));

            currentUser = {
                username: String(data.user.username),
                avatar: resolvedAvatar,
                bio: data.user.bio || "",
                cover: data.user.cover || "",
                friendCount: Number(data.user.friendCount ?? 0),
                verified: Boolean(data.user.verified),
                badges: Array.isArray(data.user.badges) ? data.user.badges : [],
                language: data.user.language || localStorage.getItem("m4_lang") || "vi"
            };

            const restoreAvatarToServer = dataToRestore => {
                if (!isImageAvatar(dataToRestore)) return;
                requestJSON("/api/avatar", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ avatar: dataToRestore })
                }).then(syncRes => {
                    const synced = syncRes?.avatar || syncRes?.user?.avatar;
                    if (synced && currentUser) {
                        currentUser.avatar = synced;
                        avatarCache.set(normalize(currentUser.username), synced);
                        try { localStorage.setItem(avatarStorageKey, synced); } catch {}
                        updateCurrentUserUI();
                    }
                }).catch(() => {});
            };

            if (isImageAvatar(resolvedAvatar)) {
                avatarCache.set(normUser, resolvedAvatar);
                try {
                    localStorage.setItem(avatarStorageKey, resolvedAvatar);
                    if (resolvedAvatar.startsWith("data:image/")) {
                        localStorage.setItem(avatarDataStorageKey, resolvedAvatar);
                    }
                } catch {}
                if (!isImageAvatar(rawServerAvatar) && fallbackLocalAvatar) {
                    restoreAvatarToServer(fallbackLocalAvatar);
                } else if (rawServerAvatar.startsWith("/api/avatar/")) {
                    fetch(resolveAvatarUrl(rawServerAvatar), { method: "HEAD", cache: "no-store" })
                        .then(headRes => {
                            if (!headRes.ok && fallbackLocalAvatar && currentUser) {
                                currentUser.avatar = fallbackLocalAvatar;
                                avatarCache.set(normUser, fallbackLocalAvatar);
                                updateCurrentUserUI();
                                restoreAvatarToServer(fallbackLocalAvatar);
                            }
                        })
                        .catch(() => {});
                }
            }
            if (currentUser.language && window.M4_I18N && window.M4_I18N.getLanguage() !== currentUser.language) {
                window.M4_I18N.setLanguage(currentUser.language, false);
            }
            setUserVerifiedState(currentUser.username, currentUser.verified);

            updateCurrentUserUI();

            if (socialPostText) socialPostText.disabled = false;
            if (socialPostMedia) socialPostMedia.disabled = false;
            if (publishPostButton) publishPostButton.disabled = false;

            return true;

        } catch (error) {
            console.error("[AUTH]", error);

            showLoggedOut();

            setTimeout(() => {
                window.location.replace("/login.html");
            }, 500);

            return false;
        }
    }

    /* =====================================================
       SOCKET
    ===================================================== */

    function connectSocket() {
        if (!currentUser) return;

        if (typeof io !== "function") {
            console.error("[SOCKET] Socket.IO chưa được tải.");
            return;
        }

        if (socket) {
            try {
                socket.disconnect();
            } catch {}
            socket = null;
        }

        socket = io({
            transports: ["websocket", "polling"],
            withCredentials: true
        });

        socket.on("connect", () => {
            console.log("[SOCKET] Connected:", socket.id);

            socket.emit("user_online", {
                username: currentUser.username,
                avatar: currentUser.avatar
            });

            if (activeGroup?.id) {
                socket.emit("join_group_chat", { groupId: activeGroup.id });
            }

            loadFriends();
            loadFriendRequests();
            loadSocialFeed();
            loadStories();
            loadGroupsData();
            refreshProfileFromServer();

            if (currentChatUser) requestHistory();
        });

        socket.on("connect_error", error => {
            console.error("[SOCKET] Connection error:", error);
        });

        socket.on("disconnect", reason => {
            console.log("[SOCKET] Disconnected:", reason);
        });

        socket.on("language_updated", data => {
            if (data?.language && currentUser) {
                currentUser.language = data.language;
                if (window.M4_I18N && window.M4_I18N.getLanguage() !== data.language) {
                    window.M4_I18N.setLanguage(data.language, false);
                }
            }
        });

        socket.on("current_user", user => {
            if (!user) return;

            const preservedAvatar =
                !isImageAvatar(user.avatar) && isImageAvatar(currentUser?.avatar)
                    ? currentUser.avatar
                    : user.avatar;

            currentUser = {
                ...currentUser,
                ...user,
                avatar: preservedAvatar
            };
            if (user.language && window.M4_I18N && window.M4_I18N.getLanguage() !== user.language) {
                window.M4_I18N.setLanguage(user.language, false);
            }
            if (Array.isArray(currentUser.badges)) { setUserBadgesState(currentUser.username, currentUser.badges, currentUser.verified); } else if (typeof currentUser.verified === "boolean") { setUserVerifiedState(currentUser.username, currentUser.verified); }

            updateCurrentUserUI();
        });

        socket.on("user_badges_updated", data => {
            if (!data?.username) return;
            const targetName = String(data.username);
            const badges = normalizeBadgesArray(data.badges, data.verified);
            const verified = badges.includes("verified");

            setUserBadgesState(targetName, badges, verified);

            if (currentUser && normalize(currentUser.username) === normalize(targetName)) {
                currentUser.badges = badges;
                currentUser.verified = verified;
            }

            if (currentChatUser && normalize(currentChatUser.username) === normalize(targetName)) {
                currentChatUser.badges = badges;
                currentChatUser.verified = verified;
            }

            friends = friends.map(f =>
                normalize(f.username) === normalize(targetName)
                    ? { ...f, badges, verified }
                    : f
            );

            socialPosts = socialPosts.map(p => ({
                ...p,
                badges: normalize(p.username) === normalize(targetName) ? badges : p.badges,
                verified: normalize(p.username) === normalize(targetName) ? verified : p.verified,
                comments: Array.isArray(p.comments)
                    ? p.comments.map(c =>
                        normalize(c.username) === normalize(targetName)
                            ? { ...c, badges, verified }
                            : c
                    )
                    : p.comments
            }));

            refreshAllVisibleVerifiedBadges();
        });

        socket.on("user_verified", data => {
            if (!data?.username) return;
            const targetName = String(data.username);
            const verified = Boolean(data.verified);

            if (Array.isArray(data.badges)) {
                setUserBadgesState(targetName, data.badges, verified);
            } else {
                setUserVerifiedState(targetName, verified);
            }

            if (currentUser && normalize(currentUser.username) === normalize(targetName)) {
                currentUser.verified = verified;
            }

            if (currentChatUser && normalize(currentChatUser.username) === normalize(targetName)) {
                currentChatUser.verified = verified;
            }

            friends = friends.map(f =>
                normalize(f.username) === normalize(targetName)
                    ? { ...f, verified }
                    : f
            );

            socialPosts = socialPosts.map(p => ({
                ...p,
                verified: normalize(p.username) === normalize(targetName) ? verified : p.verified,
                comments: Array.isArray(p.comments)
                    ? p.comments.map(c =>
                        normalize(c.username) === normalize(targetName)
                            ? { ...c, verified }
                            : c
                    )
                    : []
            }));

            profileReposts = profileReposts.map(p =>
                normalize(p.username) === normalize(targetName) ? { ...p, verified } : p
            );

            profileLikedVideos = profileLikedVideos.map(p =>
                normalize(p.username) === normalize(targetName) ? { ...p, verified } : p
            );

            socialStories = socialStories.map(s =>
                normalize(s.username) === normalize(targetName)
                    ? { ...s, verified }
                    : s
            );

            activeGroupMembers = activeGroupMembers.map(m =>
                normalize(m.username) === normalize(targetName)
                    ? { ...m, verified }
                    : m
            );

            refreshAllVisibleVerifiedBadges();

            if (inspectedProfileUsername && normalize(inspectedProfileUsername) === normalize(targetName)) {
                openUserProfileModal(targetName);
            }
        });

        /* SOCIAL, REACTION, COMMENT, REPOST & STORY EVENTS */

        socket.on("new_post", post => {
            if (!post || !post.id) return;

            const exists = socialPosts.some(
                item => String(item.id) === String(post.id)
            );

            if (!exists) {
                post.mine = normalize(post.username) ===
                    normalize(currentUser?.username);

                socialPosts.unshift(post);
                renderSocialFeed();
                renderOwnProfilePosts();
            }
        });

        socket.on("post_deleted", data => {
            if (!data?.id) return;

            socialPosts = socialPosts.filter(
                post => String(post.id) !== String(data.id)
            );
            profileReposts = profileReposts.filter(
                post => String(post.id) !== String(data.id)
            );
            profileLikedVideos = profileLikedVideos.filter(
                post => String(post.id) !== String(data.id)
            );

            renderSocialFeed();
            renderOwnProfilePosts();
        });

        socket.on("post_reacted", data => {
            if (!data?.postId) return;
            applyPostReactionUpdate(data, false);
        });

        socket.on("post_commented", comment => {
            if (!comment?.postId || !comment?.id) return;
            const postId = String(comment.postId);

            const attachComment = post => {
                if (String(post.id) !== postId) return post;
                const existing = Array.isArray(post.comments) ? post.comments : [];
                if (existing.some(c => String(c.id) === String(comment.id))) return post;
                return {
                    ...post,
                    comments: [
                        ...existing,
                        {
                            ...comment,
                            mine: isCurrentUser(comment.username)
                        }
                    ]
                };
            };

            socialPosts = socialPosts.map(attachComment);
            profileReposts = profileReposts.map(attachComment);
            profileLikedVideos = profileLikedVideos.map(attachComment);

            document.querySelectorAll(`.social-post-card[data-post-id="${CSS.escape(postId)}"]`).forEach(card => {
                const updatedPost = socialPosts.find(p => String(p.id) === postId);
                if (!updatedPost) return;
                const listEl = card.querySelector("[data-comments-list]");
                if (listEl) renderCommentsTree(updatedPost, listEl);
                const countEl = card.querySelector("[data-comment-count]");
                if (countEl) countEl.textContent = `${updatedPost.comments.length} bình luận`;
            });
        });

        socket.on("post_comment_deleted", data => {
            if (!data?.postId || !data?.commentId) return;
            const postId = String(data.postId);
            const commentId = String(data.commentId);

            const removeComment = post => {
                if (String(post.id) !== postId) return post;
                return {
                    ...post,
                    comments: (post.comments || []).filter(c => String(c.id) !== commentId)
                };
            };

            socialPosts = socialPosts.map(removeComment);
            profileReposts = profileReposts.map(removeComment);
            profileLikedVideos = profileLikedVideos.map(removeComment);

            document.querySelectorAll(`.social-post-card[data-post-id="${CSS.escape(postId)}"]`).forEach(card => {
                const updatedPost = socialPosts.find(p => String(p.id) === postId);
                if (!updatedPost) return;
                const listEl = card.querySelector("[data-comments-list]");
                if (listEl) renderCommentsTree(updatedPost, listEl);
                const countEl = card.querySelector("[data-comment-count]");
                if (countEl) countEl.textContent = `${updatedPost.comments.length} bình luận`;
            });
        });

        socket.on("post_reposted", data => {
            if (!data?.postId) return;
            const postId = String(data.postId);
            const count = Number(data.repostsCount);
            if (!Number.isFinite(count)) return;

            const patch = p => String(p.id) === postId ? { ...p, repostsCount: count } : p;
            socialPosts = socialPosts.map(patch);
            profileReposts = profileReposts.map(patch);
            profileLikedVideos = profileLikedVideos.map(patch);

            document.querySelectorAll(`.social-post-card[data-post-id="${CSS.escape(postId)}"]`).forEach(card => {
                const countEl = card.querySelector("[data-repost-count]");
                if (countEl) countEl.textContent = `${count} đăng lại`;
            });
        });

        socket.on("new_story", story => {
            if (!story || !story.id) return;
            const exists = socialStories.some(s => String(s.id) === String(story.id));
            if (!exists) {
                socialStories.unshift({
                    ...story,
                    mine: isCurrentUser(story.username)
                });
                renderStoriesBar();
            }
        });

        socket.on("story_deleted", data => {
            if (!data?.id) return;
            socialStories = socialStories.filter(s => String(s.id) !== String(data.id));
            renderStoriesBar();
        });

        socket.on("story_liked", data => {
            if (!data?.storyId) return;
            socialStories = socialStories.map(s =>
                String(s.id) === String(data.storyId)
                    ? {
                        ...s,
                        likesCount: Number(data.likesCount) || 0,
                        ...(isCurrentUser(data.byUser) ? { liked: !!data.liked } : {})
                    }
                    : s
            );
            renderStoriesBar();
        });

        socket.on("post_shared_to_story", data => {
            if (!data?.postId) return;
            const count = Number(data.sharesToStoryCount);
            if (!Number.isFinite(count)) return;
            socialPosts = socialPosts.map(p =>
                String(p.id) === String(data.postId) ? { ...p, sharesToStoryCount: count } : p
            );
        });

        socket.on("account_banned", data => {
            showToast(data?.message || "Tài khoản của bạn đã bị khóa.", "error");
            setTimeout(() => {
                window.location.replace("/ban");
            }, 900);
        });

        socket.on("profile_updated", data => {
            if (!data || !data.username) return;

            if (data.avatar !== undefined) {
                updateUserAvatar(data.username, data.avatar);
            }

            if (currentUser && normalize(currentUser.username) === normalize(data.username)) {
                const nextAvatar = data.avatar !== undefined
                    ? (data.avatar || getInitial(currentUser.username))
                    : currentUser.avatar;
                currentUser = {
                    ...currentUser,
                    avatar: nextAvatar,
                    bio: data.bio !== undefined ? data.bio : currentUser.bio,
                    cover: data.cover !== undefined ? data.cover : currentUser.cover
                };
                try {
                    const key = `m4_avatar_${normalize(currentUser.username)}`;
                    if (isImageAvatar(nextAvatar)) localStorage.setItem(key, nextAvatar);
                    else localStorage.removeItem(key);
                } catch {}
                updateCurrentUserUI();
            }

            if (currentChatUser && normalize(currentChatUser.username) === normalize(data.username)) {
                currentChatUser = {
                    ...currentChatUser,
                    avatar: data.avatar || currentChatUser.avatar
                };
                updateChatHeader();
                updateProfile();
            }
        });

        /* GROUP & GROUP CHAT EVENTS */

        socket.on("group_created", group => {
            if (!group || !group.id) return;
            if (group.privacy === "private" && !group.isMember) return;

            if (!allGroups.some(g => String(g.id) === String(group.id))) {
                allGroups.unshift(group);
            }
            if (group.isMember && !myGroups.some(g => String(g.id) === String(group.id))) {
                myGroups.unshift(group);
            }
            renderGroupsLists();
        });

        socket.on("group_updated", group => {
            if (!group || !group.id) return;
            const patch = g => String(g.id) === String(group.id) ? { ...g, ...group } : g;
            allGroups = allGroups.map(patch);
            myGroups = myGroups.map(patch);
            renderGroupsLists();

            if (activeGroup && String(activeGroup.id) === String(group.id)) {
                activeGroup = { ...activeGroup, ...group };
                renderGroupDetailView(activeGroup, activeGroupMembers);
            }
        });

        socket.on("group_member_role_updated", data => {
            if (!data?.groupId || !data?.username) return;
            if (activeGroup && String(activeGroup.id) === String(data.groupId)) {
                activeGroupMembers = activeGroupMembers.map(m =>
                    normalize(m.username) === normalize(data.username)
                        ? { ...m, role: data.role }
                        : m
                );
                if (isCurrentUser(data.username)) {
                    activeGroup.myRole = data.role;
                }
                renderGroupDetailView(activeGroup, activeGroupMembers);
            }
        });

        socket.on("group_member_joined", data => {
            if (!data?.groupId) return;
            const count = Number(data.memberCount);
            const avatars = Array.isArray(data.memberAvatars) ? data.memberAvatars : undefined;

            const patch = g => String(g.id) === String(data.groupId)
                ? {
                    ...g,
                    ...(Number.isFinite(count) ? { memberCount: count } : {}),
                    ...(avatars ? { memberAvatars: avatars } : {})
                }
                : g;

            allGroups = allGroups.map(patch);
            myGroups = myGroups.map(patch);
            renderGroupsLists();

            if (activeGroup && String(activeGroup.id) === String(data.groupId)) {
                openGroupDetail(data.groupId);
            }
        });

        socket.on("group_member_left", data => {
            if (!data?.groupId) return;
            const count = Number(data.memberCount);
            const avatars = Array.isArray(data.memberAvatars) ? data.memberAvatars : undefined;

            const patch = g => String(g.id) === String(data.groupId)
                ? {
                    ...g,
                    ...(Number.isFinite(count) ? { memberCount: count } : {}),
                    ...(avatars ? { memberAvatars: avatars } : {})
                }
                : g;

            allGroups = allGroups.map(patch);
            myGroups = myGroups.map(patch);
            renderGroupsLists();

            if (activeGroup && String(activeGroup.id) === String(data.groupId)) {
                openGroupDetail(data.groupId);
            }
        });

        socket.on("group_deleted", data => {
            if (!data?.id) return;
            allGroups = allGroups.filter(g => String(g.id) !== String(data.id));
            myGroups = myGroups.filter(g => String(g.id) !== String(data.id));
            renderGroupsLists();
            if (activeGroup && String(activeGroup.id) === String(data.id)) {
                closeGroupDetailPanel();
            }
        });

        socket.on("group_chat_joined", data => {
            if (!data?.groupId || !activeGroup || String(data.groupId) !== String(activeGroup.id)) return;
            if (Array.isArray(data.messages)) {
                activeGroupMessages = data.messages;
                renderGroupChatMessages();
            }
        });

        socket.on("group_message", msg => {
            if (!msg?.groupId || !activeGroup || String(msg.groupId) !== String(activeGroup.id)) return;
            if (msg.id && activeGroupMessages.some(m => String(m.id) === String(msg.id))) return;
            activeGroupMessages.push(msg);
            renderGroupChatMessages();
            if (!isCurrentUser(msg.username)) playMessageSound();
        });

        socket.on("group_typing", data => {
            if (!data?.groupId || !activeGroup || String(data.groupId) !== String(activeGroup.id)) return;
            if (isCurrentUser(data.username)) return;
            const el = document.getElementById("m4GroupChatTyping");
            if (el) {
                el.textContent = data.stopped ? "" : `${data.username} đang nhập...`;
            }
        });

        /* PRIVATE MESSAGE */

        socket.on("private_message", message => {
            if (!message || !currentUser || !currentChatUser) return;

            const sender = message.username || message.from || "";
            const receiver = message.to || "";

            const senderIsCurrentChat =
                normalize(sender) === normalize(currentChatUser.username);

            const messageIsMine =
                normalize(sender) === normalize(currentUser.username);

            const receiverIsCurrentChat =
                normalize(receiver) === normalize(currentChatUser.username);

            const belongsToCurrentChat =
                senderIsCurrentChat ||
                (messageIsMine && receiverIsCurrentChat);

            if (!belongsToCurrentChat) return;

            appendMessage(message);
            scrollMessages();

            if (!messageIsMine) playMessageSound();
        });

        /* MESSAGE SAVED */

        socket.on("message_saved", data => {
            if (!data?.message || !currentUser || !currentChatUser) return;

            const message = data.message;
            const sender = message.username || message.from || "";
            const receiver = message.to || data.to || "";

            const mine =
                normalize(sender) === normalize(currentUser.username);

            const incoming =
                normalize(sender) === normalize(currentChatUser.username);

            const outgoingToCurrent =
                mine && normalize(receiver) === normalize(currentChatUser.username);

            if (!incoming && !outgoingToCurrent) return;

            const id = String(message.id || "");

            if (id && messages) {
                const existing = messages.querySelector(
                    `[data-message-id="${CSS.escape(id)}"]`
                );

                if (existing) return;
            }

            appendMessage(message);
            scrollMessages();
        });

        /* HISTORY */

        socket.on("message_history", data => {
            if (!data) return;

            if (
                !currentChatUser ||
                normalize(data.username) !== normalize(currentChatUser.username)
            ) return;

            renderHistory(
                Array.isArray(data.messages) ? data.messages : []
            );
        });

        socket.on("message_error", data => {
            showToast(data?.error || "Không thể gửi tin nhắn.", "error");
        });

        /* TYPING */

        socket.on("typing", data => {
            if (!data || !typingBox || !currentChatUser) return;

            if (
                normalize(data.username) !==
                normalize(currentChatUser.username)
            ) return;

            typingBox.textContent = data.stopped
                ? ""
                : `${data.username} đang nhập...`;
        });

        /* USER STATUS */

        socket.on("user_status", data => {
            if (!data) return;

            updatePresence(data.username, data.online);

            friends = friends.map(f =>
                normalize(f.username) === normalize(data.username)
                    ? { ...f, online: !!data.online }
                    : f
            );

            if (
                currentChatUser &&
                normalize(currentChatUser.username) === normalize(data.username)
            ) {
                currentChatUser.online = !!data.online;
                updateChatHeader();
                updateProfile();
            }

            if (
                voiceCallState.status !== "idle" &&
                normalize(voiceCallState.peerUsername) === normalize(data.username) &&
                !data.online
            ) {
                showToast(`${data.username} đã ngoại tuyến.`, "info");
                endVoiceCall("offline", false);
            }

            renderFriends();
            renderSocialFriendsList();
        });

        /* FRIEND REQUEST */

        socket.on("friend_request", data => {
            loadFriendRequests();
            playMessageSound();
            if (data?.username) {
                showToast(`${data.username} đã gửi lời mời kết bạn!`, "info");
            }
        });

        socket.on("friend_request_sent", data => {
            setMessage(friendMessage, data?.message || "Đã gửi lời mời.");

            if (friendUsername) friendUsername.value = "";

            loadFriendRequests();
        });

        socket.on("friend_request_error", data => {
            setMessage(friendMessage, data?.error || "Không thể gửi lời mời.");
        });

        socket.on("friend_request_accepted", data => {
            if (typeof data?.friendCount === "number" && currentUser) {
                currentUser.friendCount = data.friendCount;
            }
            loadFriends();
            loadFriendRequests();
            updateSocialProfile();
            setMessage(friendMessage, "Đã trở thành bạn bè.");
        });

        socket.on("friend_request_rejected", () => {
            loadFriendRequests();
        });

        socket.on("friend_removed", data => {
            if (typeof data?.friendCount === "number" && currentUser) {
                currentUser.friendCount = data.friendCount;
            }
            loadFriends();
            updateSocialProfile();
        });

        /* USER AVATAR */

        socket.on("user_avatar", data => {
            if (!data) return;

            updateUserAvatar(data.username, data.avatar);

            if (
                currentChatUser &&
                normalize(currentChatUser.username) === normalize(data.username)
            ) {
                currentChatUser.avatar = data.avatar;
                updateChatHeader();
                updateProfile();
            }

            if (
                currentUser &&
                normalize(currentUser.username) === normalize(data.username)
            ) {
                currentUser.avatar = data.avatar || getInitial(currentUser.username);
                try {
                    const key = `m4_avatar_${normalize(currentUser.username)}`;
                    if (isImageAvatar(currentUser.avatar)) localStorage.setItem(key, currentUser.avatar);
                    else localStorage.removeItem(key);
                } catch {}
                updateCurrentUserUI();
            }
        });

        /* USERNAME CHANGED */

        socket.on("username_changed", data => {
            if (!data || !data.username) return;

            const oldUsername = data.oldUsername || currentUser.username;

            currentUser.username = data.username;
            if (data.avatar) {
                currentUser.avatar = data.avatar;
            }
            if (isImageAvatar(currentUser.avatar)) {
                avatarCache.set(normalize(currentUser.username), currentUser.avatar);
                try {
                    localStorage.removeItem(`m4_avatar_${normalize(oldUsername)}`);
                    localStorage.setItem(`m4_avatar_${normalize(currentUser.username)}`, currentUser.avatar);
                } catch {}
            }

            updateCurrentUserUI();

            if (
                currentChatUser &&
                normalize(currentChatUser.username) === normalize(oldUsername)
            ) {
                currentChatUser.username = data.username;
                updateChatHeader();
                updateProfile();
            }

            loadFriends();
            loadFriendRequests();
            loadGroupsData();

            setMessage(usernameMessage, "Đổi username thành công.");
        });

        socket.on("username_change_error", data => {
            setMessage(usernameMessage, data?.error || "Không thể đổi username.");
        });

        /* AVATAR UPDATED */

        socket.on("avatar_updated", data => {
            if (!data || !currentUser) return;

            if (data.avatar) {
                currentUser.avatar = data.avatar;
                try {
                    const key = `m4_avatar_${normalize(currentUser.username)}`;
                    if (isImageAvatar(data.avatar)) localStorage.setItem(key, data.avatar);
                    else localStorage.removeItem(key);
                } catch {}
            }

            updateCurrentUserUI();
            updateUserAvatar(currentUser.username, currentUser.avatar);
        });

        socket.on("avatar_error", data => {
            showToast(data?.message || data?.error || "Không thể đổi avatar.", "error");
        });

        /* VOICE CALL SIGNALING & NOTIFICATIONS (SYNCED WITH SERVER.JS) */

        socket.on("call_notification", data => {
            if (!data?.from) return;
            if (data.status === "missed") {
                showToast(`📞 Cuộc gọi nhỡ từ ${data.from}`, "warning");
                showDesktopCallNotification("Cuộc gọi nhỡ - M4 Chat", `Bạn có cuộc gọi nhỡ từ ${data.from}`);
                playMessageSound();
            }
        });

        socket.on("pending_call_notifications", data => {
            const list = Array.isArray(data?.notifications) ? data.notifications : [];
            if (!list.length) return;
            const latest = list[0];
            showToast(
                list.length === 1
                    ? `📞 Bạn có 1 cuộc gọi nhỡ từ ${latest.from}`
                    : `📞 Bạn có ${list.length} cuộc gọi nhỡ (gần nhất từ ${latest.from})`,
                "warning"
            );
            requestJSON("/api/call-notifications/read", { method: "POST" }).catch(() => {});
        });

        socket.on("voice_call_ringing", data => {
            if (data?.callId && !voiceCallState.callId) {
                voiceCallState.callId = data.callId;
            }
            if (voiceCallState.status === "outgoing") {
                const statusEl = document.getElementById("m4CallStatus");
                if (statusEl) statusEl.textContent = "Đang đổ chuông...";
            }
        });

        socket.on("voice_call_busy", data => {
            showToast(data?.message || "Người dùng đang trong cuộc gọi khác.", "warning");
            if (voiceCallState.status !== "idle") {
                endVoiceCall("busy", false);
            }
        });

        socket.on("voice_call_handled", data => {
            if (voiceCallState.status === "incoming") {
                if (!data?.callId || !voiceCallState.callId || data.callId === voiceCallState.callId) {
                    endVoiceCall("handled", false);
                }
            }
        });

        socket.on("voice_call_offer", data => {
            if (!data?.from || !data?.offer) return;

            if (voiceCallState.status !== "idle") {
                socket.emit("voice_call_end", {
                    callId: data.callId || "",
                    to: data.from,
                    reason: "busy"
                });
                return;
            }

            if (data.fromAvatar) {
                avatarCache.set(normalize(data.from), data.fromAvatar);
            }

            voiceCallState.callId = data.callId || "";
            voiceCallState.status = "incoming";
            voiceCallState.peerUsername = data.from;
            voiceCallState.peerAvatar = data.fromAvatar || avatarCache.get(normalize(data.from)) || getInitial(data.from);
            voiceCallState.pendingOffer = data.offer;
            voiceCallState.pendingCandidates = [];
            voiceCallState.muted = false;
            voiceCallState.speakerMuted = false;

            renderVoiceCallModal();
            startVoiceRingtone("incoming");
            showToast(`📞 ${data.from} đang gọi cho bạn...`, "info");
            if (document.hidden) {
                showDesktopCallNotification("Cuộc gọi đến - M4 Chat", `${data.from} đang gọi thoại cho bạn`);
            }
            socket.emit("voice_call_ringing", {
                callId: voiceCallState.callId,
                to: data.from,
                callType: data.callType || "audio"
            });
        });

        socket.on("voice_call_answer", async data => {
            if (!data?.from || !data?.answer) return;
            if (
                voiceCallState.status !== "outgoing" ||
                normalize(data.from) !== normalize(voiceCallState.peerUsername) ||
                !voiceCallState.pc
            ) {
                return;
            }

            try {
                stopVoiceRingtone();
                if (voiceCallState.noAnswerTimeout) {
                    clearTimeout(voiceCallState.noAnswerTimeout);
                    voiceCallState.noAnswerTimeout = null;
                }

                await voiceCallState.pc.setRemoteDescription(
                    new RTCSessionDescription(data.answer)
                );
                await flushPendingVoiceIceCandidates();

                voiceCallState.status = "connected";
                startVoiceCallTimer();
            } catch (error) {
                console.error("[VOICE ANSWER]", error);
                showToast("Không thể thiết lập cuộc gọi.", "error");
                endVoiceCall("failed", true);
            }
        });

        socket.on("voice_ice_candidate", async data => {
            if (!data?.from || !data?.candidate) return;
            if (
                voiceCallState.status === "idle" ||
                normalize(data.from) !== normalize(voiceCallState.peerUsername)
            ) {
                return;
            }

            const pc = voiceCallState.pc;
            if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                try {
                    await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
                } catch (error) {
                    console.warn("[VOICE ICE]", error);
                }
            } else {
                voiceCallState.pendingCandidates.push(data.candidate);
            }
        });

        socket.on("voice_call_end", data => {
            const from = data?.from || voiceCallState.peerUsername;
            if (
                voiceCallState.status === "idle" ||
                (from && normalize(from) !== normalize(voiceCallState.peerUsername))
            ) {
                return;
            }

            const reason = String(data?.reason || "ended");
            const messages = {
                rejected: `${from} đã từ chối cuộc gọi.`,
                busy: `${from} đang bận cuộc gọi khác.`,
                cancelled: `${from} đã hủy cuộc gọi.`,
                no_answer: `${from} không trả lời.`,
                failed: `Cuộc gọi với ${from} bị gián đoạn.`
            };

            showToast(messages[reason] || `Cuộc gọi với ${from} đã kết thúc.`, "info");
            endVoiceCall("ended", false);
        });

        socket.on("voice_call_error", data => {
            showToast(data?.message || "Không thể thực hiện cuộc gọi.", "error");
            if (voiceCallState.status !== "idle") {
                endVoiceCall("failed", false);
            }
        });

        socket.on("voice_call_unavailable", data => {
            showToast(data?.message || "Người dùng hiện đang ngoại tuyến.", "warning");
            if (voiceCallState.status !== "idle") {
                endVoiceCall("unavailable", false);
            }
        });
    }

    /* =====================================================
       FRIENDS & SOCIAL FRIEND SEARCH
    ===================================================== */

    async function loadFriends() {
        if (!currentUser) return;

        try {
            const data = await requestJSON(
                `/api/friends/${encodeURIComponent(currentUser.username)}`
            );

            friends = Array.isArray(data.friends) ? data.friends : [];
            friends.forEach(f => {
                if (f?.username && f?.avatar) {
                    avatarCache.set(normalize(f.username), f.avatar);
                }
            });
            if (typeof data.friendCount === "number") {
                currentUser.friendCount = data.friendCount;
            }
            renderFriends();
            renderSocialFriendsList();
            updateSocialProfile();

        } catch (error) {
            console.error("[FRIENDS]", error);
        }
    }

    function renderFriends() {
        if (!friendsList) return;

        friendsList.innerHTML = "";

        const search = normalize(friendSearch?.value);

        const filtered = friends.filter(user => {
            if (!search) return true;
            return normalize(user.username).includes(search);
        });

        if (!filtered.length) {
            friendsList.innerHTML = `
                <div class="empty-friends">
                    ${friends.length ? "Không tìm thấy bạn." : "Chưa có bạn bè."}
                </div>
            `;
            return;
        }

        filtered.forEach(user => {
            friendsList.appendChild(createFriendElement(user));
        });
    }

    function renderSocialFriendsList() {
        if (!socialFriendsList) return;

        socialFriendsList.innerHTML = "";

        if (!friends.length) {
            socialFriendsList.innerHTML = `<div class="feed-placeholder">Bạn chưa có bạn bè nào.</div>`;
            return;
        }

        friends.forEach(user => {
            const row = document.createElement("div");
            row.style.cssText =
                "display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid rgba(255,255,255,.12);border-radius:10px;margin-top:8px;";

            row.innerHTML = `
                <div style="display:flex;gap:10px;align-items:center;">
                    <div data-profile-username="${escapeHTML(user.username)}" title="Xem hồ sơ ${escapeHTML(user.username)}" style="width:36px;height:36px;min-width:36px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);flex-shrink:0;cursor:pointer;">
                        ${renderAvatar(user.avatar, user.username)}
                    </div>
                    <div>
                        <strong data-profile-username="${escapeHTML(user.username)}" style="cursor:pointer;">${renderUsernameWithBadge(user.username, user.verified)}</strong>
                        <small style="display:block;opacity:.75;">${user.online ? "Đang hoạt động" : "Offline"}</small>
                    </div>
                </div>
                <div style="display:flex;gap:6px;">
                    <button type="button" data-profile-username="${escapeHTML(user.username)}" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Hồ sơ</button>
                    <button type="button" data-chat-with="${escapeHTML(user.username)}" style="padding:6px 12px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Nhắn tin</button>
                </div>
            `;

            row.querySelector("[data-chat-with]")?.addEventListener("click", () => {
                window.M4SocialUI?.openChat?.();
                openChat(user);
            });

            socialFriendsList.appendChild(row);
        });
    }

    async function searchUserProfile() {
        if (!searchedProfile) return;
        const query = String(friendProfileSearch?.value || "").trim();
        if (!query) {
            searchedProfile.innerHTML = `<div class="feed-placeholder">Nhập username để tìm kiếm.</div>`;
            return;
        }

        searchedProfile.innerHTML = `<div class="feed-placeholder">Đang tìm "${escapeHTML(query)}"...</div>`;

        try {
            const data = await requestJSON(`/api/user/${encodeURIComponent(query)}`);
            const u = data?.user;
            if (!u) {
                searchedProfile.innerHTML = `<div class="feed-placeholder">Không tìm thấy người dùng.</div>`;
                return;
            }

            const alreadyFriend = friends.some(
                f => normalize(f.username) === normalize(u.username)
            );
            const isSelf = isCurrentUser(u.username);

            searchedProfile.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:1px solid rgba(255,255,255,.14);border-radius:10px;margin-top:10px;">
                    <div style="display:flex;gap:10px;align-items:center;">
                        <div data-profile-username="${escapeHTML(u.username)}" style="width:42px;height:42px;min-width:42px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);flex-shrink:0;cursor:pointer;">
                            ${renderAvatar(u.avatar, u.username)}
                        </div>
                        <div>
                            <strong data-profile-username="${escapeHTML(u.username)}" style="cursor:pointer;">${renderUsernameWithBadge(u.username, u.verified)}</strong>
                            <small style="display:block;opacity:.75;">${escapeHTML(u.bio || (u.online ? "Đang hoạt động" : "Offline"))}</small>
                        </div>
                    </div>
                    <div style="display:flex;gap:8px;">
                        ${!isSelf ? `<button type="button" data-search-chat style="padding:6px 12px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Nhắn tin</button>` : ""}
                        ${!isSelf && !alreadyFriend ? `<button type="button" data-search-add style="padding:6px 12px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Kết bạn</button>` : ""}
                    </div>
                </div>
            `;

            searchedProfile.querySelector("[data-search-chat]")?.addEventListener("click", () => {
                window.M4SocialUI?.openChat?.();
                openChat(u);
            });

            searchedProfile.querySelector("[data-search-add]")?.addEventListener("click", e => {
                const btn = e.currentTarget;
                if (!socket?.connected) {
                    showToast("Chưa kết nối máy chủ.", "error");
                    return;
                }
                btn.disabled = true;
                btn.textContent = "Đã gửi";
                socket.emit("friend_request", { username: u.username, to: u.username });
            });
        } catch (error) {
            searchedProfile.innerHTML = `<div class="feed-placeholder">${escapeHTML(error.message || "Không tìm thấy người dùng.")}</div>`;
        }
    }

    findProfileButton?.addEventListener("click", searchUserProfile);
    friendProfileSearch?.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            e.preventDefault();
            searchUserProfile();
        }
    });

    function createFriendElement(user) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "dm-user";
        button.dataset.user = user.username;

        button.innerHTML = `
            <span class="dm-avatar" data-profile-username="${escapeHTML(user.username)}" title="Xem hồ sơ ${escapeHTML(user.username)}">
                ${renderAvatar(user.avatar, user.username)}
                <i class="presence ${user.online ? "online" : ""}"></i>
            </span>

            <span class="dm-user-info">
                <strong>${renderUsernameWithBadge(user.username, user.verified)}</strong>
                <small>${user.online ? "Đang hoạt động" : "Offline"}</small>
            </span>
        `;

        button.addEventListener("click", e => {
            if (e.target.closest("[data-profile-username]")) return;
            openChat(user);
            setMobileMenu(false);
        });

        return button;
    }

    /* =====================================================
       FRIEND REQUESTS
    ===================================================== */

    async function loadFriendRequests() {
        if (!currentUser) return;

        try {
            const data = await requestJSON(
                `/api/friend-requests/${encodeURIComponent(currentUser.username)}`
            );

            friendRequestData = Array.isArray(data.incoming)
                ? data.incoming
                : [];

            renderFriendRequests();

        } catch (error) {
            console.error("[REQUESTS]", error);
        }
    }

    function renderFriendRequests() {
        if (!friendRequests) return;

        friendRequests.innerHTML = "";

        friendRequestData.forEach(request => {
            const item = document.createElement("div");
            item.className = "friend-request";

            const from = request.fromUsername || request.from || "User";

            item.innerHTML = `
                <div class="friend-request-info" data-profile-username="${escapeHTML(from)}" style="cursor:pointer;">
                    <strong>${renderUsernameWithBadge(from, request.verified)}</strong>
                    <small>Muốn kết bạn</small>
                </div>

                <div class="friend-request-actions">
                    <button type="button" class="accept-request">✓</button>
                    <button type="button" class="reject-request">×</button>
                </div>
            `;

            item.querySelector(".accept-request")?.addEventListener("click", () => {
                if (!socket?.connected) return;

                socket.emit("accept_friend_request", {
                    id: request.id
                });

                item.remove();
                setTimeout(loadFriends, 300);
            });

            item.querySelector(".reject-request")?.addEventListener("click", () => {
                if (!socket?.connected) return;

                socket.emit("reject_friend_request", {
                    id: request.id
                });

                item.remove();
            });

            friendRequests.appendChild(item);
        });
    }

    /* =====================================================
       OPEN CHAT
    ===================================================== */

    function openChat(user) {
        if (!user?.username) return;

        if (
            normalize(user.username) ===
            normalize(currentUser?.username)
        ) return;

        currentChatUser = {
            username: String(user.username),
            avatar: user.avatar || getInitial(user.username),
            online: !!user.online,
            verified: typeof user.verified === "boolean"
                ? user.verified
                : isUserVerified(user.username)
        };

        updateChatHeader();
        updateProfile();

        if (messageInput) {
            messageInput.disabled = false;
            messageInput.placeholder = `Nhắn tin cho ${user.username}...`;
        }

        if (sendButton) sendButton.disabled = true;

        clearMessages();

        if (welcome) welcome.style.display = "";

        openMobileChat();
        requestHistory();

        document.querySelectorAll(".dm-user").forEach(element => {
            element.classList.toggle(
                "active",
                normalize(element.dataset.user) === normalize(user.username)
            );
        });

        if (!isMobile() && messageInput) {
            setTimeout(() => messageInput.focus(), 100);
        }
    }

    /* =====================================================
       CHAT HEADER & PROFILE PANEL
    ===================================================== */

    function updateChatHeader() {
        if (!currentChatUser) return;

        const username = currentChatUser.username;
        const avatar = avatarValue(currentChatUser);

        if (channelName) {
            channelName.innerHTML = renderUsernameWithBadge(username, currentChatUser.verified);
        }

        if (channelTopic) {
            channelTopic.textContent = currentChatUser.online
                ? "Đang hoạt động"
                : "Offline";
        }

        if (chatUserAvatar) {
            chatUserAvatar.dataset.profileUsername = username;
            chatUserAvatar.style.cursor = "pointer";
            setAvatarElement(chatUserAvatar, avatar, username);
        }

        updateVoiceCallButtonState();
    }

    function updateProfile() {
        if (!currentChatUser) return;

        const username = currentChatUser.username;
        const avatar = avatarValue(currentChatUser);

        if (privateUsername) {
            privateUsername.innerHTML = renderUsernameWithBadge(username, currentChatUser.verified);
        }

        if (privateStatus) {
            privateStatus.textContent = currentChatUser.online
                ? "Online"
                : "Offline";
        }

        if (privateAvatar) {
            privateAvatar.dataset.profileUsername = username;
            privateAvatar.style.cursor = "pointer";
            setAvatarElement(privateAvatar, avatar, username);
        }
    }

    /* =====================================================
       HISTORY
    ===================================================== */

    async function requestHistory() {
        if (!currentUser || !currentChatUser) return;

        if (socket?.connected) {
            socket.emit("get_messages", {
                user: currentUser.username,
                with: currentChatUser.username
            });
            return;
        }

        try {
            const data = await requestJSON(
                `/api/messages?user=${encodeURIComponent(currentUser.username)}&with=${encodeURIComponent(currentChatUser.username)}`
            );

            renderHistory(
                Array.isArray(data.messages) ? data.messages : []
            );

        } catch (error) {
            console.error("[HISTORY]", error);
        }
    }

    function clearMessages() {
        if (messages) messages.innerHTML = "";
    }

    function renderHistory(history) {
        clearMessages();

        if (!history.length) {
            if (welcome && messages) {
                messages.appendChild(welcome);
                welcome.style.display = "";
            }
            return;
        }

        if (welcome) welcome.style.display = "none";

        history.forEach(message => appendMessage(message));
        scrollMessages();
    }

    /* =====================================================
       MESSAGE
    ===================================================== */

    function appendMessage(message, mineOverride = null) {
        if (!messages || !message) return;

        const id = message.id || createClientID();
        const safeId = String(id);

        const existing = messages.querySelector(
            `[data-message-id="${CSS.escape(safeId)}"]`
        );

        if (existing) return;

        const username = message.username || message.from || "User";

        const mine = mineOverride !== null
            ? mineOverride
            : isCurrentUser(username);

        let avatar = message.avatar || "";

        if (!avatar) {
            avatar = isCurrentUser(username)
                ? currentUser?.avatar || getInitial(username)
                : currentChatUser?.avatar || getInitial(username);
        }

        const text = String(message.text || "");
        const time = formatTime(message.time);

        const row = document.createElement("div");

        row.className = `message-row ${mine ? "mine" : "theirs"}`;
        row.dataset.messageId = safeId;
        row.dataset.username = username;

        let imageHTML = "";

        if (message.image) {
            imageHTML = `
                <div class="message-image-wrap">
                    <img
                        class="message-image"
                        src="${escapeHTML(message.image)}"
                        alt="Ảnh"
                        loading="lazy"
                    >
                </div>
            `;
        }

        let replyHTML = "";

        if (message.reply && typeof message.reply === "object") {
            replyHTML = `
                <div class="message-reply">
                    <strong>${escapeHTML(message.reply.username || "User")}</strong>
                    <span>${escapeHTML(message.reply.text || "Ảnh")}</span>
                </div>
            `;
        }

        let sharedPostHTML = "";
        if (message.sharedPost && typeof message.sharedPost === "object") {
            sharedPostHTML = `
                <div style="margin-top:6px;padding:8px 10px;border-radius:8px;background:rgba(0,0,0,.28);border-left:3px solid #5865f2;font-size:12px;">
                    <div style="font-weight:700;margin-bottom:2px;">Bài viết của @${renderUsernameWithBadge(message.sharedPost.username || "User", message.sharedPost.verified)}</div>
                    ${message.sharedPost.content ? `<div style="opacity:.9;">${escapeHTML(message.sharedPost.content)}</div>` : ""}
                </div>
            `;
        }

        let bubbleHTML = "";

        if (text) {
            bubbleHTML = `
                <div class="message-bubble">
                    <span class="message-text">${escapeHTML(text)}</span>
                </div>
            `;
        }

        const avatarHTML = `
            <div class="message-avatar" data-avatar-user="${escapeHTML(username)}" data-profile-username="${escapeHTML(username)}" title="Xem hồ sơ ${escapeHTML(username)}" style="cursor:pointer;">
                ${renderAvatar(avatar, username)}
            </div>
        `;

        const contentHTML = `
            <div class="message-content">
                ${replyHTML}
                ${bubbleHTML}
                ${sharedPostHTML}
                ${imageHTML}
                <div class="message-time">${escapeHTML(time)}</div>
            </div>
        `;

        row.innerHTML = mine
            ? contentHTML + avatarHTML
            : avatarHTML + contentHTML;

        row.addEventListener("dblclick", () => {
            setReply(message);
        });

        messages.appendChild(row);
    }

    function scrollMessages() {
        if (!messages) return;

        requestAnimationFrame(() => {
            messages.scrollTop = messages.scrollHeight;
        });
    }

    /* =====================================================
       SEND TEXT
    ===================================================== */

    function sendMessage() {
        if (!socket?.connected) {
            showToast("Chưa kết nối máy chủ.", "error");
            return;
        }

        if (!currentUser || !currentChatUser) return;

        const text = messageInput?.value?.trim() || "";

        if (!text) return;

        const message = {
            id: createClientID(),
            to: currentChatUser.username,
            text,
            image: "",
            time: Date.now(),

            reply: replyingTo
                ? {
                    username: replyingTo.username || "",
                    text: String(replyingTo.text || "").slice(0, 1000)
                }
                : null
        };

        socket.emit("private_message", message);

        messageInput.value = "";

        if (sendButton) sendButton.disabled = true;

        cancelReplyAction();
        stopTyping();
    }

    emojiButton?.addEventListener("click", () => {
        if (!messageInput || messageInput.disabled) return;
        messageInput.value = `${messageInput.value}😊`;
        messageInput.dispatchEvent(new Event("input"));
        messageInput.focus();
    });

    /* =====================================================
       SEND IMAGE
    ===================================================== */

    function sendImageFile(file) {
        if (!file) return;

        if (!currentUser || !currentChatUser) return;

        if (!socket?.connected) {
            showToast("Chưa kết nối máy chủ.", "error");
            return;
        }

        readImageDataURL(
            file,
            10 * 1024 * 1024,
            image => {
                socket.emit("private_message", {
                    id: createClientID(),
                    to: currentChatUser.username,
                    text: "",
                    image,
                    time: Date.now(),

                    reply: replyingTo
                        ? {
                            username: replyingTo.username || "",
                            text: String(replyingTo.text || "").slice(0, 1000)
                        }
                        : null
                });

                cancelReplyAction();
            },
            err => showToast(err, "error")
        );
    }

    /* =====================================================
       TYPING
    ===================================================== */

    function startTyping() {
        if (!socket?.connected || !currentChatUser) return;

        socket.emit("typing", {
            to: currentChatUser.username,
            stopped: false
        });

        clearTimeout(typingTimer);
        typingTimer = setTimeout(stopTyping, 1200);
    }

    function stopTyping() {
        clearTimeout(typingTimer);

        if (socket?.connected && currentChatUser) {
            socket.emit("typing", {
                to: currentChatUser.username,
                stopped: true
            });
        }
    }

    /* =====================================================
       REPLY
    ===================================================== */

    function setReply(message) {
        replyingTo = message;

        replyBar?.classList.remove("hidden");

        if (replyUsername) {
            replyUsername.textContent = message.username || "User";
        }

        if (replyPreview) {
            replyPreview.textContent = message.text || "Ảnh";
        }

        messageInput?.focus();
    }

    function cancelReplyAction() {
        replyingTo = null;

        replyBar?.classList.add("hidden");

        if (replyUsername) replyUsername.textContent = "User";
        if (replyPreview) replyPreview.textContent = "Tin nhắn...";
    }

    /* =====================================================
       UPDATE USER AVATAR
    ===================================================== */

    function updateUserAvatar(username, avatar) {
        if (!username) return;
        const normKey = normalize(username);
        if (avatar) {
            avatarCache.set(normKey, avatar);
        } else {
            avatarCache.delete(normKey);
        }

        if (Array.isArray(socialPosts) && socialPosts.length) {
            let changedPosts = false;
            socialPosts.forEach(p => {
                if (normalize(p.username) === normKey) {
                    p.avatar = avatar || "";
                    changedPosts = true;
                }
            });
            if (changedPosts && typeof renderSocialFeed === "function") {
                try { renderSocialFeed(); } catch {}
            }
        }

        if (Array.isArray(socialStories) && socialStories.length) {
            let changedStories = false;
            socialStories.forEach(s => {
                if (normalize(s.username) === normKey) {
                    s.avatar = avatar || "";
                    changedStories = true;
                }
            });
            if (changedStories && typeof renderStoriesBar === "function") {
                try { renderStoriesBar(); } catch {}
            }
        }

        document.querySelectorAll(".dm-user").forEach(element => {
            if (normalize(element.dataset.user) !== normKey) return;

            const target = element.querySelector(".dm-avatar");
            if (!target) return;

            target.innerHTML = renderAvatar(avatar, username);

            const presence = document.createElement("i");
            presence.className = "presence";

            const oldPresence = element.querySelector(".presence.online");

            if (oldPresence) presence.classList.add("online");

            target.appendChild(presence);
        });

        document.querySelectorAll(".message-row").forEach(row => {
            if (normalize(row.dataset.username) !== normKey) return;

            const avatarElement = row.querySelector(".message-avatar");
            if (!avatarElement) return;

            avatarElement.innerHTML = renderAvatar(avatar, username);
        });
    }

    /* =====================================================
       PRESENCE
    ===================================================== */

    function updatePresence(username, online) {
        document.querySelectorAll(".dm-user").forEach(item => {
            if (normalize(item.dataset.user) !== normalize(username)) return;

            const presence = item.querySelector(".presence");

            presence?.classList.toggle("online", !!online);

            const small = item.querySelector(".dm-user-info small");

            if (small) {
                small.textContent = online ? "Đang hoạt động" : "Offline";
            }
        });
    }

    /* =====================================================
       ADD FRIEND MODAL
    ===================================================== */

    openAddFriend?.addEventListener("click", () => {
        addFriendModal?.classList.remove("hidden");
        setMobileMenu(false);
        friendUsername?.focus();
    });

    closeAddFriend?.addEventListener("click", () => {
        addFriendModal?.classList.add("hidden");
        setMessage(friendMessage, "");
    });

    addFriendModal?.addEventListener("click", event => {
        if (event.target === addFriendModal) {
            addFriendModal.classList.add("hidden");
        }
    });

    function sendFriend() {
        if (!socket?.connected) {
            setMessage(friendMessage, "Chưa kết nối máy chủ.");
            return;
        }

        const username = friendUsername?.value?.trim() || "";

        if (!username) {
            setMessage(friendMessage, "Nhập username.");
            return;
        }

        if (normalize(username) === normalize(currentUser?.username)) {
            setMessage(friendMessage, "Không thể kết bạn với chính mình.");
            return;
        }

        socket.emit("friend_request", { username, to: username });
    }

    sendFriendRequest?.addEventListener("click", sendFriend);

    friendUsername?.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            sendFriend();
        }
    });

    /* =====================================================
       SEARCH
    ===================================================== */

    friendSearch?.addEventListener("input", renderFriends);

    /* =====================================================
       MESSAGE INPUT
    ===================================================== */

    messageInput?.addEventListener("focus", () => {
        updateMobileViewport();

        if (isMobile()) {
            setTimeout(() => {
                try {
                    messageInput.scrollIntoView({ block: "nearest" });
                } catch {}

                scrollMessages();
            }, 150);
        }
    });

    messageInput?.addEventListener("input", () => {
        const hasText = !!messageInput.value.trim();

        if (sendButton) {
            sendButton.disabled =
                !hasText ||
                !currentChatUser ||
                !socket?.connected;
        }

        if (hasText) startTyping();
        else stopTyping();
    });

    messageInput?.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    });

    sendButton?.addEventListener("click", sendMessage);

    /* =====================================================
       IMAGE INPUT
    ===================================================== */

    imageButton?.addEventListener("click", () => {
        if (!currentChatUser) {
            showToast("Hãy chọn một người trước.", "info");
            return;
        }

        imageInput?.click();
    });

    imageInput?.addEventListener("change", () => {
        const file = imageInput.files?.[0];

        if (file) sendImageFile(file);

        imageInput.value = "";
    });

    cancelReply?.addEventListener("click", cancelReplyAction);

    /* =====================================================
       SETTINGS
    ===================================================== */

    settingsButton?.addEventListener("click", () => {
        settingsModal?.classList.remove("hidden");
        setMobileMenu(false);
    });

    closeSettings?.addEventListener("click", () => {
        settingsModal?.classList.add("hidden");
    });

    settingsModal?.addEventListener("click", event => {
        if (event.target === settingsModal) {
            settingsModal.classList.add("hidden");
        }
    });

    /* SETTINGS TABS */

    document.querySelectorAll(".settings-tab").forEach(button => {
        button.addEventListener("click", () => {
            const page = button.dataset.page;

            document.querySelectorAll(".settings-tab").forEach(item => {
                item.classList.toggle("active", item === button);
            });

            document.querySelectorAll(".settings-page").forEach(item => {
                item.classList.toggle("hidden", item.id !== `page-${page}`);
            });
        });
    });

    /* =====================================================
       USERNAME
    ===================================================== */

    changeUsernameButton?.addEventListener("click", () => {
        const value = newUsername?.value?.trim() || "";

        if (value.length < 3 || value.length > 20) {
            setMessage(
                usernameMessage,
                "Username phải từ 3 đến 20 ký tự."
            );
            return;
        }

        requestJSON("/api/change-username", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: value
            })
        }).then(data => {
            if (data.user) {
                currentUser = {
                    ...currentUser,
                    ...data.user
                };

                updateCurrentUserUI();
                loadSocialFeed();
                loadGroupsData();
            }

            setMessage(
                usernameMessage,
                data.message || "Đổi username thành công."
            );

        }).catch(error => {
            setMessage(usernameMessage, error.message);
        });
    });

    /* =====================================================
       AVATAR COLLECTION
    ===================================================== */

    document.querySelectorAll(".collection-avatar").forEach(button => {
        button.addEventListener("click", () => {
            const avatar = button.dataset.avatar;
            if (avatar) updateAvatar(avatar);
        });
    });

    /* =====================================================
       AVATAR UPLOAD
    ===================================================== */

    function compressAvatarDataUrl(dataUrl, maxSide = 360) {
        return new Promise(resolve => {
            if (!dataUrl || dataUrl.length < 90 * 1024 || dataUrl.startsWith("data:image/gif")) {
                resolve(dataUrl);
                return;
            }
            const img = new Image();
            img.onload = () => {
                try {
                    const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
                    const w = Math.max(1, Math.round((img.width || maxSide) * scale));
                    const h = Math.max(1, Math.round((img.height || maxSide) * scale));
                    const canvas = document.createElement("canvas");
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) {
                        resolve(dataUrl);
                        return;
                    }
                    ctx.drawImage(img, 0, 0, w, h);
                    const compressed = canvas.toDataURL("image/jpeg", 0.86);
                    resolve(compressed && compressed.length < dataUrl.length ? compressed : dataUrl);
                } catch {
                    resolve(dataUrl);
                }
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
        });
    }

    avatarUpload?.addEventListener("change", () => {
        const file = avatarUpload.files?.[0];

        if (!file) return;

        readImageDataURL(
            file,
            15 * 1024 * 1024,
            async rawAvatar => {
                const avatar = await compressAvatarDataUrl(rawAvatar, 360);
                if (currentUser) {
                    currentUser.avatar = avatar;
                    updateCurrentUserUI();
                }
                await updateAvatar(avatar);
            },
            err => showToast(err, "error")
        );

        avatarUpload.value = "";
    });

    async function updateAvatar(avatar) {
        if (!avatar) return;
        const previousAvatar = currentUser?.avatar || "";
        if (currentUser && String(avatar).startsWith("data:image/")) {
            try {
                localStorage.setItem(`m4_avatar_data_${normalize(currentUser.username)}`, avatar);
            } catch {}
        }

        try {
            const res = await requestJSON("/api/avatar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ avatar })
            });

            const savedAvatar = res?.avatar || res?.user?.avatar || avatar;
            if (currentUser) {
                currentUser.avatar = savedAvatar;
                avatarCache.set(normalize(currentUser.username), savedAvatar);
                try {
                    localStorage.setItem(`m4_avatar_${normalize(currentUser.username)}`, savedAvatar);
                    if (String(savedAvatar).startsWith("data:image/")) {
                        localStorage.setItem(`m4_avatar_data_${normalize(currentUser.username)}`, savedAvatar);
                    }
                } catch {}
                updateCurrentUserUI();
                updateUserAvatar(currentUser.username, savedAvatar);
            }
            showToast("Đã lưu ảnh đại diện!", "success");
        } catch (error) {
            if (socket?.connected) {
                socket.emit("update_avatar", { avatar });
            } else {
                if (currentUser && previousAvatar) {
                    currentUser.avatar = previousAvatar;
                    updateCurrentUserUI();
                }
                showToast(error.message || "Không thể lưu ảnh đại diện.", "error");
            }
        }
    }

    /* =====================================================
       DARK MODE
    ===================================================== */

    darkToggle?.addEventListener("change", () => {
        const dark = darkToggle.checked;

        document.body.classList.toggle("light-mode", !dark);

        localStorage.setItem(
            "m4_dark_mode",
            dark ? "dark" : "light"
        );
    });

    if (localStorage.getItem("m4_dark_mode") === "light") {
        if (darkToggle) darkToggle.checked = false;
        document.body.classList.add("light-mode");
    }

    /* =====================================================
       SOUND
    ===================================================== */

    soundButton?.addEventListener("click", () => {
        soundEnabled = !soundEnabled;

        soundButton.textContent = soundEnabled ? "🔊" : "🔇";

        if (soundToggle) soundToggle.checked = soundEnabled;
    });

    soundToggle?.addEventListener("change", () => {
        soundEnabled = soundToggle.checked;

        if (soundButton) {
            soundButton.textContent = soundEnabled ? "🔊" : "🔇";
        }
    });

    function playMessageSound() {
        if (!soundEnabled) return;

        try {
            const AudioContext =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioContext) return;

            const context = new AudioContext();
            const oscillator = context.createOscillator();
            const gain = context.createGain();

            oscillator.frequency.value = 700;
            gain.gain.value = 0.035;

            oscillator.connect(gain);
            gain.connect(context.destination);

            oscillator.start();
            oscillator.stop(context.currentTime + 0.08);

            setTimeout(() => {
                try {
                    context.close();
                } catch {}
            }, 200);

        } catch {}
    }

    /* =====================================================
       LOGOUT
    ===================================================== */

    logoutButton?.addEventListener("click", async () => {
        try {
            if (voiceCallState.status !== "idle") {
                endVoiceCall("ended", true);
            }
            socket?.emit("logout");

            await fetch("/api/logout", {
                method: "POST",
                credentials: "include"
            });

        } catch (error) {
            console.error("[LOGOUT]", error);

        } finally {
            clearM4SocialAccount();

            currentUser = null;

            try {
                socket?.disconnect();
            } catch {}

            window.location.replace("/login.html");
        }
    });

    /* =====================================================
       DEFAULT USERS
    ===================================================== */

    if (defaultFriends) {
        defaultFriends.querySelectorAll(".dm-user").forEach(button => {
            button.addEventListener("click", async () => {
                const username = button.dataset.user;

                if (!username) return;

                try {
                    const data = await requestJSON(
                        `/api/user/${encodeURIComponent(username)}`
                    );

                    if (data?.user) openChat(data.user);

                } catch {
                    showToast(`Không tìm thấy tài khoản "${username}".`, "error");
                }
            });
        });
    }

    /* =====================================================
       ESC
    ===================================================== */

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            addFriendModal?.classList.add("hidden");
            settingsModal?.classList.add("hidden");
            closeGroupDetailPanel();

            if (storyViewerModalEl) {
                storyViewerModalEl.style.display = "none";
            }
            if (userProfileModalEl) {
                userProfileModalEl.style.display = "none";
            }
            if (sharePostModalEl) {
                sharePostModalEl.style.display = "none";
            }
            document.getElementById("m4CreateStoryModal")?.remove();

            if (createGroupModalEl) {
                createGroupModalEl.classList.add("hidden");
                createGroupModalEl.style.display = "none";
            }
            if (editGroupModalEl) {
                editGroupModalEl.classList.add("hidden");
                editGroupModalEl.style.display = "none";
            }
            if (editProfileModalEl) {
                editProfileModalEl.classList.add("hidden");
                editProfileModalEl.style.display = "none";
            }

            cancelReplyAction();

            if (isMobile()) setMobileMenu(false);
        }
    });

    /* =====================================================
       BACK BUTTON AND MOBILE NAVIGATION
    ===================================================== */

    window.addEventListener("popstate", () => {
        if (isMobile() && mobileChatOpen) {
            closeMobileChat();
        }
    });

    window.addEventListener("beforeunload", () => {
        try {
            if (voiceCallState.status !== "idle") {
                endVoiceCall("ended", true);
            }
            if (socket?.connected && currentUser) {
                socket.emit("user_offline", {
                    username: currentUser.username
                });
            }
        } catch {}
    });

    /* =====================================================
       START APP
    ===================================================== */

    async function startApp() {
        if (initialized) return;

        initialized = true;

        showLoadingState();

        const loggedIn = await loadCurrentUser();

        if (!loggedIn) return;

        updateCurrentUserUI();

        connectSocket();

        await loadFriends();
        await loadFriendRequests();
        await loadSocialFeed();
        await loadStories();
        await loadGroupsData();
        await refreshProfileFromServer();

        if (!isMobile()) {
            removeClass(bodyElement(), "mobile-chat-open");
            removeClass(bodyElement(), "sidebar-open");
        }

        updateMobileViewport();

        console.log(
            "[M4 CHAT] App started:",
            currentUser.username
        );
    }

    startApp();

});
