for (const reader of document.querySelectorAll(".writing-reader")) {
  const toggle = reader.querySelector(".reader-toggle");
  const index = document.getElementById(toggle.getAttribute("aria-controls"));
  const label = toggle.querySelector("[data-reader-label]");
  const icon = toggle.querySelector("svg");
  const arrow = icon.querySelector("path:last-child");

  toggle.addEventListener("click", () => {
    const reading = reader.dataset.reading !== "true";
    reader.dataset.reading = String(reading);
    toggle.setAttribute("aria-expanded", String(!reading));
    index.setAttribute("aria-hidden", String(reading));
    index.inert = reading;
    label.textContent = reading ? "展开索引" : "隐藏索引";
    icon.classList.toggle("lucide-panel-right-close", !reading);
    icon.classList.toggle("lucide-panel-right-open", reading);
    arrow.setAttribute("d", reading ? "m10 9-3 3 3 3" : "m8 9 3 3-3 3");
  });
}
