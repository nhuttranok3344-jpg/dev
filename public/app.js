"use strict";

/* =========================================================
   M4 CHAT + M4 SOCIAL - APP.JS
   - Giữ nguyên chức năng M4 Chat gốc
   - Đăng bài viết, đăng ảnh bài viết, xem trước ảnh, bảng tin, xóa bài viết
   - Trang cá nhân, chỉnh sửa hồ sơ (bio/avatar/cover), đếm bạn bè
   - Tìm kiếm người dùng, danh sách bạn bè, lời mời kết bạn
   - Tạo nhóm, danh sách nhóm, chi tiết nhóm, thành viên,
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

    /* GROUPS STATE */

    let allGroups = [];
    let myGroups = [];
    let activeGroup = null;
    let activeGroupMembers = [];
    let groupsLoading = false;
    let createGroupModalEl = null;
    let editProfileModalEl = null;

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
            friendCount
        };

        window.M4Auth = Object.freeze(socialUser);

        window.dispatchEvent(
            new CustomEvent("m4:auth-ready", {
                detail: socialUser
            })
        );

        if (socialSidebarName) {
            socialSidebarName.textContent = socialUser.username;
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
            socialProfileName.textContent = currentUser.username;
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
                currentUser = {
                    ...currentUser,
                    username: res.profile.username,
                    avatar: res.profile.avatar || currentUser.avatar,
                    bio: res.profile.bio || "",
                    cover: res.profile.cover || "",
                    friendCount: Number(res.profile.friendCount ?? currentUser.friendCount ?? 0)
                };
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
       M4 SOCIAL - IMAGE PREVIEW
    ===================================================== */

    function removeSocialPreview() {
        if (socialPostPreview) {
            socialPostPreview.innerHTML = "";
        }
    }

    function showSocialPreview(image) {
        if (!socialPostPreview) return;

        socialPostPreview.innerHTML = "";

        const wrap = document.createElement("div");
        wrap.className = "social-post-preview";
        wrap.style.position = "relative";
        wrap.style.display = "inline-block";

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

        wrap.appendChild(img);
        wrap.appendChild(removeButton);
        socialPostPreview.appendChild(wrap);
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

        if (!ownPosts.length) {
            socialProfilePosts.textContent = "Bạn chưa có bài viết nào.";
            return;
        }

        ownPosts.forEach(post => {
            renderSocialPost(post, socialProfilePosts);
        });
    }

    socialGlobalSearch?.addEventListener("input", () => {
        renderSocialFeed();
        renderGroupsLists();
    });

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

    publishStoryButton?.addEventListener("click", () => {
        setMessage(
            storyFeedback,
            "Tính năng Story chưa có API trên server.js hiện tại."
        );
    });

    /* =====================================================
       M4 SOCIAL - VIEW NAVIGATION HOOKS
    ===================================================== */

    document.querySelectorAll('[data-social-view="feed"]').forEach(button => {
        button.addEventListener("click", () => {
            loadSocialFeed();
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
       M4 SOCIAL GROUPS - CREATE, LIST, DETAIL, ACTIONS
    ===================================================== */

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
                7 * 1024 * 1024,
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

    createGroupButton?.addEventListener("click", () => {
        if (!currentUser) {
            alert("Bạn cần đăng nhập trước.");
            return;
        }
        ensureCreateGroupModal().openModal();
    });

    function closeGroupDetailPanel() {
        activeGroup = null;
        activeGroupMembers = [];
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
            "border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:12px;";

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

        card.innerHTML = `
            <div data-group-open="${escapeHTML(group.id)}" style="display:flex;gap:10px;align-items:center;min-width:0;flex:1;cursor:pointer;">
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
                <button type="button" data-group-open="${escapeHTML(group.id)}" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Chi tiết</button>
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

    function renderGroupDetailView(group, members = []) {
        if (!socialGroupDetail || !group) return;

        socialGroupDetail.hidden = false;

        const isOwner = Boolean(
            group.isOwner ||
            (currentUser && normalize(group.owner) === normalize(currentUser.username))
        );

        let actionButtons = "";
        if (isOwner) {
            actionButtons = `<button type="button" data-group-delete="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:none;background:#ef4444;color:#fff;cursor:pointer;">Xóa nhóm</button>`;
        } else if (group.isMember) {
            actionButtons = `<button type="button" data-group-leave="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer;">Rời nhóm</button>`;
        } else if (group.privacy !== "private") {
            actionButtons = `<button type="button" data-group-join="${escapeHTML(group.id)}" style="padding:7px 12px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Tham gia nhóm</button>`;
        }

        if (socialGroupHeader) {
            socialGroupHeader.innerHTML = `
                <div style="border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:14px;margin-top:14px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
                        <strong>${escapeHTML(group.name)}</strong>
                        <button type="button" data-close-group-detail style="padding:5px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer;">Đóng</button>
                    </div>
                    <p style="margin:0 0 10px;opacity:.85;">${escapeHTML(group.description || "Chưa có mô tả.")}</p>
                    <small style="display:block;opacity:.75;margin-bottom:10px;">
                        Chủ nhóm: ${escapeHTML(group.owner || "—")} · ${group.privacy === "private" ? "Riêng tư" : "Công khai"} · ${Number(group.memberCount || 0)} thành viên
                    </small>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">${actionButtons}</div>
                </div>
            `;
        }

        if (socialGroupMembers) {
            const rows = members.length
                ? members.map(m => `
                    <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08);">
                        <span><strong>${escapeHTML(m.username)}</strong> <small style="opacity:.7;">(${escapeHTML(m.role || "member")})</small></span>
                        <small style="opacity:.75;">${m.online ? "Đang hoạt động" : "Offline"}</small>
                    </div>
                `).join("")
                : `<div style="opacity:.7;">Chưa có thành viên.</div>`;

            socialGroupMembers.innerHTML = `
                <div style="border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;margin-top:10px;">
                    <div style="font-weight:600;margin-bottom:6px;">Thành viên (${members.length})</div>
                    ${rows}
                </div>
            `;
        }

        if (socialGroupPosts) {
            socialGroupPosts.innerHTML = "";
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
            const [detailRes, membersRes] = await Promise.all([
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}`),
                requestJSON(`/api/groups/${encodeURIComponent(groupId)}/members`).catch(() => ({ members: [] }))
            ]);

            activeGroup = detailRes.group || null;
            activeGroupMembers = Array.isArray(membersRes.members) ? membersRes.members : [];

            if (activeGroup) {
                renderGroupDetailView(activeGroup, activeGroupMembers);
            }
        } catch (error) {
            alert(error.message || "Không thể mở chi tiết nhóm.");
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
        } catch (error) {
            alert(error.message || "Không thể tham gia nhóm.");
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
        } catch (error) {
            alert(error.message || "Không thể rời nhóm.");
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
        } catch (error) {
            alert(error.message || "Không thể xóa nhóm.");
        }
    }

    document.addEventListener("click", event => {
        if (event.target.closest("[data-close-group-detail]")) {
            event.preventDefault();
            closeGroupDetailPanel();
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
                    avatar: data.avatar || currentChatUser.avatar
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
            const count = Number(data.memberCount);
            if (Number.isFinite(count)) {
                allGroups = allGroups.map(g => String(g.id) === String(data.groupId) ? { ...g, memberCount: count } : g);
                myGroups = myGroups.map(g => String(g.id) === String(data.groupId) ? { ...g, memberCount: count } : g);
                renderGroupsLists();
            }
            if (activeGroup && String(activeGroup.id) === String(data.groupId)) {
                openGroupDetail(data.groupId);
            }
        });

        socket.on("group_member_left", data => {
            if (!data?.groupId) return;
            const count = Number(data.memberCount);
            if (Number.isFinite(count)) {
                allGroups = allGroups.map(g => String(g.id) === String(data.groupId) ? { ...g, memberCount: count } : g);
                myGroups = myGroups.map(g => String(g.id) === String(data.groupId) ? { ...g, memberCount: count } : g);
                renderGroupsLists();
            }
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

            renderFriends();
            renderSocialFriendsList();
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
       FRIENDS & SOCIAL FRIEND SEARCH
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
                    <div style="width:36px;height:36px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);">
                        ${renderAvatar(user.avatar, user.username)}
                    </div>
                    <div>
                        <strong>${escapeHTML(user.username)}</strong>
                        <small style="display:block;opacity:.75;">${user.online ? "Đang hoạt động" : "Offline"}</small>
                    </div>
                </div>
                <button type="button" data-chat-with="${escapeHTML(user.username)}" style="padding:6px 12px;border-radius:7px;border:none;background:#5865f2;color:#fff;cursor:pointer;">Nhắn tin</button>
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
                        <div style="width:42px;height:42px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:rgba(88,101,242,.22);">
                            ${renderAvatar(u.avatar, u.username)}
                        </div>
                        <div>
                            <strong>${escapeHTML(u.username)}</strong>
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

            searchedProfile.querySelector("[data-search-add]")?.addEventListener("click", btn => {
                if (!socket?.connected) {
                    alert("Chưa kết nối máy chủ.");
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
            closeGroupDetailPanel();

            if (createGroupModalEl) {
                createGroupModalEl.classList.add("hidden");
                createGroupModalEl.style.display = "none";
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
