(function () {
  var appsGrid = document.getElementById("apps-grid");
  var searchInput = document.getElementById("app-search");
  var resultSummary = document.getElementById("result-summary");
  var statusMessage = document.getElementById("status-message");
  var statusTitle = document.getElementById("status-title");
  var statusDetail = document.getElementById("status-detail");
  var themeToggle = document.getElementById("theme-toggle");
  var themeToggleLabel = document.getElementById("theme-toggle-label");
  var themeStorageKey = "deceivers-dashboard-theme";

  var state = {
    apps: [],
    query: ""
  };

  function getStoredTheme() {
    try {
      return localStorage.getItem(themeStorageKey);
    } catch (error) {
      return null;
    }
  }

  function setStoredTheme(theme) {
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch (error) {
      return;
    }
  }

  function getSystemTheme() {
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }

    return "light";
  }

  function applyTheme(theme) {
    var isDark = theme === "dark";

    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");

    if (themeToggle) {
      themeToggle.checked = isDark;
      themeToggle.setAttribute("aria-label", isDark ? "Light mode" : "Dark mode");
    }

    if (themeToggleLabel) {
      themeToggleLabel.textContent = isDark ? "Light" : "Dark";
    }
  }

  function initTheme() {
    var storedTheme = getStoredTheme();

    applyTheme(storedTheme || document.documentElement.getAttribute("data-theme") || getSystemTheme());

    if (themeToggle) {
      themeToggle.addEventListener("change", function () {
        var nextTheme = themeToggle.checked ? "dark" : "light";
        applyTheme(nextTheme);
        setStoredTheme(nextTheme);
      });
    }

    if (window.matchMedia) {
      var darkModeQuery = window.matchMedia("(prefers-color-scheme: dark)");
      var updateFromSystem = function () {
        if (!getStoredTheme()) {
          applyTheme(getSystemTheme());
        }
      };

      if (darkModeQuery.addEventListener) {
        darkModeQuery.addEventListener("change", updateFromSystem);
      } else if (darkModeQuery.addListener) {
        darkModeQuery.addListener(updateFromSystem);
      }
    }
  }

  function normalizeHeader(value) {
    return value.trim().toLowerCase();
  }

  function splitMarkdownRow(row) {
    var trimmed = row.trim();

    if (trimmed.charAt(0) === "|") {
      trimmed = trimmed.slice(1);
    }

    if (trimmed.charAt(trimmed.length - 1) === "|") {
      trimmed = trimmed.slice(0, -1);
    }

    var cells = [];
    var current = "";

    for (var i = 0; i < trimmed.length; i += 1) {
      var char = trimmed.charAt(i);
      var next = trimmed.charAt(i + 1);

      if (char === "\\" && next === "|") {
        current += "|";
        i += 1;
      } else if (char === "|") {
        cells.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }

    cells.push(current.trim());
    return cells;
  }

  function isSeparatorRow(cells) {
    return cells.length === 3 && cells.every(function (cell) {
      return /^:?-{3,}:?$/.test(cell.trim());
    });
  }

  function parseAppsMarkdown(markdown) {
    var lines = markdown.split(/\r?\n/);
    var headerIndex = -1;
    var expectedHeaders = ["name", "url", "description"];

    for (var i = 0; i < lines.length - 1; i += 1) {
      if (!/^\s*\|/.test(lines[i]) || !/^\s*\|/.test(lines[i + 1])) {
        continue;
      }

      var candidateHeaders = splitMarkdownRow(lines[i]).map(normalizeHeader);
      var candidateSeparator = splitMarkdownRow(lines[i + 1]);
      var headerMatches = candidateHeaders.length === 3 && expectedHeaders.every(function (header, index) {
        return candidateHeaders[index] === header;
      });

      if (headerMatches && isSeparatorRow(candidateSeparator)) {
        headerIndex = i;
        break;
      }
    }

    if (headerIndex === -1) {
      throw new Error("apps.md must include a table with name, url, and description columns.");
    }

    var apps = [];

    for (var rowIndex = headerIndex + 2; rowIndex < lines.length; rowIndex += 1) {
      var line = lines[rowIndex];

      if (!/^\s*\|/.test(line)) {
        break;
      }

      var cells = splitMarkdownRow(line);

      if (cells.every(function (cell) { return cell === ""; })) {
        continue;
      }

      if (cells.length !== 3) {
        throw new Error("Each apps.md row must have exactly three cells.");
      }

      var app = {
        name: cells[0],
        url: cells[1],
        description: cells[2]
      };

      if (app.name && app.url && app.description) {
        apps.push(app);
      }
    }

    return apps;
  }

  function getSafeUrl(rawUrl) {
    try {
      var url = new URL(rawUrl, window.location.href);

      if (url.protocol === "http:" || url.protocol === "https:") {
        return url.href;
      }
    } catch (error) {
      return "";
    }

    return "";
  }

  function getDisplayUrl(rawUrl) {
    try {
      var url = new URL(rawUrl, window.location.href);
      var path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
      return url.host + path;
    } catch (error) {
      return rawUrl;
    }
  }

  function matchesQuery(app, query) {
    if (!query) {
      return true;
    }

    return [app.name, app.url, app.description].join(" ").toLowerCase().indexOf(query) !== -1;
  }

  function setStatus(title, detail) {
    statusTitle.textContent = title;
    statusDetail.textContent = detail;
    statusMessage.hidden = false;
    appsGrid.hidden = true;
  }

  function clearStatus() {
    statusMessage.hidden = true;
    appsGrid.hidden = false;
  }

  function updateSummary(count, total) {
    if (total === 0) {
      resultSummary.textContent = "No apps configured";
      return;
    }

    if (state.query && count === 0) {
      resultSummary.textContent = "No matches";
      return;
    }

    if (state.query) {
      resultSummary.textContent = count + " of " + total + " apps";
      return;
    }

    resultSummary.textContent = total === 1 ? "1 app" : total + " apps";
  }

  function createCard(app) {
    var card = document.createElement("article");
    var body = document.createElement("div");
    var mark = document.createElement("img");
    var title = document.createElement("h2");
    var description = document.createElement("p");
    var actions = document.createElement("div");
    var displayUrl = document.createElement("p");
    var link = document.createElement("a");
    var safeUrl = getSafeUrl(app.url);

    card.className = "app-card";
    body.className = "card-body";
    mark.className = "card-mark";
    mark.src = "./assets/logo-mark.png";
    mark.alt = "";
    mark.setAttribute("aria-hidden", "true");

    title.textContent = app.name;
    description.className = "app-description";
    description.textContent = app.description;

    actions.className = "card-actions";
    displayUrl.className = "url-display";
    displayUrl.textContent = getDisplayUrl(app.url);

    link.className = "open-link";
    link.textContent = "Open";

    if (safeUrl) {
      link.href = safeUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.href = "#";
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("tabindex", "-1");
      link.textContent = "Invalid URL";
    }

    actions.append(displayUrl, link);
    body.append(mark, title, description, actions);
    card.append(body);

    return card;
  }

  function render() {
    var query = state.query.trim().toLowerCase();
    var filteredApps = state.apps.filter(function (app) {
      return matchesQuery(app, query);
    });

    appsGrid.replaceChildren();
    updateSummary(filteredApps.length, state.apps.length);

    if (state.apps.length === 0) {
      setStatus("No apps configured", "Add rows to apps.md using name, url, and description.");
      return;
    }

    if (filteredApps.length === 0) {
      setStatus("No apps found", "Try another search.");
      return;
    }

    clearStatus();
    filteredApps.forEach(function (app) {
      appsGrid.append(createCard(app));
    });
  }

  function loadApps() {
    fetch("./apps.md", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("Could not load apps.md.");
        }

        return response.text();
      })
      .then(function (markdown) {
        state.apps = parseAppsMarkdown(markdown);
        render();
      })
      .catch(function (error) {
        console.error(error);
        resultSummary.textContent = "Apps unavailable";
        setStatus("Apps unavailable", "apps.md could not be loaded or parsed.");
      });
  }

  searchInput.addEventListener("input", function (event) {
    state.query = event.target.value;
    render();
  });

  initTheme();
  loadApps();
}());
