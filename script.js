// ==========================================
// SCIENCEOS DASHBOARD
// Live Google Docs lesson viewer
// ==========================================

const API_URL =
  "https://script.google.com/macros/s/AKfycbz6fcDgUGGGuoeo8ZHCrMDLSVhQmmdmqCp3gPDTSB8l-R0Fuf1rNuSiwIYYsG_fvHAy/exec";

let selectedDate = new Date();

const datePicker = document.getElementById("datePicker");
const displayDate = document.getElementById("displayDate");
const lessonContainer = document.getElementById("lessonContainer");
const statusMessage = document.getElementById("statusMessage");


// ==========================================
// DATE FUNCTIONS
// ==========================================

function formatAPI(date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `${day}/${month}`;
}

function formatInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function updateDateDisplay() {
  displayDate.textContent = selectedDate.toLocaleDateString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  datePicker.value = formatInput(selectedDate);
}

function changeDay(amount) {
  const nextDate = new Date(selectedDate);
  nextDate.setDate(nextDate.getDate() + amount);

  selectedDate = nextDate;
  updateDateDisplay();
  loadLessons();
}


// ==========================================
// API
// ==========================================

let requestNumber = 0;

async function loadLessons() {
  const currentRequest = ++requestNumber;

  statusMessage.textContent = "Loading your lessons...";
  lessonContainer.replaceChildren();

  const date = formatAPI(selectedDate);

  try {
    const response = await fetch(
      `${API_URL}?date=${encodeURIComponent(date)}&t=${Date.now()}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }

    const data = await response.json();

    if (currentRequest !== requestNumber) return;

    if (!Array.isArray(data)) {
      throw new Error(data.error || "Unexpected API response");
    }

    renderLessons(data);

  } catch (error) {
    if (currentRequest !== requestNumber) return;

    console.error("ScienceOS:", error);

    statusMessage.textContent =
      "Unable to load lessons. Check your Apps Script deployment and permissions.";

    updateOverview([]);
  }
}


// ==========================================
// CLASS COLOURS
// ==========================================

function getClassColours(className) {
  const name = String(className || "");

  const yearMatch = name.match(/(?:^|\D)(7|8|9|10)(?=\D|$)/);
  const year = yearMatch ? yearMatch[1] : "";

  const colours = {
    "7": {
      accent: "#8DCCA6",
      tint: "#EAF7EE"
    },
    "8": {
      accent: "#8BCBD8",
      tint: "#EAF7FA"
    },
    "9": {
      accent: "#A99AD4",
      tint: "#F1EDFA"
    },
    "10": {
      accent: "#E8B78E",
      tint: "#FFF3E9"
    }
  };

  return colours[year] || {
    accent: "#A99AD4",
    tint: "#F1EDFA"
  };
}


// ==========================================
// SAFE TEXT AND LINKS
// ==========================================

function makeTextWithLinks(text) {
  const fragment = document.createDocumentFragment();
  const value = String(text || "");

  const urlRegex = /https?:\/\/[^\s<>"\]]+/g;
  let lastIndex = 0;
  let match;

  while ((match = urlRegex.exec(value)) !== null) {
    fragment.appendChild(
      document.createTextNode(value.slice(lastIndex, match.index))
    );

    let url = match[0];
    const punctuation = /[.,;!?]+$/;
    const trailing = url.match(punctuation);

    if (trailing) {
      url = url.slice(0, -trailing[0].length);
    }

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = url;

    fragment.appendChild(link);

    if (trailing) {
      fragment.appendChild(
        document.createTextNode(trailing[0])
      );
    }

    lastIndex = match.index + match[0].length;
  }

  fragment.appendChild(
    document.createTextNode(value.slice(lastIndex))
  );

  return fragment;
}

function getURLs(text) {
  const matches = String(text || "").match(/https?:\/\/[^\s<>"\]]+/g);

  return matches
    ? matches.map(url => url.replace(/[.,;!?]+$/, ""))
    : [];
}

function safeURL(url) {
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol)
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}


// ==========================================
// LESSON RENDERING
// ==========================================

function renderLessons(lessons) {
  lessonContainer.replaceChildren();

  const sorted = [...lessons].sort((a, b) => {
    return getMinutes(a.time) - getMinutes(b.time);
  });

  updateOverview(sorted);

  if (sorted.length === 0) {
    statusMessage.textContent =
      "No lessons found for this date. Try another day.";
    return;
  }

  statusMessage.textContent = "";

  sorted.forEach(lesson => {
    lessonContainer.appendChild(createLessonCard(lesson));
  });
}

function getMinutes(time) {
  const match = String(time || "").match(
    /(\d{1,2}):(\d{2})\s*([AP]M)/i
  );

  if (!match) return 9999;

  let hours = Number(match[1]) % 12;

  if (match[3].toUpperCase() === "PM") {
    hours += 12;
  }

  return hours * 60 + Number(match[2]);
}

function createLessonCard(lesson) {
  const colours = getClassColours(lesson.class);

  const card = document.createElement("article");
  card.className = "lesson-card";

  card.style.setProperty("--class-accent", colours.accent);
  card.style.setProperty("--class-tint", colours.tint);

  // HEADER
  const header = document.createElement("div");
  header.className = "lesson-header";

  const classLine = document.createElement("div");
  classLine.className = "class-line";

  const badge = document.createElement("span");
  badge.className = "class-badge";
  badge.textContent = lesson.class || "Science";

  const time = document.createElement("span");
  time.className = "lesson-time";
  time.textContent = lesson.time || "";

  classLine.append(badge, time);

  const title = document.createElement("h3");
  title.className = "lesson-title";
  title.textContent = lesson.title || "Untitled lesson";

  header.append(classLine, title);
  card.appendChild(header);

  // FULL INSTRUCTIONS
  const body = document.createElement("div");
  body.className = "lesson-body";

  const heading = document.createElement("div");
  heading.className = "content-heading";
  heading.textContent = "Lesson instructions";

  body.appendChild(heading);

  const instructions = Array.isArray(lesson.instructions)
    ? lesson.instructions
    : [];

  if (instructions.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No instructions added yet.";
    body.appendChild(empty);
  }

  instructions.forEach(item => {
    const instruction = document.createElement("div");
    instruction.className = "instruction";
    instruction.appendChild(makeTextWithLinks(item));
    body.appendChild(instruction);
  });

  card.appendChild(body);

  // RESOURCES
  const footer = document.createElement("div");
  footer.className = "lesson-footer";

  const resources = new Map();

  instructions.forEach(item => {
    getURLs(item).forEach(url => {
      const clean = safeURL(url);

      if (clean) {
        resources.set(clean, clean);
      }
    });
  });

  if (Array.isArray(lesson.links)) {
    lesson.links.forEach(item => {
      const url = typeof item === "string" ? item : item.url;
      const clean = safeURL(url);

      if (clean) {
        const label =
          typeof item === "object" && item.label
            ? item.label
            : clean;

        resources.set(clean, label);
      }
    });
  }

  const details = document.createElement("details");
  details.className = "resource-details";

  const summary = document.createElement("summary");
  summary.textContent = `Resources & links (${resources.size})`;

  details.appendChild(summary);

  if (resources.size > 0) {
    const list = document.createElement("ul");
    list.className = "resource-list";

    resources.forEach((label, url) => {
      const item = document.createElement("li");
      const link = document.createElement("a");

      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = label;

      item.appendChild(link);
      list.appendChild(item);
    });

    details.appendChild(list);
  } else {
    const empty = document.createElement("p");
    empty.textContent = "No resource links found.";
    details.appendChild(empty);
  }

  footer.appendChild(details);

  const docURL = safeURL(lesson.docUrl);

  if (docURL) {
    const docLink = document.createElement("a");
    docLink.className = "doc-link";
    docLink.href = docURL;
    docLink.target = "_blank";
    docLink.rel = "noopener noreferrer";
    docLink.textContent = "↗ Open running Google Doc";

    footer.appendChild(docLink);
  }

  card.appendChild(footer);

  return card;
}


// ==========================================
// DAILY OVERVIEW
// ==========================================

function updateOverview(lessons) {
  const classes = new Set(
    lessons.map(lesson => lesson.class).filter(Boolean)
  );

  document.getElementById("lessonCount").textContent =
    `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`;

  document.getElementById("totalLessons").textContent =
    lessons.length;

  document.getElementById("totalClasses").textContent =
    classes.size;

  const first = lessons.length
    ? String(lessons[0].time || "").match(
        /\d{1,2}:\d{2}\s*[AP]M/i
      )
    : null;

  document.getElementById("firstLesson").textContent =
    first ? first[0] : "—";
}


// ==========================================
// BUTTONS
// ==========================================

document.getElementById("prevDay").addEventListener("click", () => {
  changeDay(-1);
});

document.getElementById("nextDay").addEventListener("click", () => {
  changeDay(1);
});

document.getElementById("todayButton").addEventListener("click", () => {
  selectedDate = new Date();
  updateDateDisplay();
  loadLessons();
});

document.getElementById("refreshButton").addEventListener("click", () => {
  loadLessons();
});

datePicker.addEventListener("change", event => {
  const value = event.target.value;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) return;

  selectedDate = parsed;
  updateDateDisplay();
  loadLessons();
});


// ==========================================
// START
// ==========================================

updateDateDisplay();
loadLessons();
