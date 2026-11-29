"use strict";

/* =========================================================
   M4 CHAT + M4 SOCIAL - APP.JS
   - Giữ chức năng M4 Chat gốc
   - Đăng bài viết
   - Đăng ảnh bài viết
   - Xem trước ảnh
   - Bảng tin
   - Xóa bài viết
   - Trang cá nhân và bài viết cá nhân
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
            )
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

        if (!file.type.startsWith("image/")) {
            setMessage(postFeedback, "Vui lòng chọn file ảnh.");
            socialPostMedia.value = "";
            return;
        }

        if (file.size > 7 * 1024 * 1024) {
            setMessage(postFeedback, "Ảnh quá lớn. Dung lượng tối đa 7MB.");
            socialPostMedia.value = "";
            return;
        }

        setMessage(postFeedback, "Đang đọc ảnh...");

        const reader = new FileReader();

        reader.onload = () => {
            const result = String(reader.result || "");

            if (!result.startsWith("data:image/")) {
                setMessage(postFeedback, "Không thể đọc ảnh.");
                return;
            }

            selectedPostImage = result;
            showSocialPreview(result);

            setMessage(postFeedback, "Đã chọn ảnh. Bạn có thể đăng bài.");
        };

        reader.onerror = () => {
            setMessage(postFeedback, "Không đọc được ảnh.");
        };

        reader.readAsDataURL(file);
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

        if (post.mine) {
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

                try {
                    const response = await fetch(
                        `/api/posts/${encodeURIComponent(post.id)}`,
                        {
                            method: "DELETE",
                            credentials: "include"
                        }
                    );

                    const data = await response.json().catch(() => ({}));

                    if (!response.ok) {
                        throw new Error(data.message || "Không thể xóa bài viết.");
                    }

                    article.remove();

                    socialPosts = socialPosts.filter(
                        item => String(item.id) !== String(post.id)
                    );

                    setMessage(postFeedback, "Đã xóa bài viết.");
                    loadSocialFeed();
                } catch (error) {
                    setMessage(
                        postFeedback,
                        error.message || "Có lỗi khi xóa bài viết."
                    );
                }
            });

            actions.appendChild(deleteButton);
            article.appendChild(actions);
        }

        target.appendChild(article);
    }

    function renderSocialPosts(posts, target = socialFeedList) {
        if (!target) return;

        target.innerHTML = "";

        if (!Array.isArray(posts) || posts.length === 0) {
            const empty = document.createElement("div");
            empty.className = "social-empty";
            empty.textContent = "Chưa có bài viết nào.";
            target.appendChild(empty);
            return;
        }

        posts.forEach(post => renderSocialPost(post, target));
    }

    /* =====================================================
       M4 SOCIAL - LOAD FEED
    ===================================================== */

    async function loadSocialFeed() {
        if (!socialFeedList || socialFeedLoading) return;

        socialFeedLoading = true;

        try {
            const response = await fetch("/api/posts", {
                method: "GET",
                credentials: "include",
                headers: {
                    "Accept": "application/json"
                }
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message || "Không thể tải bảng tin."
                );
            }

            socialPosts = Array.isArray(data.posts)
                ? data.posts
                : [];

            renderSocialPosts(socialPosts);
        } catch (error) {
            socialFeedList.innerHTML = "";

            const errorBox = document.createElement("div");
            errorBox.className = "social-empty";
            errorBox.textContent =
                error.message || "Không thể tải bảng tin.";

            socialFeedList.appendChild(errorBox);
        } finally {
            socialFeedLoading = false;
        }
    }

    /* =====================================================
       M4 SOCIAL - CREATE POST
    ===================================================== */

    async function publishSocialPost() {
        if (!currentUser) {
            setMessage(postFeedback, "Bạn cần đăng nhập để đăng bài.");
            return;
        }

        const content = String(socialPostText?.value || "").trim();

        if (!content && !selectedPostImage) {
            setMessage(postFeedback, "Hãy nhập nội dung hoặc chọn ảnh.");
            return;
        }

        if (content.length > 10000) {
            setMessage(postFeedback, "Nội dung bài viết quá dài.");
            return;
        }

        if (publishPostButton) {
            publishPostButton.disabled = true;
            publishPostButton.textContent = "Đang đăng...";
        }

        try {
            const response = await fetch("/api/posts", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    content,
                    image: selectedPostImage
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message || "Không thể đăng bài viết."
                );
            }

            if (socialPostText) socialPostText.value = "";

            if (socialPostMedia) socialPostMedia.value = "";

            selectedPostImage = "";
            removeSocialPreview();

            setMessage(postFeedback, "Đăng bài thành công.");

            await loadSocialFeed();
            await loadMySocialPosts();
        } catch (error) {
            setMessage(
                postFeedback,
                error.message || "Có lỗi khi đăng bài."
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

    /* =====================================================
       M4 SOCIAL - MY PROFILE POSTS
    ===================================================== */

    async function loadMySocialPosts() {
        if (!socialProfilePosts || !currentUser) return;

        try {
            const response = await fetch("/api/posts", {
                method: "GET",
                credentials: "include"
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) return;

            const posts = Array.isArray(data.posts)
                ? data.posts.filter(post =>
                    normalize(post.username) ===
                    normalize(currentUser.username)
                )
                : [];

            renderSocialPosts(posts, socialProfilePosts);
        } catch (error) {
            console.error("Load profile posts:", error);
        }
    }

    /* =====================================================
       M4 SOCIAL - PROFILE DISPLAY
    ===================================================== */

    function renderMySocialProfile() {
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
                currentUser.bio || "Chưa có tiểu sử.";
        }

        loadMySocialPosts();
    }

    /* =====================================================
       M4 SOCIAL - ACCOUNT UPDATE
    ===================================================== */

    function refreshSocialAccount() {
        syncM4SocialAccount();
        renderMySocialProfile();
    }

    /* =====================================================
       API HELPERS
    ===================================================== */

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            credentials: "include",
            ...options,
            headers: {
                "Accept": "application/json",
                ...(options.headers || {})
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message || "Yêu cầu không thành công."
            );
        }

        return data;
    }

    /* =====================================================
       AUTH
    ===================================================== */

    async function checkCurrentUser() {
        try {
            const data = await apiRequest("/api/me");

            currentUser = data.user || data;

            if (!currentUser || !currentUser.username) {
                currentUser = null;
                return false;
            }

            return true;
        } catch {
            currentUser = null;
            return false;
        }
    }

    function showLoggedInUI() {
        if (!currentUser) return;

        if (usernameText) {
            usernameText.textContent = currentUser.username;
        }

        setAvatarElement(
            userAvatar,
            currentUser.avatar,
            currentUser.username
        );

        setAvatarElement(
            accountAvatar,
            currentUser.avatar,
            currentUser.username
        );

        if (accountUsername) {
            accountUsername.textContent = currentUser.username;
        }

        refreshSocialAccount();

        document.body.classList.add("logged-in");
        document.body.classList.remove("logged-out");
    }

    function showLoggedOutUI() {
        currentUser = null;

        if (usernameText) {
            usernameText.textContent = "Chưa đăng nhập";
        }

        clearM4SocialAccount();

        document.body.classList.remove("logged-in");
        document.body.classList.add("logged-out");
    }

    /* =====================================================
       PLACEHOLDER
       Phần tiếp theo tiếp tục các chức năng M4 Chat gốc.
    ===================================================== */
       /* =====================================================
       M4 SOCIAL - PROFILE EDITOR
       - Sửa tiểu sử
       - Đổi ảnh bìa
       - Xem trước ảnh bìa
       - Lưu hồ sơ
    ===================================================== */

    let selectedCoverImage = "";
    let profileEditorCreated = false;

    function getSocialProfileContainer() {
        return (
            $("socialProfileView") ||
            $("socialProfile") ||
            document.querySelector("[data-social-panel='profile']")
        );
    }

    function createProfileEditor() {
        const container = getSocialProfileContainer();

        if (!container || profileEditorCreated) return;

        profileEditorCreated = true;

        const editor = document.createElement("section");
        editor.className = "m4-social-editor";
        editor.id = "m4ProfileEditor";

        editor.innerHTML = `
            <div class="m4-editor-heading">
                <h3>Chỉnh sửa trang cá nhân</h3>
                <p>Cập nhật thông tin và ảnh bìa của bạn.</p>
            </div>

            <label for="m4ProfileBio">Tiểu sử</label>
            <textarea
                id="m4ProfileBio"
                maxlength="500"
                placeholder="Giới thiệu đôi chút về bạn..."
            ></textarea>

            <label for="m4CoverInput">Ảnh bìa</label>
            <input
                id="m4CoverInput"
                type="file"
                accept="image/png,image/jpeg,image/webp"
            >

            <div id="m4CoverPreview" class="m4-cover-preview">
                <span>Chưa chọn ảnh bìa</span>
            </div>

            <div class="m4-editor-actions">
                <button type="button" id="m4SaveProfile">
                    Lưu thay đổi
                </button>

                <button type="button" id="m4CancelProfile">
                    Hủy
                </button>
            </div>

            <p id="m4ProfileMessage"></p>
        `;

        container.appendChild(editor);

        const bioInput = $("m4ProfileBio");
        const coverInput = $("m4CoverInput");
        const preview = $("m4CoverPreview");
        const saveButton = $("m4SaveProfile");
        const cancelButton = $("m4CancelProfile");

        if (bioInput) {
            bioInput.value = currentUser?.bio || "";
        }

        function renderCoverPreview(image) {
            if (!preview) return;

            preview.innerHTML = "";

            if (!image) {
                preview.textContent = "Chưa chọn ảnh bìa";
                return;
            }

            const img = document.createElement("img");
            img.src = image;
            img.alt = "Ảnh bìa xem trước";

            preview.appendChild(img);
        }

        renderCoverPreview(currentUser?.cover || "");

        coverInput?.addEventListener("change", () => {
            const file = coverInput.files?.[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
                setMessage($("m4ProfileMessage"), "File không phải ảnh.");
                coverInput.value = "";
                return;
            }

            if (file.size > 7 * 1024 * 1024) {
                setMessage(
                    $("m4ProfileMessage"),
                    "Ảnh bìa tối đa 7MB."
                );

                coverInput.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = () => {
                selectedCoverImage = String(reader.result || "");

                renderCoverPreview(selectedCoverImage);

                setMessage(
                    $("m4ProfileMessage"),
                    "Đã chọn ảnh bìa. Hãy nhấn Lưu thay đổi."
                );
            };

            reader.onerror = () => {
                setMessage($("m4ProfileMessage"), "Không đọc được ảnh.");
            };

            reader.readAsDataURL(file);
        });

        saveButton?.addEventListener("click", saveSocialProfile);

        cancelButton?.addEventListener("click", () => {
            if (bioInput) {
                bioInput.value = currentUser?.bio || "";
            }

            selectedCoverImage = "";
            if (coverInput) coverInput.value = "";

            renderCoverPreview(currentUser?.cover || "");

            setMessage($("m4ProfileMessage"), "Đã hủy thay đổi.");
        });
    }

    async function saveSocialProfile() {
        if (!currentUser) {
            setMessage($("m4ProfileMessage"), "Bạn chưa đăng nhập.");
            return;
        }

        const bio = String($("m4ProfileBio")?.value || "").trim();

        const saveButton = $("m4SaveProfile");

        if (saveButton) {
            saveButton.disabled = true;
            saveButton.textContent = "Đang lưu...";
        }

        try {
            const response = await fetch("/api/profile", {
                method: "PUT",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    bio,
                    cover: selectedCoverImage || currentUser.cover || ""
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message || "Không thể lưu hồ sơ."
                );
            }

            const updatedUser = data.user || data.profile || {};

            currentUser = {
                ...currentUser,
                ...updatedUser,
                bio: updatedUser.bio ?? bio,
                cover: updatedUser.cover ??
                    selectedCoverImage ??
                    currentUser.cover
            };

            selectedCoverImage = "";

            refreshSocialAccount();

            const coverInput = $("m4CoverInput");
            if (coverInput) coverInput.value = "";

            setMessage(
                $("m4ProfileMessage"),
                "Đã lưu hồ sơ thành công."
            );

        } catch (error) {
            setMessage(
                $("m4ProfileMessage"),
                error.message || "Lỗi lưu hồ sơ."
            );
        } finally {
            if (saveButton) {
                saveButton.disabled = false;
                saveButton.textContent = "Lưu thay đổi";
            }
        }
    }

    /* =====================================================
       M4 SOCIAL - SHOW COVER
    ===================================================== */

    function renderProfileCover(cover) {
        const coverElement =
            $("socialProfileCover") ||
            $("profileCover") ||
            document.querySelector(".social-profile-cover");

        if (!coverElement) return;

        coverElement.style.backgroundImage = cover
            ? `url("${String(cover).replace(/["\\]/g, "")}")`
            : "none";
    }

    const oldRenderMySocialProfile = renderMySocialProfile;

    renderMySocialProfile = function () {
        oldRenderMySocialProfile();

        if (!currentUser) return;

        renderProfileCover(currentUser.cover || "");

        createProfileEditor();

        const bioInput = $("m4ProfileBio");

        if (bioInput && document.activeElement !== bioInput) {
            bioInput.value = currentUser.bio || "";
        }
    };

    /* =====================================================
       M4 SOCIAL - PROFILE SEARCH
       Tìm hồ sơ người dùng
    ===================================================== */

    function createProfileSearch() {
        const container = getSocialProfileContainer();

        if (!container || $("m4ProfileSearch")) return;

        const searchBox = document.createElement("section");
        searchBox.className = "m4-social-tools";
        searchBox.id = "m4ProfileSearch";

        searchBox.innerHTML = `
            <h3>Tìm kiếm trang cá nhân</h3>

            <div class="m4-social-search-row">
                <input
                    id="m4SearchUsername"
                    type="text"
                    placeholder="Nhập tên người dùng..."
                    maxlength="30"
                >

                <button type="button" id="m4SearchProfileButton">
                    Tìm
                </button>
            </div>

            <div id="m4SearchProfileResult"></div>
        `;

        container.prepend(searchBox);

        $("m4SearchProfileButton")?.addEventListener("click", searchSocialProfile);

        $("m4SearchUsername")?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchSocialProfile();
            }
        });
    }

    async function searchSocialProfile() {
        const username = String(
            $("m4SearchUsername")?.value || ""
        ).trim();

        const result = $("m4SearchProfileResult");

        if (!username) {
            if (result) result.textContent = "Hãy nhập tên người dùng.";
            return;
        }

        if (result) result.textContent = "Đang tìm kiếm...";

        try {
            const data = await apiRequest(
                `/api/profile/${encodeURIComponent(username)}`
            );

            const profile = data.profile || data.user;

            if (!profile) {
                throw new Error("Không tìm thấy hồ sơ.");
            }

            renderSearchedProfile(profile, result);

        } catch (error) {
            if (result) {
                result.textContent =
                    error.message || "Không tìm thấy người dùng.";
            }
        }
    }

    function renderSearchedProfile(profile, target) {
        if (!target) return;

        target.innerHTML = "";

        const card = document.createElement("div");
        card.className = "m4-profile-result-card";

        const avatar = document.createElement("div");
        avatar.className = "m4-profile-result-avatar";
        avatar.innerHTML = renderAvatar(
            profile.avatar,
            profile.username
        );

        const name = document.createElement("h4");
        name.textContent = profile.username || "Người dùng";

        const bio = document.createElement("p");
        bio.textContent = profile.bio || "Chưa có tiểu sử.";

        card.appendChild(avatar);
        card.appendChild(name);
        card.appendChild(bio);

        if (profile.cover) {
            const cover = document.createElement("img");
            cover.className = "m4-profile-result-cover";
            cover.src = profile.cover;
            cover.alt = "Ảnh bìa";
            card.prepend(cover);
        }

        target.appendChild(card);
    }

    /* =====================================================
       M4 SOCIAL - GROUP SYSTEM
       - Tạo nhóm
       - Nhóm công khai / riêng tư
       - Danh sách nhóm
       - Xem nhóm
       - Tham gia / rời nhóm
    ===================================================== */

    let socialGroups = [];

    function getGroupsContainer() {
        return (
            $("socialGroupsView") ||
            $("socialGroups") ||
            document.querySelector("[data-social-panel='groups']")
        );
    }

    function createGroupInterface() {
        const container = getGroupsContainer();

        if (!container || $("m4GroupTools")) return;

        const tools = document.createElement("section");
        tools.className = "m4-social-tools";
        tools.id = "m4GroupTools";

        tools.innerHTML = `
            <div class="m4-editor-heading">
                <h3>Nhóm cộng đồng</h3>
                <p>Tạo nhóm hoặc khám phá các nhóm khác.</p>
            </div>

            <div class="m4-group-create">
                <input
                    id="m4GroupName"
                    type="text"
                    maxlength="60"
                    placeholder="Tên nhóm..."
                >

                <textarea
                    id="m4GroupDescription"
                    maxlength="500"
                    placeholder="Mô tả nhóm..."
                ></textarea>

                <label for="m4GroupPrivacy">Quyền riêng tư</label>

                <select id="m4GroupPrivacy">
                    <option value="public">Công khai</option>
                    <option value="private">Riêng tư</option>
                </select>

                <button type="button" id="m4CreateGroupButton">
                    Tạo nhóm
                </button>

                <p id="m4GroupMessage"></p>
            </div>

            <div class="m4-group-list-heading">
                <h3>Khám phá nhóm</h3>

                <button type="button" id="m4ReloadGroups">
                    Làm mới
                </button>
            </div>

            <div id="m4GroupsList"></div>

            <div id="m4GroupDetail"></div>
        `;

        container.prepend(tools);

        $("m4CreateGroupButton")?.addEventListener(
            "click",
            createSocialGroup
        );

        $("m4ReloadGroups")?.addEventListener(
            "click",
            loadSocialGroups
        );

        loadSocialGroups();
    }

    /* =====================================================
       CREATE GROUP
    ===================================================== */

    async function createSocialGroup() {
        if (!currentUser) {
            setMessage($("m4GroupMessage"), "Bạn cần đăng nhập.");
            return;
        }

        const name = String(
            $("m4GroupName")?.value || ""
        ).trim();

        const description = String(
            $("m4GroupDescription")?.value || ""
        ).trim();

        const privacy = String(
            $("m4GroupPrivacy")?.value || "public"
        );

        if (name.length < 3) {
            setMessage(
                $("m4GroupMessage"),
                "Tên nhóm cần có ít nhất 3 ký tự."
            );
            return;
        }

        if (name.length > 60 || description.length > 500) {
            setMessage(
                $("m4GroupMessage"),
                "Tên hoặc mô tả nhóm quá dài."
            );
            return;
        }

        const button = $("m4CreateGroupButton");

        if (button) {
            button.disabled = true;
            button.textContent = "Đang tạo...";
        }

        try {
            const data = await apiRequest("/api/groups", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    description,
                    privacy
                })
            });

            if ($("m4GroupName")) $("m4GroupName").value = "";
            if ($("m4GroupDescription")) {
                $("m4GroupDescription").value = "";
            }

            setMessage(
                $("m4GroupMessage"),
                data.message || "Tạo nhóm thành công."
            );

            await loadSocialGroups();

        } catch (error) {
            setMessage(
                $("m4GroupMessage"),
                error.message || "Không thể tạo nhóm."
            );
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Tạo nhóm";
            }
        }
    }

    /* =====================================================
       LOAD GROUPS
    ===================================================== */

    async function loadSocialGroups() {
        const list = $("m4GroupsList");

        if (!list) return;

        list.textContent = "Đang tải danh sách nhóm...";

        try {
            const data = await apiRequest("/api/groups");

            socialGroups = Array.isArray(data.groups)
                ? data.groups
                : [];

            renderSocialGroups();

        } catch (error) {
            list.textContent =
                error.message || "Không thể tải danh sách nhóm.";
        }
    }

    function renderSocialGroups() {
        const list = $("m4GroupsList");

        if (!list) return;

        list.innerHTML = "";

        if (!socialGroups.length) {
            list.textContent = "Chưa có nhóm nào.";
            return;
        }

        socialGroups.forEach(group => {
            const card = document.createElement("article");
            card.className = "m4-group-card";

            const name = document.createElement("h4");
            name.textContent = group.name || "Nhóm chưa đặt tên";

            const description = document.createElement("p");
            description.textContent =
                group.description || "Chưa có mô tả.";

            const privacy = document.createElement("small");
            privacy.textContent =
                group.privacy === "private"
                    ? "Nhóm riêng tư"
                    : "Nhóm công khai";

            const members = document.createElement("small");
            members.textContent =
                `Thành viên: ${Number(group.memberCount || 0)}`;

            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.textContent = "Xem nhóm";

            openButton.addEventListener("click", () => {
                openSocialGroup(group.id);
            });

            card.appendChild(name);
            card.appendChild(description);
            card.appendChild(privacy);
            card.appendChild(members);
            card.appendChild(openButton);

            list.appendChild(card);
        });
    }

    /* =====================================================
       GROUP DETAIL
    ===================================================== */

    async function openSocialGroup(groupId) {
        const detail = $("m4GroupDetail");

        if (!detail) return;

        detail.textContent = "Đang tải nhóm...";

        try {
            const data = await apiRequest(
                `/api/groups/${encodeURIComponent(groupId)}`
            );

            const group = data.group || data;

            renderSocialGroupDetail(group);

        } catch (error) {
            detail.textContent =
                error.message || "Không thể mở nhóm.";
        }
    }

    function renderSocialGroupDetail(group) {
        const detail = $("m4GroupDetail");

        if (!detail || !group) return;

        detail.innerHTML = "";

        const card = document.createElement("section");
        card.className = "m4-group-detail-card";

        const title = document.createElement("h3");
        title.textContent = group.name || "Nhóm";

        const description = document.createElement("p");
        description.textContent =
            group.description || "Chưa có mô tả.";

        const privacy = document.createElement("small");
        privacy.textContent =
            group.privacy === "private"
                ? "Riêng tư"
                : "Công khai";

        const button = document.createElement("button");
        button.type = "button";

        button.textContent = group.isMember
            ? "Rời nhóm"
            : group.privacy === "private"
                ? "Gửi yêu cầu tham gia"
                : "Tham gia nhóm";

        button.addEventListener("click", async () => {
            await toggleSocialGroupMembership(
                group.id,
                !!group.isMember
            );
        });

        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(privacy);
        card.appendChild(button);

        detail.appendChild(card);
    }

    /* =====================================================
       JOIN / LEAVE GROUP
    ===================================================== */

    async function toggleSocialGroupMembership(groupId, isMember) {
        try {
            const action = isMember ? "leave" : "join";

            const data = await apiRequest(
                `/api/groups/${encodeURIComponent(groupId)}/${action}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({})
                }
            );

            setMessage(
                $("m4GroupMessage"),
                data.message || (
                    isMember
                        ? "Đã rời nhóm."
                        : "Đã gửi yêu cầu tham gia nhóm."
                )
            );

            await loadSocialGroups();
            await openSocialGroup(groupId);

        } catch (error) {
            setMessage(
                $("m4GroupMessage"),
                error.message || "Không thể thực hiện thao tác."
            );
        }
    }

    /* =====================================================
       INITIALIZE SOCIAL EXTENSIONS
    ===================================================== */

    function initializeM4SocialExtensions() {
        if (!currentUser) return;

        createProfileSearch();
        createProfileEditor();
        createGroupInterface();

        renderMySocialProfile();
        loadSocialFeed();
    }
       /* =====================================================
       M4 SOCIAL - PROFILE EDITOR
       - Sửa tiểu sử
       - Đổi ảnh bìa
       - Xem trước ảnh bìa
       - Lưu hồ sơ
    ===================================================== */

    let selectedCoverImage = "";

    function getProfileContainer() {
        return (
            $("socialProfileView") ||
            $("socialProfile") ||
            socialProfilePosts?.parentElement
        );
    }

    function renderCoverImage(cover) {
        const element =
            $("socialProfileCover") ||
            $("profileCover") ||
            document.querySelector(".social-profile-cover");

        if (!element) return;

        element.style.backgroundImage = cover
            ? `url("${String(cover).replace(/["\\]/g, "")}")`
            : "none";
    }

    function createProfileEditor() {
        const container = getProfileContainer();

        if (!container || $("m4ProfileEditor")) return;

        const editor = document.createElement("section");

        editor.id = "m4ProfileEditor";
        editor.className = "m4-social-editor";

        editor.innerHTML = `
            <h3>Chỉnh sửa trang cá nhân</h3>

            <label for="m4ProfileBio">Tiểu sử</label>

            <textarea
                id="m4ProfileBio"
                maxlength="500"
                placeholder="Giới thiệu về bạn..."
            ></textarea>

            <label for="m4CoverInput">Ảnh bìa</label>

            <input
                id="m4CoverInput"
                type="file"
                accept="image/png,image/jpeg,image/webp"
            >

            <div id="m4CoverPreview" class="m4-cover-preview">
                Chưa chọn ảnh bìa
            </div>

            <div class="m4-editor-actions">
                <button type="button" id="m4SaveProfile">
                    Lưu thay đổi
                </button>

                <button type="button" id="m4CancelProfile">
                    Hủy
                </button>
            </div>

            <p id="m4ProfileMessage"></p>
        `;

        container.appendChild(editor);

        const bioInput = $("m4ProfileBio");
        const coverInput = $("m4CoverInput");
        const preview = $("m4CoverPreview");

        if (bioInput) {
            bioInput.value = currentUser?.bio || "";
        }

        function updatePreview(image) {
            if (!preview) return;

            preview.innerHTML = "";

            if (!image) {
                preview.textContent = "Chưa chọn ảnh bìa";
                return;
            }

            const img = document.createElement("img");

            img.src = image;
            img.alt = "Ảnh bìa xem trước";

            preview.appendChild(img);
        }

        updatePreview(currentUser?.cover || "");

        coverInput?.addEventListener("change", () => {
            const file = coverInput.files?.[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
                setMessage(
                    $("m4ProfileMessage"),
                    "File không phải ảnh."
                );

                coverInput.value = "";
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                setMessage(
                    $("m4ProfileMessage"),
                    "Ảnh bìa tối đa 5MB."
                );

                coverInput.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = () => {
                selectedCoverImage = String(reader.result || "");

                updatePreview(selectedCoverImage);

                setMessage(
                    $("m4ProfileMessage"),
                    "Đã chọn ảnh bìa. Nhấn Lưu thay đổi để lưu."
                );
            };

            reader.onerror = () => {
                setMessage(
                    $("m4ProfileMessage"),
                    "Không thể đọc ảnh."
                );
            };

            reader.readAsDataURL(file);
        });

        $("m4SaveProfile")?.addEventListener(
            "click",
            saveSocialProfile
        );

        $("m4CancelProfile")?.addEventListener("click", () => {
            if (bioInput) {
                bioInput.value = currentUser?.bio || "";
            }

            selectedCoverImage = "";

            if (coverInput) coverInput.value = "";

            updatePreview(currentUser?.cover || "");

            setMessage(
                $("m4ProfileMessage"),
                "Đã hủy thay đổi."
            );
        });
    }

    async function saveSocialProfile() {
        if (!currentUser) {
            setMessage(
                $("m4ProfileMessage"),
                "Bạn cần đăng nhập."
            );
            return;
        }

        const bio = String(
            $("m4ProfileBio")?.value || ""
        ).trim();

        if (bio.length > 500) {
            setMessage(
                $("m4ProfileMessage"),
                "Tiểu sử tối đa 500 ký tự."
            );
            return;
        }

        const button = $("m4SaveProfile");

        if (button) {
            button.disabled = true;
            button.textContent = "Đang lưu...";
        }

        try {
            const data = await requestJSON("/api/profile", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    bio,
                    cover: selectedCoverImage || currentUser.cover || ""
                })
            });

            const updated = data.user || data.profile || {};

            currentUser = {
                ...currentUser,
                ...updated,
                bio: updated.bio ?? bio,
                cover: updated.cover ??
                    selectedCoverImage ??
                    currentUser.cover ??
                    ""
            };

            selectedCoverImage = "";

            updateCurrentUserUI();
            renderCoverImage(currentUser.cover);

            const coverInput = $("m4CoverInput");

            if (coverInput) coverInput.value = "";

            setMessage(
                $("m4ProfileMessage"),
                data.message || "Đã lưu hồ sơ thành công."
            );

        } catch (error) {
            setMessage(
                $("m4ProfileMessage"),
                error.message || "Không thể lưu hồ sơ."
            );
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Lưu thay đổi";
            }
        }
    }

    /* =====================================================
       M4 SOCIAL - SEARCH PROFILE
    ===================================================== */

    function createSocialProfileSearch() {
        const container = getProfileContainer();

        if (!container || $("m4ProfileSearch")) return;

        const searchBox = document.createElement("section");

        searchBox.id = "m4ProfileSearch";
        searchBox.className = "m4-social-tools";

        searchBox.innerHTML = `
            <h3>Tìm kiếm người dùng</h3>

            <div class="m4-social-search-row">
                <input
                    id="m4SearchUsername"
                    type="text"
                    maxlength="30"
                    placeholder="Nhập username..."
                >

                <button
                    type="button"
                    id="m4SearchProfileButton"
                >
                    Tìm kiếm
                </button>
            </div>

            <div id="m4SearchProfileResult"></div>
        `;

        container.prepend(searchBox);

        $("m4SearchProfileButton")?.addEventListener(
            "click",
            searchSocialProfile
        );

        $("m4SearchUsername")?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchSocialProfile();
            }
        });
    }

    async function searchSocialProfile() {
        const username = String(
            $("m4SearchUsername")?.value || ""
        ).trim();

        const result = $("m4SearchProfileResult");

        if (!username) {
            if (result) result.textContent = "Hãy nhập username.";
            return;
        }

        if (result) result.textContent = "Đang tìm kiếm...";

        try {
            const data = await requestJSON(
                `/api/profile/${encodeURIComponent(username)}`
            );

            const profile = data.profile || data.user;

            if (!profile) {
                throw new Error("Không tìm thấy hồ sơ.");
            }

            result.innerHTML = "";

            const card = document.createElement("article");
            card.className = "m4-profile-result-card";

            if (profile.cover) {
                const cover = document.createElement("img");

                cover.src = profile.cover;
                cover.alt = "Ảnh bìa";
                cover.className = "m4-profile-result-cover";

                card.appendChild(cover);
            }

            const avatar = document.createElement("div");

            avatar.className = "m4-profile-result-avatar";
            avatar.innerHTML = renderAvatar(
                profile.avatar,
                profile.username
            );

            const name = document.createElement("h4");
            name.textContent = profile.username || "Người dùng";

            const bio = document.createElement("p");
            bio.textContent = profile.bio || "Chưa có tiểu sử.";

            card.appendChild(avatar);
            card.appendChild(name);
            card.appendChild(bio);

            result.appendChild(card);

        } catch (error) {
            if (result) {
                result.textContent =
                    error.message || "Không tìm thấy người dùng.";
            }
        }
    }

    /* =====================================================
       M4 SOCIAL - GROUP SYSTEM
       - Tạo nhóm
       - Công khai / riêng tư
       - Danh sách nhóm
       - Xem nhóm
       - Tham gia / rời nhóm
    ===================================================== */

    let socialGroups = [];

    function getGroupContainer() {
        return (
            $("socialGroupsView") ||
            $("socialGroups") ||
            document.querySelector('[data-social-panel="groups"]')
        );
    }

    function createSocialGroupInterface() {
        const container = getGroupContainer();

        if (!container || $("m4GroupTools")) return;

        const section = document.createElement("section");

        section.id = "m4GroupTools";
        section.className = "m4-social-tools";

        section.innerHTML = `
            <h3>Tạo nhóm cộng đồng</h3>

            <input
                id="m4GroupName"
                type="text"
                maxlength="60"
                placeholder="Tên nhóm..."
            >

            <textarea
                id="m4GroupDescription"
                maxlength="500"
                placeholder="Mô tả nhóm..."
            ></textarea>

            <label for="m4GroupPrivacy">
                Quyền riêng tư
            </label>

            <select id="m4GroupPrivacy">
                <option value="public">Công khai</option>
                <option value="private">Riêng tư</option>
            </select>

            <button
                type="button"
                id="m4CreateGroupButton"
            >
                Tạo nhóm
            </button>

            <p id="m4GroupMessage"></p>

            <div class="m4-group-list-heading">
                <h3>Khám phá nhóm</h3>

                <button
                    type="button"
                    id="m4ReloadGroups"
                >
                    Làm mới
                </button>
            </div>

            <div id="m4GroupsList"></div>

            <div id="m4GroupDetail"></div>
        `;

        container.prepend(section);

        $("m4CreateGroupButton")?.addEventListener(
            "click",
            createSocialGroup
        );

        $("m4ReloadGroups")?.addEventListener(
            "click",
            loadSocialGroups
        );

        loadSocialGroups();
    }

    /* =====================================================
       CREATE GROUP
    ===================================================== */

    async function createSocialGroup() {
        if (!currentUser) {
            setMessage(
                $("m4GroupMessage"),
                "Bạn cần đăng nhập."
            );
            return;
        }

        const name = String(
            $("m4GroupName")?.value || ""
        ).trim();

        const description = String(
            $("m4GroupDescription")?.value || ""
        ).trim();

        const privacy = String(
            $("m4GroupPrivacy")?.value || "public"
        );

        if (name.length < 3 || name.length > 60) {
            setMessage(
                $("m4GroupMessage"),
                "Tên nhóm phải từ 3 đến 60 ký tự."
            );
            return;
        }

        if (description.length > 500) {
            setMessage(
                $("m4GroupMessage"),
                "Mô tả nhóm tối đa 500 ký tự."
            );
            return;
        }

        const button = $("m4CreateGroupButton");

        if (button) {
            button.disabled = true;
            button.textContent = "Đang tạo...";
        }

        try {
            const data = await requestJSON("/api/groups", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    description,
                    privacy
                })
            });

            $("m4GroupName").value = "";
            $("m4GroupDescription").value = "";

            setMessage(
                $("m4GroupMessage"),
                data.message || "Tạo nhóm thành công."
            );

            await loadSocialGroups();

        } catch (error) {
            setMessage(
                $("m4GroupMessage"),
                error.message || "Không thể tạo nhóm."
            );
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Tạo nhóm";
            }
        }
    }

    /* =====================================================
       LOAD GROUPS
    ===================================================== */

    async function loadSocialGroups() {
        const list = $("m4GroupsList");

        if (!list) return;

        list.textContent = "Đang tải nhóm...";

        try {
            const data = await requestJSON("/api/groups");

            socialGroups = Array.isArray(data.groups)
                ? data.groups
                : [];

            renderSocialGroups();

        } catch (error) {
            list.textContent =
                error.message || "Không thể tải danh sách nhóm.";
        }
    }

    function renderSocialGroups() {
        const list = $("m4GroupsList");

        if (!list) return;

        list.innerHTML = "";

        if (!socialGroups.length) {
            list.textContent = "Chưa có nhóm nào.";
            return;
        }

        socialGroups.forEach(group => {
            const card = document.createElement("article");

            card.className = "m4-group-card";

            const title = document.createElement("h4");
            title.textContent = group.name || "Nhóm";

            const description = document.createElement("p");
            description.textContent =
                group.description || "Chưa có mô tả.";

            const privacy = document.createElement("small");
            privacy.textContent =
                group.privacy === "private"
                    ? "Nhóm riêng tư"
                    : "Nhóm công khai";

            const members = document.createElement("small");
            members.textContent =
                `Thành viên: ${Number(group.memberCount || 0)}`;

            const openButton = document.createElement("button");

            openButton.type = "button";
            openButton.textContent = "Xem nhóm";

            openButton.addEventListener("click", () => {
                openSocialGroup(group.id);
            });

            card.appendChild(title);
            card.appendChild(description);
            card.appendChild(privacy);
            card.appendChild(members);
            card.appendChild(openButton);

            list.appendChild(card);
        });
    }

    /* =====================================================
       GROUP DETAIL
    ===================================================== */

    async function openSocialGroup(groupId) {
        const detail = $("m4GroupDetail");

        if (!detail) return;

        detail.textContent = "Đang tải thông tin nhóm...";

        try {
            const data = await requestJSON(
                `/api/groups/${encodeURIComponent(groupId)}`
            );

            const group = data.group || data;

            renderSocialGroupDetail(group);

        } catch (error) {
            detail.textContent =
                error.message || "Không thể mở nhóm.";
        }
    }

    function renderSocialGroupDetail(group) {
        const detail = $("m4GroupDetail");

        if (!detail || !group) return;

        detail.innerHTML = "";

        const card = document.createElement("section");
        card.className = "m4-group-detail-card";

        const title = document.createElement("h3");
        title.textContent = group.name || "Nhóm";

        const description = document.createElement("p");
        description.textContent =
            group.description || "Chưa có mô tả.";

        const privacy = document.createElement("small");
        privacy.textContent =
            group.privacy === "private"
                ? "Nhóm riêng tư"
                : "Nhóm công khai";

        const memberCount = document.createElement("small");
        memberCount.textContent =
            `Thành viên: ${Number(group.memberCount || 0)}`;

        const button = document.createElement("button");
        button.type = "button";

        button.textContent = group.isMember
            ? "Rời nhóm"
            : group.privacy === "private"
                ? "Gửi yêu cầu tham gia"
                : "Tham gia nhóm";

        button.addEventListener("click", () => {
            toggleSocialGroupMembership(
                group.id,
                !!group.isMember
            );
        });

        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(privacy);
        card.appendChild(memberCount);
        card.appendChild(button);

        detail.appendChild(card);
    }

    /* =====================================================
       JOIN / LEAVE GROUP
    ===================================================== */

    async function toggleSocialGroupMembership(groupId, isMember) {
        const action = isMember ? "leave" : "join";

        try {
            const data = await requestJSON(
                `/api/groups/${encodeURIComponent(groupId)}/${action}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({})
                }
            );

            setMessage(
                $("m4GroupMessage"),
                data.message || "Đã xử lý yêu cầu nhóm."
            );

            await loadSocialGroups();
            await openSocialGroup(groupId);

        } catch (error) {
            setMessage(
                $("m4GroupMessage"),
                error.message || "Không thể thực hiện thao tác."
            );
        }
    }

    /* =====================================================
       INITIALIZE SOCIAL EXTENSIONS
    ===================================================== */

    function initializeM4SocialExtensions() {
        if (!currentUser) return;

        createSocialProfileSearch();
        createProfileEditor();
        createSocialGroupInterface();

        renderCoverImage(currentUser.cover || "");
        updateSocialProfile();
    }

    /* =====================================================
       KEEP BIO AND COVER FROM SERVER
    ===================================================== */

    const originalUpdateCurrentUserUI = updateCurrentUserUI;

    updateCurrentUserUI = function () {
        originalUpdateCurrentUserUI();

        if (!currentUser) return;

        initializeM4SocialExtensions();
        renderCoverImage(currentUser.cover || "");
    };
       /* =====================================================
       M4 SOCIAL - PART 4
       PROFILE DISPLAY + GROUP UI
    ===================================================== */

    /* ---------- PROFILE COVER ---------- */

    function updateM4ProfileDisplay(profile = currentUser) {
        if (!profile) return;

        const coverElements = [
            $("socialProfileCover"),
            $("profileCover"),
            document.querySelector(".social-profile-cover")
        ].filter(Boolean);

        coverElements.forEach(element => {
            const cover = profile.cover || "";

            element.style.backgroundImage = cover
                ? `url("${cover.replace(/["\\]/g, "")}")`
                : "none";

            element.style.backgroundSize = "cover";
            element.style.backgroundPosition = "center";
        });

        const bioElements = [
            $("socialProfileBio"),
            $("profileBio"),
            document.querySelector(".social-profile-bio")
        ].filter(Boolean);

        bioElements.forEach(element => {
            element.textContent = profile.bio || "Chưa có tiểu sử.";
        });

        const nameElements = [
            $("socialProfileName"),
            $("profileName")
        ].filter(Boolean);

        nameElements.forEach(element => {
            element.textContent = profile.username || "";
        });

        const avatarElements = [
            $("socialProfileAvatar"),
            $("profileAvatar")
        ].filter(Boolean);

        avatarElements.forEach(element => {
            setAvatarElement(
                element,
                profile.avatar,
                profile.username
            );
        });
    }

    /* ---------- PROFILE EDIT BUTTON ---------- */

    function createM4ProfileEditButton() {
        const container = getProfileContainer();

        if (!container || $("m4OpenProfileEditor")) return;

        const button = document.createElement("button");

        button.id = "m4OpenProfileEditor";
        button.type = "button";
        button.className = "m4-profile-edit-button";
        button.textContent = "✎ Chỉnh sửa trang cá nhân";

        button.addEventListener("click", () => {
            const editor = $("m4ProfileEditor");

            if (!editor) {
                createProfileEditor();
            }

            const target = $("m4ProfileEditor");

            target?.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        });

        container.prepend(button);
    }

    /* ---------- GROUP SEARCH ---------- */

    function createM4GroupSearch() {
        const container = getGroupContainer();

        if (!container || $("m4GroupSearch")) return;

        const search = document.createElement("div");

        search.id = "m4GroupSearch";
        search.className = "m4-group-search";

        search.innerHTML = `
            <input
                id="m4GroupSearchInput"
                type="search"
                placeholder="Tìm kiếm nhóm..."
                maxlength="60"
            >

            <button
                type="button"
                id="m4GroupSearchButton"
            >
                Tìm
            </button>
        `;

        const tools = $("m4GroupTools");

        if (tools) {
            tools.prepend(search);
        } else {
            container.prepend(search);
        }

        $("m4GroupSearchButton")?.addEventListener(
            "click",
            filterM4Groups
        );

        $("m4GroupSearchInput")?.addEventListener(
            "input",
            filterM4Groups
        );
    }

    function filterM4Groups() {
        const keyword = String(
            $("m4GroupSearchInput")?.value || ""
        ).trim().toLowerCase();

        const filtered = socialGroups.filter(group => {
            const name = String(group.name || "").toLowerCase();
            const description = String(
                group.description || ""
            ).toLowerCase();

            return (
                name.includes(keyword) ||
                description.includes(keyword)
            );
        });

        renderM4FilteredGroups(filtered);
    }

    function renderM4FilteredGroups(groups) {
        const list = $("m4GroupsList");

        if (!list) return;

        list.innerHTML = "";

        if (!groups.length) {
            list.textContent = "Không tìm thấy nhóm phù hợp.";
            return;
        }

        groups.forEach(group => {
            const card = document.createElement("article");

            card.className = "m4-group-card";

            const name = document.createElement("h4");
            name.textContent = group.name || "Nhóm";

            const description = document.createElement("p");
            description.textContent =
                group.description || "Chưa có mô tả.";

            const status = document.createElement("span");

            status.className = "m4-group-privacy";

            status.textContent =
                group.privacy === "private"
                    ? "🔒 Riêng tư"
                    : "🌐 Công khai";

            const count = document.createElement("span");

            count.className = "m4-group-members";
            count.textContent =
                `${Number(group.memberCount || 0)} thành viên`;

            const open = document.createElement("button");

            open.type = "button";
            open.textContent = "Xem nhóm";

            open.addEventListener("click", () => {
                openSocialGroup(group.id);
            });

            card.append(
                name,
                description,
                status,
                count,
                open
            );

            list.appendChild(card);
        });
    }

    /* ---------- GROUP DETAIL DISPLAY ---------- */

    function renderM4GroupMembers(group) {
        const detail = $("m4GroupDetail");

        if (!detail) return;

        const members = Array.isArray(group.members)
            ? group.members
            : [];

        const section = document.createElement("section");

        section.className = "m4-group-members-section";

        const heading = document.createElement("h4");

        heading.textContent =
            `Thành viên (${members.length})`;

        section.appendChild(heading);

        if (!members.length) {
            const empty = document.createElement("p");

            empty.textContent = "Chưa có thông tin thành viên.";

            section.appendChild(empty);
        }

        members.forEach(member => {
            const item = document.createElement("div");

            item.className = "m4-group-member";

            const avatar = document.createElement("div");

            avatar.className = "m4-group-member-avatar";

            avatar.innerHTML = renderAvatar(
                member.avatar,
                member.username
            );

            const name = document.createElement("span");

            name.textContent = member.username || "Người dùng";

            item.append(avatar, name);

            section.appendChild(item);
        });

        detail.appendChild(section);
    }

    /* ---------- IMPROVED GROUP DETAIL ---------- */

    const originalRenderSocialGroupDetail =
        renderSocialGroupDetail;

    renderSocialGroupDetail = function (group) {
        originalRenderSocialGroupDetail(group);

        renderM4GroupMembers(group);
    };

    /* ---------- GROUP STATUS ---------- */

    function getM4GroupStatus(group) {
        if (group.isMember) return "Bạn là thành viên";

        if (group.pendingRequest) return "Đang chờ duyệt";

        if (group.privacy === "private") {
            return "Nhóm riêng tư";
        }

        return "Nhóm công khai";
    }

    /* ---------- PROFILE AND GROUP INITIALIZATION ---------- */

    const originalInitializeM4SocialExtensions =
        initializeM4SocialExtensions;

    initializeM4SocialExtensions = function () {
        originalInitializeM4SocialExtensions();

        createM4ProfileEditButton();
        createM4GroupSearch();

        updateM4ProfileDisplay(currentUser);
    };
       /* =====================================================
       M4 SOCIAL - PART 5
       PROFILE SYNC + GROUP INTERACTIONS
    ===================================================== */

    let m4GroupActionRunning = false;
    let m4ProfileSyncRunning = false;

    /* ---------- PROFILE SYNC ---------- */

    async function syncM4SocialProfile() {
        if (!currentUser || m4ProfileSyncRunning) return;

        m4ProfileSyncRunning = true;

        try {
            const data = await requestJSON("/api/me");

            if (data.user) {
                currentUser = {
                    ...currentUser,
                    ...data.user,
                    bio: data.user.bio || "",
                    cover: data.user.cover || ""
                };

                updateCurrentUserUI();
                updateM4ProfileDisplay(currentUser);
            }
        } catch (error) {
            console.warn(
                "M4 Social profile sync:",
                error.message
            );
        } finally {
            m4ProfileSyncRunning = false;
        }
    }

    /* ---------- GROUP STATUS ---------- */

    function updateM4GroupStatus(groupId, status) {
        const group = socialGroups.find(
            item => String(item.id) === String(groupId)
        );

        if (!group) return;

        group.isMember = status === "member";
        group.pendingRequest = status === "pending";

        renderSocialGroups();
    }

    /* ---------- JOIN / LEAVE WITH LOCK ---------- */

    const originalToggleSocialGroupMembership =
        toggleSocialGroupMembership;

    toggleSocialGroupMembership = async function (
        groupId,
        isMember
    ) {
        if (m4GroupActionRunning) return;

        m4GroupActionRunning = true;

        try {
            await originalToggleSocialGroupMembership(
                groupId,
                isMember
            );
        } finally {
            m4GroupActionRunning = false;
        }
    };

    /* ---------- REFRESH GROUPS ---------- */

    async function refreshM4SocialGroups() {
        await loadSocialGroups();

        const searchInput = $("m4GroupSearchInput");

        if (searchInput?.value) {
            filterM4Groups();
        }
    }

    /* ---------- GROUP SEARCH ENTER ---------- */

    function initializeM4GroupSearchKeyboard() {
        const input = $("m4GroupSearchInput");

        if (!input || input.dataset.m4KeyboardReady) return;

        input.dataset.m4KeyboardReady = "true";

        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                filterM4Groups();
            }
        });
    }

    /* ---------- PROFILE EDITOR SYNC ---------- */

    function refreshM4ProfileEditor() {
        if (!currentUser) return;

        const bioInput = $("m4ProfileBio");

        if (bioInput && document.activeElement !== bioInput) {
            bioInput.value = currentUser.bio || "";
        }

        updateM4ProfileDisplay(currentUser);
        renderCoverImage(currentUser.cover || "");
    }

    /* ---------- AVATAR CHANGE SYNC ---------- */

    const originalSetAvatarElement = setAvatarElement;

    setAvatarElement = function (
        element,
        avatar,
        username
    ) {
        originalSetAvatarElement(
            element,
            avatar,
            username
        );

        if (
            element === $("socialProfileAvatar") ||
            element === $("profileAvatar")
        ) {
            updateM4ProfileDisplay({
                ...currentUser,
                avatar,
                username
            });
        }
    };

    /* ---------- GROUP ERROR DISPLAY ---------- */

    function showM4GroupError(message) {
        const element = $("m4GroupMessage");

        if (!element) return;

        element.textContent = message || "Có lỗi xảy ra.";

        element.classList.add("error");

        setTimeout(() => {
            element.classList.remove("error");
        }, 3000);
    }

    /* ---------- PROFILE SAVE FEEDBACK ---------- */

    function showM4ProfileFeedback(message, success = true) {
        const element = $("m4ProfileMessage");

        if (!element) return;

        element.textContent = message;

        element.classList.toggle("error", !success);
        element.classList.toggle("success", success);
    }

    /* ---------- INITIALIZE PART 5 ---------- */

    const originalInitializePart4 =
        initializeM4SocialExtensions;

    initializeM4SocialExtensions = function () {
        originalInitializePart4();

        initializeM4GroupSearchKeyboard();
        refreshM4ProfileEditor();
    };
       /* =====================================================
       M4 SOCIAL - PART 6/6
       FINAL UI + RESPONSIVE + INITIALIZATION
    ===================================================== */

    /* ---------- INJECT SOCIAL CSS ---------- */

    function injectM4SocialFinalStyles() {
        if ($("m4SocialFinalStyles")) return;

        const style = document.createElement("style");

        style.id = "m4SocialFinalStyles";

        style.textContent = `
            #m4ProfileEditor,
            #m4ProfileSearch,
            #m4GroupTools {
                box-sizing: border-box;
                width: 100%;
                margin: 16px 0;
                padding: 18px;
                color: #f1f5ff;
                background: #111827;
                border: 1px solid rgba(139, 92, 246, .25);
                border-radius: 16px;
            }

            #m4ProfileEditor h3,
            #m4ProfileSearch h3,
            #m4GroupTools h3 {
                margin: 0 0 14px;
                font-size: 17px;
                font-weight: 700;
            }

            #m4ProfileEditor label,
            #m4GroupTools label {
                display: block;
                margin: 12px 0 7px;
                color: #cbd5e1;
                font-size: 13px;
            }

            #m4ProfileEditor input,
            #m4ProfileEditor textarea,
            #m4GroupTools input,
            #m4GroupTools textarea,
            #m4GroupTools select,
            #m4ProfileSearch input {
                box-sizing: border-box;
                width: 100%;
                min-height: 42px;
                padding: 11px 13px;
                color: #fff;
                background: #090f1c;
                border: 1px solid #293449;
                border-radius: 10px;
                outline: none;
                font: inherit;
            }

            #m4ProfileEditor textarea,
            #m4GroupTools textarea {
                min-height: 90px;
                resize: vertical;
            }

            #m4ProfileEditor input:focus,
            #m4ProfileEditor textarea:focus,
            #m4GroupTools input:focus,
            #m4GroupTools textarea:focus,
            #m4GroupTools select:focus,
            #m4ProfileSearch input:focus {
                border-color: #8b5cf6;
            }

            .m4-cover-preview {
                display: flex;
                align-items: center;
                justify-content: center;
                overflow: hidden;
                width: 100%;
                min-height: 130px;
                margin-top: 12px;
                color: #94a3b8;
                background: #090f1c;
                border: 1px dashed #475569;
                border-radius: 12px;
            }

            .m4-cover-preview img {
                display: block;
                width: 100%;
                max-height: 230px;
                object-fit: cover;
            }

            .m4-editor-actions,
            .m4-social-search-row,
            .m4-group-list-heading {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-top: 14px;
            }

            #m4ProfileEditor button,
            #m4ProfileSearch button,
            #m4GroupTools button,
            #m4OpenProfileEditor {
                min-height: 40px;
                padding: 9px 15px;
                color: white;
                background: linear-gradient(135deg, #7c3aed, #4f46e5);
                border: 0;
                border-radius: 10px;
                cursor: pointer;
                font-weight: 600;
            }

            #m4ProfileEditor button:disabled,
            #m4GroupTools button:disabled {
                opacity: .55;
                cursor: not-allowed;
            }

            #m4ProfileMessage,
            #m4GroupMessage {
                margin: 12px 0 0;
                color: #a5b4fc;
                font-size: 13px;
            }

            #m4ProfileMessage.error,
            #m4GroupMessage.error {
                color: #fb7185;
            }

            #m4ProfileMessage.success {
                color: #4ade80;
            }

            .m4-group-card,
            .m4-profile-result-card,
            .m4-group-detail-card {
                box-sizing: border-box;
                margin-top: 12px;
                padding: 15px;
                color: #e2e8f0;
                background: #0b1220;
                border: 1px solid #263247;
                border-radius: 13px;
            }

            .m4-group-card h4,
            .m4-profile-result-card h4,
            .m4-group-detail-card h3 {
                margin: 0 0 9px;
            }

            .m4-group-card p,
            .m4-profile-result-card p,
            .m4-group-detail-card p {
                color: #aab7ca;
                overflow-wrap: anywhere;
            }

            .m4-group-card small,
            .m4-group-card span {
                display: inline-block;
                margin: 5px 10px 8px 0;
                color: #a5b4fc;
                font-size: 12px;
            }

            .m4-profile-result-cover {
                display: block;
                width: 100%;
                max-height: 160px;
                object-fit: cover;
                border-radius: 10px;
            }

            .m4-profile-result-avatar,
            .m4-group-member-avatar {
                width: 46px;
                height: 46px;
                overflow: hidden;
                border-radius: 50%;
            }

            .m4-profile-result-avatar img,
            .m4-group-member-avatar img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }

            .m4-group-member {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 9px 0;
                border-bottom: 1px solid #263247;
            }

            .m4-group-members-section {
                margin-top: 15px;
            }

            .m4-profile-edit-button {
                margin: 12px 0;
            }

            @media (max-width: 600px) {
                #m4ProfileEditor,
                #m4ProfileSearch,
                #m4GroupTools {
                    padding: 13px;
                    border-radius: 12px;
                }

                .m4-social-search-row {
                    flex-direction: column;
                    align-items: stretch;
                }

                .m4-editor-actions > button {
                    flex: 1;
                }

                .m4-group-list-heading {
                    justify-content: space-between;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /* ---------- FINAL PROFILE REFRESH ---------- */

    function finalM4ProfileRefresh() {
        if (!currentUser) return;

        updateM4ProfileDisplay(currentUser);
        renderCoverImage(currentUser.cover || "");

        const bioInput = $("m4ProfileBio");

        if (
            bioInput &&
            document.activeElement !== bioInput
        ) {
            bioInput.value = currentUser.bio || "";
        }
    }

    /* ---------- FINAL SOCIAL INITIALIZATION ---------- */

    function finalizeM4Social() {
        injectM4SocialFinalStyles();

        if (!currentUser) return;

        initializeM4SocialExtensions();
        finalM4ProfileRefresh();
    }

    /* ---------- RELOAD SOCIAL DATA ---------- */

    async function reloadM4SocialData() {
        if (!currentUser) return;

        await Promise.allSettled([
            loadSocialFeed(),
            loadSocialGroups()
        ]);

        await syncM4SocialProfile();

        finalizeM4Social();
    }

    /* ---------- FINAL BUTTON ---------- */

    function createM4SocialRefreshButton() {
        const container = getGroupContainer();

        if (!container || $("m4SocialRefreshButton")) return;

        const button = document.createElement("button");

        button.id = "m4SocialRefreshButton";
        button.type = "button";
        button.textContent = "↻ Làm mới dữ liệu";

        button.addEventListener("click", async () => {
            button.disabled = true;
            button.textContent = "Đang làm mới...";

            try {
                await reloadM4SocialData();
            } finally {
                button.disabled = false;
                button.textContent = "↻ Làm mới dữ liệu";
            }
        });

        container.prepend(button);
    }

    /* ---------- FINAL STARTUP ---------- */

    const originalFinalInitialize =
        initializeM4SocialExtensions;

    initializeM4SocialExtensions = function () {
        originalFinalInitialize();

        injectM4SocialFinalStyles();
        createM4SocialRefreshButton();
        finalM4ProfileRefresh();
    };

    injectM4SocialFinalStyles();

    console.log("M4 SOCIAL APP.JS PART 1-6 LOADED");
   
