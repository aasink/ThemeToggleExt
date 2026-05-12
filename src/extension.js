const vscode = require('vscode');

function activate(context) {

    // toggle button
    const toggleBtn = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Left,
        100
    );
    toggleBtn.text = "$(paintcan)";
    toggleBtn.command = "themeToggle.toggle";
    toggleBtn.show();
    context.subscriptions.push(toggleBtn);
 
    // Set tooltip on activation and refresh when theme or cycle changes
    updateTooltip(toggleBtn);
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration("workbench.colorTheme") ||
                e.affectsConfiguration("themeToggle.cycle")) {
                updateTooltip(toggleBtn);
            }
        })
    );

    // register commands
    context.subscriptions.push(
        vscode.commands.registerCommand("themeToggle.menu", openMenu)
    );
    context.subscriptions.push(
        vscode.commands.registerCommand("themeToggle.toggle", () => toggleTheme(toggleBtn))
    );
}


// ──--------------------- Helpers ──---------------------

function getThemeCycle() {
    return vscode.workspace
        .getConfiguration("themeToggle")
        .get("cycle", ["Solarized Light", "Default Dark Modern"]);
}

function saveThemeCycle(cycle) {
    return vscode.workspace
        .getConfiguration("themeToggle")
        .update("cycle", cycle, vscode.ConfigurationTarget.Global);
}

function getAllInstalledThemes() {
    const themes = [];
    for (const ext of vscode.extensions.all) {
        const contributes = ext.packageJSON?.contributes;
        if (contributes?.themes) {
            for (const theme of contributes.themes) {
                if (theme.label) themes.push(theme.label);
            }
        }
    }
    return themes.sort((a, b) => a.localeCompare(b));
}

// ──--------------------- Tooltip ──---------------------
function updateTooltip(btn) {
    const current = vscode.workspace.getConfiguration("workbench").get("colorTheme");
    const cycle = getThemeCycle();
    const next = cycle.length > 0
        ? cycle[(cycle.indexOf(current) + 1) % cycle.length]
        : null;
 
    btn.tooltip = next && next !== current
        ? `Current: ${current} | Next: ${next}`
        : `Current: ${current}`;
}
 

// ──--------------------- Menu ──---------------------
async function openMenu() {
    const cycle = getThemeCycle();
    const current = vscode.workspace
        .getConfiguration("workbench")
        .get("colorTheme");

    const next = cycle.length > 0
        ? cycle[(cycle.indexOf(current) + 1) % cycle.length]
        : null;

    const items = [
        {
            label: "$(arrow-swap)  Toggle Theme",
            description: next ? `→ ${next}` : "no themes in cycle",
            action: "toggle",
        },
        {
            label: "$(add)  Add Theme to Cycle",
            action: "add",
        },
        {
            label: "$(trash)  Remove Theme from Cycle",
            action: "remove",
        },
        {
            label: "$(settings-gear)  Open Settings",
            action: "settings",
        },
    ];

    const selected = await vscode.window.showQuickPick(items, {
        placeHolder: `Active theme: ${current}`,
    });

    if (!selected) return;

    switch (selected.action) {
        case "toggle":   toggleTheme();   break;
        case "add":      addTheme();      break;
        case "remove":   removeTheme();   break;
        case "settings": openSettings();  break;
    }
}

// ──--------------------- Toggle ──---------------------
function toggleTheme(btn) {
    const config = vscode.workspace.getConfiguration("workbench");
    const current = config.get("colorTheme");
    const cycle = getThemeCycle();
 
    if (cycle.length === 0) {
        vscode.window.showWarningMessage(
            "No themes in your cycle — add some first.",
            "Open Menu"
        ).then(choice => {
            if (choice === "Open Menu") openMenu();
        });
        return;
    }
 
    const idx = cycle.indexOf(current);
    const next = cycle[(idx + 1) % cycle.length];
 
    config
        .update("colorTheme", next, vscode.ConfigurationTarget.Global)
        .then(() => {
            vscode.window.setStatusBarMessage(`Switched to ${next}`, 5000);
            if (btn) updateTooltip(btn); 
        });
}

// ──--------------------- Add Theme ──---------------------
async function addTheme() {
    const allThemes = getAllInstalledThemes();
    const cycle = getThemeCycle();

    const items = allThemes.map(label => ({
        label,
        description: cycle.includes(label) ? "already in cycle" : "",
    }));

    const selected = await vscode.window.showQuickPick(items, {
        placeHolder: "Type to search installed themes...",
    });

    if (!selected) return;

    if (cycle.includes(selected.label)) {
        vscode.window.showInformationMessage(`"${selected.label}" is already in your cycle.`);
        return;
    }

    await saveThemeCycle([...cycle, selected.label]);
    vscode.window.setStatusBarMessage(`Added "${selected.label}" to cycle`, 4000);
}

// ──--------------------- Remove Theme ──---------------------
async function removeTheme() {
    const cycle = getThemeCycle();

    if (cycle.length === 0) {
        vscode.window.showInformationMessage("Your cycle is already empty.");
        return;
    }

    const selected = await vscode.window.showQuickPick(
        cycle.map(label => ({ label })),
        { placeHolder: "Select a theme to remove..." }
    );

    if (!selected) return;

    await saveThemeCycle(cycle.filter(t => t !== selected.label));
    vscode.window.setStatusBarMessage(`Removed "${selected.label}" from cycle`, 4000);
}

// ──--------------------- Settings ──---------------------
function openSettings() {
    vscode.commands.executeCommand(
        "workbench.action.openSettings",
        "@ext:aasink.theme-toggle-ext"
    );
}



function deactivate() {}

module.exports = { activate, deactivate };