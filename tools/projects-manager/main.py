#!/usr/bin/env python3
import os
import sys
import json
import time
import shutil
import subprocess
import threading
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from pathlib import Path

# ─────────────────────────────────────────────────────────────────────────────
# Constants
# ─────────────────────────────────────────────────────────────────────────────

APP_NAME = "projects-manager"


def get_settings_path() -> Path:
    """Return a platform-appropriate path for settings.json.

    - Windows : %APPDATA%\\projects-manager\\settings.json
    - macOS   : ~/Library/Application Support/projects-manager/settings.json
    - Linux   : $XDG_CONFIG_HOME/projects-manager/settings.json
                (falls back to ~/.config/projects-manager/settings.json)
    """
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming"))
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support"
    else:
        # XDG Base Directory spec (Linux and other POSIX)
        xdg = os.environ.get("XDG_CONFIG_HOME", "")
        base = Path(xdg) if xdg else Path.home() / ".config"
    return base / APP_NAME / "settings.json"


SETTINGS_FILE = get_settings_path()
DEFAULT_PROJECT_FILE = (
    Path(__file__).resolve().parent.parent.parent / "assets" / "data" / "projects.json"
)
GEMINI_API_STUDIO_URL = "https://aistudio.google.com/apikey"
GEMINI_MODEL = "gemma-3-4b-it"  # default model
GEMINI_MODELS = [
    "gemma-3-4b-it",
    "gemma-3-12b-it",
    "gemma-3-27b-it",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
]
SUGGEST_COOLDOWN_SECS = 180   # 3-minute global cooldown after a successful call
SUGGEST_API_TIMEOUT_SECS = 180  # abort the API call itself after 3 minutes

# ─────────────────────────────────────────────────────────────────────────────
# Extensible project form fields
# Each entry supports:
#   id          – key in JSON data
#   label       – display label
#   placeholder – hint text shown when empty
#   required    – whether the field must be non-empty on save
#   type        – "text" | "url"  (drives validation)
#   has_choose  – show a "Choose" button beside the entry
# ─────────────────────────────────────────────────────────────────────────────

FIELDS = [
    {
        "id": "name",
        "label": "Name:",
        "placeholder": "e.g. My Awesome Project",
        "required": True,
        "type": "text",
        "has_choose": False,
    },
    {
        "id": "description",
        "label": "Description:",
        "placeholder": "e.g. A simple tool to manage tasks.",
        "required": True,
        "type": "text",
        "has_choose": False,
    },
    {
        "id": "url",
        "label": "URL:",
        "placeholder": "e.g. https://github.com/theonlyasdk/project",
        "required": True,
        "type": "url",
        "has_choose": False,
    },
    {
        "id": "demo_url",
        "label": "Demo URL:",
        "placeholder": "e.g. https://theonlyasdk.github.io/project",
        "required": False,
        "type": "url",
        "has_choose": False,
    },
    {
        "id": "tags",
        "label": "Tags:",
        "placeholder": "e.g. utility, web, tool",
        "required": True,
        "type": "text",
        "has_choose": False,
    },
]

# ─────────────────────────────────────────────────────────────────────────────
# Settings helpers
# ─────────────────────────────────────────────────────────────────────────────

def load_settings() -> dict:
    defaults = {
        "gemini": {"enabled": False, "api_key": ""},
        "projects": {"file_path": str(DEFAULT_PROJECT_FILE)},
        "github": {
            "username": "theonlyasdk",
            "fetch_mode": "merge",
            "exclude_forks": True,
            "exclude_archived": True,
        },
        "ui": {
            "confirm_delete": True,
        },
    }
    if SETTINGS_FILE.exists():
        try:
            with open(SETTINGS_FILE, "r", encoding="utf-8") as f:
                loaded = json.load(f)
            for section, vals in defaults.items():
                if isinstance(loaded.get(section), dict):
                    merged = dict(vals)
                    merged.update(loaded[section])
                    loaded[section] = merged
                else:
                    loaded[section] = dict(vals)
            return loaded
        except Exception:
            pass
    return defaults


def save_settings(settings: dict):
    SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(SETTINGS_FILE, "w", encoding="utf-8") as f:
        json.dump(settings, f, indent=2)


# ─────────────────────────────────────────────────────────────────────────────
# Gemini helper
# ─────────────────────────────────────────────────────────────────────────────

def gemini_suggest_tags(api_key: str, field_values: dict, model: str) -> str:
    """
    Calls the Gemini REST API and returns a comma-separated tag string.
    Raises TimeoutError if it takes longer than SUGGEST_API_TIMEOUT_SECS seconds.
    """
    context_lines = "\n".join(
        f"  {fid}: {val}" for fid, val in field_values.items() if val
    )
    prompt = (
        "You are a tagging assistant for a software project gallery catalogue.\n"
        "Given the following project details, suggest a short comma-separated list "
        "of lowercase kebab-case tags (no spaces, max 8 tags). "
        "The tags describe the project itself (e.g. technology used, category, purpose). "
        "Do NOT include the author's username or any variation of it "
        "(e.g. 'theonlyasdk', 'asdk', 'ASDK') — tags are for the project, not the author. "
        "Reply with ONLY the comma-separated tags – no explanation, no punctuation other than commas.\n\n"
        f"Project details:\n{context_lines}"
    )

    encoded_model = urllib.parse.quote(model, safe="")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{encoded_model}:generateContent"
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}]
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=SUGGEST_API_TIMEOUT_SECS) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        detail = exc.reason
        try:
            err_json = json.loads(body)
            detail = err_json.get("error", {}).get("message") or detail
        except ValueError:
            if body.strip():
                detail = body.strip()
        raise RuntimeError(f"HTTP {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            raise TimeoutError("Request timed out") from exc
        raise RuntimeError(f"Network error: {exc.reason}") from exc

    candidates = data.get("candidates") or []
    if not candidates:
        block_reason = data.get("promptFeedback", {}).get("blockReason")
        if block_reason:
            raise RuntimeError(f"Response blocked ({block_reason}).")
        raise RuntimeError("No candidates returned by Gemini API.")

    parts = candidates[0].get("content", {}).get("parts") or []
    raw = "".join(p.get("text", "") for p in parts).strip()
    if not raw:
        raise RuntimeError("Empty response from Gemini API.")

    return ", ".join(t.strip().strip('"').strip("'") for t in raw.split(",") if t.strip())


# ─────────────────────────────────────────────────────────────────────────────
# GitHub fetch & merge helpers
# ─────────────────────────────────────────────────────────────────────────────

def _parse_next_link(link_header: str | None) -> str | None:
    if not link_header:
        return None
    for part in link_header.split(","):
        segs = [s.strip() for s in part.split(";")]
        if len(segs) >= 2 and segs[1] == 'rel="next"':
            url = segs[0]
            if url.startswith("<") and url.endswith(">"):
                return url[1:-1]
    return None


def _normalize_repo_url(url: str) -> str:
    u = (url or "").strip().lower().rstrip("/")
    if u.endswith(".git"):
        u = u[:-4]
    return u


def fetch_github_projects(
    username: str,
    *,
    exclude_forks: bool = True,
    exclude_archived: bool = True,
    timeout: int = 30,
) -> list[dict]:
    """Fetch public repositories for a GitHub user and map to project dicts."""
    encoded_user = urllib.parse.quote(username.strip(), safe="")
    url: str | None = (
        f"https://api.github.com/users/{encoded_user}/repos"
        "?per_page=100&type=owner&sort=updated"
    )
    repos: list[dict] = []

    while url:
        req = urllib.request.Request(
            url,
            headers={
                "Accept": "application/vnd.github+json",
                "User-Agent": "projects-manager/1.0",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                page = json.loads(resp.read().decode("utf-8"))
                link_header = resp.headers.get("Link")
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            detail = exc.reason
            try:
                detail = json.loads(body).get("message") or detail
            except ValueError:
                pass
            raise RuntimeError(f"GitHub API HTTP {exc.code}: {detail}") from exc
        except urllib.error.URLError as exc:
            if isinstance(exc.reason, TimeoutError):
                raise TimeoutError("GitHub API request timed out.") from exc
            raise RuntimeError(f"Network error: {exc.reason}") from exc

        if not isinstance(page, list):
            raise RuntimeError("Unexpected response format from GitHub API.")

        repos.extend(page)
        url = _parse_next_link(link_header)

    projects: list[dict] = []
    for repo in repos:
        if exclude_forks and repo.get("fork"):
            continue
        if exclude_archived and repo.get("archived"):
            continue

        item: dict[str, str] = {
            "name": (repo.get("name") or "").strip(),
            "description": (repo.get("description") or "").strip(),
            "url": (repo.get("html_url") or "").strip(),
        }

        homepage = (repo.get("homepage") or "").strip()
        if homepage.startswith(("http://", "https://")):
            item["demo_url"] = homepage

        topics = [t.strip().lower() for t in (repo.get("topics") or []) if str(t).strip()]
        if not topics and repo.get("language"):
            topics = [str(repo["language"]).strip().lower()]
        if topics:
            item["tags"] = ",".join(topics)

        if item["name"] and item["url"]:
            projects.append(item)

    return projects


def merge_projects(existing: list[dict], fetched: list[dict]) -> tuple[list[dict], int, int, int]:
    """
    Merge fetched GitHub projects into existing list.
    Returns (merged_list, added_count, updated_count, unchanged_count).
    """
    merged = [dict(p) for p in existing]
    by_url: dict[str, int] = {}
    by_name: dict[str, int] = {}

    for idx, proj in enumerate(merged):
        nurl = _normalize_repo_url(proj.get("url", ""))
        if nurl:
            by_url[nurl] = idx
        nname = (proj.get("name") or "").strip().lower()
        if nname and nname not in by_name:
            by_name[nname] = idx

    added = 0
    updated = 0
    unchanged = 0

    for repo in fetched:
        nurl = _normalize_repo_url(repo.get("url", ""))
        nname = (repo.get("name") or "").strip().lower()
        match_idx = by_url.get(nurl)
        if match_idx is None:
            match_idx = by_name.get(nname)

        if match_idx is None:
            merged.append(dict(repo))
            new_idx = len(merged) - 1
            if nurl:
                by_url[nurl] = new_idx
            if nname and nname not in by_name:
                by_name[nname] = new_idx
            added += 1
        else:
            target = merged[match_idx]
            changed = False
            for key in ("description", "demo_url", "tags", "url"):
                if not target.get(key) and repo.get(key):
                    target[key] = repo[key]
                    changed = True
            if changed:
                updated += 1
            else:
                unchanged += 1

    return merged, added, updated, unchanged


# ─────────────────────────────────────────────────────────────────────────────
# Git commit & push helper (single data file only)
# ─────────────────────────────────────────────────────────────────────────────

def _run_git(args: list[str], cwd: Path, timeout: int = 60) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env["GIT_TERMINAL_PROMPT"] = "0"
    env["GCM_INTERACTIVE"] = "never"
    return subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        check=False,
    )


def _format_git_push_error(stderr: str, committed_locally: bool) -> str:
    low = stderr.lower()
    prefix = (
        "Your changes were committed locally, but pushing to GitHub failed.\n\n"
        if committed_locally
        else "Push to GitHub failed.\n\n"
    )
    if any(
        tok in low
        for tok in (
            "authentication failed",
            "could not read username",
            "terminal prompts disabled",
            "permission denied",
            "publickey",
            "403",
            "401",
            "support for password authentication was removed",
            "invalid username or token",
            "bad credentials",
        )
    ):
        return (
            prefix
            + "GitHub authentication failed or is not configured.\n\n"
            "How to fix:\n"
            "• GitHub CLI: run `gh auth login`\n"
            "• HTTPS: configure Git Credential Manager or a Personal Access Token\n"
            "• SSH: ensure your SSH key is added to ssh-agent and GitHub\n\n"
            f"Git output:\n{stderr.strip()}"
        )
    if "non-fast-forward" in low or "fetch first" in low or "rejected" in low:
        return (
            prefix
            + "Remote has newer commits. Pull/rebase first (`git pull --rebase`), then push again.\n\n"
            f"Git output:\n{stderr.strip()}"
        )
    if "no upstream branch" in low or "has no upstream" in low:
        return (
            prefix
            + "The current branch has no upstream remote branch configured.\n"
            "Run `git push -u origin <branch>` once from the terminal.\n\n"
            f"Git output:\n{stderr.strip()}"
        )
    if "could not resolve host" in low or "unable to access" in low:
        return (
            prefix
            + "Could not reach GitHub. Check your internet connection.\n\n"
            f"Git output:\n{stderr.strip()}"
        )
    return prefix + f"Git output:\n{stderr.strip() or 'Unknown error.'}"


def git_commit_and_push_file(
    file_path: Path,
    commit_message: str,
    on_progress=None,
) -> str:
    """
    Stage, commit, and push ONLY `file_path` to the configured git remote.
    Calls `on_progress(label)` with short live status strings from git.
    Returns a human-readable summary string, or raises RuntimeError on failure.
    """
    def _emit(text: str):
        if on_progress:
            on_progress(text)

    if not shutil.which("git"):
        raise RuntimeError("`git` is not installed or not on PATH.")

    resolved = file_path.resolve()
    if not resolved.exists():
        raise RuntimeError(f"Data file does not exist:\n{resolved}")

    _emit("Checking git repo…")
    top = _run_git(["rev-parse", "--show-toplevel"], cwd=resolved.parent, timeout=15)
    if top.returncode != 0:
        raise RuntimeError(
            "The projects file is not inside a Git repository.\n\n"
            f"{top.stderr.strip()}"
        )
    repo_root = Path(top.stdout.strip())
    rel_path = resolved.relative_to(repo_root).as_posix()

    status = _run_git(["status", "--porcelain", "--", rel_path], cwd=repo_root, timeout=15)
    if status.returncode != 0:
        raise RuntimeError(f"Failed to check git status:\n{status.stderr.strip()}")

    has_file_changes = bool(status.stdout.strip())
    committed_locally = False

    if has_file_changes:
        _emit(f"Staging {resolved.name}…")
        add_res = _run_git(["add", "--", rel_path], cwd=repo_root, timeout=15)
        if add_res.returncode != 0:
            raise RuntimeError(f"Failed to stage {rel_path}:\n{add_res.stderr.strip()}")

        _emit(f"Committing {resolved.name}…")
        msg = commit_message.strip() or f"Update {resolved.name}"
        commit_res = _run_git(["commit", "-m", msg, "--", rel_path], cwd=repo_root, timeout=30)
        if commit_res.returncode != 0:
            err = (commit_res.stderr or commit_res.stdout).strip()
            if "author identity unknown" in err.lower() or "please tell me who you are" in err.lower():
                raise RuntimeError(
                    "Git user identity is not configured.\n\n"
                    "Run these commands once in your terminal:\n"
                    '  git config --global user.name "Your Name"\n'
                    '  git config --global user.email "you@example.com"'
                )
            raise RuntimeError(f"Git commit failed:\n{err}")
        committed_locally = True
    else:
        ahead = _run_git(["rev-list", "--count", "@{u}..HEAD"], cwd=repo_root, timeout=15)
        if ahead.returncode != 0 or ahead.stdout.strip() == "0":
            return f"No uncommitted changes in {rel_path}; nothing to push."

    _emit("Pushing to GitHub…")
    env = os.environ.copy()
    env["GIT_TERMINAL_PROMPT"] = "0"
    env["GCM_INTERACTIVE"] = "never"
    proc = subprocess.Popen(
        ["git", "push", "--progress"],
        cwd=str(repo_root),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )

    stderr_chunks: list[str] = []
    buf = ""
    deadline = time.monotonic() + 60
    assert proc.stderr is not None
    while True:
        if time.monotonic() > deadline:
            proc.kill()
            proc.wait()
            raise RuntimeError(
                _format_git_push_error("git push timed out after 60 seconds.", committed_locally)
            )
        ch = proc.stderr.read(1)
        if not ch:
            if buf.strip():
                stderr_chunks.append(buf)
            break
        if ch in ("\r", "\n"):
            line = buf.strip()
            buf = ""
            if line:
                stderr_chunks.append(line)
                # Show concise live git push status on the button
                short = line if len(line) <= 34 else line[:31] + "…"
                _emit(short)
        else:
            buf += ch

    stdout_rest = proc.stdout.read() if proc.stdout else ""
    ret = proc.wait()
    if ret != 0:
        err = "\n".join(stderr_chunks).strip() or stdout_rest.strip()
        raise RuntimeError(_format_git_push_error(err, committed_locally))

    if committed_locally:
        return f"Committed and pushed {rel_path} to GitHub."
    return "Pushed pending local commit(s) to GitHub."


# ─────────────────────────────────────────────────────────────────────────────
# Tooltip helper
# ─────────────────────────────────────────────────────────────────────────────

class Tooltip:
    """Simple hover tooltip for any tkinter widget."""

    def __init__(self, widget: tk.Widget, text: str):
        self.widget = widget
        self.text = text
        self._tip: tk.Toplevel | None = None
        widget.bind("<Enter>", self._show)
        widget.bind("<Leave>", self._hide)
        widget.bind("<Destroy>", self._hide)

    def _show(self, event=None):
        if self._tip:
            return
        x = self.widget.winfo_rootx() + 20
        y = self.widget.winfo_rooty() + self.widget.winfo_height() + 4
        self._tip = tk.Toplevel(self.widget)
        self._tip.wm_overrideredirect(True)
        self._tip.wm_geometry(f"+{x}+{y}")
        tk.Label(
            self._tip, text=self.text,
            background="#ffffe0", relief=tk.SOLID, borderwidth=1,
            font=("TkDefaultFont", 9), padx=6, pady=3,
        ).pack()

    def _hide(self, event=None):
        if self._tip:
            self._tip.destroy()
            self._tip = None


# ─────────────────────────────────────────────────────────────────────────────
# Utility – centre a Toplevel over its parent root
# ─────────────────────────────────────────────────────────────────────────────

def centre_over_parent(dialog: tk.Toplevel, parent_root: tk.Tk):
    dialog.update_idletasks()
    pw = parent_root.winfo_width()
    ph = parent_root.winfo_height()
    px = parent_root.winfo_x()
    py = parent_root.winfo_y()
    dw = dialog.winfo_reqwidth()
    dh = dialog.winfo_reqheight()
    x = px + (pw - dw) // 2
    y = py + (ph - dh) // 2
    dialog.geometry(f"+{x}+{y}")


# ─────────────────────────────────────────────────────────────────────────────
# Resizable error dialog (for long error messages)
# ─────────────────────────────────────────────────────────────────────────────

class ErrorDialog(tk.Toplevel):
    """A resizable dialog with a scrollable text area for long error messages."""

    def __init__(self, parent_window: tk.BaseWidget, title: str, message: str):
        super().__init__(parent_window)
        self.withdraw()
        self.title(title)
        self.geometry("540x280")
        self.minsize(360, 180)
        self.resizable(True, True)
        self._build(message)
        self.update_idletasks()
        # Centre over whatever window spawned this
        pw = parent_window.winfo_width()
        ph = parent_window.winfo_height()
        px = parent_window.winfo_rootx()
        py = parent_window.winfo_rooty()
        x = px + (pw - self.winfo_reqwidth()) // 2
        y = py + (ph - self.winfo_reqheight()) // 2
        self.geometry(f"+{x}+{y}")
        self.transient(parent_window)
        self.deiconify()
        self.grab_set()
        self.focus_set()
        self.wait_window()

    def _build(self, message: str):
        frame = ttk.Frame(self, padding=10)
        frame.pack(fill=tk.BOTH, expand=True)
        frame.rowconfigure(0, weight=1)
        frame.columnconfigure(0, weight=1)

        text = tk.Text(frame, wrap=tk.WORD, relief=tk.FLAT, highlightthickness=1,
                       highlightbackground="#cccccc", state=tk.NORMAL)
        text.insert(tk.END, message)
        text.config(state=tk.DISABLED)   # read-only
        text.grid(row=0, column=0, sticky=tk.NSEW)

        vsb = ttk.Scrollbar(frame, orient="vertical", command=text.yview)
        text.configure(yscrollcommand=vsb.set)
        vsb.grid(row=0, column=1, sticky=tk.NS)

        ttk.Button(self, text="OK", command=self.destroy, width=10).pack(pady=(0, 10))
        self.bind("<Escape>", lambda _: self.destroy())
        self.bind("<Return>", lambda _: self.destroy())


# ─────────────────────────────────────────────────────────────────────────────
# Delete confirmation dialog
# ─────────────────────────────────────────────────────────────────────────────

class DeleteConfirmDialog(tk.Toplevel):
    """
    A polished confirmation dialog that lists the projects about to be deleted
    and returns True if the user confirmed, False otherwise.
    """

    ICON = "⚠️"   # warning emoji serves as a cross-platform icon

    def __init__(self, parent_root: tk.Tk, project_names: list[str]):
        super().__init__(parent_root)
        self.withdraw()
        self.confirmed = False
        self.dont_show_again = False
        n = len(project_names)
        self.title("Confirm Removal")
        self.resizable(False, False)
        self._build(n, project_names)
        self.update_idletasks()
        x = parent_root.winfo_x() + (parent_root.winfo_width()  - self.winfo_reqwidth())  // 2
        y = parent_root.winfo_y() + (parent_root.winfo_height() - self.winfo_reqheight()) // 2
        self.geometry(f"+{x}+{y}")
        self.transient(parent_root)
        self.deiconify()
        self.grab_set()
        self.focus_set()
        self.bind("<Escape>", lambda _: self.destroy())
        self.bind("<Return>", lambda _: self._confirm())
        self.bind("<KP_Enter>", lambda _: self._confirm())
        self.wait_window()

    def _build(self, n: int, names: list[str]):
        outer = ttk.Frame(self, padding=20)
        outer.pack(fill=tk.BOTH, expand=True)

        # Icon + heading row
        head = ttk.Frame(outer)
        head.pack(fill=tk.X, pady=(0, 12))
        tk.Label(head, text=self.ICON, font=("TkDefaultFont", 28)).pack(side=tk.LEFT, padx=(0, 12))
        label_text = (
            f"Remove {n} project{'s' if n != 1 else ''} from list?"
        )
        tk.Label(
            head, text=label_text,
            font=("TkDefaultFont", 14, "bold"),
            anchor=tk.W, justify=tk.LEFT,
        ).pack(side=tk.LEFT, fill=tk.X, expand=True)

        # Scrollable list of candidates
        list_frame = ttk.Frame(outer)
        list_frame.pack(fill=tk.BOTH, expand=True, pady=(0, 14))
        listbox = tk.Listbox(
            list_frame, height=min(len(names), 8),
            relief=tk.FLAT, highlightthickness=1,
            highlightbackground="#cccccc",
            selectmode=tk.NONE, activestyle="none",
        )
        for name in names:
            listbox.insert(tk.END, f"  •  {name}")
        vsb = ttk.Scrollbar(list_frame, orient="vertical", command=listbox.yview)
        listbox.configure(yscrollcommand=vsb.set)
        vsb.pack(side=tk.RIGHT, fill=tk.Y)
        listbox.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        tk.Label(
            outer,
            text="This only removes the entry from projects.json (your GitHub repo and local files are not touched).",
            foreground="#cc3333",
            font=("TkDefaultFont", 9),
            wraplength=360,
            justify=tk.LEFT,
        ).pack(anchor=tk.W, pady=(0, 8))

        self.dont_show_var = tk.BooleanVar(value=False)
        ttk.Checkbutton(
            outer,
            text="Don't show this again",
            variable=self.dont_show_var,
        ).pack(anchor=tk.W, pady=(0, 14))

        # Buttons
        btn_row = ttk.Frame(outer)
        btn_row.pack(fill=tk.X)
        ttk.Button(btn_row, text="Cancel", command=self.destroy).pack(side=tk.RIGHT)
        ttk.Button(
            btn_row, text="🗑  Remove",
            command=self._confirm,
        ).pack(side=tk.RIGHT, padx=(0, 8))

    def _confirm(self):
        self.confirmed = True
        self.dont_show_again = self.dont_show_var.get()
        self.destroy()


# ─────────────────────────────────────────────────────────────────────────────
# Commit & Push dialog
# ─────────────────────────────────────────────────────────────────────────────

class CommitPushDialog(tk.Toplevel):
    """Prompt for a commit message before committing & pushing the data file."""

    def __init__(self, parent_root: tk.Tk, file_name: str):
        super().__init__(parent_root)
        self.withdraw()
        self.commit_message: str | None = None
        self.title("Commit & Push to GitHub")
        self.resizable(True, False)
        self.minsize(420, 1)
        self._build(file_name)
        self.geometry("460x165")
        centre_over_parent(self, parent_root)
        self.transient(parent_root)
        self.deiconify()
        self.grab_set()
        self.focus_set()
        self.bind("<Escape>", lambda _: self.destroy())
        self.bind("<Return>", lambda _: self._confirm())
        self.bind("<KP_Enter>", lambda _: self._confirm())
        self.wait_window()

    def _build(self, file_name: str):
        outer = ttk.Frame(self, padding=16)
        outer.pack(fill=tk.BOTH, expand=True)
        outer.columnconfigure(0, weight=1)

        ttk.Label(
            outer,
            text=f"Commit and push only '{file_name}' to GitHub:",
            font=("TkDefaultFont", 10, "bold"),
        ).grid(row=0, column=0, sticky=tk.W, pady=(0, 8))

        self._msg_var = tk.StringVar(value=f"Update {file_name}")
        entry = ttk.Entry(outer, textvariable=self._msg_var)
        entry.grid(row=1, column=0, sticky=tk.EW, pady=(0, 14))
        entry.select_range(0, tk.END)
        entry.focus_set()

        btn_row = ttk.Frame(outer)
        btn_row.grid(row=2, column=0, sticky=tk.EW)
        ttk.Button(btn_row, text="Cancel", command=self.destroy).pack(side=tk.RIGHT)
        ttk.Button(
            btn_row, text="⬆  Commit & Push", command=self._confirm
        ).pack(side=tk.RIGHT, padx=(0, 8))

    def _confirm(self):
        msg = self._msg_var.get().strip()
        if not msg:
            messagebox.showerror("Validation Error", "Commit message cannot be empty.", parent=self)
            return
        self.commit_message = msg
        self.destroy()


# ─────────────────────────────────────────────────────────────────────────────
# Placeholder-aware Entry widget
# ─────────────────────────────────────────────────────────────────────────────

class PlaceholderEntry(ttk.Entry):
    def __init__(self, master=None, placeholder="", default_value="", show_char="", *args, **kwargs):
        super().__init__(master, *args, **kwargs)
        self.placeholder = placeholder
        self.is_placeholder_active = False
        self._show_char = show_char

        self.bind("<FocusIn>", self._foc_in)
        self.bind("<FocusOut>", self._foc_out)

        if default_value:
            self.insert(0, default_value)
            self.configure(foreground="black")
            if show_char:
                self.configure(show=show_char)
        else:
            self._put_placeholder()

    def _put_placeholder(self):
        self.config(show="")
        self.delete(0, tk.END)
        self.insert(0, self.placeholder)
        self.configure(foreground="gray")
        self.is_placeholder_active = True

    def _foc_in(self, *_):
        if self.is_placeholder_active:
            self.delete(0, tk.END)
            self.configure(foreground="black")
            if self._show_char:
                self.configure(show=self._show_char)
            self.is_placeholder_active = False

    def _foc_out(self, *_):
        if not self.get():
            self._put_placeholder()

    def get_real_value(self) -> str:
        return "" if self.is_placeholder_active else self.get()

    def set_value(self, value: str):
        """Replace contents with a real value (clears placeholder state)."""
        self.config(show=self._show_char if self._show_char else "")
        self.delete(0, tk.END)
        self.insert(0, value)
        self.configure(foreground="black")
        self.is_placeholder_active = False


# ─────────────────────────────────────────────────────────────────────────────
# Settings window
# ─────────────────────────────────────────────────────────────────────────────

class SettingsWindow(tk.Toplevel):
    def __init__(self, parent: "ProjectManagerApp"):
        super().__init__(parent.root)
        self.withdraw()
        self.parent = parent
        # Shallow copy so Cancel discards changes
        self.settings = {k: dict(v) for k, v in parent.settings.items()}

        self.title("Settings")
        self.resizable(True, False)
        self.minsize(520, 1)
        self._build()
        self.geometry("560x460")
        centre_over_parent(self, parent.root)
        self.transient(parent.root)
        self.deiconify()
        self.grab_set()
        self.focus_set()
        self.bind("<Escape>", lambda _: self.destroy())
        self.bind("<Control-s>", lambda _: self._apply())
        self.bind("<Control-S>", lambda _: self._apply())

    def _build(self):
        notebook = ttk.Notebook(self)
        notebook.pack(fill=tk.BOTH, expand=True, padx=10, pady=(10, 0))

        # ── Gemini tab ────────────────────────────────────────────────────────
        g = ttk.Frame(notebook, padding=10)
        notebook.add(g, text="  Gemini  ")
        g.columnconfigure(1, weight=1)

        ttk.Label(g, text="API Key:").grid(row=0, column=0, sticky=tk.W, pady=8)
        self.api_key_entry = PlaceholderEntry(
            g,
            placeholder="Paste your Gemini API key here",
            default_value=self.settings.get("gemini", {}).get("api_key", ""),
            show_char="•",
        )
        self.api_key_entry.grid(row=0, column=1, sticky=tk.EW, pady=8, padx=5)
        self.api_key_entry.bind("<KeyRelease>", lambda _: self._update_gemini_controls())

        self.get_key_btn = ttk.Button(
            g,
            text="Get API Key from Google AI Studio ↗",
            command=lambda: webbrowser.open(GEMINI_API_STUDIO_URL),
        )
        self.get_key_btn.grid(row=1, column=0, columnspan=2, sticky=tk.W, pady=4)

        # Model selector – hidden when no API key
        ttk.Label(g, text="Model:").grid(row=2, column=0, sticky=tk.W, pady=8)
        saved_model = self.settings.get("gemini", {}).get("model", GEMINI_MODEL)
        self._model_var = tk.StringVar(value=saved_model if saved_model in GEMINI_MODELS else GEMINI_MODEL)
        self.model_combo = ttk.Combobox(
            g, textvariable=self._model_var,
            values=GEMINI_MODELS, state="readonly",
        )
        self.model_combo.grid(row=2, column=1, sticky=tk.EW, pady=8, padx=5)

        self._update_gemini_controls()

        # ── Projects tab ──────────────────────────────────────────────────────
        p = ttk.Frame(notebook, padding=10)
        notebook.add(p, text="  Projects  ")
        p.columnconfigure(1, weight=1)

        ttk.Label(p, text="Projects File:").grid(row=0, column=0, sticky=tk.W, pady=8)
        self.proj_path_entry = PlaceholderEntry(
            p,
            placeholder=str(DEFAULT_PROJECT_FILE),
            default_value=self.settings.get("projects", {}).get("file_path", ""),
        )
        self.proj_path_entry.grid(row=0, column=1, sticky=tk.EW, pady=8, padx=5)
        ttk.Button(p, text="Browse…", command=self._browse_proj).grid(row=0, column=2, padx=5)
        ttk.Label(
            p,
            text="Leave blank to use the default path relative to this script.",
            foreground="gray",
        ).grid(row=1, column=0, columnspan=3, sticky=tk.W, pady=(0, 8))

        # ── GitHub Sync section ───────────────────────────────────────────────
        gh_cfg = self.settings.get("github", {})
        gh_frame = ttk.LabelFrame(p, text="GitHub Sync", padding=10)
        gh_frame.grid(row=2, column=0, columnspan=3, sticky=tk.EW, pady=(4, 0))
        gh_frame.columnconfigure(1, weight=1)

        ttk.Label(gh_frame, text="Username:").grid(row=0, column=0, sticky=tk.W, pady=4)
        self.gh_user_entry = PlaceholderEntry(
            gh_frame,
            placeholder="e.g. theonlyasdk",
            default_value=gh_cfg.get("username", "theonlyasdk"),
        )
        self.gh_user_entry.grid(row=0, column=1, columnspan=2, sticky=tk.EW, pady=4, padx=(5, 0))

        ttk.Label(gh_frame, text="Import Mode:").grid(row=1, column=0, sticky=tk.NW, pady=4)
        mode_frame = ttk.Frame(gh_frame)
        mode_frame.grid(row=1, column=1, columnspan=2, sticky=tk.W, pady=4, padx=(5, 0))
        saved_mode = gh_cfg.get("fetch_mode", "merge")
        self._fetch_mode_var = tk.StringVar(
            value=saved_mode if saved_mode in ("merge", "rewrite") else "merge"
        )
        ttk.Radiobutton(
            mode_frame,
            text="Merge (keep existing, add new & fill missing fields)",
            variable=self._fetch_mode_var,
            value="merge",
        ).pack(anchor=tk.W)
        ttk.Radiobutton(
            mode_frame,
            text="Rewrite (replace entire projects list)",
            variable=self._fetch_mode_var,
            value="rewrite",
        ).pack(anchor=tk.W, pady=(2, 0))

        opts_frame = ttk.Frame(gh_frame)
        opts_frame.grid(row=2, column=1, columnspan=2, sticky=tk.W, pady=4, padx=(5, 0))
        self._exclude_forks_var = tk.BooleanVar(value=gh_cfg.get("exclude_forks", True))
        self._exclude_archived_var = tk.BooleanVar(value=gh_cfg.get("exclude_archived", True))
        ttk.Checkbutton(
            opts_frame, text="Exclude forks", variable=self._exclude_forks_var
        ).pack(side=tk.LEFT, padx=(0, 14))
        ttk.Checkbutton(
            opts_frame, text="Exclude archived repos", variable=self._exclude_archived_var
        ).pack(side=tk.LEFT)

        action_row = ttk.Frame(gh_frame)
        action_row.grid(row=3, column=0, columnspan=3, sticky=tk.EW, pady=(8, 0))
        self.refetch_btn = ttk.Button(
            action_row,
            text="↻  Re-fetch All from GitHub",
            command=self._on_refetch_github,
        )
        self.refetch_btn.pack(side=tk.LEFT)
        self.fetch_status_var = tk.StringVar(value="")
        ttk.Label(
            action_row, textvariable=self.fetch_status_var, foreground="gray"
        ).pack(side=tk.LEFT, padx=(10, 0))

        ui_cfg = self.settings.get("ui", {})
        self._confirm_delete_var = tk.BooleanVar(value=ui_cfg.get("confirm_delete", True))
        ttk.Checkbutton(
            p,
            text="Confirm before removing projects from list",
            variable=self._confirm_delete_var,
        ).grid(row=3, column=0, columnspan=3, sticky=tk.W, pady=(10, 0))

        # ── OK / Cancel ───────────────────────────────────────────────────────
        btn_row = ttk.Frame(self)
        btn_row.pack(fill=tk.X, padx=10, pady=10)
        ttk.Button(btn_row, text="Cancel", command=self.destroy).pack(side=tk.RIGHT)
        ttk.Button(btn_row, text="OK", command=self._apply).pack(side=tk.RIGHT, padx=6)

    def _update_gemini_controls(self):
        has_key = bool(self.api_key_entry.get_real_value().strip())
        # "Get key" button: visible only when no key
        if has_key:
            self.get_key_btn.grid_remove()
        else:
            self.get_key_btn.grid()
        # Model selector: visible only when a key is present
        if has_key:
            self.model_combo.grid()
        else:
            self.model_combo.grid_remove()
            # Also hide the Model label (row 2 col 0) dynamically
        # Grab the label widget by grid info and show/hide it
        for child in self.model_combo.master.winfo_children():
            info = child.grid_info()
            if info.get("row") == "2" and info.get("column") == "0":
                if has_key:
                    child.grid()
                else:
                    child.grid_remove()
                break

    def _browse_proj(self):
        path = filedialog.askopenfilename(
            filetypes=[("JSON Files", "*.json")],
            initialfile=self.proj_path_entry.get_real_value() or str(DEFAULT_PROJECT_FILE),
        )
        if path:
            self.proj_path_entry.set_value(path)

    def _on_refetch_github(self):
        username = self.gh_user_entry.get_real_value().strip()
        if not username:
            messagebox.showerror("Missing Username", "Enter a GitHub username first.", parent=self)
            return

        mode = self._fetch_mode_var.get()
        if mode == "rewrite":
            ok = messagebox.askyesno(
                "Confirm Rewrite",
                f"This will replace your entire projects list with public repositories "
                f"from github.com/{username}.\n\nContinue?",
                parent=self,
            )
            if not ok:
                return

        exclude_forks = self._exclude_forks_var.get()
        exclude_archived = self._exclude_archived_var.get()

        self.refetch_btn.config(state="disabled", text="Fetching…")
        self.fetch_status_var.set(f"Fetching repos for {username}…")

        def worker():
            try:
                fetched = fetch_github_projects(
                    username,
                    exclude_forks=exclude_forks,
                    exclude_archived=exclude_archived,
                )
                self.after(0, lambda f=fetched, m=mode: self._on_github_fetched(f, m))
            except Exception as exc:
                msg = str(exc)
                self.after(0, lambda e=msg: self._on_github_error(e))

        threading.Thread(target=worker, daemon=True).start()

    def _on_github_fetched(self, fetched: list[dict], mode: str):
        if self.winfo_exists():
            self.refetch_btn.config(state="normal", text="↻  Re-fetch All from GitHub")
        summary = self.parent.sync_github_projects(fetched, mode)
        if self.winfo_exists():
            self.fetch_status_var.set(summary)
        messagebox.showinfo("GitHub Sync Complete", summary, parent=self if self.winfo_exists() else self.parent.root)

    def _on_github_error(self, msg: str):
        if self.winfo_exists():
            self.refetch_btn.config(state="normal", text="↻  Re-fetch All from GitHub")
            self.fetch_status_var.set("Fetch failed.")
        ErrorDialog(self if self.winfo_exists() else self.parent.root, "GitHub Error", msg)

    def _apply(self):
        api_key = self.api_key_entry.get_real_value().strip()
        proj_path = self.proj_path_entry.get_real_value().strip()
        gh_user = self.gh_user_entry.get_real_value().strip() or "theonlyasdk"
        new_settings = {
            "gemini": {
                "enabled": bool(api_key),
                "api_key": api_key,
                "model": self._model_var.get(),
            },
            "projects": {"file_path": proj_path or str(DEFAULT_PROJECT_FILE)},
            "github": {
                "username": gh_user,
                "fetch_mode": self._fetch_mode_var.get(),
                "exclude_forks": self._exclude_forks_var.get(),
                "exclude_archived": self._exclude_archived_var.get(),
            },
            "ui": {
                "confirm_delete": self._confirm_delete_var.get(),
            },
        }
        try:
            save_settings(new_settings)
            self.parent.settings = new_settings
            self.parent.apply_settings()
            self.destroy()
        except Exception as exc:
            messagebox.showerror("Error", f"Failed to save settings:\n{exc}", parent=self)


# ─────────────────────────────────────────────────────────────────────────────
# Project add / edit dialog  (single reusable class)
# ─────────────────────────────────────────────────────────────────────────────

class ProjectDialog(tk.Toplevel):
    def __init__(self, parent: "ProjectManagerApp", edit_index=None, edit_data=None):
        super().__init__(parent.root)
        self.withdraw()
        self.parent = parent
        self.edit_index = edit_index
        self.edit_data = edit_data or {}

        is_edit = edit_index is not None
        self.title("Edit Project" if is_edit else "New Project")

        h = 90 + len(FIELDS) * 42
        self.geometry(f"560x{h}")
        self.resizable(True, False)   # horizontal only
        self.minsize(480, h)

        self.entries: dict[str, PlaceholderEntry] = {}
        self._suggest_btn: ttk.Button | None = None
        self._build()

        centre_over_parent(self, parent.root)
        self.transient(parent.root)
        self.deiconify()
        self.grab_set()
        self.focus_set()
        self.bind("<Escape>", lambda _: self.destroy())
        self.bind("<Control-s>", lambda _: self._save())
        self.bind("<Control-S>", lambda _: self._save())

    # ── widget construction ───────────────────────────────────────────────────

    def _build(self):
        frame = ttk.Frame(self, padding=12)
        frame.pack(fill=tk.BOTH, expand=True)
        frame.columnconfigure(1, weight=1)
        frame.columnconfigure(2, weight=0)

        tags_row = next(i for i, f in enumerate(FIELDS) if f["id"] == "tags")
        has_gemini = bool(self.parent.settings.get("gemini", {}).get("api_key", ""))

        for idx, field in enumerate(FIELDS):
            ttk.Label(frame, text=field["label"]).grid(
                row=idx, column=0, sticky=tk.W, pady=5, padx=(0, 4)
            )

            entry = PlaceholderEntry(
                frame,
                placeholder=field["placeholder"],
                default_value=self.edit_data.get(field["id"], ""),
            )
            self.entries[field["id"]] = entry

            # Determine column span: leave col 2 free if has_choose OR tags+gemini
            needs_btn_col = field.get("has_choose") or (idx == tags_row and has_gemini)
            span = 1 if needs_btn_col else 2
            entry.grid(row=idx, column=1, columnspan=span, sticky=tk.EW, pady=5, padx=5)

            # Bind every required non-tags field to re-evaluate the Suggest button
            if has_gemini and field["id"] != "tags" and field["required"]:
                entry.bind("<KeyRelease>", lambda _: self._update_suggest_btn())
                entry.bind("<FocusOut>",   lambda _: self._update_suggest_btn())

            if field.get("has_choose"):
                ttk.Button(
                    frame,
                    text="Choose",
                    command=lambda f=field: self._dummy_choose(f["label"]),
                ).grid(row=idx, column=2, padx=(0, 4))

            if idx == tags_row and has_gemini:
                self._suggest_btn = ttk.Button(
                    frame, text="✨ Suggest", command=self._suggest_tags,
                    state="disabled",   # enabled by _update_suggest_btn
                )
                self._suggest_btn.grid(row=idx, column=2, padx=(0, 4))
                # Tooltip showing the active model
                active_model = self.parent.settings.get("gemini", {}).get("model", GEMINI_MODEL)
                Tooltip(self._suggest_btn, f"Suggest tags using {active_model}")
                # If a cooldown from a previous dialog is still running, show it
                if time.monotonic() < self.parent.suggest_cooldown_until:
                    self.after(100, self._tick_cooldown)
                else:
                    # Initial state check (in case edit_data pre-fills all fields)
                    self.after(50, self._update_suggest_btn)

        btn_text = "Update Project" if self.edit_index is not None else "Save Project"
        ttk.Button(frame, text=btn_text, command=self._save).grid(
            row=len(FIELDS), column=0, columnspan=3, pady=14
        )

    def _update_suggest_btn(self):
        """Enable Suggest only when all required non-tags fields have real values and no cooldown."""
        if not self._suggest_btn or not self._suggest_btn.winfo_exists():
            return
        # Don't disturb a running cooldown ticker
        if time.monotonic() < self.parent.suggest_cooldown_until:
            return
        required_filled = all(
            self.entries[f["id"]].get_real_value().strip()
            for f in FIELDS
            if f["required"] and f["id"] != "tags"
        )
        self._suggest_btn.config(state="normal" if required_filled else "disabled")

    # ── Gemini tag suggestion ─────────────────────────────────────────────────

    def _suggest_tags(self):
        api_key = self.parent.settings.get("gemini", {}).get("api_key", "")
        if not api_key:
            messagebox.showwarning(
                "No API Key",
                "Please add a Gemini API key in Settings → Gemini.",
                parent=self,
            )
            return

        # Check global cooldown (persists across dialog instances)
        remaining = self.parent.suggest_cooldown_until - time.monotonic()
        if remaining > 0:
            messagebox.showinfo(
                "Cooldown Active",
                f"Please wait {int(remaining)} more second(s) before suggesting tags again.",
                parent=self,
            )
            return

        # Gather values of all OTHER fields to give the model context
        field_values = {
            f["id"]: self.entries[f["id"]].get_real_value().strip()
            for f in FIELDS
            if f["id"] != "tags"
        }
        if not any(field_values.values()):
            messagebox.showinfo(
                "Nothing to go on",
                "Fill in at least one other field first so the model has context.",
                parent=self,
            )
            return

        self._suggest_btn.config(state="disabled", text="Thinking…")

        active_model = self.parent.settings.get("gemini", {}).get("model", GEMINI_MODEL)

        def worker():
            try:
                tags = gemini_suggest_tags(api_key, field_values, active_model)
                self.after(0, lambda t=tags: self._on_tags_received(t))
            except TimeoutError:
                msg = (
                    f"The request timed out after {SUGGEST_API_TIMEOUT_SECS // 60} minutes.\n"
                    "The model did not respond in time. Please try again later."
                )
                self.after(0, lambda m=msg: self._on_suggest_error(m, start_cooldown=False))
            except Exception as exc:
                msg = str(exc)
                self.after(0, lambda m=msg: self._on_suggest_error(m, start_cooldown=False))

        threading.Thread(target=worker, daemon=True).start()

    def _on_tags_received(self, tags: str):
        self.entries["tags"].set_value(tags)
        # Cooldown ticker re-enables when done; also re-check fill state
        self.parent.suggest_cooldown_until = time.monotonic() + SUGGEST_COOLDOWN_SECS
        self._start_cooldown_ticker()

    def _on_suggest_error(self, msg: str, *, start_cooldown: bool = False):
        if start_cooldown:
            self.parent.suggest_cooldown_until = time.monotonic() + SUGGEST_COOLDOWN_SECS
            self._start_cooldown_ticker()
        else:
            # Re-enable immediately – no cooldown on failure
            if self._suggest_btn and self._suggest_btn.winfo_exists():
                self._suggest_btn.config(state="normal", text="✨ Suggest")
        ErrorDialog(self, "Gemini Error", f"Tag suggestion failed:\n\n{msg}")

    def _start_cooldown_ticker(self):
        """Kick off a per-second after() loop that updates the button countdown."""
        self._tick_cooldown()

    def _tick_cooldown(self):
        """Called every second while the cooldown is active and the dialog is alive."""
        if not self._suggest_btn or not self._suggest_btn.winfo_exists():
            return  # dialog was closed
        remaining = self.parent.suggest_cooldown_until - time.monotonic()
        if remaining <= 0:
            # Cooldown finished – restore state based on field fill
            self._update_suggest_btn()
        else:
            mins, secs = divmod(int(remaining), 60)
            label = f"⏳ {mins}:{secs:02d}"
            self._suggest_btn.config(state="disabled", text=label)
            self.after(1000, self._tick_cooldown)

    # ── helpers ───────────────────────────────────────────────────────────────

    def _dummy_choose(self, label: str):
        messagebox.showinfo(
            "Choose", f"Choose option for '{label}' is not yet implemented.", parent=self
        )

    def _save(self):
        project_data = {}
        for field in FIELDS:
            fid = field["id"]
            val = self.entries[fid].get_real_value().strip()
            label = field["label"].rstrip(":")

            if field["required"] and not val:
                messagebox.showerror("Validation Error", f"'{label}' cannot be empty.", parent=self)
                return
            if val and field["type"] == "url":
                if not val.startswith(("http://", "https://")):
                    messagebox.showerror(
                        "Validation Error",
                        f"'{label}' must start with http:// or https://",
                        parent=self,
                    )
                    return
            if val:
                project_data[fid] = val

        if self.edit_index is not None:
            self.parent.update_project(self.edit_index, project_data)
        else:
            self.parent.add_project(project_data)
        self.destroy()


# ─────────────────────────────────────────────────────────────────────────────
# Main application
# ─────────────────────────────────────────────────────────────────────────────

class ProjectManagerApp:
    def __init__(self, root: tk.Tk):
        self.root = root
        self.root.withdraw()
        self.root.title("ASDK Projects List Manager")
        self.root.geometry("900x540")
        self.root.minsize(720, 420)

        self.settings = load_settings()
        self.project_file = Path(self.settings["projects"]["file_path"])
        self.data: list[dict] = []
        # Epoch timestamp after which the Suggest button is available again (global)
        self.suggest_cooldown_until: float = 0.0

        self.current_view = "details"
        self.selected_indices: set[int] = set()
        self._card_frames: dict[int, tk.Frame] = {}

        # Prune (Tinder-like) view state
        self._prune_index = 0
        self._prune_kept = 0
        self._prune_removed = 0
        self._prune_history: list[tuple[str, int, dict | None]] = []

        self._build()
        self.load_data()
        self.root.update_idletasks()
        self.root.deiconify()

    # ── UI ────────────────────────────────────────────────────────────────────

    def _build(self):
        # Toolbar
        toolbar = ttk.Frame(self.root)
        toolbar.pack(side=tk.TOP, fill=tk.X, padx=6, pady=6)

        ttk.Button(toolbar, text="⚙  Settings", command=self.open_settings).pack(side=tk.LEFT)

        # View switcher dropdown
        self._view_btn = ttk.Menubutton(toolbar, text="👁  View: Details")
        view_menu = tk.Menu(self._view_btn, tearoff=0)
        view_menu.add_command(
            label="Details (Table)",
            command=lambda: self.switch_view("details"),
        )
        view_menu.add_command(
            label="Cards (Skim)",
            command=lambda: self.switch_view("cards"),
        )
        view_menu.add_command(
            label="Prune (Tinder Swipe)",
            command=lambda: self.switch_view("prune"),
        )
        self._view_btn["menu"] = view_menu
        self._view_btn.pack(side=tk.LEFT, padx=(6, 0))

        self._push_btn = ttk.Button(
            toolbar, text="⬆  Commit & Push", command=self.commit_and_push
        )
        self._push_btn.pack(side=tk.LEFT, padx=(6, 0))

        # right-side cluster (packed right-to-left)
        ttk.Button(toolbar, text="➕  New", command=self.open_new_window).pack(side=tk.RIGHT)
        self.edit_btn = ttk.Button(
            toolbar, text="✏  Edit", command=self.open_edit_window, state="disabled"
        )
        self.edit_btn.pack(side=tk.RIGHT, padx=6)
        self.del_btn = ttk.Button(
            toolbar, text="🗑  Delete", command=self.delete_selected, state="disabled"
        )
        self.del_btn.pack(side=tk.RIGHT)

        # Main view container (holds Details / Cards / Prune frames)
        self.content_frame = ttk.Frame(self.root)
        self.content_frame.pack(fill=tk.BOTH, expand=True, padx=6, pady=(0, 6))

        # ── 1. Details view (Treeview) ────────────────────────────────────────
        self.details_frame = ttk.Frame(self.content_frame)

        self.col_keys = [f["id"] for f in FIELDS if f["id"] != "name"]
        self.col_labels = [f["label"].rstrip(":") for f in FIELDS if f["id"] != "name"]

        self.tree = ttk.Treeview(
            self.details_frame, columns=tuple(self.col_labels), selectmode="extended"
        )
        self.tree.heading("#0", text="Name")
        self.tree.column("#0", width=160)

        col_widths = {"description": 220, "url": 160, "demo_url": 120, "tags": 120}
        for key, title in zip(self.col_keys, self.col_labels):
            self.tree.heading(title, text=title)
            self.tree.column(title, width=col_widths.get(key, 120))

        self.tree.bind("<Double-1>", lambda _: self.open_edit_window())
        self.tree.bind("<<TreeviewSelect>>", self._on_select)
        self.tree.bind("<Button-3>", self._show_context_menu)
        if sys.platform == "darwin":
            self.tree.bind("<Button-2>", self._show_context_menu)
            self.tree.bind("<Control-Button-1>", self._show_context_menu)

        vsb = ttk.Scrollbar(self.details_frame, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=vsb.set)
        vsb.pack(side=tk.RIGHT, fill=tk.Y)
        self.tree.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        # ── 2. Cards view (scrollable 2-column grid) ──────────────────────────
        self.cards_frame = ttk.Frame(self.content_frame)
        self.cards_canvas = tk.Canvas(self.cards_frame, highlightthickness=0, borderwidth=0)
        cards_vsb = ttk.Scrollbar(
            self.cards_frame, orient="vertical", command=self.cards_canvas.yview
        )
        self.cards_canvas.configure(yscrollcommand=cards_vsb.set)
        cards_vsb.pack(side=tk.RIGHT, fill=tk.Y)
        self.cards_canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        self.cards_inner = ttk.Frame(self.cards_canvas, padding=4)
        self._cards_window_id = self.cards_canvas.create_window(
            (0, 0), window=self.cards_inner, anchor="nw"
        )
        self.cards_inner.bind(
            "<Configure>",
            lambda _: self.cards_canvas.configure(scrollregion=self.cards_canvas.bbox("all")),
        )
        self.cards_canvas.bind(
            "<Configure>",
            lambda e: self.cards_canvas.itemconfigure(self._cards_window_id, width=e.width),
        )
        self.cards_canvas.bind("<Button-3>", lambda e: self._show_card_context_menu(e, None))
        self.cards_inner.bind("<Button-3>", lambda e: self._show_card_context_menu(e, None))
        if sys.platform == "darwin":
            self.cards_canvas.bind("<Button-2>", lambda e: self._show_card_context_menu(e, None))
            self.cards_canvas.bind("<Control-Button-1>", lambda e: self._show_card_context_menu(e, None))

        # ── 3. Prune view (Tinder-like swipe) ─────────────────────────────────
        self.prune_frame = ttk.Frame(self.content_frame, padding=12)
        self._build_prune_view()

        # Global keyboard shortcuts
        self.root.bind("<Control-n>", lambda _: self.open_new_window())
        self.root.bind("<Control-N>", lambda _: self.open_new_window())
        self.root.bind("<Control-e>", lambda _: self.open_edit_window())
        self.root.bind("<Control-E>", lambda _: self.open_edit_window())
        self.root.bind("<Control-comma>", lambda _: self.open_settings())
        self.root.bind("<F5>", lambda _: self.load_data())
        self.root.bind("<Control-r>", lambda _: self.load_data())
        self.root.bind("<Control-R>", lambda _: self.load_data())
        self.root.bind("<Control-1>", lambda _: self.switch_view("details"))
        self.root.bind("<Control-2>", lambda _: self.switch_view("cards"))
        self.root.bind("<Control-3>", lambda _: self.switch_view("prune"))
        self.root.bind("<Control-Shift-P>", lambda _: self.commit_and_push())
        self.root.bind("<Control-Shift-p>", lambda _: self.commit_and_push())

        self.tree.bind("<Return>", lambda _: self.open_edit_window())
        self.tree.bind("<KP_Enter>", lambda _: self.open_edit_window())
        self.tree.bind("<Delete>", lambda _: self.delete_selected())
        self.tree.bind("<BackSpace>", lambda _: self.delete_selected())
        self.tree.bind("<Control-a>", self._select_all)
        self.tree.bind("<Control-A>", self._select_all)
        self.tree.bind("<Escape>", self._clear_selection)

        # Mousewheel for cards view & prune shortcuts
        self.root.bind_all("<MouseWheel>", self._on_mousewheel)
        self.root.bind("<Left>", self._on_prune_key_left)
        self.root.bind("<Right>", self._on_prune_key_right)
        self.root.bind("<space>", self._on_prune_key_right)
        self.root.bind("<z>", self._on_prune_key_undo)
        self.root.bind("<Z>", self._on_prune_key_undo)
        self.root.bind("<Control-z>", self._on_prune_key_undo)
        self.root.bind("<Control-Z>", self._on_prune_key_undo)
        self.root.bind("<a>", self._on_prune_key_left)
        self.root.bind("<A>", self._on_prune_key_left)
        self.root.bind("<d>", self._on_prune_key_right)
        self.root.bind("<D>", self._on_prune_key_right)
        self.root.bind("<e>", self._on_prune_key_edit)
        self.root.bind("<E>", self._on_prune_key_edit)

        self.status_var = tk.StringVar(value="Initializing…")
        ttk.Label(self.root, textvariable=self.status_var, anchor=tk.W, relief=tk.SUNKEN).pack(
            fill=tk.X, side=tk.BOTTOM
        )

        self.switch_view("details")

    def _on_mousewheel(self, event):
        if self.current_view != "cards":
            return
        if self.root.focus_displayof() is None:
            return
        # Scroll only when pointer is over the cards area
        x, y = self.root.winfo_pointerxy()
        widget = self.root.winfo_containing(x, y)
        if widget is None:
            return
        w = widget
        while w is not None:
            if w == self.cards_frame:
                self.cards_canvas.yview_scroll(int(-1 * (event.delta / 120)), "units")
                return
            w = w.master

    def switch_view(self, view_name: str):
        self.current_view = view_name
        labels = {
            "details": "👁  View: Details",
            "cards": "👁  View: Cards",
            "prune": "👁  View: Prune",
        }
        self._view_btn.config(text=labels.get(view_name, "👁  View"))

        self.details_frame.pack_forget()
        self.cards_frame.pack_forget()
        self.prune_frame.pack_forget()

        if view_name == "details":
            self.details_frame.pack(fill=tk.BOTH, expand=True)
            self._update_toolbar_buttons()
        elif view_name == "cards":
            self.cards_frame.pack(fill=tk.BOTH, expand=True)
            self._render_cards()
            self._update_toolbar_buttons()
        elif view_name == "prune":
            self.prune_frame.pack(fill=tk.BOTH, expand=True)
            self.edit_btn.config(state="disabled")
            self.del_btn.config(state="disabled")
            self._reset_prune_session()
            self.prune_frame.focus_set()

    def _update_toolbar_buttons(self):
        if self.current_view == "details":
            sel = self.tree.selection()
            self.del_btn.config(state="normal" if sel else "disabled")
            self.edit_btn.config(state="normal" if len(sel) == 1 else "disabled")
        elif self.current_view == "cards":
            n = len(self.selected_indices)
            self.del_btn.config(state="normal" if n > 0 else "disabled")
            self.edit_btn.config(state="normal" if n == 1 else "disabled")
        else:
            self.del_btn.config(state="disabled")
            self.edit_btn.config(state="disabled")

    # ── Settings ──────────────────────────────────────────────────────────────

    def open_settings(self):
        SettingsWindow(self)

    def apply_settings(self):
        new_path = Path(self.settings["projects"]["file_path"])
        if new_path != self.project_file:
            self.project_file = new_path
            self.load_data()
        self.status_var.set("Settings saved.")

    # ── Data I/O ──────────────────────────────────────────────────────────────

    def load_data(self):
        if not self.project_file.exists():
            messagebox.showerror("Error", f"Projects file not found:\n{self.project_file}")
            self.status_var.set("Failed to load projects file.")
            return
        try:
            with open(self.project_file, "r", encoding="utf-8") as f:
                self.data = json.load(f)
            self._refresh()
            self.status_var.set(
                f"Loaded {len(self.data)} projects from {self.project_file.name}"
            )
        except Exception as exc:
            messagebox.showerror("Error", f"Error loading projects file:\n{exc}")
            self.status_var.set("Error loading data.")

    def _refresh(self):
        for item in self.tree.get_children():
            self.tree.delete(item)
        for project in self.data:
            values = tuple(project.get(k, "") for k in self.col_keys)
            self.tree.insert("", "end", text=project.get("name", "Unnamed"), values=values)

        self.selected_indices = {i for i in self.selected_indices if 0 <= i < len(self.data)}
        if self.current_view == "cards":
            self._render_cards()
        elif self.current_view == "prune":
            self._render_prune_card()
        self._update_toolbar_buttons()

    # ── Cards view ────────────────────────────────────────────────────────────

    def _render_cards(self):
        for w in self.cards_inner.winfo_children():
            w.destroy()
        self._card_frames.clear()

        if not self.data:
            ttk.Label(
                self.cards_inner,
                text="No projects yet. Click ➕ New or sync from GitHub in Settings.",
                foreground="gray",
            ).pack(pady=40)
            return

        cols = 2
        for c in range(cols):
            self.cards_inner.columnconfigure(c, weight=1, uniform="cardcol")

        for idx, proj in enumerate(self.data):
            r, c = divmod(idx, cols)
            is_sel = idx in self.selected_indices
            card = tk.Frame(
                self.cards_inner,
                bg="#eef5ff" if is_sel else "#ffffff",
                highlightthickness=2 if is_sel else 1,
                highlightbackground="#2b7de9" if is_sel else "#d0d7de",
                padx=12,
                pady=10,
                cursor="hand2",
            )
            card.grid(row=r, column=c, sticky=tk.NSEW, padx=6, pady=6)
            self._card_frames[idx] = card

            name_lbl = tk.Label(
                card,
                text=proj.get("name", "Unnamed"),
                font=("TkDefaultFont", 11, "bold"),
                bg=card["bg"],
                anchor=tk.W,
            )
            name_lbl.pack(fill=tk.X)

            desc = proj.get("description", "").strip()
            desc_lbl = tk.Label(
                card,
                text=desc or "No description",
                fg="#333333" if desc else "#888888",
                bg=card["bg"],
                font=("TkDefaultFont", 9),
                wraplength=360,
                justify=tk.LEFT,
                anchor=tk.W,
            )
            desc_lbl.pack(fill=tk.X, pady=(4, 6))

            tags_raw = proj.get("tags", "").strip()
            if tags_raw:
                tags_row = tk.Frame(card, bg=card["bg"])
                tags_row.pack(fill=tk.X, pady=(0, 6))
                for t in [x.strip() for x in tags_raw.split(",") if x.strip()][:8]:
                    tk.Label(
                        tags_row,
                        text=t,
                        bg="#e8eef5",
                        fg="#1f4e79",
                        font=("TkDefaultFont", 8),
                        padx=6,
                        pady=1,
                    ).pack(side=tk.LEFT, padx=(0, 4))

            links_row = tk.Frame(card, bg=card["bg"])
            links_row.pack(fill=tk.X)
            repo_url = proj.get("url", "")
            demo_url = proj.get("demo_url", "")
            if repo_url:
                repo_btn = tk.Label(
                    links_row,
                    text="Repo ↗",
                    fg="#0969da",
                    bg=card["bg"],
                    font=("TkDefaultFont", 9, "underline"),
                    cursor="hand2",
                )
                repo_btn.pack(side=tk.LEFT, padx=(0, 10))
                repo_btn.bind("<Button-1>", lambda _e, u=repo_url: webbrowser.open(u))
            if demo_url:
                demo_btn = tk.Label(
                    links_row,
                    text="Demo ↗",
                    fg="#1a7f37",
                    bg=card["bg"],
                    font=("TkDefaultFont", 9, "underline"),
                    cursor="hand2",
                )
                demo_btn.pack(side=tk.LEFT)

            def _bind_card_events(widget, i=idx):
                widget.bind("<Button-1>", lambda e, idx=i: self._on_card_click(e, idx))
                widget.bind("<Double-1>", lambda _e, idx=i: self._edit_index(idx))
                widget.bind("<Button-3>", lambda e, idx=i: self._show_card_context_menu(e, idx))
                if sys.platform == "darwin":
                    widget.bind("<Button-2>", lambda e, idx=i: self._show_card_context_menu(e, idx))
                    widget.bind("<Control-Button-1>", lambda e, idx=i: self._show_card_context_menu(e, idx))

            for w in (card, name_lbl, desc_lbl):
                _bind_card_events(w)

    def _on_card_click(self, event, idx: int):
        ctrl = bool(event.state & 0x4)
        if ctrl:
            if idx in self.selected_indices:
                self.selected_indices.remove(idx)
            else:
                self.selected_indices.add(idx)
        else:
            self.selected_indices = {idx}
        self._update_card_selection_styles()
        self._update_toolbar_buttons()

    def _update_card_selection_styles(self):
        for idx, card in self._card_frames.items():
            is_sel = idx in self.selected_indices
            bg = "#eef5ff" if is_sel else "#ffffff"
            card.config(
                bg=bg,
                highlightthickness=2 if is_sel else 1,
                highlightbackground="#2b7de9" if is_sel else "#d0d7de",
            )
            for child in card.winfo_children():
                if isinstance(child, (tk.Label, tk.Frame)):
                    child.config(bg=bg)
                    for sub in child.winfo_children():
                        if isinstance(sub, tk.Label) and sub.cget("bg") != "#e8eef5":
                            sub.config(bg=bg)

    def _show_card_context_menu(self, event, idx: int | None):
        if idx is None:
            self.selected_indices.clear()
        elif idx not in self.selected_indices:
            self.selected_indices = {idx}
        self._update_card_selection_styles()
        self._update_toolbar_buttons()
        self._popup_context_menu(event, sorted(self.selected_indices))

    # ── Prune (Tinder-like) view ──────────────────────────────────────────────

    def _build_prune_view(self):
        top = ttk.Frame(self.prune_frame)
        top.pack(fill=tk.X, pady=(0, 8))

        self._prune_stats_var = tk.StringVar(value="")
        ttk.Label(top, textvariable=self._prune_stats_var, font=("TkDefaultFont", 10)).pack(
            side=tk.LEFT
        )
        ttk.Button(top, text="↻ Restart", command=self._reset_prune_session).pack(side=tk.RIGHT)

        self._prune_progress = ttk.Progressbar(self.prune_frame, mode="determinate")
        self._prune_progress.pack(fill=tk.X, pady=(0, 14))

        # Centered card container
        card_wrap = ttk.Frame(self.prune_frame)
        card_wrap.pack(fill=tk.BOTH, expand=True)

        self._prune_card = tk.Frame(
            card_wrap,
            bg="#ffffff",
            highlightthickness=1,
            highlightbackground="#d0d7de",
            padx=24,
            pady=20,
        )
        self._prune_card.place(relx=0.5, rely=0.5, anchor="center", relwidth=0.82, relheight=0.92)

        self._prune_title_var = tk.StringVar(value="")
        self._prune_desc_var = tk.StringVar(value="")
        self._prune_tags_var = tk.StringVar(value="")

        tk.Label(
            self._prune_card,
            textvariable=self._prune_title_var,
            font=("TkDefaultFont", 16, "bold"),
            bg="#ffffff",
            anchor=tk.W,
            wraplength=560,
            justify=tk.LEFT,
        ).pack(fill=tk.X, pady=(0, 10))

        tk.Label(
            self._prune_card,
            textvariable=self._prune_desc_var,
            font=("TkDefaultFont", 11),
            fg="#333333",
            bg="#ffffff",
            anchor=tk.NW,
            wraplength=560,
            justify=tk.LEFT,
        ).pack(fill=tk.X, pady=(0, 14))

        tk.Label(
            self._prune_card,
            textvariable=self._prune_tags_var,
            font=("TkDefaultFont", 9),
            fg="#1f4e79",
            bg="#ffffff",
            anchor=tk.W,
            wraplength=560,
            justify=tk.LEFT,
        ).pack(fill=tk.X, pady=(0, 14))

        self._prune_links_frame = tk.Frame(self._prune_card, bg="#ffffff")
        self._prune_links_frame.pack(fill=tk.X)

        # Bottom swipe controls
        controls = ttk.Frame(self.prune_frame)
        controls.pack(fill=tk.X, pady=(14, 0))

        self._prune_remove_btn = tk.Button(
            controls,
            text="✕  Remove  (← / A)",
            bg="#ffeef0",
            fg="#cf222e",
            activebackground="#ffccd2",
            font=("TkDefaultFont", 10, "bold"),
            relief=tk.GROOVE,
            padx=14,
            pady=8,
            command=self._prune_remove,
        )
        self._prune_remove_btn.pack(side=tk.LEFT)

        self._prune_undo_btn = ttk.Button(
            controls, text="↶  Undo (Z)", command=self._prune_undo, state="disabled"
        )
        self._prune_undo_btn.pack(side=tk.LEFT, padx=(10, 0))

        self._prune_edit_btn = ttk.Button(
            controls, text="✏  Edit (E)", command=self._prune_edit
        )
        self._prune_edit_btn.pack(side=tk.LEFT, padx=(8, 0))

        self._prune_keep_btn = tk.Button(
            controls,
            text="✓  Keep  (→ / Space)",
            bg="#dafbe1",
            fg="#1a7f37",
            activebackground="#aceebb",
            font=("TkDefaultFont", 10, "bold"),
            relief=tk.GROOVE,
            padx=14,
            pady=8,
            command=self._prune_keep,
        )
        self._prune_keep_btn.pack(side=tk.RIGHT)

    def _reset_prune_session(self):
        self._prune_index = 0
        self._prune_kept = 0
        self._prune_removed = 0
        self._prune_history.clear()
        self._render_prune_card()

    def _render_prune_card(self):
        for w in self._prune_links_frame.winfo_children():
            w.destroy()

        total_reviewed = self._prune_kept + self._prune_removed
        total = total_reviewed + max(0, len(self.data) - self._prune_index)
        self._prune_progress["maximum"] = max(1, total)
        self._prune_progress["value"] = total_reviewed

        self._prune_undo_btn.config(state="normal" if self._prune_history else "disabled")

        if not self.data or self._prune_index >= len(self.data):
            self._prune_stats_var.set(
                f"Done!  •  Kept: {self._prune_kept}  •  Removed: {self._prune_removed}"
            )
            self._prune_title_var.set("All caught up!")
            self._prune_desc_var.set(
                f"Reviewed {total_reviewed} project(s): kept {self._prune_kept}, "
                f"removed {self._prune_removed}.\n\nClick Restart to review again or switch views."
            )
            self._prune_tags_var.set("")
            self._prune_keep_btn.config(state="disabled")
            self._prune_remove_btn.config(state="disabled")
            self._prune_edit_btn.config(state="disabled")
            return

        proj = self.data[self._prune_index]
        self._prune_stats_var.set(
            f"Card {self._prune_index + 1} of {len(self.data)}  •  "
            f"Kept: {self._prune_kept}  •  Removed: {self._prune_removed}"
        )
        self._prune_title_var.set(proj.get("name", "Unnamed"))
        self._prune_desc_var.set(proj.get("description", "").strip() or "No description.")
        tags = proj.get("tags", "").strip()
        self._prune_tags_var.set(f"Tags: {tags}" if tags else "Tags: (none)")

        repo_url = proj.get("url", "")
        demo_url = proj.get("demo_url", "")
        if repo_url:
            lbl = tk.Label(
                self._prune_links_frame,
                text=f"Repo: {repo_url}",
                fg="#0969da",
                bg="#ffffff",
                font=("TkDefaultFont", 9, "underline"),
                cursor="hand2",
            )
            lbl.pack(anchor=tk.W, pady=2)
            lbl.bind("<Button-1>", lambda _e, u=repo_url: webbrowser.open(u))
        if demo_url:
            lbl = tk.Label(
                self._prune_links_frame,
                text=f"Demo: {demo_url}",
                fg="#1a7f37",
                bg="#ffffff",
                font=("TkDefaultFont", 9, "underline"),
                cursor="hand2",
            )
            lbl.pack(anchor=tk.W, pady=2)
            lbl.bind("<Button-1>", lambda _e, u=demo_url: webbrowser.open(u))

        self._prune_keep_btn.config(state="normal")
        self._prune_remove_btn.config(state="normal")
        self._prune_edit_btn.config(state="normal")

    def _prune_keep(self):
        if self._prune_index >= len(self.data):
            return
        self._prune_history.append(("keep", self._prune_index, None))
        self._prune_kept += 1
        self._prune_index += 1
        self._render_prune_card()

    def _prune_remove(self):
        if self._prune_index >= len(self.data):
            return
        removed = self.data.pop(self._prune_index)
        self._prune_history.append(("remove", self._prune_index, removed))
        self._prune_removed += 1
        self._save_data()
        self.status_var.set(
            f"Removed '{removed.get('name', 'Unnamed')}'. Remaining: {len(self.data)}"
        )

    def _prune_undo(self):
        if not self._prune_history:
            return
        action, idx, item = self._prune_history.pop()
        if action == "keep":
            self._prune_kept = max(0, self._prune_kept - 1)
            self._prune_index = max(0, idx)
            self._render_prune_card()
        elif action == "remove" and item is not None:
            self._prune_removed = max(0, self._prune_removed - 1)
            self.data.insert(idx, item)
            self._prune_index = idx
            self._save_data()
            self.status_var.set(
                f"Restored '{item.get('name', 'Unnamed')}'. Total: {len(self.data)}"
            )

    def _prune_edit(self):
        if 0 <= self._prune_index < len(self.data):
            ProjectDialog(self, edit_index=self._prune_index, edit_data=self.data[self._prune_index])

    def _on_prune_key_left(self, _event=None):
        if self.current_view == "prune":
            self._prune_remove()

    def _on_prune_key_right(self, _event=None):
        if self.current_view == "prune":
            self._prune_keep()

    def _on_prune_key_undo(self, _event=None):
        if self.current_view == "prune":
            self._prune_undo()

    def _on_prune_key_edit(self, _event=None):
        if self.current_view == "prune":
            self._prune_edit()

    def _save_data(self):
        try:
            with open(self.project_file, "w", encoding="utf-8") as f:
                json.dump(self.data, f, indent=2)
            self._refresh()
        except Exception as exc:
            messagebox.showerror("Error", f"Failed to save data:\n{exc}")

    # ── List interactions ─────────────────────────────────────────────────────

    def _on_select(self, _event):
        self._update_toolbar_buttons()

    def _select_all(self, _event=None):
        children = self.tree.get_children()
        if children:
            self.tree.selection_set(children)
            self.tree.focus(children[0])
        return "break"

    def _clear_selection(self, _event=None):
        self.tree.selection_remove(self.tree.selection())
        return "break"

    def _copy_to_clipboard(self, text: str, label: str = "Value"):
        self.root.clipboard_clear()
        self.root.clipboard_append(text)
        self.status_var.set(f"{label} copied to clipboard.")

    def _show_context_menu(self, event):
        row = self.tree.identify_row(event.y)
        if row:
            if row not in self.tree.selection():
                self.tree.selection_set(row)
            self.tree.focus(row)
        else:
            self._clear_selection()

        indices = [self.tree.index(s) for s in self.tree.selection()]
        self._popup_context_menu(event, indices)

    def _popup_context_menu(self, event, indices: list[int]):
        menu = tk.Menu(self.root, tearoff=0)

        if len(indices) == 1:
            idx = indices[0]
            proj = self.data[idx] if 0 <= idx < len(self.data) else {}
            repo_url = proj.get("url", "")
            demo_url = proj.get("demo_url", "")

            menu.add_command(
                label="✏  Edit",
                accelerator="Ctrl+E",
                command=lambda i=idx: self._edit_index(i),
            )
            menu.add_command(
                label="🗑  Remove",
                accelerator="Del",
                command=self.delete_selected,
            )
            menu.add_separator()
            menu.add_command(
                label="🌐  Open Repo URL",
                state="normal" if repo_url else "disabled",
                command=lambda u=repo_url: webbrowser.open(u),
            )
            menu.add_command(
                label="🔗  Open Demo URL",
                state="normal" if demo_url else "disabled",
                command=lambda u=demo_url: webbrowser.open(u),
            )
            menu.add_command(
                label="📋  Copy Repo URL",
                state="normal" if repo_url else "disabled",
                command=lambda u=repo_url: self._copy_to_clipboard(u, "Repo URL"),
            )
            menu.add_separator()
        elif len(indices) > 1:
            menu.add_command(
                label=f"🗑  Remove ({len(indices)} selected)",
                accelerator="Del",
                command=self.delete_selected,
            )
            menu.add_separator()

        menu.add_command(
            label="➕  New Project",
            accelerator="Ctrl+N",
            command=self.open_new_window,
        )
        menu.add_command(
            label="↻  Reload from Disk",
            accelerator="F5",
            command=self.load_data,
        )
        menu.add_command(
            label="⬆  Commit & Push Data File",
            accelerator="Ctrl+Shift+P",
            command=self.commit_and_push,
        )
        menu.add_command(
            label="⚙  Settings",
            accelerator="Ctrl+,",
            command=self.open_settings,
        )

        try:
            menu.tk_popup(event.x_root, event.y_root)
        finally:
            menu.grab_release()

    def open_new_window(self):
        ProjectDialog(self)

    def _edit_index(self, idx: int):
        if 0 <= idx < len(self.data):
            ProjectDialog(self, edit_index=idx, edit_data=self.data[idx])

    def open_edit_window(self):
        if self.current_view == "cards":
            if len(self.selected_indices) == 1:
                self._edit_index(next(iter(self.selected_indices)))
            return
        if self.current_view == "prune":
            self._prune_edit()
            return
        item_id = self.tree.focus()
        if not item_id:
            return
        self._edit_index(self.tree.index(item_id))

    def delete_selected(self):
        if self.current_view == "cards":
            if not self.selected_indices:
                return
            indices = sorted(self.selected_indices, reverse=True)
        elif self.current_view == "details":
            sel = self.tree.selection()
            if not sel:
                return
            indices = sorted([self.tree.index(s) for s in sel], reverse=True)
        else:
            return

        names = [self.data[i].get("name", "Unnamed") for i in sorted(indices)]
        if self.settings.get("ui", {}).get("confirm_delete", True):
            dlg = DeleteConfirmDialog(self.root, names)
            if not dlg.confirmed:
                return
            if dlg.dont_show_again:
                self.settings.setdefault("ui", {})["confirm_delete"] = False
                try:
                    save_settings(self.settings)
                except Exception:
                    pass
        for i in indices:
            self.data.pop(i)
        self.selected_indices.clear()
        self._save_data()
        self.status_var.set(f"Deleted {len(indices)} project(s). Total: {len(self.data)}")
        self._update_toolbar_buttons()

    # ── Project CRUD ──────────────────────────────────────────────────────────

    def add_project(self, project_data: dict):
        self.data.append(project_data)
        self._save_data()
        self.status_var.set(f"Added new project. Total: {len(self.data)}")

    def update_project(self, index: int, project_data: dict):
        self.data[index] = project_data
        self._save_data()
        self.status_var.set(f"Updated project. Total: {len(self.data)}")

    def sync_github_projects(self, fetched: list[dict], mode: str) -> str:
        if mode == "rewrite":
            self.data = list(fetched)
            self._save_data()
            summary = f"Rewrote list with {len(self.data)} GitHub repo(s)."
        else:
            merged, added, updated, unchanged = merge_projects(self.data, fetched)
            self.data = merged
            self._save_data()
            summary = (
                f"Merged {len(fetched)} repo(s): "
                f"{added} added, {updated} updated, {unchanged} unchanged."
            )
        self.status_var.set(summary)
        return summary

    def commit_and_push(self):
        dlg = CommitPushDialog(self.root, self.project_file.name)
        if not dlg.commit_message:
            return
        msg = dlg.commit_message
        self._push_btn.config(state="disabled", text="Starting git…")
        self.status_var.set(f"Committing & pushing {self.project_file.name}…")

        def on_progress(text: str):
            self.root.after(0, lambda t=text: self._on_push_progress(t))

        def worker():
            try:
                summary = git_commit_and_push_file(
                    self.project_file, msg, on_progress=on_progress
                )
                self.root.after(0, lambda s=summary: self._on_push_done(s))
            except Exception as exc:
                err = str(exc)
                self.root.after(0, lambda e=err: self._on_push_error(e))

        threading.Thread(target=worker, daemon=True).start()

    def _on_push_progress(self, text: str):
        self._push_btn.config(text=text)
        self.status_var.set(text)

    def _on_push_done(self, summary: str):
        self._push_btn.config(state="normal", text="⬆  Commit & Push")
        self.status_var.set(summary)
        messagebox.showinfo("Git Push Complete", summary, parent=self.root)

    def _on_push_error(self, err: str):
        self._push_btn.config(state="normal", text="⬆  Commit & Push")
        self.status_var.set("Git commit/push failed.")
        ErrorDialog(self.root, "Git Push Error", err)


# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    root = tk.Tk()
    app = ProjectManagerApp(root)
    root.mainloop()
