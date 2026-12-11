const API_URL = "https://script.google.com/macros/s/AKfycbz6fcDgUGGGuoeo8ZHCrMDLSVhQmmdmqCp3gPDTSB8l-R0Fuf1rNuSiwIYYsG_fvHAy/exec";

window.onload = loadLessons;

async function loadLessons() {

    try {

        const response = await fetch(API_URL);
        const lessons = await response.json();

        renderLessons(lessons);

    } catch(error) {

        console.error(error);

    }

}

function renderLessons(lessons){

    const container = document.getElementById("lessonContainer");

    container.innerHTML = "";

    lessons.forEach(lesson => {

        const card = document.createElement("div");

        card.className = "lesson-card";

        card.innerHTML = `

            <div class="class-header">
                <div class="class-dot y8"></div>
                <div class="class-name">
                    ${lesson.class}
                </div>
            </div>

            <div class="subtitle">
                ${lesson.time}
            </div>

            <div class="lesson-title">
                ${lesson.title}
            </div>

            <button class="toggle-btn">
                Show Lesson
            </button>

            <div class="lesson-content" style="display:none">

                <ul>

                    ${lesson.instructions.map(i => `
                        <li>${i}</li>
                    `).join("")}

                </ul>

                <br>

                <strong>Notes</strong>

                <ul>

                    ${lesson.notes.map(n => `
                        <li>${n}</li>
                    `).join("")}

                </ul>

            </div>

        `;

        container.appendChild(card);

    });

    initialiseToggles();

}

function initialiseToggles(){

    document.querySelectorAll(".toggle-btn")
        .forEach(button => {

            button.addEventListener("click", function() {

                const content =
                    this.nextElementSibling;

                if(content.style.display === "none") {

                    content.style.display = "block";
                    this.textContent = "Hide Lesson";

                } else {

                    content.style.display = "none";
                    this.textContent = "Show Lesson";

                }

            });

        });

}
