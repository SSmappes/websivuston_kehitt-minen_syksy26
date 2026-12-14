const characters = [
    { name: "Akaza", work: "Demon Slayer", monogram: "A" },
    { name: "Zuko", work: "Avatar: The Last Airbender", monogram: "Z" },
    { name: "Violet Evergarden", work: "Violet Evergarden", monogram: "V" },
    { name: "Miles Morales", work: "Spider-Verse", monogram: "M" }
];



const storageKey = "character-club-discussions-v1";
const likedKey = "character-club-likes-v1";
const characterGrid = document.querySelector("#character-grid");
const discussionList = document.querySelector("#discussion-list");
const emptyState = document.querySelector("#empty-state");
const searchInput = document.querySelector("#search-input");
const sortSelect = document.querySelector("#sort-select");
const activeFilter = document.querySelector("#active-filter");
const composerDialog = document.querySelector("#composer-dialog");
const composerForm = document.querySelector("#composer-form");
const formError = document.querySelector("#form-error");

let posts = loadPosts();
let activeCategory = "All";
let activeCharacter = "";
let searchTerm = "";
let commentOpenId = "";
let likedPosts = loadLikes();

function loadPosts() {
    try {
        const saved = localStorage.getItem(storageKey);
        if (saved === null) return starterPosts;
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error("Saved discussions are not a list.");
        return parsed.filter(post => post && typeof post.id === "string" && typeof post.title === "string" && typeof post.body === "string" && Array.isArray(post.comments));
    } catch (error) {
        console.error("Could not load saved discussions:", error);
        return starterPosts;
    }
}

function loadLikes() {
    try {
        const saved = localStorage.getItem(likedKey);
        const parsed = saved ? JSON.parse(saved) : [];
        return new Set(Array.isArray(parsed) ? parsed.filter(id => typeof id === "string") : []);
    } catch (error) {
        console.error("Could not load saved reactions:", error);
        return new Set();
    }
}

function persistPosts() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(posts));
        return true;
    } catch (error) {
        console.error("Could not save discussions:", error);
        return false;
    }
}

function persistLikes() {
    try {
        localStorage.setItem(likedKey, JSON.stringify([...likedPosts]));
        return true;
    } catch (error) {
        console.error("Could not save reactions:", error);
        return false;
    }
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatTime(timestamp) {
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return days < 7 ? `${days}d ago` : new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function renderCharacters() {
    characterGrid.innerHTML = characters.map(character => `
        <button class="character-card${activeCharacter === character.name ? " selected" : ""}" type="button" data-character="${escapeHtml(character.name)}" aria-pressed="${activeCharacter === character.name}">
            <span class="character-monogram" aria-hidden="true">${escapeHtml(character.monogram)}</span>
            <span class="character-name">${escapeHtml(character.name)}<small>${escapeHtml(character.work)}</small></span>
        </button>
    `).join("");
    const characterSelect = document.querySelector("#post-character");
    characterSelect.innerHTML = characters.map(character => `<option value="${escapeHtml(character.name)}">${escapeHtml(character.name)}</option>`).join("");
}

function postMatches(post) {
    const query = searchTerm.toLocaleLowerCase();
    const matchesText = !query || [post.title, post.body, post.character, post.author, post.category].some(value => String(value || "").toLocaleLowerCase().includes(query));
    return matchesText && (activeCategory === "All" || post.category === activeCategory) && (!activeCharacter || post.character === activeCharacter);
}

function renderPost(post) {
    const liked = likedPosts.has(post.id);
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const commentPanel = commentOpenId === post.id;
    const categoryClass = post.category.toLowerCase().replace(/\s+/g, "-");
    return `
        <article class="discussion-card" data-post-id="${escapeHtml(post.id)}">
            <div class="post-topline">
                <div class="post-badges"><span class="post-tag category-${escapeHtml(categoryClass)}">${escapeHtml(post.category)}</span>${post.spoiler ? '<span class="post-tag spoiler-tag">Spoilers</span>' : ""}</div>
                <time class="post-time" datetime="${new Date(post.createdAt).toISOString()}">${formatTime(post.createdAt)}</time>
            </div>
            <h3 class="post-title">${escapeHtml(post.title)}</h3>
            <p class="post-body">${escapeHtml(post.body)}</p>
            <div class="post-meta"><span class="post-character">${escapeHtml(post.character)}</span><span class="meta-separator">·</span><span>${escapeHtml(post.category)}</span></div>
            <div class="post-footer">
                <span class="author"><span class="author-avatar">${escapeHtml(post.initials || post.author.slice(0, 1).toUpperCase())}</span>Started by ${escapeHtml(post.author)}</span>
                <div class="post-actions">
                    <button class="post-action${liked ? " liked" : ""}" type="button" data-action="like" aria-pressed="${liked}" aria-label="${liked ? "Unlike" : "Like"} this discussion"><span class="action-icon" aria-hidden="true">${liked ? "♥" : "♡"}</span><span>${Number(post.likes) || 0}</span></button>
                    <button class="post-action" type="button" data-action="comments" aria-expanded="${commentPanel}"><span class="action-icon" aria-hidden="true">↩</span><span>${comments.length} ${comments.length === 1 ? "reply" : "replies"}</span></button>
                </div>
            </div>
            <div class="comment-panel${commentPanel ? " open" : ""}">
                <div class="comment-list">${comments.map(comment => `<div class="comment-item"><strong>${escapeHtml(comment.author)}</strong>${escapeHtml(comment.body)}</div>`).join("")}</div>
                <form class="comment-form" data-action="comment">
                    <label class="visually-hidden" for="comment-${escapeHtml(post.id)}">Write a reply</label>
                    <input id="comment-${escapeHtml(post.id)}" name="comment" maxlength="280" placeholder="Add a thoughtful reply..." required>
                    <button type="submit">Reply</button>
                </form>
            </div>
        </article>`;
}

function renderDiscussions() {
    const filteredPosts = posts.filter(postMatches);
    filteredPosts.sort((a, b) => sortSelect.value === "popular" ? (Number(b.likes) || 0) - (Number(a.likes) || 0) : b.createdAt - a.createdAt);
    discussionList.innerHTML = filteredPosts.map(renderPost).join("");
    discussionList.hidden = filteredPosts.length === 0;
    emptyState.hidden = filteredPosts.length !== 0;
    document.querySelector("#all-count").textContent = posts.length;
    activeFilter.hidden = !activeCharacter;
    activeFilter.innerHTML = activeCharacter ? `Showing conversations about <strong>${escapeHtml(activeCharacter)}</strong><button type="button" data-clear-character>Clear filter ×</button>` : "";
    renderCharacters();
}

function setCategory(category) {
    activeCategory = category;
    document.querySelectorAll(".filter-tab").forEach(tab => {
        const selected = tab.dataset.category === category;
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-pressed", String(selected));
    });
    renderDiscussions();
}

document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const openButton = target.closest("[data-open-composer]");
    if (openButton) {
        formError.hidden = true;
        composerDialog.showModal();
        document.querySelector("#post-title").focus();
        return;
    }
    if (target.closest("[data-close-composer]")) {
        composerDialog.close();
        return;
    }
    const clearButton = target.closest("[data-clear-character]");
    if (clearButton) {
        activeCharacter = "";
        renderDiscussions();
        return;
    }
    const characterCard = target.closest(".character-card");
    if (characterCard) {
        activeCharacter = activeCharacter === characterCard.dataset.character ? "" : characterCard.dataset.character;
        renderDiscussions();
        document.querySelector("#discussions").scrollIntoView({ behavior: "smooth" });
        return;
    }
    const tab = target.closest(".filter-tab");
    if (tab) {
        setCategory(tab.dataset.category);
        return;
    }
    const action = target.closest("[data-action]");
    if (!action) return;
    const card = action.closest("[data-post-id]");
    const post = posts.find(item => item.id === card.dataset.postId);
    if (!post) return;
    if (action.dataset.action === "like") {
        if (likedPosts.has(post.id)) {
            likedPosts.delete(post.id);
            post.likes = Math.max(0, (Number(post.likes) || 0) - 1);
        } else {
            likedPosts.add(post.id);
            post.likes = (Number(post.likes) || 0) + 1;
        }
        if (persistLikes() && persistPosts()) renderDiscussions();
        return;
    }
    if (action.dataset.action === "comments") {
        commentOpenId = commentOpenId === post.id ? "" : post.id;
        renderDiscussions();
        if (commentOpenId) document.querySelector(`#comment-${CSS.escape(post.id)}`)?.focus();
    }
});

document.addEventListener("submit", event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.dataset.action !== "comment") return;
    event.preventDefault();
    const card = form.closest("[data-post-id]");
    const post = posts.find(item => item.id === card.dataset.postId);
    const input = form.elements.namedItem("comment");
    const body = input.value.trim();
    if (!post || !body) return;
    const comment = { author: "You", body };
    post.comments.push(comment);
    if (!persistPosts()) {
        post.comments.pop();
        return;
    }
    commentOpenId = post.id;
    renderDiscussions();
    document.querySelector(`#comment-${CSS.escape(post.id)}`)?.focus();
});

searchInput.addEventListener("input", () => {
    searchTerm = searchInput.value.trim();
    renderDiscussions();
});
sortSelect.addEventListener("change", renderDiscussions);

composerForm.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(composerForm);
    const title = String(data.get("title") || "").trim();
    const body = String(data.get("body") || "").trim();
    if (!title || !body) {
        formError.textContent = "Add a title and your take before posting.";
        formError.hidden = false;
        return;
    }
    const post = {
        id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title,
        body,
        character: String(data.get("character")),
        category: String(data.get("category")),
        author: "You",
        initials: "Y",
        createdAt: Date.now(),
        likes: 0,
        comments: [],
        spoiler: data.has("spoiler")
    };
    posts.unshift(post);
    if (!persistPosts()) {
        posts.shift();
        formError.textContent = "Your discussion could not be saved in this browser. Check available storage and try again.";
        formError.hidden = false;
        return;
    }
    composerForm.reset();
    composerDialog.close();
    activeCategory = "All";
    activeCharacter = "";
    searchInput.value = "";
    searchTerm = "";
    document.querySelectorAll(".filter-tab").forEach(tab => {
        const selected = tab.dataset.category === "All";
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-pressed", String(selected));
    });
    renderDiscussions();
    document.querySelector("#discussions").scrollIntoView({ behavior: "smooth" });
});

composerDialog.addEventListener("click", event => {
    if (event.target === composerDialog) composerDialog.close();
});

renderDiscussions();
