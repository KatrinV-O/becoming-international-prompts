(function () {
  const TOKEN_PATTERN = /{{\s*([a-zA-Z0-9_]+)\s*}}/g;
  const COPIED_RESET_DELAY = 1800;

  function escapeHtml(value) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getTemplate(card) {
    const template = card.querySelector("template[data-template]");
    return template ? template.content.textContent.trim() : "";
  }

  function getValues(card) {
    const values = {};
    card.querySelectorAll("[data-variable]").forEach((field) => {
      values[field.dataset.variable] = field.value.trim();
    });
    return values;
  }

  function renderText(template, values) {
    return template.replace(TOKEN_PATTERN, function (_, variable) {
      return values[variable] || `[${variable}]`;
    });
  }

  function renderHtml(template, values) {
    let html = "";
    let lastIndex = 0;
    let match;
    TOKEN_PATTERN.lastIndex = 0;

    while ((match = TOKEN_PATTERN.exec(template)) !== null) {
      const variable = match[1];
      const value = values[variable];
      const replacement = value || `[${variable}]`;
      const tokenClass = value ? "token token--filled" : "token token--empty";

      html += escapeHtml(template.slice(lastIndex, match.index));
      html += `<span class="${tokenClass}">${escapeHtml(replacement)}</span>`;
      lastIndex = TOKEN_PATTERN.lastIndex;
    }

    html += escapeHtml(template.slice(lastIndex));
    return html;
  }

  function resizeTextarea(field) {
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }

  function updateCard(card) {
    const template = getTemplate(card);
    const values = getValues(card);
    const preview = card.querySelector("[data-preview]");
    const text = renderText(template, values);

    if (!preview) return;

    preview.innerHTML = renderHtml(template, values);
    preview.dataset.copyValue = text;
  }

  function fallbackCopy(text) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-9999px";
    field.style.left = "-9999px";
    document.body.appendChild(field);
    field.focus();
    field.select();

    const successful = document.execCommand("copy");
    document.body.removeChild(field);

    if (!successful) {
      throw new Error("Copy command was not successful.");
    }
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch (error) {
        fallbackCopy(text);
        return;
      }
    }

    fallbackCopy(text);
  }

  function setCopyButtonState(button, state) {
    const labels = {
      idle: "Copy prompt",
      copied: "Copied!",
      error: "Copy failed",
    };

    button.textContent = labels[state];
    button.classList.toggle("is-copied", state === "copied");
    button.classList.toggle("is-error", state === "error");
  }

  function initializePromptCard(card) {
    const fields = card.querySelectorAll("[data-variable]");
    const copyButton = card.querySelector("[data-copy-button]");
    const preview = card.querySelector("[data-preview]");

    fields.forEach((field) => {
      resizeTextarea(field);
      field.addEventListener("input", () => {
        resizeTextarea(field);
        updateCard(card);
      });
    });

    if (copyButton && preview) {
      copyButton.addEventListener("click", async () => {
        const text = preview.dataset.copyValue || preview.textContent.trim();

        try {
          await copyText(text);
          setCopyButtonState(copyButton, "copied");
        } catch (error) {
          setCopyButtonState(copyButton, "error");
        }

        window.setTimeout(() => setCopyButtonState(copyButton, "idle"), COPIED_RESET_DELAY);
      });
    }

    updateCard(card);
  }

  function initializeSuggestionForm() {
    const form = document.querySelector("[data-suggestion-form]");
    if (!form) return;

    const nameField = form.querySelector("[data-suggestion-name]");
    const emailField = form.querySelector("[data-suggestion-email]");
    const messageField = form.querySelector("[data-suggestion-message]");
    const status = form.querySelector("[data-suggestion-status]");

    form.querySelectorAll("textarea").forEach((field) => {
      resizeTextarea(field);
      field.addEventListener("input", () => {
        resizeTextarea(field);

        if (status) {
          status.classList.remove("is-error");

          if (messageField && messageField.value.trim()) {
            status.textContent = "Ready to email your suggestion.";
            status.classList.add("is-ready");
          } else {
            status.textContent = "Required: improvement suggestion.";
            status.classList.remove("is-ready");
          }
        }
      });
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const suggestion = messageField ? messageField.value.trim() : "";

      if (!suggestion) {
        if (status) {
          status.textContent = "Please add an improvement suggestion before emailing.";
          status.classList.add("is-error");
          status.classList.remove("is-ready");
        }

        if (messageField) {
          messageField.focus();
        }

        return;
      }

      const name = nameField && nameField.value.trim() ? nameField.value.trim() : "Not provided";
      const email = emailField && emailField.value.trim() ? emailField.value.trim() : "Not provided";
      const subject = "Prompt library improvement suggestion";
      const body = [
        "Prompt library improvement suggestion",
        "",
        `Name: ${name}`,
        `Email: ${email}`,
        "",
        "Suggestion:",
        suggestion,
      ].join("\n");

      if (status) {
        status.textContent = "Opening your email app with the suggestion prefilled.";
        status.classList.remove("is-error");
        status.classList.add("is-ready");
      }

      window.location.href = `mailto:katrin@turunduskoolitus.ee?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
  }

  document.querySelectorAll("[data-prompt-card]").forEach(initializePromptCard);
  initializeSuggestionForm();
})();
