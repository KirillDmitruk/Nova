(() => {
  "use strict";

  const element = (id) => document.getElementById(id);

  const assistantView = element("assistant-view");
  const projectsView = element("projects-view");

  const assistantButton = element("assistant-view-button");
  const projectsButton = element("projects-view-button");
  const resetButton = element("reset-button");

  const catalog = element("project-catalog");
  const detail = element("project-detail");
  const feedback = element("projects-feedback");
  const retryButton = element("projects-retry");
  const carousel = document.getElementById("project-carousel");
const carouselTrack = document.getElementById("project-catalog");
const previousProject = document.getElementById("project-prev");
const nextProject = document.getElementById("project-next");
const projectPosition = document.getElementById("project-position");

let centeredProjectIndex = 0;
let carouselScrollFrame = null;

function getProjectCards() {
  return [...carouselTrack.querySelectorAll(".project-card")];
}

function updateCarouselControls() {
  const cards = getProjectCards();

  cards.forEach((card, index) => {
    card.classList.toggle("is-centered", index === centeredProjectIndex);
  });

  previousProject.disabled =
    cards.length === 0 || centeredProjectIndex === 0;

  nextProject.disabled =
    cards.length === 0 || centeredProjectIndex === cards.length - 1;

  const current = cards.length ? centeredProjectIndex + 1 : 0;

  projectPosition.textContent =
    `${String(current).padStart(2, "0")} / ` +
    `${String(cards.length).padStart(2, "0")}`;
}

function centerProject(index, animate = true) {
  const cards = getProjectCards();

  if (!cards.length) {
    updateCarouselControls();
    return;
  }

  centeredProjectIndex = Math.max(0, Math.min(index, cards.length - 1));

  const card = cards[centeredProjectIndex];
  const trackRect = carouselTrack.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();

  // На сколько центр карточки отличается от центра видимой области.
  const offset =
    cardRect.left + cardRect.width / 2 -
    (trackRect.left + carouselTrack.clientWidth / 2);

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  carouselTrack.scrollTo({
    left: carouselTrack.scrollLeft + offset,
    behavior: animate && !reducedMotion ? "smooth" : "instant",
  });

  updateCarouselControls();
}

previousProject.addEventListener("click", () => {
  centerProject(centeredProjectIndex - 1);
});

nextProject.addEventListener("click", () => {
  centerProject(centeredProjectIndex + 1);
});

// Стрелки клавиатуры работают, когда фокус внутри карусели.
carousel.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

  event.preventDefault();

  centerProject(
    centeredProjectIndex + (event.key === "ArrowRight" ? 1 : -1)
  );
});

// Синхронизируем подсветку и счётчик при прокрутке пальцем или тачпадом.
carouselTrack.addEventListener("scroll", () => {
  if (carouselScrollFrame !== null) return;

  carouselScrollFrame = requestAnimationFrame(() => {
    carouselScrollFrame = null;

    const cards = getProjectCards();
    if (!cards.length) return;

    const trackRect = carouselTrack.getBoundingClientRect();
    const center = trackRect.left + carouselTrack.clientWidth / 2;

    let nearestIndex = 0;
    let nearestDistance = Infinity;

    cards.forEach((card, index) => {
      const rect = card.getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - center);

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });

    centeredProjectIndex = nearestIndex;
    updateCarouselControls();
  });
}, { passive: true });

// Сохраняем центрирование при изменении ширины окна.
const carouselResizeObserver = new ResizeObserver(() => {
  if (carouselTrack.clientWidth > 0) {
    centerProject(centeredProjectIndex, false);
  }
});

carouselResizeObserver.observe(carouselTrack);
  

  const statusLabels = {
    planned: "Запланировано",
    active: "В работе",
    done: "Готово",
  };

  let loaded = false;
  let loading = false;
  let selectedCard = null;

  function switchView(view) {
    const showProjects = view === "projects";

    assistantView.hidden = showProjects;
    projectsView.hidden = !showProjects;

    assistantButton.setAttribute(
      "aria-pressed",
      String(!showProjects),
    );

    projectsButton.setAttribute(
      "aria-pressed",
      String(showProjects),
    );

    if (resetButton) {
      resetButton.hidden = showProjects;
    }

    if (showProjects && !loaded) {
      loadProjects();
    }
  }

  function validateProjects(data) {
    if (!data || !Array.isArray(data.projects)) {
      throw new Error("Catalog must contain a projects array");
    }

    const requiredFields = [
      "id",
      "name",
      "icon",
      "description",
      "stage",
      "device_status",
      "goal",
    ];

    const ids = new Set();

    for (const project of data.projects) {
      if (
        !project ||
        requiredFields.some(
          (field) =>
            typeof project[field] !== "string" ||
            !project[field].trim(),
        )
      ) {
        throw new Error("Invalid project fields");
      }

      if (ids.has(project.id)) {
        throw new Error("Duplicate project ID");
      }

      ids.add(project.id);

      if (
        project.last_update !== null &&
        typeof project.last_update !== "string"
      ) {
        throw new Error("Invalid project update");
      }

      if (
        !Array.isArray(project.tasks) ||
        project.tasks.some(
          (task) =>
            !task ||
            typeof task.title !== "string" ||
            !task.title.trim() ||
            !Object.hasOwn(statusLabels, task.status),
        )
      ) {
        throw new Error("Invalid project tasks");
      }
    }

    return data.projects;
  }
  
  function renderProjectVisual(container, project) {
  container.replaceChildren();

  // Буквенная иконка, если изображение не указано.
  container.textContent = project.icon;

  if (!project.image) return;

  const image = document.createElement("img");
  image.className = "project-image";
  if (["robo-spider", "helmet", "nova"].includes(project.id)) image.classList.add("project-image-native");
  image.alt = "";
  image.decoding = "async";

  image.addEventListener("error", () => {
    container.classList.remove("has-image");
    container.textContent = project.icon;
  });

  container.classList.add("has-image");
  container.replaceChildren(image);

  image.src = project.image;
}

  function createCard(project) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "project-card";
    button.dataset.project = project.id;

    const icon = document.createElement("span");
    icon.className = "project-card-icon";
    renderProjectVisual(icon, project);
    icon.setAttribute("aria-hidden", "true");

    const name = document.createElement("strong");
    name.textContent = project.name;

    const stage = document.createElement("span");
    stage.textContent = project.stage;

    const action = document.createElement("span");
    action.className = "project-card-action";
    action.textContent = "Открыть проект →";

    button.append(icon, name, stage, action);

    button.addEventListener("click", () => {
      openProject(project, button);
    });

    return button;
  }

  function renderTasks(tasks) {
    const list = element("project-task-list");
    list.replaceChildren();

    for (const task of tasks) {
      const item = document.createElement("li");

      const title = document.createElement("span");
      title.textContent = task.title;

      const status = document.createElement("span");
      status.className = "task-status";
      status.dataset.status = task.status;
      status.textContent = statusLabels[task.status];

      item.append(title, status);
      list.append(item);
    }

    const completed = tasks.filter(
      (task) => task.status === "done",
    ).length;

    element("project-task-count").textContent =
      `${completed} / ${tasks.length} выполнено`;
  }

  function flyFrom(origin, target) {
    if (!origin?.width || !target || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = target.getBoundingClientRect();
    if (!end.width || !end.height) return;
    const dx = origin.left + origin.width / 2 - end.left - end.width / 2;
    const dy = origin.top + origin.height / 2 - end.top - end.height / 2;
    target.animate([
      {transform: `translate(${dx}px, ${dy}px) scale(${origin.width/end.width}, ${origin.height/end.height})`},
      {transform: "none"}
    ], {duration: 520, easing: "cubic-bezier(.22,.8,.22,1)"});
  }

  function openProject(project, card, direction = 0) {
    const origin = card.querySelector(".project-card-icon").getBoundingClientRect();
    currentProject = project;
    reviewPanel.hidden = project.id !== "helmet";
    detail.dataset.project = project.id;
    selectedCard = card;

    renderProjectVisual(element("project-icon"), project);
    element("project-name").textContent = project.name;
    element("project-description").textContent = project.description;
    element("project-stage").textContent = project.stage;
    element("project-device").textContent = project.device_status;
    element("project-goal").textContent = project.goal;

    element("project-update").textContent =
      project.last_update || "Запись о прогрессе пока не добавлена";

    renderTasks(project.tasks);

    carousel.hidden = true;
    feedback.hidden = true;
    detail.hidden = false;

    updateDetailNav();
    element("project-name").focus({preventScroll: true});
    if (direction && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const icon = element("project-icon");
      icon.getAnimations().forEach(animation => animation.cancel());
      icon.animate([
        {opacity: 0, transform: `translateX(${direction * 34}px)`},
        {opacity: 1, transform: "none"},
      ], {duration: 300, easing: "ease-out"});
    } else if (!direction) {
      flyFrom(origin, element("project-icon"));
    }
  }

  function updateDetailNav() {
    const index = getProjectCards().indexOf(selectedCard);
    element("detail-prev").disabled = index <= 0;
    element("detail-next").disabled = index >= entries.size - 1;
    element("detail-position").textContent = `${index + 1} / ${entries.size}`;
  }

  function moveDetail(direction) {
    const index = getProjectCards().indexOf(selectedCard);
    const next = [...entries.values()][index + direction];
    if (next) openProject(next.project, next.card, direction);
  }

  function closeProject() {
    const origin = element("project-icon").getBoundingClientRect();
    detail.hidden = true;
    carousel.hidden = false;
    feedback.hidden = false;
    if (selectedCard) {
      centerProject(getProjectCards().indexOf(selectedCard), false);
      selectedCard.focus({preventScroll: true});
      flyFrom(origin, selectedCard.querySelector(".project-card-icon"));
    }
  }

  async function loadProjects() {
    if (loading) return;

    loading = true;
    retryButton.hidden = true;
    feedback.textContent = "Загрузка каталога…";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch("/static/projects.json", {
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const projects = validateProjects(await response.json());

      catalog.replaceChildren();

      for (const project of projects) {
        const card = createCard(project);
        entries.set(project.id, {project, card});
        catalog.append(card);
      }

      feedback.textContent = projects.length
        ? `Проектов: ${projects.length}. Выберите карточку.`
        : "Проектов пока нет. Добавьте первый в projects.json.";

      loaded = true;
      if (dialog.open) renderSearch();
    } catch (error) {
      console.error("Project catalog loading failed:", error);

      feedback.textContent =
        "Не удалось загрузить каталог. Проверьте projects.json " +
        "и повторите попытку.";

      retryButton.hidden = false;
    } finally {
      clearTimeout(timeoutId);
      loading = false;
    }
    centeredProjectIndex = 0;
updateCarouselControls();

requestAnimationFrame(() => {
  centerProject(0, false);
});
  }

  let currentProject = null;
  const entries = new Map();
  const chip = element("project-context");
  const dialog = element("quick-dialog");
  const query = element("quick-query");
  const results = element("quick-results");
  function discuss(project) {
    element("chat-form").dataset.projectId = project.id;
    chip.textContent = "Контекст: " + project.name + " ×";
    chip.setAttribute("aria-label", "Снять контекст: " + project.name);
    chip.hidden = false;
    switchView("assistant");
    element("message-input").focus();
  }
  chip.onclick = () => {
    delete element("chat-form").dataset.projectId;
    chip.hidden = true;
    element("message-input").focus();
  };
  const reviewPanel = element("project-analysis");
  const reviewButton = element("project-analyze");
  const reviewStatus = element("project-analysis-status");
  const reviewSource = element("project-analysis-source");
  const reviewReport = element("project-analysis-report");

  function printReview(report) {
    reviewReport.hidden = false;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      reviewReport.textContent = report;
      return Promise.resolve();
    }
    reviewReport.textContent = "";
    return new Promise(resolve => {
      const start = performance.now();
      const duration = Math.max(450, Math.min(3200, report.length * 3));
      function frame(now) {
        const progress = Math.min(1, (now - start) / duration);
        reviewReport.textContent = report.slice(0, Math.floor(progress * report.length));
        if (progress < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  reviewButton.addEventListener("click", async () => {
    reviewButton.disabled = true;
    reviewSource.hidden = true;
    reviewReport.hidden = true;
    reviewStatus.textContent = "Читаю снимок GitHub и готовлю отчёт. Первый анализ может занять несколько минут…";
    try {
      const response = await fetch("/api/projects/helmet/analysis", {method: "POST"});
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "Запрос не выполнен.");
      const status = [
        result.partial ? "Показаны доступные данные." :
          result.cached ? "Показан сохранённый отчёт." : "Новый отчёт готов.",
        result.files ? `Прочитано файлов: ${result.files}.` : "",
        result.skipped ? `Пропущено файлов: ${result.skipped}.` : "",
        result.files && !result.has_readme ? "README в снимке не прочитан." : "",
      ].filter(Boolean).join(" ");
      if (result.url) {
        reviewSource.href = result.url;
        reviewSource.textContent = `Снимок GitHub · ${result.sha.slice(0, 7)} ↗`;
        reviewSource.hidden = false;
      }
      reviewStatus.textContent = "Вывожу отчёт…";
      await printReview(result.report);
      reviewStatus.textContent = status;
    } catch (error) {
      reviewStatus.textContent = "Не удалось завершить анализ: " + error.message;
    } finally {
      reviewButton.disabled = false;
    }
  });

  element("project-discuss").onclick = () => discuss(currentProject);
  function renderSearch() {
    results.replaceChildren();
    function action(label, keywords, fn) {
      if (!(label + " " + keywords).toLowerCase().includes(query.value.trim().toLowerCase())) return;
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => { dialog.close(); fn(); };
      results.append(b);
    }
    action("Ассистент", "чат", () => assistantButton.click());
    action("Проекты", "каталог", () => { projectsButton.click(); if (!detail.hidden) closeProject(); });
    for (const {project, card} of entries.values()) {
      const alias = {helmet: "шлем", nova: "нова", "robo-spider": "паук робопаук робот robo spider"}[project.id] || "";
      action("Открыть " + project.name, alias, () => { switchView("projects"); openProject(project, card); });
      action("Обсудить " + project.name, alias, () => discuss(project));
    }
    if (!results.childElementCount) results.textContent = "Ничего не найдено";
  }
  function search() {
    if (!dialog.open) dialog.showModal();
    query.value = "";
    renderSearch();
    query.focus();
    if (!loaded && !loading) loadProjects();
  }
  element("quick-open").onclick = search;
  element("quick-close").onclick = () => dialog.close();
  query.oninput = renderSearch;
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") { e.preventDefault(); search(); }
  });
  dialog.addEventListener("keydown", e => {
    const buttons = [...results.querySelectorAll("button")];
    if (!buttons.length) return;
    const i = buttons.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      buttons[e.key === "ArrowDown" ? (i+1)%buttons.length : (i <= 0 ? buttons.length-1 : i-1)].focus();
    } else if (e.key === "Enter" && document.activeElement === query) {
      e.preventDefault(); buttons[0].click();
    }
  });
  assistantButton.addEventListener("click", () => {
    switchView("assistant");
  });

  projectsButton.addEventListener("click", () => {
    switchView("projects");
  });

  element("detail-prev").addEventListener("click", () => moveDetail(-1));
  element("detail-next").addEventListener("click", () => moveDetail(1));
  document.addEventListener("keydown", event => {
    if (detail.hidden || projectsView.hidden || dialog.open || event.altKey ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented ||
        event.target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    moveDetail(event.key === "ArrowLeft" ? -1 : 1);
  });
  element("project-back").addEventListener("click", closeProject);
  retryButton.addEventListener("click", loadProjects);
})();