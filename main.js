/* Each tab owns its participants and the schedule produced for them. */
const tabs = [{ id: crypto.randomUUID(), name: 'New tournament', players: [], schedule: [] }];
let activeTabId = tabs[0].id;
let editingTabId = null;

const $ = (selector) => document.querySelector(selector);
const icons = {
    pencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.7 5.3 4 4M5 19l3.2-.7L19.4 7.1a2.8 2.8 0 0 0-4-4L4.2 14.3 3.5 18.5 5 19Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16m-10 4v5m4-5v5M9 7l1-3h4l1 3m-9 0 1 13h10l1-13"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
};

function activeTab() { return tabs.find((tab) => tab.id === activeTabId); }

function escapeHtml(value) {
    const element = document.createElement('div');
    element.textContent = value;
    return element.innerHTML;
}

function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2600);
}

function editTabName(tab) { editingTabId = tab.id; render(); }

function saveTabName(tab, value) {
    if (value.trim()) tab.name = value.trim();
    editingTabId = null;
    render();
}

function renderTabs() {
    $('#tabCount').textContent = tabs.length;
    $('#tabList').innerHTML = tabs.map((tab) => `
        <div class="tab-item ${tab.id === activeTabId ? 'active' : ''}" data-tab-id="${tab.id}">
            ${editingTabId === tab.id ? `<input class="tab-name-input" value="${escapeHtml(tab.name)}" maxlength="50" aria-label="Tournament name">` : `<button class="tab-name" type="button" title="Double-click to rename">${escapeHtml(tab.name)}</button>`}
            <div class="tab-actions">
                <button class="tab-action" type="button" data-action="edit" aria-label="Edit ${escapeHtml(tab.name)}" title="Edit name">${icons.pencil}</button>
                <button class="tab-action delete" type="button" data-action="delete" aria-label="Delete ${escapeHtml(tab.name)}" title="Delete tab">${icons.trash}</button>
            </div>
        </div>`).join('');

    document.querySelectorAll('.tab-item').forEach((item) => {
        const tab = tabs.find((entry) => entry.id === item.dataset.tabId);
        const tabName = item.querySelector('.tab-name');
        if (tabName) {
            tabName.addEventListener('click', () => { activeTabId = tab.id; render(); });
            tabName.addEventListener('dblclick', () => editTabName(tab));
        }
        const nameInput = item.querySelector('.tab-name-input');
        if (nameInput) {
            nameInput.focus();
            nameInput.select();
            nameInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') saveTabName(tab, nameInput.value); if (event.key === 'Escape') { editingTabId = null; render(); } });
            nameInput.addEventListener('blur', () => saveTabName(tab, nameInput.value));
        }
        item.querySelector('[data-action="edit"]').addEventListener('click', () => editTabName(tab));
        item.querySelector('[data-action="delete"]').addEventListener('click', () => deleteTab(tab));
    });
}

function renderPlayers(tab) {
    $('#playerCount').textContent = `${tab.players.length} ${tab.players.length === 1 ? 'player' : 'players'}`;
    $('#playerList').innerHTML = tab.players.length ? tab.players.map((player, index) => `
        <div class="player-chip"><span class="player-number">${index + 1}</span><span>${escapeHtml(player)}</span>
        <button type="button" data-remove-player="${index}" aria-label="Remove ${escapeHtml(player)}">${icons.close}</button></div>`).join('') :
        '<div class="empty-players">Your player list will appear here.</div>';
    document.querySelectorAll('[data-remove-player]').forEach((button) => button.addEventListener('click', () => {
        tab.players.splice(Number(button.dataset.removePlayer), 1);
        tab.schedule = [];
        render();
    }));
}

function renderSchedule(tab) {
    const schedule = tab.schedule;
    $('#roundCount').textContent = schedule.length ? `${schedule.length} rounds` : '';
    if (!tab.players.length) {
        $('#scheduleContent').innerHTML = '<div class="empty-state"><div class="empty-icon">+</div><h3>Start with your players</h3><p>Add competitors from the panel on the left to build a schedule.</p></div>';
    } else if (tab.players.length < 2) {
        $('#scheduleContent').innerHTML = '<div class="empty-state"><div class="empty-icon">2</div><h3>Add at least 2 players</h3><p>A round-robin schedule needs two or more competitors.</p></div>';
    } else if (!schedule.length) {
        $('#scheduleContent').innerHTML = '<div class="empty-state"><div class="empty-icon">✦</div><h3>Ready when you are</h3><p>Generate matchmaking to see every round and pairing.</p></div>';
    } else {
        $('#scheduleContent').innerHTML = `<div class="round-grid">${schedule.map((round, index) => `
            <article class="round-card" style="animation-delay:${index * 35}ms">
                <header><span>ROUND ${index + 1}</span><b>${round.filter((match) => !match.bye).length} matches</b></header>
                <div class="match-list">${round.map((match) => match.bye ?
                    `<div class="match bye"><span>${escapeHtml(match.home)}</span><em>BYE</em></div>` :
                    `<div class="match"><span>${escapeHtml(match.home)}</span><strong>VS</strong><span>${escapeHtml(match.away)}</span></div>`).join('')}</div>
            </article>`).join('')}</div>`;
    }
}

function render() {
    const tab = activeTab();
    // Keep one editor per tab. Rendering a second input in the title caused the
    // first input to blur and save immediately when the tab editor received focus.
    $('#titleRow').innerHTML = `<h1 id="tournamentTitle" title="Double-click to rename">${escapeHtml(tab.name)}</h1><button class="icon-button" id="editTitleButton" type="button" aria-label="Edit tournament name" title="Edit name">${icons.pencil}</button>`;
    $('#editTitleButton').addEventListener('click', () => editTabName(tab));
    $('#tournamentTitle').addEventListener('dblclick', () => editTabName(tab));
    $('#playerInput').value = '';
    renderTabs();
    renderPlayers(tab);
    renderSchedule(tab);
}

function deleteTab(tab) {
    if (tabs.length === 1) { showToast('Keep at least one tournament tab.'); return; }
    if (!window.confirm(`Delete “${tab.name}” and its schedule?`)) return;
    const index = tabs.indexOf(tab);
    tabs.splice(index, 1);
    activeTabId = tabs[Math.max(0, index - 1)].id;
    render();
    showToast('Tournament tab deleted.');
}

/* Round-robin scheduler hook: it only reads the tab player list and returns rounds. */
function generateRoundRobin(players) {
    const rotation = [...players];
    const hadOddNumber = rotation.length % 2 !== 0;
    if (hadOddNumber) rotation.push(null);
    const rounds = [];
    for (let round = 0; round < rotation.length - 1; round += 1) {
        const matches = [];
        for (let pair = 0; pair < rotation.length / 2; pair += 1) {
            const home = rotation[pair];
            const away = rotation[rotation.length - 1 - pair];
            matches.push(home === null || away === null ? { home: home || away, bye: true } : { home, away });
        }
        rounds.push(matches);
        rotation.splice(1, 0, rotation.pop());
    }
    return rounds;
}

$('#addPlayerForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#playerInput');
    const name = input.value.trim();
    if (!name) return;
    const tab = activeTab();
    tab.players.push(name);
    tab.schedule = [];
    render();
    $('#playerInput').focus();
});

$('#addTabButton').addEventListener('click', () => {
    const tab = { id: crypto.randomUUID(), name: `Tournament ${tabs.length + 1}`, players: [], schedule: [] };
    tabs.push(tab);
    activeTabId = tab.id;
    render();
    showToast('New tournament tab created.');
});

$('#generateButton').addEventListener('click', () => {
    const tab = activeTab();
    if (tab.players.length < 2) { showToast('Add at least 2 players to generate matches.'); return; }
    tab.schedule = generateRoundRobin(tab.players);
    render();
    showToast(`Schedule generated: ${tab.schedule.length} rounds.`);
});

render();
