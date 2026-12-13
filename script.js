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
  return String(date.getDate()).padStart(2, "0") + "/" +
    String(date.getMonth() + 1).padStart(2, "0");
}

function formatInput(date) {
  return date.getFullYear() + "-" +
    String(date.getMonth() + 1).padStart(2, "0") + "-" +
    String(date.getDate()).padStart(2, "0");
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

  try {
    const response = await fetch(
      API_URL + "?date=" +
      encodeURIComponent(formatAPI(selectedDate)) +
      "&t=" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("API returned HTTP " + response.status);
    }

    const lessons = await response.json();

    if (currentRequest !== requestNumber) return;

    if (!Array.isArray(lessons)) {
      throw new Error(lessons.error || "Invalid API response");
    }

    renderLessons(lessons);

  } catch (error) {
    if (currentRequest !== requestNumber) return;

    console.error(error);

    statusMessage.textContent =
      "Unable to load lessons. Check the Apps Script deployment.";

    updateOverview([]);
  }
}


// ==========================================
// CLASS COLOURS
// ==========================================

function getClassColours(className) {
  const name = String(className || "");
  const match = name.match(/(?:^|\D)(7|8|9|10)(?=\D|$)/);
  const year = match ? match[1] : "";

  const colours = {
    "7": { accent: "#8DCCA6", tint: "#EAF7EE" },
    "8": { accent: "#8BCBD8", tint: "#EAF7FA" },
    "9": { accent: "#A99AD4", tint: "#F1EDFA" },
    "10": { accent: "#E8B78E", tint: "#FFF3E9" }
  };

  return colours[year] || colours["9"];
}


// ==========================================
// URL HANDLING
// ==========================================

function safeURL(value) {
  try {
    const cleaned = String(value || "")
      .trim()
      .replace(/^[\[\(\s]+/, "")
      .replace(/[\]\s]+$/, "");

    const parsed = new URL(cleaned);

    return ["http:", "https:"].includes(parsed.protocol)
      ? parsed.href
      : null;

  } catch {
    return null;
  }
}


// ==========================================
// RENDER TEXT WITH EMBEDDED LINKS
// ==========================================

function makeTextWithLinks(text, embeddedLinks = []) {
  const fragment = document.createDocumentFragment();
  const value = String(text || "");

  const links = [];

  // Embedded links from Google Docs.
  embeddedLinks.forEach(link => {
    const url = safeURL(link.url);

    if (!url) return;

    const start = Number(link.start);
    const end = Number(link.end);

    if (
      Number.isInteger(start) &&
      Number.isInteger(end) &&
      start >= 0 &&
      end <= value.length &&
      end > start
    ) {
      links.push({
        start,
        end,
        url
      });
    }
  });

  // Also recognise visible URLs.
  const regex = /https?:\/\/[^\s<>"\]]+/g;
  let match;

  while ((match = regex.exec(value)) !== null) {
    const url = safeURL(match[0]);

    if (url) {
      links.push({
        start: match.index,
        end: match.index + match[0].length,
        url
      });
    }
  }

  links.sort((a, b) => a.start - b.start);

  let cursor = 0;

  links.forEach(link => {
    if (link.start < cursor) return;

    fragment.appendChild(
      document.createTextNode(value.slice(cursor, link.start))
    );

    const anchor = document.createElement("a");
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.textContent = value.slice(link.start, link.end);

    fragment.appendChild(anchor);

    cursor = link.end;
  });

  fragment.appendChild(
    document.createTextNode(value.slice(cursor))
  );

  return fragment;
}


// ==========================================
// SORT LESSONS BY TIME
// ==========================================

function getMinutes(time) {
  const match = String(time || "").match(
    /(\d{1,2}):(\d{2})\s*([AP]M)/i
  );

  if (!match) return 9999;

  let hours = Number(match[1]) % 12;

  if (match[3].toUpperCase() === "PM") hours += 12;

  return hours * 60 + Number(match[2]);
}


// ==========================================
// RENDER LESSONS
// ==========================================

function renderLessons(lessons) {
  lessonContainer.replaceChildren();

  const sorted = [...lessons].sort(
    (a, b) => getMinutes(a.time) - getMinutes(b.time)
  );

  updateOverview(sorted);

  if (!sorted.length) {
    statusMessage.textContent =
      "No lessons found for this date.";
    return;
  }

  statusMessage.textContent = "";

  sorted.forEach(lesson => {
    lessonContainer.appendChild(createLessonCard(lesson));
  });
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

  // FULL LESSON INSTRUCTIONS
  const body = document.createElement("div");
  body.className = "lesson-body";

  const heading = document.createElement("div");
  heading.className = "content-heading";
  heading.textContent = "Lesson instructions";
  body.appendChild(heading);

  const instructions = Array.isArray(lesson.instructions)
    ? lesson.instructions
    : [];

  const instructionLinks = Array.isArray(lesson.instructionLinks)
    ? lesson.instructionLinks
    : [];

  if (!instructions.length) {
    const empty = document.createElement("p");
    empty.textContent = "No instructions added yet.";
    body.appendChild(empty);
  }

  instructions.forEach((item, index) => {
    const instruction = document.createElement("div");
    instruction.className = "instruction";

    const linksForItem = instructionLinks.filter(
      link => link.instructionIndex === index
    );

    instruction.appendChild(
      makeTextWithLinks(item, linksForItem)
    );

    body.appendChild(instruction);
  });

  card.appendChild(body);

  // COLLAPSIBLE RESOURCES
  const footer = document.createElement("div");
  footer.className = "lesson-footer";

  const resources = new Map();

  function addResource(label, url) {
    const clean = safeURL(url);
    if (!clean) return;

    resources.set(clean, label || clean);
  }

  if (Array.isArray(lesson.links)) {
    lesson.links.forEach(link => {
      if (typeof link === "string") {
        addResource(link, link);
      } else {
        addResource(link.label, link.url);
      }
    });
  }

  instructions.forEach(item => {
    const urls = String(item).match(/https?:\/\/[^\s<>"\]]+/g) || [];

    urls.forEach(url => addResource(url, url));
  });

  const details = document.createElement("details");
  details.className = "resource-details";

  const summary = document.createElement("summary");
  summary.textContent =
    "Resources & links (" + resources.size + ")";

  details.appendChild(summary);

  if (resources.size) {
    const list = document.createElement("ul");
    list.className = "resource-list";

    resources.forEach((label, url) => {
      const li = document.createElement("li");
      const a = document.createElement("a");

      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label;

      li.appendChild(a);
      list.appendChild(li);
    });

    details.appendChild(list);
  } else {
    const p = document.createElement("p");
    p.textContent = "No resource links found.";
    details.appendChild(p);
  }

  footer.appendChild(details);

  // RUNNING DOCUMENT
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
    lessons.length + (lessons.length === 1 ? " lesson" : " lessons");

  document.getElementById("totalLessons").textContent =
    lessons.length;

  document.getElementById("totalClasses").textContent =
    classes.size;

  const first = lessons.length
    ? String(lessons[0].time || "").match(/\d{1,2}:\d{2}\s*[AP]M/i)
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

document.getElementById("refreshButton").addEventListener("click", loadLessons);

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
