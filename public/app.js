"use strict";

/* =========================================================
   M4 CHAT + M4 SOCIAL - APP.JS
   - Giữ chức năng M4 Chat gốc
   - Đăng bài viết, đăng ảnh bài viết, xem trước ảnh, bảng tin, xóa bài viết
   - Trang cá nhân, tiểu sử/ảnh bìa, đếm bạn bè
   - Tạo nhóm, danh sách nhóm, nhóm của tôi, chi tiết nhóm, thành viên,
     tham gia / rời nhóm / xóa nhóm & đồng bộ real-time qua Socket.IO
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

    const socialPostText = $("socialPostText");
    const socialPostMedia = $("socialPostMedia");
    const publishPostButton = $("publishPostButton");
    const postFeedback = $("postFeedback");
    const socialFeedList = $("socialFeedList");
    const composerAvatar = $("composerAvatar");

    const socialProfileAvatar = $("socialProfileAvatar");
    const socialProfileName = $("socialProfileName");
    const socialProfileBio = $("socialProfileBio");
    const socialProfilePosts = $("socialProfilePosts");
    const socialProfileFriends = $("socialProfileFriends") || $("[data-social-friend-count]");

    /* M4 SOCIAL GROUPS */

    const groupsListEl =
        $("groupsList") ||
        $("socialGroupsList") ||
        document.querySelector("[data-groups-list]");

    const myGroupsListEl =
        $("myGroupsList") ||
        $("socialMyGroupsList") ||
        document.querySelector("[data-my-groups-list]");

    const groupFeedbackEl =
        $("groupFeedback") ||
        $("socialGroupFeedback") ||
        document.querySelector("[data-group-feedback]");

    const createGroupModal =
        $("createGroupModal") ||
        $("groupModal") ||
        document.querySelector("[data-create-group-modal]");

    const createGroupForm =
        $("createGroupForm") ||
        document.querySelector("[data-create-group-form]");

    const groupNameInput =
        $("groupName") ||
        $("createGroupName") ||
        document.querySelector("[data-group-name]");

    const groupDescInput =
        $("groupDescription") ||
        $("groupDesc") ||
        $("createGroupDesc") ||
        document.querySelector("[data-group-description]");

    const groupPrivacyInput =
        $("groupPrivacy") ||
        $("createGroupPrivacy") ||
        document.querySelector("[data-group-privacy]");

    const groupAvatarInput =
        $("groupAvatar") ||
        $("groupAvatarUpload") ||
        document.querySelector("[data-group-avatar]");

    const groupCoverInput =
        $("groupCover") ||
        $("groupCoverUpload") ||
        document.querySelector("[data-group-cover]");

    const submitCreateGroupBtn =
        $("submitCreateGroup") ||
        $("createGroupButton") ||
        document.querySelector("[data-submit-create-group]");

    const groupDetailModal =
        $("groupDetailModal") ||
        document.querySelector("[data-group-detail-modal]");

    const groupDetailContainer =
        $("groupDetailContainer") ||
        $("groupDetail") ||
        document.querySelector("[data-group-detail]");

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
    let socialPosts = [];
    let socialFeedLoading = false;
    let socialPreviewElement = null;

    /* GROUPS STATE */

    let allGroups = [];
    let myGroups = [];
    let activeGroup = null;
    let activeGroupMembers = [];
    let selectedGroupAvatar = "";
    let selectedGroupCover = "";
    let groupsLoading = false;
    let fallbackCreateModal = null;
    let fallbackDetailModal = null;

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

    /* =====================================================
       AVATAR
    ===================================================== */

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
        const avatar = String(
            value || getInitial(username)
        ).trim();

        if (isImageAvatar(avatar)) {
            return `
                <img
                    class="avatar-image"
                    src="${escapeHTML(avatar)}"
                    alt="${escapeHTML(username || "Avatar")}"
                    loading="lazy"
                >
            `;
        }

        return `
            <span class="avatar-letter">
                ${escapeHTML(avatar || getInitial(username))}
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
       M4 SOCIAL ACCOUNT BRIDGE
    ===================================================== */

    function syncM4SocialAccount() {
        if (!currentUser || !currentUser.username) return;

        const socialUser = {
            username: String(currentUser.username),
            avatar: String(
                currentUser.avatar ||
                getInitial(currentUser.username)
            ),
            bio: String(currentUser.bio || ""),
            cover: String(currentUser.cover || ""),
            friendCount: Number(currentUser.friendCount ?? friends.length ?? 0)
        };

        window.M4Auth = Object.freeze(socialUser);

        window.dispatchEvent(
            new CustomEvent("m4:auth-ready", {
                detail: socialUser
            })
        );

        const socialName = $("socialMyName");
        const socialUsername = $("socialMyUsername");
        const socialAvatar = $("socialMyAvatar");

        if (socialName) {
            socialName.textContent = socialUser.username;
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
                element.textContent = socialUser.username;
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

        setAvatarElement(
            socialProfileAvatar,
            socialUser.avatar,
            socialUser.username
        );

        if (socialProfileName) {
            socialProfileName.textContent = socialUser.username;
        }

        if (socialProfileBio) {
            socialProfileBio.textContent = socialUser.bio || "Chưa có tiểu sử.";
        }

        if (socialProfileFriends) {
            socialProfileFriends.textContent = String(socialUser.friendCount);
        }
    }

    function clearM4SocialAccount() {
        window.M4Auth = null;

        window.dispatchEvent(
            new CustomEvent("m4:auth-logout")
        );

        const socialName = $("socialMyName");
        const socialUsername = $("socialMyUsername");
        const socialAvatar = $("socialMyAvatar");

        if (socialName) socialName.textContent = "Chưa đăng nhập";
        if (socialUsername) socialUsername.textContent = "";

        if (socialAvatar) {
            socialAvatar.innerHTML = renderAvatar("", "User");
        }
    }

    /* =====================================================
       M4 SOCIAL - IMAGE PREVIEW
    ===================================================== */

    function removeSocialPreview() {
        if (socialPreviewElement) {
            socialPreviewElement.remove();
            socialPreviewElement = null;
        }
    }

    function showSocialPreview(image) {
        removeSocialPreview();

        const composer = socialPostText?.closest(".composer-card");

        if (!composer) return;

        socialPreviewElement = document.createElement("div");
        socialPreviewElement.className = "social-post-preview";

        const img = document.createElement("img");
        img.src = image;
        img.alt = "Ảnh xem trước bài viết";

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.className = "social-preview-remove";
        removeButton.setAttribute("aria-label", "Bỏ ảnh");

        removeButton.addEventListener("click", () => {
            selectedPostImage = "";

            if (socialPostMedia) {
                socialPostMedia.value = "";
            }

            removeSocialPreview();
            setMessage(postFeedback, "Đã bỏ ảnh.");
        });

        socialPreviewElement.appendChild(img);
        socialPreviewElement.appendChild(removeButton);

        const bottom = composer.querySelector(".composer-bottom");

        if (bottom) {
            composer.insertBefore(socialPreviewElement, bottom);
        } else {
            composer.appendChild(socialPreviewElement);
        }
    }

    function readSocialImage(file) {
        if (!file) return;

        setMessage(postFeedback, "Đang đọc ảnh...");

        readImageDataURL(
            file,
            7 * 1024 * 1024,
            result => {
                selectedPostImage = result;
                showSocialPreview(result);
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
            readSocialImage(file);
        }
    });

    /* =====================================================
       M4 SOCIAL - RENDER POSTS
    ===================================================== */

    function renderSocialPost(post, target = socialFeedList) {
        if (!target || !post) return;

        const article = document.createElement("article");
        article.className = "social-post-card";
        article.dataset.postId = String(post.id || "");

        const username = String(post.username || "User");
        const avatar = post.avatar || getInitial(username);
        const content = String(post.content || "");
        const image = String(post.image || "");
        const time = formatTime(post.createdAt || post.time);

        const header = document.createElement("div");
        header.className = "social-post-header";

        const avatarBox = document.createElement("div");
        avatarBox.className = "social-post-avatar";
        avatarBox.innerHTML = renderAvatar(avatar, username);

        const authorBox = document.createElement("div");
        authorBox.className = "social-post-author";

        const authorName = document.createElement("strong");
        authorName.textContent = username;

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

        const canDelete = Boolean(
            post.mine ||
            (currentUser && normalize(post.username) === normalize(currentUser.username))
        );

        if (canDelete) {
            const actions = document.createElement("div");
            actions.className = "social-post-actions";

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
                    alert(error.message || "Không thể xóa bài viết.");
                }
            });

            actions.appendChild(deleteButton);
            article.appendChild(actions);
        }

        target.appendChild(article);
    }

    function renderSocialFeed() {
        if (!socialFeedList) return;

        socialFeedList.innerHTML = "";

        if (!socialPosts.length) {
            socialFeedList.textContent = "Chưa có bài viết.";
            return;
        }

        socialPosts.forEach(post => {
            renderSocialPost(post, socialFeedList);
        });
    }

    function renderOwnProfilePosts() {
        if (!socialProfilePosts) return;

        socialProfilePosts.innerHTML = "";

        const ownPosts = socialPosts.filter(post =>
            normalize(post.username) === normalize(currentUser?.username)
        );

        if (!ownPosts.length) {
            socialProfilePosts.textContent = "Bạn chưa có bài viết nào.";
            return;
        }

        ownPosts.forEach(post => {
            renderSocialPost(post, socialProfilePosts);
        });
    }

    /* =====================================================
       M4 SOCIAL - LOAD FEED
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

    /* =====================================================
       M4 SOCIAL - PUBLISH POST
    ===================================================== */

    async function publishSocialPost() {
        if (!currentUser) {
            setMessage(postFeedback, "Bạn cần đăng nhập trước.");
            return;
        }

        const content = socialPostText?.value?.trim() || "";

        if (!content && !selectedPostImage) {
            setMessage(postFeedback, "Hãy nhập nội dung hoặc chọn ảnh.");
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
                    image: selectedPostImage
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
       M4 SOCIAL - PROFILE
    ===================================================== */

    function updateSocialProfile() {
        if (!currentUser) return;

        setAvatarElement(
            socialProfileAvatar,
            currentUser.avatar,
            currentUser.username
        );

        if (socialProfileName) {
            socialProfileName.textContent = currentUser.username;
        }

        if (socialProfileBio) {
            socialProfileBio.textContent =
                currentUser.bio ||
                socialProfileBio.textContent.trim() ||
                "Chưa có tiểu sử.";
        }

        if (socialProfileFriends) {
            socialProfileFriends.textContent = String(
                currentUser.friendCount ?? friends.length ?? 0
            );
        }

        renderOwnProfilePosts();
    }

    document.querySelectorAll('[data-social-view="feed"]').forEach(button => {
        button.addEventListener("click", () => {
            loadSocialFeed();
        });
    });

    document.querySelectorAll('[data-social-view="profile"]').forEach(button => {
        button.addEventListener("click", () => {
            updateSocialProfile();
            loadSocialFeed();
        });
    });

    document.querySelectorAll('[data-social-view="groups"], [data-social-tab="groups"]').forEach(button => {
        button.addEventListener("click", () => {
            loadGroupsData();
        });
    });

    document.querySelectorAll('[data-social-view="my-groups"], [data-social-tab="my-groups"]').forEach(button => {
        button.addEventListener("click", () => {
            loadGroupsData();
        });
    });

    /* =====================================================
       M4 SOCIAL GROUPS - MODALS & RENDER
    ===================================================== */

    function ensureFallbackCreateGroupModal() {
        if (createGroupModal) return createGroupModal;
        if (fallbackCreateModal) return fallbackCreateModal;

        const modal = document.createElement("div");
        modal.id = "m4FallbackCreateGroupModal";
        modal.className = "modal hidden";
        modal.innerHTML = `
            <div class="modal-card" style="max-width:440px;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:20px;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.45);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                    <h3 style="margin:0;font-size:18px;">Tạo nhóm mới</h3>
                    <button type="button" data-close-create-group style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;">×</button>
                </div>
                <form data-fallback-group-form style="display:flex;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Tên nhóm *</label>
                        <input type="text" name="name" required maxlength="80" placeholder="Nhập tên nhóm..." style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;">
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
                        <textarea name="description" rows="3" maxlength="1000" placeholder="Giới thiệu về nhóm..." style="width:100%;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:inherit;box-sizing:border-box;resize:vertical;"></textarea>
                    </div>
                    <div>
                        <label style="display:block;font-size:13px;margin-bottom:4px;">Ảnh đại diện nhóm (tùy chọn)</label>
                        <input type="file" name="avatarFile" accept="image/*" style="font-size:12px;">
                    </div>
                    <div data-fallback-group-msg style="font-size:13px;min-height:18px;color:#f87171;"></div>
                    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
                        <button type="button" data-close-create-group style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Hủy</button>
                        <button type="submit" style="padding:8px 16px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Tạo nhóm</button>
                    </div>
                </form>
            </div>
        `;

        modal.style.cssText =
            "position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:16px;";

        modal.addEventListener("click", event => {
            if (
                event.target === modal ||
                event.target.closest("[data-close-create-group]")
            ) {
                closeCreateGroupModal();
            }
        });

        const avatarFileInput = modal.querySelector('input[name="avatarFile"]');
        const msgBox = modal.querySelector("[data-fallback-group-msg]");

        avatarFileInput?.addEventListener("change", () => {
            const file = avatarFileInput.files?.[0];
            if (!file) {
                selectedGroupAvatar = "";
                return;
            }
            readImageDataURL(
                file,
                7 * 1024 * 1024,
                url => {
                    selectedGroupAvatar = url;
                    setMessage(msgBox, "");
                },
                err => {
                    avatarFileInput.value = "";
                    selectedGroupAvatar = "";
                    setMessage(msgBox, err);
                }
            );
        });

        const form = modal.querySelector("[data-fallback-group-form]");
        form?.addEventListener("submit", async event => {
            event.preventDefault();
            const fd = new FormData(form);
            const name = String(fd.get("name") || "").trim();
            const privacy = String(fd.get("privacy") || "public");
            const description = String(fd.get("description") || "").trim();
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
                await submitCreateGroup({
                    name,
                    privacy,
                    description,
                    avatar: selectedGroupAvatar,
                    cover: selectedGroupCover
                });
                form.reset();
                selectedGroupAvatar = "";
                selectedGroupCover = "";
                closeCreateGroupModal();
            } catch (error) {
                setMessage(msgBox, error.message || "Không thể tạo nhóm.");
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "Tạo nhóm";
                }
            }
        });

        document.body.appendChild(modal);
        fallbackCreateModal = modal;
        return modal;
    }

    function openCreateGroupModal() {
        const modal = ensureFallbackCreateGroupModal();
        modal.classList.remove("hidden");
        if (modal === fallbackCreateModal) {
            modal.style.display = "flex";
        }
        setMobileMenu(false);
        const input =
            groupNameInput ||
            modal.querySelector('input[name="name"]');
        input?.focus();
    }

    function closeCreateGroupModal() {
        if (createGroupModal) {
            createGroupModal.classList.add("hidden");
        }
        if (fallbackCreateModal) {
            fallbackCreateModal.classList.add("hidden");
            fallbackCreateModal.style.display = "none";
        }
    }

    function ensureFallbackDetailModal() {
        if (groupDetailModal) {
            return { modal: groupDetailModal, box: groupDetailContainer || groupDetailModal };
        }
        if (fallbackDetailModal) {
            return {
                modal: fallbackDetailModal,
                box: fallbackDetailModal.querySelector("[data-detail-body]")
            };
        }

        const modal = document.createElement("div");
        modal.id = "m4FallbackGroupDetailModal";
        modal.className = "modal hidden";
        modal.style.cssText =
            "position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:16px;";
        modal.innerHTML = `
            <div style="width:100%;max-width:520px;max-height:86vh;overflow-y:auto;background:var(--panel, #1e1f22);color:var(--text, #fff);padding:20px;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.45);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;">Chi tiết nhóm</h3>
                    <button type="button" data-close-group-detail style="background:none;border:none;color:inherit;font-size:22px;cursor:pointer;">×</button>
                </div>
                <div data-detail-body></div>
            </div>
        `;

        modal.addEventListener("click", event => {
            if (
                event.target === modal ||
                event.target.closest("[data-close-group-detail]")
            ) {
                closeGroupDetailModal();
            }
        });

        document.body.appendChild(modal);
        fallbackDetailModal = modal;
        return {
            modal,
            box: modal.querySelector("[data-detail-body]")
        };
    }

    function closeGroupDetailModal() {
        activeGroup = null;
        activeGroupMembers = [];
        if (groupDetailModal) {
            groupDetailModal.classList.add("hidden");
        }
        if (fallbackDetailModal) {
            fallbackDetailModal.classList.add("hidden");
            fallbackDetailModal.style.display = "none";
        }
    }

    function renderGroupDetail(group, members = []) {
        const { modal, box } = ensureFallbackDetailModal();
        if (!box || !group) return;

        const isOwner = Boolean(
            group.isOwner ||
            (currentUser && normalize(group.owner) === normalize(currentUser.username))
        );

        const memberRows = members.length
            ? members.map(m => `
                <li style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08);">
                    <span><strong>${escapeHTML(m.username)}</strong> <small style="opacity:.7;">(${escapeHTML(m.role || "member")})</small></span>
                    <span style="font-size:12px;opacity:.8;">${m.online ? "Đang hoạt động" : "Offline"}</span>
                </li>
            `).join("")
            : `<li style="opacity:.7;padding:6px 0;">Chưa có danh sách thành viên.</li>`;

        let actionButtonsHTML = "";
        if (isOwner) {
            actionButtonsHTML = `
                <button type="button" data-group-delete="${escapeHTML(group.id)}" style="padding:8px 14px;border-radius:8px;border:none;background:#ef4444;color:#fff;font-weight:600;cursor:pointer;">Xóa nhóm</button>
            `;
        } else if (group.isMember) {
            actionButtonsHTML = `
                <button type="button" data-group-leave="${escapeHTML(group.id)}" style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer;">Rời nhóm</button>
            `;
        } else if (group.privacy !== "private") {
            actionButtonsHTML = `
                <button type="button" data-group-join="${escapeHTML(group.id)}" style="padding:8px 14px;border-radius:8px;border:none;background:#5865f2;color:#fff;font-weight:600;cursor:pointer;">Tham gia nhóm</button>
            `;
        } else {
            actionButtonsHTML = `<span style="font-size:13px;opacity:.75;">Nhóm riêng tư</span>`;
        }

        box.innerHTML = `
            ${group.cover && isImageAvatar(group.cover) ? `
                <div style="margin-bottom:12px;border-radius:10px;overflow:hidden;max-height:150px;">
                    <img src="${escapeHTML(group.cover)}" alt="Ảnh bìa nhóm" style="width:100%;height:150px;object-fit:cover;display:block;">
                </div>
            ` : ""}
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
                <div style="width:48px;height:48px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.25);flex-shrink:0;">
                    ${renderAvatar(group.avatar, group.name)}
                </div>
                <div>
                    <div style="font-size:17px;font-weight:700;">${escapeHTML(group.name)}</div>
                    <div style="font-size:12px;opacity:.75;">
                        Chủ nhóm: ${escapeHTML(group.owner || "—")} ·
                        ${group.privacy === "private" ? "Riêng tư" : "Công khai"} ·
                        ${Number(group.memberCount || 0)} thành viên
                    </div>
                </div>
            </div>
            <p style="margin:0 0 14px;font-size:14px;line-height:1.45;white-space:pre-line;">${escapeHTML(group.description || "Chưa có mô tả.")}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
                ${actionButtonsHTML}
            </div>
            <div>
                <div style="font-size:13px;font-weight:600;margin-bottom:6px;">Thành viên (${members.length})</div>
                <ul style="list-style:none;margin:0;padding:0;">${memberRows}</ul>
            </div>
        `;

        modal.classList.remove("hidden");
        if (modal === fallbackDetailModal) {
            modal.style.display = "flex";
        }
    }

    function createGroupCardElement(group) {
        const card = document.createElement("div");
        card.className = "social-group-card";
        card.dataset.groupId = String(group.id || "");
        card.style.cssText =
            "border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:12px;";

        const isOwner = Boolean(
            group.isOwner ||
            (currentUser && normalize(group.owner) === normalize(currentUser.username))
        );

        let actionBtn = "";
        if (isOwner) {
            actionBtn = `<button type="button" class="group-action-btn danger" data-group-delete="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:none;background:#ef4444;color:#fff;cursor:pointer;">Xóa</button>`;
        } else if (group.isMember) {
            actionBtn = `<button type="button" class="group-action-btn" data-group-leave="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer;">Rời nhóm</button>`;
        } else if (group.privacy !== "private") {
            actionBtn = `<button type="button" class="group-action-btn primary" data-group-join="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Tham gia</button>`;
        }

        card.innerHTML = `
            <div style="display:flex;gap:10px;align-items:center;min-width:0;flex:1;cursor:pointer;" data-group-open="${escapeHTML(group.id)}">
                <div style="width:42px;height:42px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);flex-shrink:0;">
                    ${renderAvatar(group.avatar, group.name)}
                </div>
                <div style="min-width:0;">
                    <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(group.name)}</div>
                    <small style="opacity:.75;display:block;">
                        ${group.privacy === "private" ? "Riêng tư" : "Công khai"} · ${Number(group.memberCount || 0)} thành viên · Chủ: ${escapeHTML(group.owner || "")}
                    </small>
                </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
                <button type="button" data-group-open="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Xem</button>
                ${actionBtn}
            </div>
        `;

        return card;
    }

    function renderGroupsLists() {
        if (groupsListEl) {
            groupsListEl.innerHTML = "";
            if (!allGroups.length) {
                groupsListEl.textContent = "Chưa có nhóm nào.";
            } else {
                allGroups.forEach(group => {
                    groupsListEl.appendChild(createGroupCardElement(group));
                });
            }
        }

        if (myGroupsListEl) {
            myGroupsListEl.innerHTML = "";
            if (!myGroups.length) {
                myGroupsListEl.textContent = "Bạn chưa tham gia nhóm nào.";
            } else {
                myGroups.forEach(group => {
                    myGroupsListEl.appendChild(createGroupCardElement(group));
                });
            }
        }
    }

    /* =====================================================
       M4 SOCIAL GROUPS - API ACTIONS
    ===================================================== */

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
            setMessage(groupFeedbackEl, error.message || "Không thể tải danh sách nhóm.");
        } finally {
            groupsLoading = false;
        }
    }

    async function submitCreateGroup(payload) {
        const data = await requestJSON("/api/groups", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (data.group) {
            if (!allGroups.some(g => String(g.id) === String(data.group.id))) {
                allGroups.unshift(data.group);
            }
            if (!myGroups.some(g => String(g.id) === String(data.group.id))) {
                myGroups.unshift(data.group);
            }
            renderGroupsLists();
        } else {
            await loadGroupsData();
        }

        setMessage(groupFeedbackEl, data.message || "Tạo nhóm thành công.");
        return data;
    }

    async function openGroupDetail(groupId) {
        if (!groupId) return;
        try {
            const [detailRes, membersRes] = await Promise.all([
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}`),
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}/members`).catch(() => ({ members: [] }))
            ]);

            activeGroup = detailRes.group || null;
            activeGroupMembers = Array.isArray(membersRes.members) ? membersRes.members : [];

            if (activeGroup) {
                renderGroupDetail(activeGroup, activeGroupMembers);
            }
        } catch (error) {
            alert(error.message || "Không thể mở chi tiết nhóm.");
        }
    }

    async function joinGroupById(groupId) {
        if (!groupId) return;
        try {
            const data = await requestJSON(
                `/api/groups/${encodeURIComponent(groupId)}/join`,
                { method: "POST" }
            );
            setMessage(groupFeedbackEl, data.message || "Đã tham gia nhóm.");
            await loadGroupsData();
            if (activeGroup && String(activeGroup.id) === String(groupId)) {
                await openGroupDetail(groupId);
            }
        } catch (error) {
            alert(error.message || "Không thể tham gia nhóm.");
        }
    }

    async function leaveGroupById(groupId) {
        if (!groupId) return;
        try {
            const data = await requestJSON(
                `/api/groups/${encodeURIComponent(groupId)}/leave`,
                { method: "POST" }
            );
            setMessage(groupFeedbackEl, data.message || "Đã rời nhóm.");
            await loadGroupsData();
            if (activeGroup && String(activeGroup.id) === String(groupId)) {
                await openGroupDetail(groupId);
            }
        } catch (error) {
            alert(error.message || "Không thể rời nhóm.");
        }
    }

    async function deleteGroupById(groupId) {
        if (!groupId) return;
        if (!window.confirm("Bạn có chắc muốn xóa nhóm này không?")) return;

        try {
            const data = await requestJSON(
                `/api/groups/${encodeURIComponent(groupId)}`,
                { method: "DELETE" }
            );
            setMessage(groupFeedbackEl, data.message || "Đã xóa nhóm.");
            allGroups = allGroups.filter(g => String(g.id) !== String(groupId));
            myGroups = myGroups.filter(g => String(g.id) !== String(groupId));
            renderGroupsLists();
            if (activeGroup && String(activeGroup.id) === String(groupId)) {
                closeGroupDetailModal();
            }
        } catch (error) {
            alert(error.message || "Không thể xóa nhóm.");
        }
    }

    /* Gắn sự kiện cho nút tạo nhóm / form tạo nhóm / hành động nhóm */

    groupAvatarInput?.addEventListener("change", () => {
        const file = groupAvatarInput.files?.[0];
        if (!file) {
            selectedGroupAvatar = "";
            return;
        }
        readImageDataURL(
            file,
            7 * 1024 * 1024,
            url => {
                selectedGroupAvatar = url;
                setMessage(groupFeedbackEl, "");
            },
            err => {
                groupAvatarInput.value = "";
                selectedGroupAvatar = "";
                setMessage(groupFeedbackEl, err);
            }
        );
    });

    groupCoverInput?.addEventListener("change", () => {
        const file = groupCoverInput.files?.[0];
        if (!file) {
            selectedGroupCover = "";
            return;
        }
        readImageDataURL(
            file,
            10 * 1024 * 1024,
            url => {
                selectedGroupCover = url;
                setMessage(groupFeedbackEl, "");
            },
            err => {
                groupCoverInput.value = "";
                selectedGroupCover = "";
                setMessage(groupFeedbackEl, err);
            }
        );
    });

    createGroupForm?.addEventListener("submit", async event => {
        event.preventDefault();
        const name = (groupNameInput?.value || "").trim();
        const description = (groupDescInput?.value || "").trim();
        const privacy = groupPrivacyInput?.value || "public";

        if (name.length < 2) {
            setMessage(groupFeedbackEl, "Tên nhóm phải có ít nhất 2 ký tự.");
            return;
        }

        if (submitCreateGroupBtn) {
            submitCreateGroupBtn.disabled = true;
            submitCreateGroupBtn.textContent = "Đang tạo...";
        }

        try {
            await submitCreateGroup({
                name,
                description,
                privacy,
                avatar: selectedGroupAvatar,
                cover: selectedGroupCover
            });
            createGroupForm.reset();
            selectedGroupAvatar = "";
            selectedGroupCover = "";
            closeCreateGroupModal();
        } catch (error) {
            setMessage(groupFeedbackEl, error.message || "Không thể tạo nhóm.");
        } finally {
            if (submitCreateGroupBtn) {
                submitCreateGroupBtn.disabled = false;
                submitCreateGroupBtn.textContent = "Tạo nhóm";
            }
        }
    });

    submitCreateGroupBtn?.addEventListener("click", async () => {
        if (createGroupForm) return;
        const name = (groupNameInput?.value || "").trim();
        const description = (groupDescInput?.value || "").trim();
        const privacy = groupPrivacyInput?.value || "public";

        if (name.length < 2) {
            setMessage(groupFeedbackEl, "Tên nhóm phải có ít nhất 2 ký tự.");
            return;
        }

        submitCreateGroupBtn.disabled = true;
        submitCreateGroupBtn.textContent = "Đang tạo...";

        try {
            await submitCreateGroup({
                name,
                description,
                privacy,
                avatar: selectedGroupAvatar,
                cover: selectedGroupCover
            });
            if (groupNameInput) groupNameInput.value = "";
            if (groupDescInput) groupDescInput.value = "";
            selectedGroupAvatar = "";
            selectedGroupCover = "";
            closeCreateGroupModal();
        } catch (error) {
            setMessage(groupFeedbackEl, error.message || "Không thể tạo nhóm.");
        } finally {
            submitCreateGroupBtn.disabled = false;
            submitCreateGroupBtn.textContent = "Tạo nhóm";
        }
    });

    document.addEventListener("click", event => {
        const openCreateTrigger = event.target.closest(
            "#openCreateGroup, #createGroupBtn, [data-open-create-group], [data-create-group]"
        );
        if (openCreateTrigger) {
            event.preventDefault();
            openCreateGroupModal();
            return;
        }

        const closeCreateTrigger = event.target.closest(
            "#closeCreateGroup, [data-close-create-group]"
        );
        if (closeCreateTrigger) {
            event.preventDefault();
            closeCreateGroupModal();
            return;
        }

        const openGroupTrigger = event.target.closest("[data-group-open]");
        if (openGroupTrigger) {
            event.preventDefault();
            openGroupDetail(openGroupTrigger.dataset.groupOpen);
            return;
        }

        const joinGroupTrigger = event.target.closest("[data-group-join]");
        if (joinGroupTrigger) {
            event.preventDefault();
            joinGroupById(joinGroupTrigger.dataset.groupJoin);
            return;
        }

        const leaveGroupTrigger = event.target.closest("[data-group-leave]");
        if (leaveGroupTrigger) {
            event.preventDefault();
            leaveGroupById(leaveGroupTrigger.dataset.groupLeave);
            return;
        }

        const deleteGroupTrigger = event.target.closest("[data-group-delete]");
        if (deleteGroupTrigger) {
            event.preventDefault();
            deleteGroupById(deleteGroupTrigger.dataset.groupDelete);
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

        if (usernameText) usernameText.textContent = username;
        if (accountUsername) accountUsername.textContent = username;

        setAvatarElement(userAvatar, avatar, username);
        setAvatarElement(accountAvatar, avatar, username);
        setAvatarElement(settingsAvatar, avatar, username);

        syncM4SocialAccount();
        updateSocialProfile();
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

            currentUser = {
                username: String(data.user.username),
                avatar: data.user.avatar || getInitial(data.user.username),
                bio: data.user.bio || "",
                cover: data.user.cover || "",
                friendCount: Number(data.user.friendCount ?? 0)
            };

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

            loadFriends();
            loadFriendRequests();
            loadSocialFeed();
            loadGroupsData();

            if (currentChatUser) requestHistory();
        });

        socket.on("connect_error", error => {
            console.error("[SOCKET] Connection error:", error);
        });

        socket.on("disconnect", reason => {
            console.log("[SOCKET] Disconnected:", reason);
        });

        socket.on("current_user", user => {
            if (!user) return;

            currentUser = {
                ...currentUser,
                ...user
            };

            updateCurrentUserUI();
        });

        /* SOCIAL EVENTS */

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

            renderSocialFeed();
            renderOwnProfilePosts();
        });

        socket.on("profile_updated", data => {
            if (!data || !data.username) return;

            if (data.avatar) {
                updateUserAvatar(data.username, data.avatar);
            }

            if (currentUser && normalize(currentUser.username) === normalize(data.username)) {
                currentUser = {
                    ...currentUser,
                    avatar: data.avatar || currentUser.avatar,
                    bio: data.bio !== undefined ? data.bio : currentUser.bio,
                    cover: data.cover !== undefined ? data.cover : currentUser.cover
                };
                updateCurrentUserUI();
            }

            if (currentChatUser && normalize(currentChatUser.username) === normalize(data.username)) {
                currentChatUser = {
                    ...currentChatUser,
                    avatar: data.avatar || currentChatUser.avatar,
                    bio: data.bio !== undefined ? data.bio : currentChatUser.bio,
                    cover: data.cover !== undefined ? data.cover : currentChatUser.cover
                };
                updateChatHeader();
                updateProfile();
            }
        });

        /* GROUP EVENTS */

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

        socket.on("group_member_joined", data => {
            if (!data?.groupId) return;
            allGroups = allGroups.map(g =>
                String(g.id) === String(data.groupId)
                    ? { ...g, memberCount: Number(data.memberCount ?? g.memberCount ?? 0) }
                    : g
            );
            myGroups = myGroups.map(g =>
                String(g.id) === String(data.groupId)
                    ? { ...g, memberCount: Number(data.memberCount ?? g.memberCount ?? 0) }
                    : g
            );
            renderGroupsLists();
            if (activeGroup && String(activeGroup.id) === String(data.groupId)) {
                openGroupDetail(data.groupId);
            }
        });

        socket.on("group_member_left", data => {
            if (!data?.groupId) return;
            allGroups = allGroups.map(g =>
                String(g.id) === String(data.groupId)
                    ? { ...g, memberCount: Number(data.memberCount ?? g.memberCount ?? 0) }
                    : g
            );
            myGroups = myGroups.map(g =>
                String(g.id) === String(data.groupId)
                    ? { ...g, memberCount: Number(data.memberCount ?? g.memberCount ?? 0) }
                    : g
            );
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
                closeGroupDetailModal();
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
            alert(data?.error || "Không thể gửi tin nhắn.");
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

            if (
                currentChatUser &&
                normalize(currentChatUser.username) === normalize(data.username)
            ) {
                currentChatUser.online = !!data.online;
                updateChatHeader();
                updateProfile();
            }

            renderFriends();
        });

        /* FRIEND REQUEST */

        socket.on("friend_request", () => {
            loadFriendRequests();
            playMessageSound();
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
                currentUser.avatar = data.avatar;
                updateCurrentUserUI();
            }
        });

        /* USERNAME CHANGED */

        socket.on("username_changed", data => {
            if (!data || !data.username) return;

            const oldUsername = data.oldUsername || currentUser.username;

            currentUser.username = data.username;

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
            if (!data) return;

            if (data.avatar) currentUser.avatar = data.avatar;

            updateCurrentUserUI();
            updateUserAvatar(currentUser.username, currentUser.avatar);
        });

        socket.on("avatar_error", data => {
            alert(data?.error || "Không thể đổi avatar.");
        });
    }

    /* =====================================================
       FRIENDS
    ===================================================== */

    async function loadFriends() {
        if (!currentUser) return;

        try {
            const data = await requestJSON(
                `/api/friends/${encodeURIComponent(currentUser.username)}`
            );

            friends = Array.isArray(data.friends) ? data.friends : [];
            if (typeof data.friendCount === "number") {
                currentUser.friendCount = data.friendCount;
            }
            renderFriends();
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

    function createFriendElement(user) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "dm-user";
        button.dataset.user = user.username;

        button.innerHTML = `
            <span class="dm-avatar">
                ${renderAvatar(user.avatar, user.username)}
                <i class="presence ${user.online ? "online" : ""}"></i>
            </span>

            <span class="dm-user-info">
                <strong>${escapeHTML(user.username)}</strong>
                <small>${user.online ? "Đang hoạt động" : "Offline"}</small>
            </span>
        `;

        button.addEventListener("click", () => {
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
                <div class="friend-request-info">
                    <strong>${escapeHTML(from)}</strong>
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
            online: !!user.online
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
       CHAT HEADER
    ===================================================== */

    function updateChatHeader() {
        if (!currentChatUser) return;

        const username = currentChatUser.username;
        const avatar = avatarValue(currentChatUser);

        if (channelName) channelName.textContent = username;

        if (channelTopic) {
            channelTopic.textContent = currentChatUser.online
                ? "Đang hoạt động"
                : "Offline";
        }

        setAvatarElement(chatUserAvatar, avatar, username);
    }

    /* =====================================================
       PROFILE
    ===================================================== */

    function updateProfile() {
        if (!currentChatUser) return;

        const username = currentChatUser.username;
        const avatar = avatarValue(currentChatUser);

        if (privateUsername) privateUsername.textContent = username;

        if (privateStatus) {
            privateStatus.textContent = currentChatUser.online
                ? "Online"
                : "Offline";
        }

        setAvatarElement(privateAvatar, avatar, username);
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

        let bubbleHTML = "";

        if (text) {
            bubbleHTML = `
                <div class="message-bubble">
                    <span class="message-text">${escapeHTML(text)}</span>
                </div>
            `;
        }

        const avatarHTML = `
            <div class="message-avatar" data-avatar-user="${escapeHTML(username)}">
                ${renderAvatar(avatar, username)}
            </div>
        `;

        const contentHTML = `
            <div class="message-content">
                ${replyHTML}
                ${bubbleHTML}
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
            alert("Chưa kết nối máy chủ.");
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

    /* =====================================================
       SEND IMAGE
    ===================================================== */

    function sendImageFile(file) {
        if (!file) return;

        if (!currentUser || !currentChatUser) return;

        if (!socket?.connected) {
            alert("Chưa kết nối máy chủ.");
            return;
        }

        readImageDataURL(
            file,
            7 * 1024 * 1024,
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
            err => alert(err)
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

        document.querySelectorAll(".dm-user").forEach(element => {
            if (normalize(element.dataset.user) !== normalize(username)) return;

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
            if (normalize(row.dataset.username) !== normalize(username)) return;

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
            alert("Hãy chọn một người trước.");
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

    avatarUpload?.addEventListener("change", () => {
        const file = avatarUpload.files?.[0];

        if (!file) return;

        readImageDataURL(
            file,
            7 * 1024 * 1024,
            avatar => {
                currentUser.avatar = avatar;
                updateCurrentUserUI();
                updateAvatar(avatar);
            },
            err => alert(err)
        );

        avatarUpload.value = "";
    });

    function updateAvatar(avatar) {
        if (!socket?.connected) {
            alert("Chưa kết nối máy chủ.");
            return;
        }

        socket.emit("update_avatar", { avatar });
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
                    alert(`Không tìm thấy tài khoản "${username}".`);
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
            closeCreateGroupModal();
            closeGroupDetailModal();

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
        await loadGroupsData();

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
