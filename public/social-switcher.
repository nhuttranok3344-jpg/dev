
/* =========================================================
   M4 CHAT — SOCIAL SWITCHER
   Chuyển đổi giữa M4 Chat và Bài Đăng
========================================================= */

(() => {
    "use strict";

    function initSocialSwitcher() {
        const social = document.getElementById("socialApp");
        const legacy = document.getElementById("legacyChatApp");

        if (!social || !legacy) {
            console.warn(
                "[M4] Không tìm thấy socialApp hoặc legacyChatApp."
            );
            return;
        }

        const views = {
            feed: "socialFeedView",
            profile: "socialProfileView",
            friends: "socialFriendsView",
            groups: "socialGroupsView",
            stories: "socialStoriesView"
        };

        // Chuyển trang Bài Đăng
        function showSocialView(name) {
            if (!views[name]) name = "feed";

            Object.entries(views).forEach(([viewName, id]) => {
                const view = document.getElementById(id);

                if (view) {
                    view.classList.toggle(
                        "active",
                        viewName === name
                    );
                }
            });

            document.querySelectorAll("[data-social-view]")
                .forEach(button => {
                    button.classList.toggle(
                        "active",
                        button.dataset.socialView === name
                    );
                });

            social.hidden = false;
            legacy.hidden = true;

            document.body.classList.add("social-mode");
            document.body.classList.remove("chat-mode");
        }

        // Quay lại M4 Chat
        function openLegacyChat(openSettings = false) {
            social.hidden = true;
            legacy.hidden = false;

            document.body.classList.add("chat-mode");
            document.body.classList.remove("social-mode");

            if (openSettings) {
                const settingsButton =
                    document.getElementById("settingsButton");

                if (settingsButton) {
                    settingsButton.click();
                }
            }
        }

        // Điều hướng Bảng tin, Hồ sơ, Bạn bè, Nhóm, Story
        document.querySelectorAll("[data-social-view]")
            .forEach(button => {
                button.addEventListener("click", () => {
                    showSocialView(button.dataset.socialView);
                });
            });

        // Nút quay về M4 Chat
        [
            "openChatFromSocial",
            "openChatShortcut"
        ].forEach(id => {
            const button = document.getElementById(id);

            if (button) {
                button.addEventListener("click", () => {
                    openLegacyChat(false);
                });
            }
        });

        // Nút cài đặt
        const settingsShortcut =
            document.getElementById("openSettingsShortcut");

        if (settingsShortcut) {
            settingsShortcut.addEventListener("click", () => {
                openLegacyChat(true);
            });
        }

        // Mở trang cá nhân
        [
            "socialMyAvatar",
            "rightEditProfile"
        ].forEach(id => {
            const button = document.getElementById(id);

            if (button) {
                button.addEventListener("click", () => {
                    showSocialView("profile");
                });
            }
        });

        // Focus ô nhập bài viết
        const postPrompt =
            document.getElementById("focusPostComposer");

        if (postPrompt) {
            postPrompt.addEventListener("click", () => {
                const input =
                    document.getElementById("socialPostText");

                if (input) input.focus();
            });
        }

        // Tạo Story
        [
            "createStoryButton",
            "newStoryButton"
        ].forEach(id => {
            const button = document.getElementById(id);

            if (button) {
                button.addEventListener("click", () => {
                    showSocialView("stories");

                    const input =
                        document.getElementById("storyText");

                    if (input) input.focus();
                });
            }
        });

        // Mặc định mở M4 Chat
        openLegacyChat(false);

        // Cho phép script khác sử dụng
        window.M4SocialUI = {
            showSocialView,
            openLegacyChat
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initSocialSwitcher,
            { once: true }
        );
    } else {
        initSocialSwitcher();
    }
})();
