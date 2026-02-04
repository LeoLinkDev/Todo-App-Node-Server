(() => {
  "use strict";

  const API_URL = "http://localhost:3000";
  const STORAGE_KEY = "todoAppState";
  const AUTH_BACKUP_KEY = "todoAuthTokenBackup";

  const elements = {
    authForm: document.getElementById("auth-form"),
    todoForm: document.getElementById("todo-form"),
    todoList: document.getElementById("todo-list"),
    logoutBtn: document.getElementById("logout-btn"),
    refreshBtn: document.getElementById("refresh-btn"),
    cancelEditBtn: document.getElementById("cancel-edit-btn"),
    saveBtn: document.getElementById("save-btn"),
    todosSection: document.getElementById("todos-section"),
    authSection: document.getElementById("auth-section"),
    sessionUser: document.getElementById("session-user"),
    authMsg: document.getElementById("auth-msg"),
    filterButtons: Array.from(document.querySelectorAll(".chip")),
    sortSelect: document.getElementById("sort-select"),
    confirmPasswordField: document.getElementById("confirm-password-field"),
    registerBtn: document.getElementById("register-btn"),
    loginBtn: document.getElementById("login-btn"),
    authAction: document.querySelector("#auth-form input[name='action']"),
    confettiOverlay: document.getElementById("confetti-overlay"),
    confettiContainer: document.getElementById("confetti-container")
  };

  const state = {
    user: null,
    authToken: null,
    todos: [],
    filter: "all",
    sort: "created",
    editingId: null,
    lastSavedId: null,
    celebrationShown: false,
    lastActiveCount: 0,
    lastCompletedCount: 0,
    justCompletedId: null,
    registerAttempted: false,
    authMode: "login",
    authSubmitting: false
  };

  const saveState = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      user: state.user,
      todos: state.todos,
      filter: state.filter,
      sort: state.sort
    }));
  };

  const loadState = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      state.user = parsed.user || null;
      state.todos = Array.isArray(parsed.todos) ? parsed.todos : [];
      state.filter = parsed.filter || "all";
      state.sort = parsed.sort || "created";
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const setCookie = (name, value, maxAgeSeconds = 60 * 60 * 6) => {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
  };

  const deleteCookie = (name) => {
    document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
  };

  const setAuthBackup = (token) => {
    localStorage.setItem(AUTH_BACKUP_KEY, token);
  };

  const clearAuthBackup = () => {
    localStorage.removeItem(AUTH_BACKUP_KEY);
  };

  const getCookie = (name) => {
    return document.cookie
      .split(";")
      .map(part => part.trim())
      .find(part => part.startsWith(`${name}=`))
      ?.split("=")[1] || "";
  };

  const setTodoStatus = (message, type = "default") => {
    const todoMsg = document.getElementById("todo-msg");
    if (!todoMsg) return;
    todoMsg.textContent = message;
    todoMsg.classList.toggle("success", type === "success");
    todoMsg.style.color = type === "error" ? "#ef4444" : "";
  };

  const setAuthStatus = (message, type = "default") => {
    elements.authMsg.textContent = message;
    elements.authMsg.classList.toggle("success", type === "success");
    elements.authMsg.style.color = type === "error" ? "#ef4444" : "";
  };

  const spawnItemConfetti = (itemEl) => {
    if (!itemEl) return;
    itemEl.classList.add("has-item-confetti");
    const container = document.createElement("div");
    container.className = "item-confetti";

    const colors = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6", "#22c55e", "#0ea5e9"];
    const pieces = 40;
    for (let i = 0; i < pieces; i += 1) {
      const piece = document.createElement("span");
      piece.className = "item-confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = `${0.3 + Math.random() * 1.2}s`;
      piece.style.animationDelay = `${Math.random() * 0.35}s`;
      piece.style.transform = `rotate(${Math.random() * 360}deg)`;
      container.appendChild(piece);
    }

    itemEl.appendChild(container);
    window.setTimeout(() => {
      container.remove();
      itemEl.classList.remove("has-item-confetti");
    }, 2200);
  };

  const updateSessionUI = () => {
    const isAuthenticated = Boolean(state.authToken);

    if (isAuthenticated) {
      elements.sessionUser.textContent = state.user
        ? `Signed in as ${state.user.username}`
        : "Signed in";
      elements.logoutBtn.disabled = false;
      elements.refreshBtn.disabled = false;
      elements.todosSection.classList.remove("is-hidden");
      elements.authSection.classList.add("is-hidden");
      Array.from(elements.authForm.elements).forEach(el => {
        if (el.tagName !== "INPUT" && el.tagName !== "BUTTON" && el.tagName !== "TEXTAREA") return;
        el.disabled = true;
      });
    } else {
      elements.sessionUser.textContent = "Not signed in";
      elements.logoutBtn.disabled = true;
      elements.refreshBtn.disabled = true;
      elements.todosSection.classList.add("is-hidden");
      elements.authSection.classList.remove("is-hidden");
      Array.from(elements.authForm.elements).forEach(el => {
        if (el.tagName !== "INPUT" && el.tagName !== "BUTTON" && el.tagName !== "TEXTAREA") return;
        el.disabled = false;
      });
    }
  };

  const apiFetch = async (path, options = {}) => {
    if (!state.authToken) {
      state.authToken = decodeURIComponent(getCookie("authToken"));
    }
    const token = state.authToken;
    const headers = {
      "Content-Type": "application/json",
      ...options.headers
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      if (response.status === 401) {
        deleteCookie("authToken");
        clearAuthBackup();
        state.user = null;
        state.authToken = null;
        state.todos = [];
        saveState();
        updateSessionUI();
      }
      const error = await response.json().catch(() => ({ error: "Request failed" }));
      throw new Error(error.error || "Request failed");
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  };

  const renderTodos = () => {
    const filter = state.filter;
    const items = state.todos
      .slice()
      .sort((a, b) => {
        if (state.sort === "created") {
          return new Date(b.createdAt) - new Date(a.createdAt);
        }
        if (state.sort === "edited") {
          const aEdited = a.editedAt ? new Date(a.editedAt) : new Date(0);
          const bEdited = b.editedAt ? new Date(b.editedAt) : new Date(0);
          return bEdited - aEdited;
        }
        if (state.sort === "title") {
          return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
        }
        if (state.sort === "status") {
          return Number(a.completed) - Number(b.completed);
        }
        return 0;
      })
      .filter(todo => {
      if (filter === "completed") return todo.completed;
      if (filter === "active") return !todo.completed;
      return true;
    });

    if (elements.sortSelect) {
      elements.sortSelect.disabled = items.length <= 1;
    }

    elements.refreshBtn.disabled = items.length === 0;

    elements.todoList.innerHTML = "";

    if (items.length === 0) {
      const empty = document.createElement("li");
      empty.className = "todo-item";
      empty.textContent = "No todos yet. Add one above!";
      elements.todoList.appendChild(empty);
      updateCelebration();
      return;
    }

    items.forEach(todo => {
      if (todo.id === state.editingId) {
        const li = document.createElement("li");
        li.className = "todo-item editing";

        const titleLabel = document.createElement("label");
        titleLabel.className = "todo-edit-label";
        titleLabel.textContent = "Title";
        const titleInput = document.createElement("input");
        titleInput.type = "text";
        titleInput.value = todo.title;
        titleInput.required = true;
        titleLabel.appendChild(titleInput);

        const descriptionLabel = document.createElement("label");
        descriptionLabel.className = "todo-edit-label";
        descriptionLabel.textContent = "Description";
        const descriptionInput = document.createElement("textarea");
        descriptionInput.rows = 3;
        descriptionInput.value = todo.description;
        descriptionInput.required = true;
        descriptionLabel.appendChild(descriptionInput);

        const checkboxLabel = document.createElement("label");
        checkboxLabel.className = "checkbox";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = todo.completed;
        checkboxLabel.append(checkbox, document.createTextNode(" Mark as complete"));

        const meta = document.createElement("p");
        meta.className = "todo-meta";
        meta.textContent = `Created ${new Date(todo.createdAt).toLocaleString()}`;

        const actions = document.createElement("div");
        actions.className = "todo-actions";

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", async () => {
          const payload = {
            title: titleInput.value.trim(),
            description: descriptionInput.value.trim(),
            completed: checkbox.checked
          };

          if (!payload.title || !payload.description) {
            setTodoStatus("Title and description are required.", "error");
            return;
          }

          try {
            await saveTodo(payload, todo.id);
          } catch (error) {
            setTodoStatus(error.message, "error");
          }
        });

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.textContent = "Cancel";
        cancelBtn.addEventListener("click", () => {
            state.editingId = null;
            elements.cancelEditBtn.disabled = true;
            renderTodos();
        });

        actions.append(saveBtn, cancelBtn);

        li.append(titleLabel, descriptionLabel, checkboxLabel, meta, actions);
        elements.todoList.appendChild(li);
        return;
      }

      const li = document.createElement("li");
      li.className = `todo-item${todo.completed ? " completed" : ""}`;

      const header = document.createElement("div");
      header.className = "todo-title";

      const titleWrap = document.createElement("div");
      titleWrap.className = "todo-title-main";

      const title = document.createElement("h3");
      title.textContent = todo.title;

      titleWrap.appendChild(title);

      const badge = document.createElement("span");
      badge.className = "todo-meta todo-title-status";
      badge.textContent = todo.completed ? "Completed" : "Active";

      header.appendChild(titleWrap);

      if (state.lastSavedId === todo.id) {
        const savedInline = document.createElement("span");
        savedInline.className = "todo-saved-inline";
        savedInline.textContent = "Item Saved.";
        savedInline.hidden = true;
        requestAnimationFrame(() => {
          savedInline.hidden = false;
          savedInline.animate(
            [
              { opacity: 0 },
              { opacity: 1, offset: 1 / 9 },
              { opacity: 1, offset: 7 / 9 },
              { opacity: 0 }
            ],
            { duration: 900, easing: "ease-in-out", fill: "forwards" }
          );
        });
        header.appendChild(savedInline);
      }

      header.appendChild(badge);

      const description = document.createElement("p");
      description.textContent = todo.description;

      const meta = document.createElement("p");
      meta.className = "todo-meta";
      meta.textContent = `Created ${new Date(todo.createdAt).toLocaleString()}`;

      const edited = document.createElement("p");
      edited.className = "todo-meta todo-meta-edited";
      edited.textContent = todo.editedAt
        ? `Edited ${new Date(todo.editedAt).toLocaleString()}`
        : "Edited —";

      const completedAt = document.createElement("p");
      completedAt.className = "todo-meta todo-meta-edited";
      completedAt.textContent = todo.completedAt
        ? `Completed ${new Date(todo.completedAt).toLocaleString()}`
        : "Completed —";

      const actions = document.createElement("div");
      actions.className = "todo-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEdit(todo));

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.textContent = todo.completed ? "Mark active" : "Mark complete";
      toggleBtn.addEventListener("click", () => toggleComplete(todo));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "danger";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

      actions.append(editBtn, toggleBtn, deleteBtn);

      li.append(header, description, meta, edited, completedAt, actions);
      elements.todoList.appendChild(li);

      if (state.justCompletedId === todo.id) {
        spawnItemConfetti(li);
        state.justCompletedId = null;
      }
    });

    updateCelebration();
  };

  const updateCelebration = () => {
    if (!elements.confettiOverlay || !elements.confettiContainer) return;
    if (state.todos.length === 0) {
      elements.confettiOverlay.classList.remove("is-active");
      elements.confettiContainer.innerHTML = "";
      state.celebrationShown = false;
      state.lastActiveCount = 0;
      state.lastCompletedCount = 0;
      return;
    }

    const activeCount = state.todos.filter(todo => !todo.completed).length;
    const completedCount = state.todos.filter(todo => todo.completed).length;
    const allCompleted = activeCount === 0;
    if (!allCompleted) {
      elements.confettiOverlay.classList.remove("is-active");
      elements.confettiContainer.innerHTML = "";
      state.celebrationShown = false;
      state.lastActiveCount = activeCount;
      state.lastCompletedCount = completedCount;
      return;
    }

    const completedByAction =
      activeCount === 0 &&
      state.lastActiveCount > 0 &&
      completedCount > state.lastCompletedCount;

    if (state.celebrationShown || !completedByAction) {
      state.lastActiveCount = activeCount;
      state.lastCompletedCount = completedCount;
      return;
    }

    state.celebrationShown = true;
    state.lastActiveCount = activeCount;
    state.lastCompletedCount = completedCount;

    elements.confettiOverlay.classList.add("is-active");
    elements.confettiContainer.innerHTML = "";

    const colors = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6"];
    const pieces = 80;
    for (let i = 0; i < pieces; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = `${2.5 + Math.random() * 1.5}s`;
      piece.style.animationDelay = `${Math.random() * 0.4}s`;
      piece.style.transform = `rotate(${Math.random() * 360}deg)`;
      elements.confettiContainer.appendChild(piece);
    }
  };

  const setFilter = (filter) => {
    state.filter = filter;
    elements.filterButtons.forEach(btn => {
      btn.classList.toggle("active", btn.dataset.filter === filter);
    });
    if (elements.sortSelect) {
      const statusOption = elements.sortSelect.querySelector("option[value='status']");
      if (statusOption) {
        statusOption.hidden = filter !== "all";
        if (filter !== "all" && state.sort === "status") {
          state.sort = "created";
          syncSortSelect();
        }
      }
    }
    saveState();
    renderTodos();
  };

  const syncSortSelect = () => {
    if (!elements.sortSelect) return;
    elements.sortSelect.value = state.sort;
  };

  const startEdit = (todo) => {
    state.editingId = todo.id;
    elements.cancelEditBtn.disabled = false;
    renderTodos();
  };

  const resetTodoForm = () => {
    elements.todoForm.reset();
    state.editingId = null;
    elements.cancelEditBtn.disabled = true;
    elements.saveBtn.disabled = true;
  };

  const updateCancelButtonState = () => {
    const titleValue = elements.todoForm.title.value.trim();
    const descriptionValue = elements.todoForm.description.value.trim();
    const hasInput = Boolean(titleValue || descriptionValue);
    elements.cancelEditBtn.disabled = !hasInput;
    elements.saveBtn.disabled = !hasInput;
  };

  const fetchTodos = async () => {
    if (!state.authToken && !state.user) return;
    if (elements.todoList) {
      elements.todoList.classList.add("is-refreshing");
      requestAnimationFrame(() => {
        elements.todoList.classList.add("is-refreshing-active");
      });
      const handleListAnimationEnd = () => {
        elements.todoList.classList.remove("is-refreshing", "is-refreshing-active");
        elements.todoList.removeEventListener("animationend", handleListAnimationEnd);
      };
      elements.todoList.addEventListener("animationend", handleListAnimationEnd);
    }
    if (elements.refreshBtn) {
      elements.refreshBtn.classList.add("is-refreshing");
      const handleRefreshAnimationEnd = () => {
        elements.refreshBtn.classList.remove("is-refreshing");
        elements.refreshBtn.removeEventListener("animationend", handleRefreshAnimationEnd);
      };
      elements.refreshBtn.addEventListener("animationend", handleRefreshAnimationEnd);
    }
    try {
      const todos = await apiFetch("/todos", { method: "GET" });
      state.todos = todos.map(todo => {
        const local = state.todos.find(item => item.id === todo.id);
        if (local) {
          const serverStamp = new Date(todo.editedAt || todo.createdAt);
          const localStamp = new Date(local.editedAt || local.createdAt);
          if (localStamp > serverStamp) {
            return { ...todo, ...local };
          }
          if (local.completed && !todo.completed) {
            return { ...todo, completed: true };
          }
        }
        return todo;
      });
      saveState();
      renderTodos();
      setTodoStatus("Todos updated.");
    } catch (error) {
      setTodoStatus(error.message, "error");
    }
  };

  const registerUser = async (payload) => {
    const data = await apiFetch("/register", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    setCookie("authToken", data.token);
    setAuthBackup(data.token);
    state.user = { id: data.id, username: data.username };
    state.authToken = data.token;
    saveState();
    updateSessionUI();
    await fetchTodos();
    setAuthStatus("Registration successful.", "success");
  };

  const loginUser = async (payload) => {
    const data = await apiFetch("/login", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    setCookie("authToken", data.token);
    setAuthBackup(data.token);
    state.user = { id: data.id, username: data.username };
    state.authToken = data.token;
    saveState();
    updateSessionUI();
    await fetchTodos();
    setAuthStatus("Login successful.");
  };

  const logoutUser = async () => {
    try {
      await apiFetch("/logout", { method: "POST" });
    } catch {
      // ignore logout failure
    }

    deleteCookie("authToken");
    clearAuthBackup();
    state.user = null;
    state.authToken = null;
    state.todos = [];
    saveState();
    setAuthStatus("");
    updateSessionUI();
    renderTodos();
    resetTodoForm();
  };

  const saveTodo = async (payload, targetId = null) => {
    const idToUpdate = targetId || state.editingId;
    if (idToUpdate) {
      const updated = await apiFetch(`/todos/${idToUpdate}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      const updatedWithTimestamp = {
        ...updated,
        editedAt: updated.editedAt || new Date().toISOString()
      };
      state.todos = state.todos.map(todo => (todo.id === updated.id ? updatedWithTimestamp : todo));
      state.lastSavedId = updated.id;
    } else {
      const created = await apiFetch("/todos", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      created.completed = Boolean(payload.completed);
      created.completedAt = payload.completed ? new Date().toISOString() : null;
      state.todos = [created, ...state.todos];
      state.lastSavedId = null;
    }

    saveState();
    resetTodoForm();
    renderTodos();
    setTodoStatus("");

    if (state.lastSavedId) {
      window.setTimeout(() => {
        if (state.lastSavedId === idToUpdate) {
          state.lastSavedId = null;
          renderTodos();
        }
      }, 1200);
    }
  };

  const deleteTodo = async (id) => {
    try {
      await apiFetch(`/todos/${id}`, { method: "DELETE" });
      state.todos = state.todos.filter(todo => todo.id !== id);
      saveState();
      renderTodos();
    } catch (error) {
      setTodoStatus(error.message, "error");
    }
  };

  const toggleComplete = async (todo) => {
    try {
      const activeCount = state.todos.filter(item => !item.completed).length;
      const updated = await apiFetch(`/todos/${todo.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: todo.title,
          description: todo.description,
          completed: !todo.completed
        })
      });
      if (!todo.completed && updated.completed) {
        updated.completedAt = updated.completedAt || new Date().toISOString();
        if (activeCount > 1) {
          state.justCompletedId = updated.id;
        }
      }
      if (todo.completed && !updated.completed) {
        updated.completedAt = null;
      }
      state.todos = state.todos.map(item => (item.id === updated.id ? updated : item));
      saveState();
      renderTodos();
    } catch (error) {
      setTodoStatus(error.message, "error");
    }
  };

  elements.authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (elements.authSection.classList.contains("is-hidden")) {
      return;
    }
    if (state.user || state.authSubmitting) {
      return;
    }
    const formData = new FormData(elements.authForm);
    const payload = Object.fromEntries(formData.entries());
    const confirmVisible = !elements.confirmPasswordField.classList.contains("is-hidden");
    let action = event.submitter?.value || formData.get("action") || state.authMode;
    if (confirmVisible) {
      action = "register";
    }

    setAuthStatus("");

    const username = (payload.username || "").trim();
    const password = (payload.password || "").trim();
    if (!username || !password) {
      setAuthStatus("Enter username and password.", "error");
      return;
    }

    try {
      state.authSubmitting = true;
      elements.registerBtn.disabled = true;
      elements.loginBtn.disabled = true;
      if (action === "register") {
        if (!state.registerAttempted && !payload.confirmPassword) {
          state.registerAttempted = true;
          showConfirmPassword();
          state.authSubmitting = false;
          elements.registerBtn.disabled = false;
          elements.loginBtn.disabled = false;
          return;
        }
        if (payload.password !== payload.confirmPassword) {
          setAuthStatus("Passwords do not match.", "error");
          state.authSubmitting = false;
          elements.registerBtn.disabled = false;
          elements.loginBtn.disabled = false;
          return;
        }
        await registerUser({ ...payload, username, password });
        elements.authForm.reset();
        elements.confirmPasswordField.classList.add("is-hidden");
        state.registerAttempted = false;
      } else {
        await loginUser({ ...payload, username, password });
        elements.authForm.reset();
        elements.confirmPasswordField.classList.add("is-hidden");
        state.registerAttempted = false;
      }
    } catch (error) {
      setAuthStatus(error.message, "error");
    } finally {
      state.authSubmitting = false;
      elements.registerBtn.disabled = false;
      elements.loginBtn.disabled = false;
    }
  });

  const showConfirmPassword = () => {
    elements.confirmPasswordField.classList.remove("is-hidden");
    elements.confirmPasswordField.querySelector("input")?.setAttribute("required", "required");
    state.authMode = "register";
    elements.authAction.value = "register";
  };

  const hideConfirmPassword = () => {
    elements.confirmPasswordField.classList.add("is-hidden");
    const input = elements.confirmPasswordField.querySelector("input");
    if (input) {
      input.removeAttribute("required");
      input.value = "";
    }
    state.registerAttempted = false;
    state.authMode = "login";
    elements.authAction.value = "login";
  };

  elements.registerBtn.addEventListener("click", showConfirmPassword);
  elements.loginBtn.addEventListener("click", hideConfirmPassword);

  elements.todoForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.user) {
      setTodoStatus("Please sign in first.", "error");
      return;
    }
    if (state.editingId) {
      setTodoStatus("Finish inline edit before adding a new todo.", "error");
      return;
    }

    const formData = new FormData(elements.todoForm);
    const payload = {
      title: formData.get("title").trim(),
      description: formData.get("description").trim(),
      completed: elements.todoForm.completed.checked
    };

    if (!payload.title || !payload.description) {
      setTodoStatus("Title and description are required.", "error");
      return;
    }

    try {
      await saveTodo(payload);
    } catch (error) {
      setTodoStatus(error.message, "error");
    }
  });

  elements.todoForm.addEventListener("input", updateCancelButtonState);

  elements.cancelEditBtn.addEventListener("click", () => {
    state.editingId = null;
    elements.todoForm.title.value = "";
    elements.todoForm.description.value = "";
    updateCancelButtonState();
    renderTodos();
    setTodoStatus("Edit canceled.");
  });

  elements.logoutBtn.addEventListener("click", logoutUser);
  elements.refreshBtn.addEventListener("click", fetchTodos);

  elements.filterButtons.forEach(btn => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });

  elements.sortSelect.addEventListener("change", (event) => {
    state.sort = event.target.value;
    saveState();
    renderTodos();
  });

  const bootstrap = async () => {
    loadState();
    let token = getCookie("authToken");
    if (!token) {
      const backup = localStorage.getItem(AUTH_BACKUP_KEY);
      if (backup) {
        setCookie("authToken", backup);
        token = backup;
      }
    }
    if (!token) {
      state.user = null;
      state.authToken = null;
      state.todos = [];
      saveState();
    } else {
      state.authToken = decodeURIComponent(token);
    }
    updateSessionUI();
    setFilter(state.filter);
    syncSortSelect();

    if (token) {
      if (!state.user) {
        try {
          const me = await apiFetch("/me", { method: "GET" });
          state.user = { id: me.id, username: me.username };
          saveState();
          updateSessionUI();
        } catch {
          return;
        }
      }

      await fetchTodos();
    }
  };

  bootstrap();
})();
